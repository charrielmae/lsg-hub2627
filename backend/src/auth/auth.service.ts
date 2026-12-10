import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupabaseService } from '../supabase/supabase.service';
import { DemoStoreService } from '../hub/demo-store.service';
import {
  AuthenticatedUser,
  CollegeRecord,
  isStaffRole,
  OrgType,
  Program,
  StudentMasterRecord,
  StudentProfileRecord,
  UserRecord,
} from '../hub/erd.types';
import { CaptchaService } from './captcha.service';
import { GoogleLoginDto, LoginDto, StudentLoginDto } from './dto/login.dto';
import { verifyPasswordHash } from './password.util';

export type UserProfile = AuthenticatedUser;

@Injectable()
export class AuthService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly demoStore: DemoStoreService,
    private readonly jwtService: JwtService,
    private readonly captchaService: CaptchaService,
  ) {}

  async login(dto: LoginDto) {
    await this.captchaService.verifyChallenge(
      dto.captchaToken,
      dto.captchaAnswer,
    );

    const identifier = dto.identifier.trim();

    if (this.supabaseService.isConfigured()) {
      return this.loginWithSupabase(identifier, dto.password);
    }

    return this.loginWithDemo(identifier, dto.password);
  }

  async loginStudentById(dto: StudentLoginDto) {
    await this.captchaService.verifyChallenge(
      dto.captchaToken,
      dto.captchaAnswer,
    );

    const studentNo = dto.studentNo.trim();

    if (this.supabaseService.isConfigured()) {
      return this.loginStudentWithSupabase(studentNo);
    }

    return this.loginStudentWithDemo(studentNo);
  }

  async loginWithGoogle(dto: GoogleLoginDto) {
    let email: string | null = null;
    let fullName = '';
    let googleId = '';

    if (this.supabaseService.isConfigured()) {
      const client = this.supabaseService.getClient();
      const { data, error } = await client.auth.getUser(
        dto.supabaseAccessToken.trim(),
      );
      if (error || !data.user?.email) {
        throw new UnauthorizedException(
          'Invalid or expired Supabase Google OAuth session.',
        );
      }
      const googleIdentity = data.user.identities?.find(
        (i) => i.provider === 'google',
      );
      email = data.user.email.trim().toLowerCase();
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      fullName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        email.split('@')[0];
      googleId = googleIdentity?.id || data.user.id;
    } else {
      // Decode verified Supabase JWT payload when backend runs in Demo Mode
      const parts = dto.supabaseAccessToken.trim().split('.');
      if (parts.length !== 3) {
        throw new UnauthorizedException('Invalid Google OAuth token format.');
      }
      try {
        const decoded = JSON.parse(
          Buffer.from(parts[1], 'base64url').toString('utf8'),
        ) as {
          sub?: string;
          email?: string;
          user_metadata?: { full_name?: string; name?: string };
        };
        if (!decoded.email) {
          throw new Error('Missing email claim');
        }
        email = decoded.email.trim().toLowerCase();
        fullName =
          decoded.user_metadata?.full_name?.trim() ||
          decoded.user_metadata?.name?.trim() ||
          email.split('@')[0];
        googleId = decoded.sub || `google-${email}`;
      } catch {
        throw new UnauthorizedException('Unable to parse Google OAuth token.');
      }
    }

    if (this.supabaseService.isConfigured()) {
      return this.completeGoogleLoginWithSupabase(
        { googleId, email, fullName },
        dto.portal,
      );
    }

    return this.completeGoogleLoginWithDemo(
      { googleId, email, fullName },
      dto.portal,
    );
  }

  private async completeGoogleLoginWithSupabase(
    identity: { googleId: string; email: string; fullName: string },
    portal: 'student' | 'officer',
  ) {
    const admin = this.supabaseService.getAdminClient();
    let userRow: UserRecord | null = null;

    const { data: byGoogleId } = await admin
      .from('officers_table')
      .select('*')
      .eq('google_id', identity.googleId)
      .maybeSingle();

    if (byGoogleId) {
      userRow = byGoogleId as UserRecord;
    } else {
      const { data: byEmail } = await admin
        .from('officers_table')
        .select('*')
        .ilike('email', identity.email)
        .maybeSingle();
      userRow = (byEmail as UserRecord | null) ?? null;
    }

    if (!userRow && portal === 'officer') {
      const { data: officerByGoogle } = await admin
        .from('officers_table')
        .select('*')
        .eq('google_id', identity.googleId)
        .maybeSingle();

      if (officerByGoogle) {
        userRow = officerByGoogle as UserRecord;
      } else {
        const { data: officerByEmail } = await admin
          .from('officers_table')
          .select('*')
          .ilike('email', identity.email)
          .maybeSingle();
        userRow = (officerByEmail as UserRecord | null) ?? null;
      }
    }

    if (portal === 'officer') {
      if (!userRow) {
        throw new ForbiddenException(
          `Access denied: ${identity.email} is not registered as an Admin or CCISLSG Officer.`,
        );
      }
      if (!userRow.is_active) {
        throw new ForbiddenException('This officer account is inactive.');
      }
      if (!userRow.google_id) {
        await admin
          .from('officers_table')
          .update({ google_id: identity.googleId })
          .eq('id', userRow.id);
        userRow.google_id = identity.googleId;
      }

      const user = await this.hydrateSupabaseUser(userRow);
      if (!isStaffRole(user.role) && user.officerOrganizations.length === 0) {
        throw new ForbiddenException(
          `Access denied: ${identity.email} is a Student account, not an Admin or Officer.`,
        );
      }

      const accessToken = await this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
        role: user.role,
        mode: 'supabase',
      });

      return {
        accessToken,
        mode: 'supabase' as const,
        user,
      };
    }

    if (!userRow) {
      const emailPrefix = identity.email.split('@')[0];
      const { data: matchedMaster } = await admin
        .from('students')
        .select('*')
        .ilike('student_no', emailPrefix)
        .maybeSingle();
      const master = (matchedMaster as StudentMasterRecord | null) ?? null;

      const { data: createdUser, error: createErr } = await admin
        .from('officers_table')
        .insert({
          google_id: identity.googleId,
          email: identity.email,
          username: master?.student_no || emailPrefix,
          full_name: master?.full_name || identity.fullName,
          role: 'STUDENT',
          college_id:
            master?.college_id || '11111111-1111-4111-8111-111111111111',
          is_active: true,
          password_hash: null,
        })
        .select('*')
        .single();

      if (createErr || !createdUser) {
        throw new UnauthorizedException(
          createErr?.message || 'Unable to provision Google student account.',
        );
      }
      userRow = createdUser as UserRecord;
    } else if (!userRow.is_active) {
      throw new ForbiddenException('This student account is inactive.');
    } else if (!userRow.google_id) {
      await admin
        .from('officers_table')
        .update({ google_id: identity.googleId })
        .eq('id', userRow.id);
      userRow.google_id = identity.googleId;
    }

    const hydrated = await this.hydrateSupabaseUser(userRow);
    const user: AuthenticatedUser =
      hydrated.role !== 'STUDENT'
        ? { ...hydrated, role: 'STUDENT', officerOrganizations: [] }
        : hydrated;

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: 'STUDENT',
      portal: 'student',
      mode: 'supabase',
    });

    return {
      accessToken,
      mode: 'supabase' as const,
      user,
    };
  }

  private async completeGoogleLoginWithDemo(
    identity: { googleId: string; email: string; fullName: string },
    portal: 'student' | 'officer',
  ) {
    let userRow =
      this.demoStore.users.find(
        (u) =>
          u.google_id === identity.googleId ||
          u.email.toLowerCase() === identity.email,
      ) ?? null;

    if (portal === 'officer') {
      if (!userRow) {
        throw new ForbiddenException(
          `Access denied: ${identity.email} is not registered as an Admin or CCISLSG Officer.`,
        );
      }
      if (!userRow.is_active) {
        throw new ForbiddenException('This officer account is inactive.');
      }

      const user = this.demoStore.buildAuthenticatedUser(userRow);
      if (!isStaffRole(user.role) && user.officerOrganizations.length === 0) {
        throw new ForbiddenException(
          `Access denied: ${identity.email} is a Student account, not an Admin or Officer.`,
        );
      }

      if (!userRow.google_id) {
        userRow.google_id = identity.googleId;
        this.demoStore.persist();
      }

      const accessToken = await this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
        role: user.role,
        mode: 'demo',
      });

      return {
        accessToken,
        mode: 'demo' as const,
        user,
      };
    }

    if (!userRow) {
      const emailPrefix = identity.email.split('@')[0];
      const matchedMaster =
        this.demoStore.findStudentMasterByNo(emailPrefix) ||
        this.demoStore.students.find(
          (s) => s.full_name.toLowerCase() === identity.fullName.toLowerCase(),
        ) ||
        null;

      if (matchedMaster) {
        userRow = this.demoStore.ensureUserForStudent(matchedMaster.student_no);
        if (userRow) {
          userRow.google_id = identity.googleId;
          userRow.email = identity.email;
          this.demoStore.persist();
        }
      } else {
        const newUser: UserRecord = {
          id: this.demoStore.nextId(),
          google_id: identity.googleId,
          email: identity.email,
          username: emailPrefix,
          full_name: identity.fullName,
          role: 'STUDENT',
          college_id:
            this.demoStore.colleges[0]?.id ||
            '11111111-1111-4111-8111-111111111111',
          is_active: true,
          created_at: new Date().toISOString(),
          password_hash: null,
        };
        this.demoStore.users.push(newUser);
        this.demoStore.studentProfiles.push({
          id: this.demoStore.nextId(),
          user_id: newUser.id,
          student_no: null,
          contact_no: null,
          region_code: '160000000',
          region_name: 'Caraga Region (Region XIII)',
          province_code: '160200000',
          province_name: 'Agusan del Norte',
          city_code: '8600',
          city_name: 'Butuan City',
          barangay_code: '160202003',
          barangay_name: 'Ampayon',
        });
        this.demoStore.persist();
        userRow = newUser;
      }
    }

    if (!userRow || !userRow.is_active) {
      throw new ForbiddenException('This student account is inactive.');
    }

    if (!userRow.google_id) {
      userRow.google_id = identity.googleId;
      this.demoStore.persist();
    }

    const built = this.demoStore.buildAuthenticatedUser(userRow);
    const user: AuthenticatedUser =
      built.role !== 'STUDENT'
        ? { ...built, role: 'STUDENT', officerOrganizations: [] }
        : built;

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: 'STUDENT',
      portal: 'student',
      mode: 'demo',
    });

    return {
      accessToken,
      mode: 'demo' as const,
      user,
    };
  }

  private async loginStudentWithSupabase(studentNo: string) {
    const admin = this.supabaseService.getAdminClient();

    const { data: studentMaster } = await admin
      .from('students')
      .select('*')
      .ilike('student_no', studentNo)
      .maybeSingle();

    const master = (studentMaster as StudentMasterRecord | null) ?? null;

    let userRow: UserRecord | null = null;

    // 1. Check linked user_id on public.students or public.student_profiles
    if (master?.user_id) {
      const { data } = await admin
        .from('officers_table')
        .select('*')
        .eq('id', master.user_id)
        .maybeSingle();
      userRow = (data as UserRecord | null) ?? null;
    }

    if (!userRow) {
      const { data: profileLookup } = await admin
        .from('student_profiles')
        .select('user_id')
        .ilike('student_no', studentNo)
        .maybeSingle();

      if (profileLookup?.user_id) {
        const { data } = await admin
          .from('officers_table')
          .select('*')
          .eq('id', profileLookup.user_id)
          .maybeSingle();
        userRow = (data as UserRecord | null) ?? null;
      }
    }

    // 2. If present in public.students but no user row yet, provision student account
    if (!userRow && master) {
      if (!master.is_active) {
        throw new ForbiddenException('This student record is inactive.');
      }

      const email = `${master.student_no.toLowerCase()}@carsu.edu.ph`;
      const { data: existingByEmail } = await admin
        .from('officers_table')
        .select('*')
        .ilike('email', email)
        .maybeSingle();

      if (existingByEmail) {
        userRow = existingByEmail as UserRecord;
      } else {
        const { data: createdUser, error: createErr } = await admin
          .from('officers_table')
          .insert({
            email,
            username: master.student_no,
            full_name: master.full_name,
            role: 'STUDENT',
            college_id: master.college_id,
            is_active: true,
            password_hash: null,
          })
          .select('*')
          .single();

        if (createErr || !createdUser) {
          throw new UnauthorizedException(
            createErr?.message || 'Unable to provision student session.',
          );
        }
        userRow = createdUser as UserRecord;
      }

      await admin.from('student_profiles').upsert(
        {
          user_id: userRow.id,
          student_no: master.student_no,
          region_code: '160000000',
          region_name: 'Caraga Region (Region XIII)',
          province_code: '160200000',
          province_name: 'Agusan del Norte',
          city_code: '8600',
          city_name: 'Butuan City',
          barangay_code: '160202003',
          barangay_name: 'Ampayon',
        },
        { onConflict: 'user_id' },
      );

      await admin
        .from('students')
        .update({ user_id: userRow.id })
        .eq('id', master.id);

      const { data: existingMem } = await admin
        .from('memberships')
        .select('id')
        .eq('user_id', userRow.id)
        .eq('organization_id', master.organization_id)
        .maybeSingle();

      if (!existingMem) {
        await admin.from('memberships').insert({
          user_id: userRow.id,
          organization_id: master.organization_id,
          status: 'APPROVED',
          remarks: `Designated via ${master.program} (${master.year_level} Year) orientation masterlist.`,
        });
      }
    }

    if (!userRow) {
      throw new UnauthorizedException(
        'Student ID Number not found in the CCIS enrollment roster (e.g. 261-01458).',
      );
    }

    if (!userRow.is_active) {
      throw new ForbiddenException('This student account is inactive.');
    }

    const hydrated = await this.hydrateSupabaseUser(userRow);
    const user: AuthenticatedUser =
      hydrated.role !== 'STUDENT'
        ? { ...hydrated, role: 'STUDENT', officerOrganizations: [] }
        : hydrated;

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: 'STUDENT',
      portal: 'student',
      mode: 'supabase',
    });

    return {
      accessToken,
      mode: 'supabase' as const,
      user,
    };
  }

  private async loginStudentWithDemo(studentNo: string) {
    const userRow = this.demoStore.ensureUserForStudent(studentNo);

    if (!userRow) {
      throw new UnauthorizedException(
        'Student ID Number not found in the CCIS roster. Try e.g. 261-01458 (BSIT), 261-01645 (BSIS), or 261-02974 (BSCS).',
      );
    }

    if (!userRow.is_active) {
      throw new ForbiddenException('This student account is inactive.');
    }

    const built = this.demoStore.buildAuthenticatedUser(userRow);
    const user: AuthenticatedUser =
      built.role !== 'STUDENT'
        ? { ...built, role: 'STUDENT', officerOrganizations: [] }
        : built;

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: 'STUDENT',
      portal: 'student',
      mode: 'demo',
    });

    return {
      accessToken,
      mode: 'demo' as const,
      user,
    };
  }

  private async loginWithSupabase(identifier: string, password: string) {
    const admin = this.supabaseService.getAdminClient();
    const client = this.supabaseService.getClient();

    let userRow: UserRecord | null = null;

    if (identifier.includes('@')) {
      const { data } = await admin
        .from('officers_table')
        .select('*')
        .ilike('email', identifier)
        .maybeSingle();
      userRow = (data as UserRecord | null) ?? null;
    } else {
      const { data: byUsername } = await admin
        .from('officers_table')
        .select('*')
        .ilike('username', identifier)
        .maybeSingle();

      if (byUsername) {
        userRow = byUsername as UserRecord;
      } else {
        const { data: profileLookup } = await admin
          .from('student_profiles')
          .select('user_id')
          .ilike('student_no', identifier)
          .maybeSingle();

        if (profileLookup?.user_id) {
          const { data: byProfile } = await admin
            .from('officers_table')
            .select('*')
            .eq('id', profileLookup.user_id)
            .maybeSingle();
          userRow = (byProfile as UserRecord | null) ?? null;
        }
      }
    }

    if (!userRow) {
      throw new UnauthorizedException(
        'Invalid Email, Username, Officer ID, or password.',
      );
    }

    if (!userRow.is_active) {
      throw new ForbiddenException('This account is inactive.');
    }

    let authenticated = false;
    if (userRow.password_hash) {
      authenticated = verifyPasswordHash(password, userRow.password_hash);
    }

    if (!authenticated) {
      const { data, error } = await client.auth.signInWithPassword({
        email: userRow.email,
        password,
      });
      if (!error && data.user) {
        authenticated = true;
      }
    }

    if (!authenticated) {
      throw new UnauthorizedException('Invalid credentials provided.');
    }

    const user = await this.hydrateSupabaseUser(userRow);
    if (!isStaffRole(user.role) && user.officerOrganizations.length === 0) {
      throw new ForbiddenException(
        'Only Admin and CCISLSG Officer accounts can sign in via the Officer Portal.',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      mode: 'supabase',
    });

    return {
      accessToken,
      mode: 'supabase' as const,
      user,
    };
  }

  private async loginWithDemo(identifier: string, password: string) {
    const normalized = identifier.toLowerCase();

    const matchedProfile = this.demoStore.studentProfiles.find(
      (sp) => sp.student_no?.toLowerCase() === normalized,
    );

    const userRow = this.demoStore.users.find(
      (u) =>
        u.email.toLowerCase() === normalized ||
        u.username?.toLowerCase() === normalized ||
        (matchedProfile && u.id === matchedProfile.user_id),
    );

    if (!userRow || !verifyPasswordHash(password, userRow.password_hash)) {
      throw new UnauthorizedException(
        'Invalid officer credentials. Please check your email/username and password.',
      );
    }

    if (!userRow.is_active) {
      throw new ForbiddenException('This account is inactive.');
    }

    const user = this.demoStore.buildAuthenticatedUser(userRow);
    if (!isStaffRole(user.role) && user.officerOrganizations.length === 0) {
      throw new ForbiddenException(
        'Only Admin and CCISLSG Officer accounts can sign in via the Officer Portal.',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      mode: 'demo',
    });

    return {
      accessToken,
      mode: 'demo' as const,
      user,
    };
  }

  async verifyToken(token: string): Promise<AuthenticatedUser> {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
        purpose?: string;
        portal?: 'student' | 'officer';
      }>(token);

      if (!payload.sub || payload.purpose === 'captcha') {
        throw new UnauthorizedException('Invalid session token');
      }

      if (this.supabaseService.isConfigured()) {
        const admin = this.supabaseService.getAdminClient();
        const { data } = await admin
          .from('officers_table')
          .select('*')
          .eq('id', payload.sub)
          .maybeSingle();

        if (!data) {
          throw new UnauthorizedException('User record not found');
        }
        const hydrated = await this.hydrateSupabaseUser(data as UserRecord);
        return payload.portal === 'student'
          ? { ...hydrated, role: 'STUDENT', officerOrganizations: [] }
          : hydrated;
      }

      const account = this.demoStore.users.find((u) => u.id === payload.sub);
      if (!account) {
        throw new UnauthorizedException('Demo user not found');
      }
      const built = this.demoStore.buildAuthenticatedUser(account);
      return payload.portal === 'student'
        ? { ...built, role: 'STUDENT', officerOrganizations: [] }
        : built;
    } catch {
      if (this.supabaseService.isConfigured()) {
        const client = this.supabaseService.getClient();
        const { data, error } = await client.auth.getUser(token);
        if (!error && data.user?.email) {
          const admin = this.supabaseService.getAdminClient();
          const { data: userRow } = await admin
            .from('officers_table')
            .select('*')
            .ilike('email', data.user.email)
            .maybeSingle();
          if (userRow) {
            return this.hydrateSupabaseUser(userRow as UserRecord);
          }
        }
      }
      throw new UnauthorizedException('Session expired or invalid token');
    }
  }

  async hydrateSupabaseUser(userRow: UserRecord): Promise<AuthenticatedUser> {
    const admin = this.supabaseService.getAdminClient();

    const [collegeRes, profileRes, officerRes] = await Promise.all([
      userRow.college_id
        ? admin
            .from('colleges')
            .select('id, code, name')
            .eq('id', userRow.college_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .from('student_profiles')
        .select('*')
        .eq('user_id', userRow.id)
        .maybeSingle(),
      admin
        .from('org_officers')
        .select('organization_id, organizations(id, name, type)')
        .eq('user_id', userRow.id),
    ]);

    const studentProfile =
      (profileRes.data as StudentProfileRecord | null) ?? null;

    let studentEnrollment: AuthenticatedUser['studentEnrollment'] = null;
    if (studentProfile?.student_no) {
      const { data: studentMaster } = await admin
        .from('students')
        .select('program, year_level, organization_id, organizations(name)')
        .ilike('student_no', studentProfile.student_no)
        .maybeSingle();

      if (studentMaster) {
        const rawOrg = (studentMaster as Record<string, unknown>).organizations;
        const orgObj = Array.isArray(rawOrg) ? rawOrg[0] : rawOrg;
        studentEnrollment = {
          program: studentMaster.program as Program,
          yearLevel: studentMaster.year_level as string,
          organizationId: studentMaster.organization_id as string,
          organizationName:
            (orgObj as { name?: string } | null)?.name ??
            (studentMaster.program as string),
        };
      }
    }

    const officerOrganizations = (officerRes.data || [])
      .map((row: Record<string, unknown>) => {
        const org = Array.isArray(row.organizations)
          ? row.organizations[0]
          : row.organizations;
        if (!org || typeof org !== 'object') return null;
        const typed = org as { id: string; name: string; type: OrgType };
        return {
          id: typed.id,
          name: typed.name,
          type: typed.type,
        };
      })
      .filter(
        (item): item is { id: string; name: string; type: OrgType } =>
          item !== null,
      );

    return {
      id: userRow.id,
      email: userRow.email,
      username: userRow.username,
      fullName: userRow.full_name,
      googleId: userRow.google_id,
      role: userRow.role,
      isActive: userRow.is_active,
      createdAt: userRow.created_at,
      college: (collegeRes.data as CollegeRecord | null) ?? null,
      studentProfile,
      studentEnrollment,
      officerOrganizations,
    };
  }

  getDemoAccountsSummary() {
    if (this.supabaseService.isConfigured()) {
      return {
        mode: 'supabase' as const,
        accounts: [],
      };
    }

    return {
      mode: 'demo' as const,
      accounts: this.demoStore.users.slice(0, 2).map((u) => {
        const sp = this.demoStore.studentProfiles.find(
          (p) => p.user_id === u.id,
        );
        return {
          email: u.email,
          username: u.username,
          studentNo: sp?.student_no ?? null,
          password: u.role === 'STUDENT' ? '' : '06162005',
          role: u.role,
          fullName: u.full_name,
        };
      }),
    };
  }
}
