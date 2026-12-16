import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Subject } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DemoStoreService } from './demo-store.service';
import {
  ApplyMembershipDto,
  AssignOfficerDto,
  CheckoutPaymentDto,
  CreateAnnouncementDto,
  CreateClearanceEventDto,
  CreateFeeItemDto,
  CreateOrganizationDto,
  CreateRequirementDto,
  SetEventClearanceDto,
  UpdateMembershipStatusDto,
  UpdateStudentProfileDto,
  CreateStudentConcernDto,
  UpsertClearanceDto,
} from './dto/hub.dto';
import {
  AnnouncementRecord,
  AuthenticatedUser,
  ClearanceEventRecord,
  ClearanceRecord,
  CollegeRecord,
  EventClearanceRecord,
  EventClearanceStatus,
  FeeItemRecord,
  isStaffRole,
  MembershipFileRecord,
  MembershipRecord,
  MembershipRequirementRecord,
  OrganizationRecord,
  OrgOfficerRecord,
  PaymentRecord,
  ReceiptRecord,
  StudentMasterRecord,
  StudentProfileRecord,
  UserRecord,
} from './erd.types';

@Injectable()
export class HubService {
  private readonly updatesSubject = new Subject<{
    type: 'hub-updated';
    scope: 'clearances' | 'general';
    ts: number;
  }>();

  readonly updates$ = this.updatesSubject.asObservable();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly demoStore: DemoStoreService,
    private readonly authService: AuthService,
  ) {}

  private notifyRealtime(scope: 'clearances' | 'general' = 'general'): void {
    this.updatesSubject.next({
      type: 'hub-updated',
      scope,
      ts: Date.now(),
    });
  }

  private assertStaff(user: AuthenticatedUser): void {
    if (!isStaffRole(user.role) && user.officerOrganizations.length === 0) {
      throw new ForbiddenException(
        'Only LSG/Organization Officers or Admins can perform this action.',
      );
    }
  }

  async getSnapshot(user: AuthenticatedUser) {
    if (this.supabaseService.isConfigured()) {
      return this.getSupabaseSnapshot(user);
    }
    return this.getDemoSnapshot(user);
  }

  async listStudents(
    user: AuthenticatedUser,
    params: {
      program?: string;
      year?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    this.assertStaff(user);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(10, params.limit || 50));
    const programFilter =
      params.program && params.program !== 'ALL'
        ? params.program.toUpperCase()
        : null;
    const yearFilter =
      params.year && params.year !== 'ALL' ? params.year : null;
    const search = params.search?.trim().toLowerCase() || '';

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();

      const [totalRes, bsitRes, bsisRes, bscsRes, orgsRes] = await Promise.all([
        admin.from('students').select('id', { count: 'exact', head: true }),
        admin
          .from('students')
          .select('id', { count: 'exact', head: true })
          .eq('program', 'BSIT'),
        admin
          .from('students')
          .select('id', { count: 'exact', head: true })
          .eq('program', 'BSIS'),
        admin
          .from('students')
          .select('id', { count: 'exact', head: true })
          .eq('program', 'BSCS'),
        admin.from('organizations').select('id, name'),
      ]);

      const orgMap = new Map(
        ((orgsRes.data || []) as Array<{ id: string; name: string }>).map(
          (o) => [o.id, o.name],
        ),
      );

      let query = admin
        .from('students')
        .select('*', { count: 'exact' })
        .order('full_name', { ascending: true });

      if (programFilter) query = query.eq('program', programFilter);
      if (yearFilter) query = query.eq('year_level', yearFilter);
      if (search) {
        query = query.or(
          `student_no.ilike.%${search}%,full_name.ilike.%${search}%`,
        );
      }

      const from = (page - 1) * limit;
      const { data, count } = await query.range(from, from + limit - 1);
      const totalFiltered = count ?? 0;

      return {
        counts: {
          total: totalRes.count ?? 0,
          BSIT: bsitRes.count ?? 0,
          BSIS: bsisRes.count ?? 0,
          BSCS: bscsRes.count ?? 0,
        },
        items: (data || []).map((s: Record<string, unknown>) => ({
          ...s,
          organizationName:
            orgMap.get(s.organization_id as string) ?? (s.program as string),
        })),
        totalFiltered,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
      };
    }

    const orgsMap = new Map(
      this.demoStore.organizations.map((o) => [o.id, o.name]),
    );
    const counts = this.demoStore.getProgramCounts();

    const filtered = this.demoStore.students.filter((s) => {
      if (programFilter && s.program !== programFilter) return false;
      if (yearFilter && s.year_level !== yearFilter) return false;
      if (
        search &&
        !s.student_no.toLowerCase().includes(search) &&
        !s.full_name.toLowerCase().includes(search)
      ) {
        return false;
      }
      return true;
    });

    const totalFiltered = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map((s) => ({
      ...s,
      organizationName: orgsMap.get(s.organization_id) ?? s.program,
    }));

    return {
      counts,
      items,
      totalFiltered,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
    };
  }

  private getDemoSnapshot(user: AuthenticatedUser) {
    const isStaff =
      isStaffRole(user.role) || user.officerOrganizations.length > 0;

    const usersMap = new Map(this.demoStore.users.map((u) => [u.id, u]));
    const profilesByUser = new Map(
      this.demoStore.studentProfiles.map((sp) => [sp.user_id, sp]),
    );
    const collegesMap = new Map(this.demoStore.colleges.map((c) => [c.id, c]));
    const orgsMap = new Map(this.demoStore.organizations.map((o) => [o.id, o]));
    const reqsMap = new Map(
      this.demoStore.membershipRequirements.map((r) => [r.id, r]),
    );
    const receiptsByPayment = new Map(
      this.demoStore.receipts.map((r) => [r.payment_id, r]),
    );

    const organizations = this.demoStore.organizations.map((org) => {
      const officers = this.demoStore.orgOfficers
        .filter((oo) => oo.organization_id === org.id)
        .map((oo) => {
          const u = usersMap.get(oo.user_id);
          return {
            id: oo.id,
            userId: oo.user_id,
            fullName: u?.full_name ?? 'Unknown User',
            email: u?.email ?? '',
            role: u?.role ?? 'OFFICER',
          };
        });

      const requirements = this.demoStore.membershipRequirements.filter(
        (r) => r.organization_id === org.id,
      );

      const designatedCount =
        org.type === 'LSG'
          ? this.demoStore.students.length
          : this.demoStore.students.filter((s) => s.organization_id === org.id)
              .length;

      const approvedMembersCount =
        designatedCount ||
        this.demoStore.memberships.filter(
          (m) => m.organization_id === org.id && m.status === 'APPROVED',
        ).length;

      return {
        ...org,
        college: collegesMap.get(org.college_id) ?? null,
        officers,
        requirements,
        approvedMembersCount,
      };
    });

    const visibleMemberships = isStaff
      ? this.demoStore.memberships
      : this.demoStore.memberships.filter((m) => m.user_id === user.id);

    const memberships = [...visibleMemberships]
      .sort((a, b) => b.applied_at.localeCompare(a.applied_at))
      .map((m) => {
        const applicant = usersMap.get(m.user_id);
        const applicantProfile = profilesByUser.get(m.user_id);
        const verifier = m.verified_by ? usersMap.get(m.verified_by) : null;
        const files = this.demoStore.membershipFiles
          .filter((f) => f.membership_id === m.id)
          .map((f) => ({
            ...f,
            requirementName: reqsMap.get(f.requirement_id)?.name ?? 'Document',
          }));

        return {
          ...m,
          organization: orgsMap.get(m.organization_id) ?? null,
          applicant: applicant
            ? {
                id: applicant.id,
                fullName: applicant.full_name,
                email: applicant.email,
                studentNo: applicantProfile?.student_no ?? null,
              }
            : null,
          verifiedByName: verifier?.full_name ?? null,
          files,
        };
      });

    const announcements = [...this.demoStore.announcements]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((a) => ({
        ...a,
        organization: orgsMap.get(a.organization_id) ?? null,
        authorName: usersMap.get(a.author_id)?.full_name ?? 'Council Officer',
      }));

    const studentAllowedOrgIds = new Set<string>();
    for (const org of this.demoStore.organizations) {
      if (org.type === 'LSG' || org.type === 'COUNCIL') {
        studentAllowedOrgIds.add(org.id);
      }
    }
    if (user.studentEnrollment?.organizationId) {
      studentAllowedOrgIds.add(user.studentEnrollment.organizationId);
    }
    for (const m of this.demoStore.memberships) {
      if (m.user_id === user.id && m.status === 'APPROVED') {
        studentAllowedOrgIds.add(m.organization_id);
      }
    }

    const feeItems = this.demoStore.feeItems
      .filter(
        (f) =>
          f.is_active &&
          (isStaff || studentAllowedOrgIds.has(f.organization_id)),
      )
      .map((f) => ({
        ...f,
        organization: orgsMap.get(f.organization_id) ?? null,
        paidCount: isStaff
          ? this.demoStore.payments.filter(
              (p) => p.fee_item_id === f.id && p.status === 'PAID',
            ).length
          : undefined,
      }));

    const visiblePayments = isStaff
      ? this.demoStore.payments
      : this.demoStore.payments.filter((p) => p.user_id === user.id);

    const feeMap = new Map(this.demoStore.feeItems.map((f) => [f.id, f]));
    const payments = [...visiblePayments]
      .sort((a, b) => (b.paid_at ?? '').localeCompare(a.paid_at ?? ''))
      .map((p) => {
        const payer = usersMap.get(p.user_id);
        const payerProfile = profilesByUser.get(p.user_id);
        const feeItem = feeMap.get(p.fee_item_id) ?? null;
        return {
          ...p,
          feeItem: feeItem
            ? {
                ...feeItem,
                organizationName:
                  orgsMap.get(feeItem.organization_id)?.name ?? 'CCISLSG',
              }
            : null,
          payer: payer
            ? {
                id: payer.id,
                fullName: payer.full_name,
                email: payer.email,
                studentNo: payerProfile?.student_no ?? null,
              }
            : null,
          receipt: receiptsByPayment.get(p.id) ?? null,
        };
      });

    const activeEvents = this.demoStore.clearanceEvents.filter(
      (ev) => ev.is_active,
    );
    const myStudentNoLower =
      user.studentProfile?.student_no?.toLowerCase() ?? null;

    const clearanceEvents = [...activeEvents]
      .filter((ev) => isStaff || studentAllowedOrgIds.has(ev.organization_id))
      .sort((a, b) =>
        (b.event_date ?? b.created_at).localeCompare(
          a.event_date ?? a.created_at,
        ),
      )
      .map((ev) => {
        const org = orgsMap.get(ev.organization_id) ?? null;
        const evOverrides = this.demoStore.eventClearances.filter(
          (ec) => ec.event_id === ev.id,
        );
        const myRecord = evOverrides.find(
          (ec) =>
            ec.user_id === user.id ||
            (myStudentNoLower &&
              ec.student_no?.toLowerCase() === myStudentNoLower),
        );

        const eligibleCount =
          org?.type === 'LSG' || org?.type === 'COUNCIL'
            ? this.demoStore.students.length
            : this.demoStore.students.filter(
                (s) => s.organization_id === ev.organization_id,
              ).length;

        const explicitBlocked = evOverrides.filter(
          (ec) => ec.status === 'BLOCKED',
        ).length;
        const explicitCleared = evOverrides.filter(
          (ec) => ec.status === 'CLEARED',
        ).length;

        const blockedCount =
          ev.default_status === 'CLEARED'
            ? explicitBlocked
            : Math.max(0, eligibleCount - explicitCleared);
        const clearedCount =
          ev.default_status === 'CLEARED'
            ? Math.max(0, eligibleCount - explicitBlocked)
            : explicitCleared;

        return {
          ...ev,
          organization: org,
          createdByName:
            usersMap.get(ev.created_by)?.full_name ?? 'Council Officer',
          myStatus: myRecord ? myRecord.status : ev.default_status,
          myRemarks: myRecord?.remarks ?? null,
          myUpdatedAt: myRecord?.updated_at ?? null,
          myUpdatedByName: myRecord
            ? (usersMap.get(myRecord.updated_by)?.full_name ?? 'Council Officer')
            : null,
          eligibleCount: isStaff ? eligibleCount : undefined,
          clearedCount: isStaff ? clearedCount : undefined,
          blockedCount: isStaff ? blockedCount : undefined,
        };
      });

    const activeEventMap = new Map(activeEvents.map((e) => [e.id, e]));
    const visibleEventClearances = (
      isStaff
        ? this.demoStore.eventClearances.filter((ec) =>
            activeEventMap.has(ec.event_id),
          )
        : this.demoStore.eventClearances.filter(
            (ec) =>
              activeEventMap.has(ec.event_id) &&
              (ec.user_id === user.id ||
                (myStudentNoLower &&
                  ec.student_no?.toLowerCase() === myStudentNoLower)),
          )
    )
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((ec) => {
        const student = usersMap.get(ec.user_id);
        const studentProfile = profilesByUser.get(ec.user_id);
        const ev = activeEventMap.get(ec.event_id) ?? null;
        return {
          ...ec,
          eventTitle: ev?.title ?? 'Event',
          semester: ev?.semester ?? '',
          student: student
            ? {
                id: student.id,
                fullName: student.full_name,
                email: student.email,
                studentNo: ec.student_no ?? studentProfile?.student_no ?? null,
              }
            : null,
          updatedByName:
            usersMap.get(ec.updated_by)?.full_name ?? 'Council Officer',
        };
      });

    const getStudentEventSummary = (
      targetUserId: string,
      targetStudentNo: string | null,
      semester: string,
    ) => {
      const master = targetStudentNo
        ? this.demoStore.findStudentMasterByNo(targetStudentNo)
        : null;
      const approvedOrgIds = new Set<string>();
      for (const org of this.demoStore.organizations) {
        if (org.type === 'LSG' || org.type === 'COUNCIL') {
          approvedOrgIds.add(org.id);
        }
      }
      if (master?.organization_id) approvedOrgIds.add(master.organization_id);
      for (const m of this.demoStore.memberships) {
        if (m.user_id === targetUserId && m.status === 'APPROVED') {
          approvedOrgIds.add(m.organization_id);
        }
      }

      const applicable = activeEvents.filter(
        (ev) =>
          approvedOrgIds.has(ev.organization_id) &&
          ev.semester.toLowerCase() === semester.toLowerCase(),
      );
      const blockedEvents: Array<{
        eventId: string;
        title: string;
        remarks: string | null;
      }> = [];
      let clearedEventsCount = 0;

      for (const ev of applicable) {
        const rec = this.demoStore.eventClearances.find(
          (ec) =>
            ec.event_id === ev.id &&
            (ec.user_id === targetUserId ||
              (targetStudentNo &&
                ec.student_no?.toLowerCase() ===
                  targetStudentNo.toLowerCase())),
        );
        const st = rec ? rec.status : ev.default_status;
        if (st === 'BLOCKED') {
          blockedEvents.push({
            eventId: ev.id,
            title: ev.title,
            remarks: rec?.remarks ?? null,
          });
        } else {
          clearedEventsCount += 1;
        }
      }

      return {
        totalEvents: applicable.length,
        clearedEventsCount,
        blockedEvents,
      };
    };

    // Ensure the current student always has an aligned semester clearance entry when events exist
    if (
      !isStaff &&
      clearanceEvents.length > 0 &&
      !this.demoStore.clearances.some((c) => c.user_id === user.id)
    ) {
      const targetSemester = clearanceEvents[0].semester;
      const targetCollegeId =
        user.college?.id ||
        this.demoStore.colleges[0]?.id ||
        '11111111-1111-4111-8111-111111111111';
      const issuerId = this.demoStore.users[0]?.id || user.id;
      this.syncDemoSemesterClearance(
        issuerId,
        user.id,
        user.studentProfile?.student_no ?? null,
        targetCollegeId,
        targetSemester,
      );
      this.demoStore.persist();
    }

    const visibleClearances = isStaff
      ? this.demoStore.clearances
      : this.demoStore.clearances.filter((c) => c.user_id === user.id);

    const clearances = [...visibleClearances]
      .sort((a, b) => b.issued_at.localeCompare(a.issued_at))
      .map((c) => {
        const student = usersMap.get(c.user_id);
        const studentProfile = profilesByUser.get(c.user_id);
        const issuer = usersMap.get(c.issued_by);
        const studentNo = studentProfile?.student_no ?? null;
        const eventSummary = getStudentEventSummary(
          c.user_id,
          studentNo,
          c.semester,
        );
        // Keep status strictly aligned if student has any blocked events
        const alignedStatus =
          eventSummary.blockedEvents.length > 0
            ? eventSummary.clearedEventsCount > 0
              ? 'PENDING'
              : 'HOLD'
            : 'CLEARED';
        return {
          ...c,
          status: alignedStatus,
          college: collegesMap.get(c.college_id) ?? null,
          student: student
            ? {
                id: student.id,
                fullName: student.full_name,
                email: student.email,
                studentNo,
              }
            : null,
          issuedByName: issuer?.full_name ?? 'Council Officer',
          eventSummary,
        };
      });

    const directoryUsers = isStaff
      ? this.demoStore.users.map((u) => ({
          id: u.id,
          fullName: u.full_name,
          email: u.email,
          username: u.username,
          role: u.role,
          studentNo: profilesByUser.get(u.id)?.student_no ?? null,
        }))
      : [];

    return {
      colleges: this.demoStore.colleges,
      organizations,
      memberships,
      announcements,
      feeItems,
      payments,
      clearances,
      clearanceEvents,
      eventClearances: visibleEventClearances,
      directoryUsers,
      studentCounts: isStaff ? this.demoStore.getProgramCounts() : undefined,
    };
  }

  private async getSupabaseSnapshot(user: AuthenticatedUser) {
    const admin = this.supabaseService.getAdminClient();
    const isStaff =
      isStaffRole(user.role) || user.officerOrganizations.length > 0;

    const [
      collegesRes,
      usersRes,
      profilesRes,
      orgsRes,
      officersRes,
      reqsRes,
      membershipsRes,
      filesRes,
      announcementsRes,
      feeItemsRes,
      paymentsRes,
      receiptsRes,
      clearancesRes,
      clearanceEventsRes,
      eventClearancesRes,
      studentsOrgRes,
    ] = await Promise.all([
      admin.from('colleges').select('*'),
      admin.from('officers_table').select('id, google_id, email, full_name, role, college_id, is_active, created_at, username'),
      admin.from('student_profiles').select('*'),
      admin.from('organizations').select('*'),
      admin.from('org_officers').select('*'),
      admin.from('membership_requirements').select('*'),
      isStaff
        ? admin.from('memberships').select('*')
        : admin.from('memberships').select('*').eq('user_id', user.id),
      admin.from('membership_files').select('*'),
      admin.from('announcements').select('*').order('created_at', { ascending: false }),
      admin.from('fee_items').select('*'),
      isStaff
        ? admin.from('payments').select('*')
        : admin.from('payments').select('*').eq('user_id', user.id),
      admin.from('receipts').select('*'),
      isStaff
        ? admin.from('clearances').select('*')
        : admin.from('clearances').select('*').eq('user_id', user.id),
      admin.from('clearance_events').select('*').eq('is_active', true),
      admin.from('event_clearances').select('*'),
      isStaff
        ? admin.from('students').select('student_no, organization_id').limit(5000)
        : Promise.resolve({ data: [] }),
    ]);

    const colleges = (collegesRes.data || []) as CollegeRecord[];
    const users = (usersRes.data || []) as UserRecord[];
    const studentProfiles = (profilesRes.data || []) as StudentProfileRecord[];
    const orgs = (orgsRes.data || []) as OrganizationRecord[];
    const orgOfficers = (officersRes.data || []) as OrgOfficerRecord[];
    const reqs = (reqsRes.data || []) as MembershipRequirementRecord[];
    const rawMemberships = (membershipsRes.data || []) as MembershipRecord[];
    const rawFiles = (filesRes.data || []) as MembershipFileRecord[];
    const rawAnnouncements = (announcementsRes.data || []) as AnnouncementRecord[];
    const rawFeeItems = (feeItemsRes.data || []) as FeeItemRecord[];
    const rawPayments = (paymentsRes.data || []) as PaymentRecord[];
    const rawReceipts = (receiptsRes.data || []) as ReceiptRecord[];
    const rawClearances = (clearancesRes.data || []) as ClearanceRecord[];
    const rawClearanceEvents = (clearanceEventsRes.data ||
      []) as ClearanceEventRecord[];
    const rawEventClearances = (eventClearancesRes.data ||
      []) as EventClearanceRecord[];
    const rawStudentOrgs = (studentsOrgRes.data || []) as Array<{
      student_no: string;
      organization_id: string;
    }>;

    const usersMap = new Map(users.map((u) => [u.id, u]));
    const profilesByUser = new Map(studentProfiles.map((sp) => [sp.user_id, sp]));
    const collegesMap = new Map(colleges.map((c) => [c.id, c]));
    const orgsMap = new Map(orgs.map((o) => [o.id, o]));
    const reqsMap = new Map(reqs.map((r) => [r.id, r]));
    const feeMap = new Map(rawFeeItems.map((f) => [f.id, f]));
    const receiptsByPayment = new Map(rawReceipts.map((r) => [r.payment_id, r]));

    const organizations = orgs.map((org) => ({
      ...org,
      college: collegesMap.get(org.college_id) ?? null,
      officers: orgOfficers
        .filter((oo) => oo.organization_id === org.id)
        .map((oo) => {
          const u = usersMap.get(oo.user_id);
          return {
            id: oo.id,
            userId: oo.user_id,
            fullName: u?.full_name ?? 'Unknown User',
            email: u?.email ?? '',
            role: u?.role ?? 'OFFICER',
          };
        }),
      requirements: reqs.filter((r) => r.organization_id === org.id),
      approvedMembersCount: rawMemberships.filter(
        (m) => m.organization_id === org.id && m.status === 'APPROVED',
      ).length,
    }));

    const memberships = rawMemberships
      .sort((a, b) => b.applied_at.localeCompare(a.applied_at))
      .map((m) => {
        const applicant = usersMap.get(m.user_id);
        const applicantProfile = profilesByUser.get(m.user_id);
        const verifier = m.verified_by ? usersMap.get(m.verified_by) : null;
        const files = rawFiles
          .filter((f) => f.membership_id === m.id)
          .map((f) => ({
            ...f,
            requirementName: reqsMap.get(f.requirement_id)?.name ?? 'Document',
          }));

        return {
          ...m,
          organization: orgsMap.get(m.organization_id) ?? null,
          applicant: applicant
            ? {
                id: applicant.id,
                fullName: applicant.full_name,
                email: applicant.email,
                studentNo: applicantProfile?.student_no ?? null,
              }
            : null,
          verifiedByName: verifier?.full_name ?? null,
          files,
        };
      });

    const announcements = rawAnnouncements.map((a) => ({
      ...a,
      organization: orgsMap.get(a.organization_id) ?? null,
      authorName: usersMap.get(a.author_id)?.full_name ?? 'Council Officer',
    }));

    const studentAllowedOrgIds = new Set<string>();
    for (const org of orgs) {
      if (org.type === 'LSG' || org.type === 'COUNCIL') {
        studentAllowedOrgIds.add(org.id);
      }
    }
    if (user.studentEnrollment?.organizationId) {
      studentAllowedOrgIds.add(user.studentEnrollment.organizationId);
    }
    for (const m of rawMemberships) {
      if (m.user_id === user.id && m.status === 'APPROVED') {
        studentAllowedOrgIds.add(m.organization_id);
      }
    }

    const feeItems = rawFeeItems
      .filter(
        (f) =>
          f.is_active &&
          (isStaff || studentAllowedOrgIds.has(f.organization_id)),
      )
      .map((f) => ({
        ...f,
        organization: orgsMap.get(f.organization_id) ?? null,
        paidCount: isStaff
          ? rawPayments.filter(
              (p) => p.fee_item_id === f.id && p.status === 'PAID',
            ).length
          : undefined,
      }));

    const payments = rawPayments.map((p) => {
      const payer = usersMap.get(p.user_id);
      const payerProfile = profilesByUser.get(p.user_id);
      const feeItem = feeMap.get(p.fee_item_id) ?? null;
      return {
        ...p,
        feeItem: feeItem
          ? {
              ...feeItem,
              organizationName:
                orgsMap.get(feeItem.organization_id)?.name ?? 'CCISLSG',
            }
          : null,
        payer: payer
          ? {
              id: payer.id,
              fullName: payer.full_name,
              email: payer.email,
              studentNo: payerProfile?.student_no ?? null,
            }
          : null,
        receipt: receiptsByPayment.get(p.id) ?? null,
      };
    });

    const myStudentNoLower =
      user.studentProfile?.student_no?.toLowerCase() ?? null;
    const studentOrgByNo = new Map(
      rawStudentOrgs.map((s) => [s.student_no.toLowerCase(), s.organization_id]),
    );

    const clearanceEvents = [...rawClearanceEvents]
      .filter((ev) => isStaff || studentAllowedOrgIds.has(ev.organization_id))
      .sort((a, b) =>
        (b.event_date ?? b.created_at).localeCompare(
          a.event_date ?? a.created_at,
        ),
      )
      .map((ev) => {
        const org = orgsMap.get(ev.organization_id) ?? null;
        const evOverrides = rawEventClearances.filter(
          (ec) => ec.event_id === ev.id,
        );
        const myRecord = evOverrides.find(
          (ec) =>
            ec.user_id === user.id ||
            (myStudentNoLower &&
              ec.student_no?.toLowerCase() === myStudentNoLower),
        );

        const eligibleCount =
          org?.type === 'LSG' || org?.type === 'COUNCIL'
            ? rawStudentOrgs.length
            : rawStudentOrgs.filter(
                (s) => s.organization_id === ev.organization_id,
              ).length;

        const explicitBlocked = evOverrides.filter(
          (ec) => ec.status === 'BLOCKED',
        ).length;
        const explicitCleared = evOverrides.filter(
          (ec) => ec.status === 'CLEARED',
        ).length;

        const blockedCount =
          ev.default_status === 'CLEARED'
            ? explicitBlocked
            : Math.max(0, eligibleCount - explicitCleared);
        const clearedCount =
          ev.default_status === 'CLEARED'
            ? Math.max(0, eligibleCount - explicitBlocked)
            : explicitCleared;

        return {
          ...ev,
          organization: org,
          createdByName:
            usersMap.get(ev.created_by)?.full_name ?? 'Council Officer',
          myStatus: myRecord ? myRecord.status : ev.default_status,
          myRemarks: myRecord?.remarks ?? null,
          myUpdatedAt: myRecord?.updated_at ?? null,
          myUpdatedByName: myRecord
            ? (usersMap.get(myRecord.updated_by)?.full_name ?? 'Council Officer')
            : null,
          eligibleCount: isStaff ? eligibleCount : undefined,
          clearedCount: isStaff ? clearedCount : undefined,
          blockedCount: isStaff ? blockedCount : undefined,
        };
      });

    const activeEventMap = new Map(rawClearanceEvents.map((e) => [e.id, e]));
    const visibleEventClearances = (
      isStaff
        ? rawEventClearances.filter((ec) => activeEventMap.has(ec.event_id))
        : rawEventClearances.filter(
            (ec) =>
              activeEventMap.has(ec.event_id) &&
              (ec.user_id === user.id ||
                (myStudentNoLower &&
                  ec.student_no?.toLowerCase() === myStudentNoLower)),
          )
    )
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((ec) => {
        const student = usersMap.get(ec.user_id);
        const studentProfile = profilesByUser.get(ec.user_id);
        const ev = activeEventMap.get(ec.event_id) ?? null;
        return {
          ...ec,
          eventTitle: ev?.title ?? 'Event',
          semester: ev?.semester ?? '',
          student: student
            ? {
                id: student.id,
                fullName: student.full_name,
                email: student.email,
                studentNo: ec.student_no ?? studentProfile?.student_no ?? null,
              }
            : null,
          updatedByName:
            usersMap.get(ec.updated_by)?.full_name ?? 'Council Officer',
        };
      });

    const getSupabaseStudentEventSummary = (
      targetUserId: string,
      targetStudentNo: string | null,
      semester: string,
    ) => {
      const approvedOrgIds = new Set<string>();
      for (const org of orgs) {
        if (org.type === 'LSG' || org.type === 'COUNCIL') {
          approvedOrgIds.add(org.id);
        }
      }
      if (targetUserId === user.id && user.studentEnrollment?.organizationId) {
        approvedOrgIds.add(user.studentEnrollment.organizationId);
      } else if (targetStudentNo) {
        const orgId = studentOrgByNo.get(targetStudentNo.toLowerCase());
        if (orgId) approvedOrgIds.add(orgId);
      }
      for (const m of rawMemberships) {
        if (m.user_id === targetUserId && m.status === 'APPROVED') {
          approvedOrgIds.add(m.organization_id);
        }
      }

      const applicable = rawClearanceEvents.filter(
        (ev) =>
          approvedOrgIds.has(ev.organization_id) &&
          ev.semester.toLowerCase() === semester.toLowerCase(),
      );
      const blockedEvents: Array<{
        eventId: string;
        title: string;
        remarks: string | null;
      }> = [];
      let clearedEventsCount = 0;

      for (const ev of applicable) {
        const rec = rawEventClearances.find(
          (ec) =>
            ec.event_id === ev.id &&
            (ec.user_id === targetUserId ||
              (targetStudentNo &&
                ec.student_no?.toLowerCase() ===
                  targetStudentNo.toLowerCase())),
        );
        const st = rec ? rec.status : ev.default_status;
        if (st === 'BLOCKED') {
          blockedEvents.push({
            eventId: ev.id,
            title: ev.title,
            remarks: rec?.remarks ?? null,
          });
        } else {
          clearedEventsCount += 1;
        }
      }

      return {
        totalEvents: applicable.length,
        clearedEventsCount,
        blockedEvents,
      };
    };

    const clearances = rawClearances.map((c) => {
      const student = usersMap.get(c.user_id);
      const studentProfile = profilesByUser.get(c.user_id);
      const issuer = usersMap.get(c.issued_by);
      const studentNo = studentProfile?.student_no ?? null;
      const eventSummary = getSupabaseStudentEventSummary(
        c.user_id,
        studentNo,
        c.semester,
      );
      const alignedStatus =
        eventSummary.blockedEvents.length > 0
          ? eventSummary.clearedEventsCount > 0
            ? 'PENDING'
            : 'HOLD'
          : 'CLEARED';
      return {
        ...c,
        status: alignedStatus,
        college: collegesMap.get(c.college_id) ?? null,
        student: student
          ? {
              id: student.id,
              fullName: student.full_name,
              email: student.email,
              studentNo,
            }
          : null,
        issuedByName: issuer?.full_name ?? 'Council Officer',
        eventSummary,
      };
    });

    if (
      !isStaff &&
      clearanceEvents.length > 0 &&
      !clearances.some((c) => c.user_id === user.id)
    ) {
      const targetSemester = clearanceEvents[0].semester;
      const eventSummary = getSupabaseStudentEventSummary(
        user.id,
        user.studentProfile?.student_no ?? null,
        targetSemester,
      );
      clearances.unshift({
        id: `virtual-${user.id}`,
        user_id: user.id,
        college_id:
          user.college?.id ||
          colleges[0]?.id ||
          '11111111-1111-4111-8111-111111111111',
        semester: targetSemester,
        status: eventSummary.blockedEvents.length > 0 ? 'HOLD' : 'CLEARED',
        issued_by: clearanceEvents[0].created_by,
        issued_at: clearanceEvents[0].created_at,
        college: user.college || colleges[0] || null,
        student: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          studentNo: user.studentProfile?.student_no ?? null,
        },
        issuedByName: clearanceEvents[0].createdByName,
        eventSummary,
      });
    }

    const directoryUsers = isStaff
      ? users.map((u) => ({
          id: u.id,
          fullName: u.full_name,
          email: u.email,
          username: u.username,
          role: u.role,
          studentNo: profilesByUser.get(u.id)?.student_no ?? null,
        }))
      : [];

    return {
      colleges,
      organizations,
      memberships,
      announcements,
      feeItems,
      payments,
      clearances,
      clearanceEvents,
      eventClearances: visibleEventClearances,
      directoryUsers,
    };
  }

  async createOrganization(
    user: AuthenticatedUser,
    dto: CreateOrganizationDto,
  ) {
    this.assertStaff(user);
    const collegeId =
      dto.collegeId ||
      user.college?.id ||
      this.demoStore.colleges[0]?.id;

    if (!collegeId) {
      throw new BadRequestException('A valid college_id is required.');
    }

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('organizations')
        .insert({
          college_id: collegeId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          logo_url: dto.logoUrl?.trim() || null,
          type: dto.type,
          is_active: true,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const record: OrganizationRecord = {
      id: this.demoStore.nextId(),
      college_id: collegeId,
      name: dto.name.trim(),
      description: dto.description?.trim() || null,
      logo_url: dto.logoUrl?.trim() || null,
      type: dto.type,
      is_active: true,
    };
    this.demoStore.organizations.push(record);
    this.demoStore.persist();
    return record;
  }

  async assignOfficer(
    user: AuthenticatedUser,
    organizationId: string,
    dto: AssignOfficerDto,
  ) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('org_officers')
        .insert({
          user_id: dto.userId,
          organization_id: organizationId,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const exists = this.demoStore.orgOfficers.some(
      (oo) =>
        oo.organization_id === organizationId && oo.user_id === dto.userId,
    );
    if (exists) {
      throw new BadRequestException(
        'User is already assigned as an officer of this organization.',
      );
    }

    const record: OrgOfficerRecord = {
      id: this.demoStore.nextId(),
      user_id: dto.userId,
      organization_id: organizationId,
    };
    this.demoStore.orgOfficers.push(record);
    this.demoStore.persist();
    return record;
  }

  async addRequirement(
    user: AuthenticatedUser,
    organizationId: string,
    dto: CreateRequirementDto,
  ) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('membership_requirements')
        .insert({
          organization_id: organizationId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const record: MembershipRequirementRecord = {
      id: this.demoStore.nextId(),
      organization_id: organizationId,
      name: dto.name.trim(),
      description: dto.description?.trim() || null,
    };
    this.demoStore.membershipRequirements.push(record);
    this.demoStore.persist();
    return record;
  }

  async applyMembership(user: AuthenticatedUser, dto: ApplyMembershipDto) {
    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data: existing } = await admin
        .from('memberships')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('organization_id', dto.organizationId)
        .in('status', ['PENDING', 'APPROVED'])
        .maybeSingle();

      if (existing) {
        throw new BadRequestException(
          `You already have a ${existing.status.toLowerCase()} membership for this organization.`,
        );
      }

      const { data: created, error } = await admin
        .from('memberships')
        .insert({
          user_id: user.id,
          organization_id: dto.organizationId,
          status: 'PENDING',
          remarks: dto.remarks?.trim() || null,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);

      if (dto.files?.length) {
        await admin.from('membership_files').insert(
          dto.files.map((f) => ({
            membership_id: created.id,
            requirement_id: f.requirementId,
            file_url: f.fileUrl.trim(),
            file_key: f.fileKey.trim(),
          })),
        );
      }

      return created;
    }

    const existing = this.demoStore.memberships.find(
      (m) =>
        m.user_id === user.id &&
        m.organization_id === dto.organizationId &&
        (m.status === 'PENDING' || m.status === 'APPROVED'),
    );
    if (existing) {
      throw new BadRequestException(
        `You already have a ${existing.status.toLowerCase()} membership for this organization.`,
      );
    }

    const membership: MembershipRecord = {
      id: this.demoStore.nextId(),
      user_id: user.id,
      organization_id: dto.organizationId,
      status: 'PENDING',
      remarks: dto.remarks?.trim() || null,
      verified_by: null,
      applied_at: new Date().toISOString(),
    };
    this.demoStore.memberships.unshift(membership);

    if (dto.files?.length) {
      for (const f of dto.files) {
        this.demoStore.membershipFiles.push({
          id: this.demoStore.nextId(),
          membership_id: membership.id,
          requirement_id: f.requirementId,
          file_url: f.fileUrl.trim(),
          file_key: f.fileKey.trim(),
        });
      }
    }

    this.demoStore.persist();
    return membership;
  }

  async updateMembershipStatus(
    user: AuthenticatedUser,
    membershipId: string,
    dto: UpdateMembershipStatusDto,
  ) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('memberships')
        .update({
          status: dto.status,
          remarks: dto.remarks?.trim() || null,
          verified_by: user.id,
        })
        .eq('id', membershipId)
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const target = this.demoStore.memberships.find(
      (m) => m.id === membershipId,
    );
    if (!target) {
      throw new NotFoundException('Membership application not found.');
    }

    target.status = dto.status;
    target.remarks = dto.remarks?.trim() || target.remarks;
    target.verified_by = user.id;
    this.demoStore.persist();
    return target;
  }

  async createAnnouncement(
    user: AuthenticatedUser,
    dto: CreateAnnouncementDto,
  ) {
    this.assertStaff(user);
    const now = new Date().toISOString();

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('announcements')
        .insert({
          organization_id: dto.organizationId,
          author_id: user.id,
          title: dto.title.trim(),
          body: dto.body.trim(),
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const announcement: AnnouncementRecord = {
      id: this.demoStore.nextId(),
      organization_id: dto.organizationId,
      author_id: user.id,
      title: dto.title.trim(),
      body: dto.body.trim(),
      created_at: now,
      updated_at: now,
    };
    this.demoStore.announcements.unshift(announcement);
    this.demoStore.persist();
    return announcement;
  }

  async deleteAnnouncement(user: AuthenticatedUser, id: string) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { error } = await admin.from('announcements').delete().eq('id', id);
      if (error) throw new BadRequestException(error.message);
      return { deleted: true };
    }

    const idx = this.demoStore.announcements.findIndex((a) => a.id === id);
    if (idx === -1) throw new NotFoundException('Announcement not found.');
    this.demoStore.announcements.splice(idx, 1);
    this.demoStore.persist();
    return { deleted: true };
  }

  async createFeeItem(user: AuthenticatedUser, dto: CreateFeeItemDto) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('fee_items')
        .insert({
          organization_id: dto.organizationId,
          name: dto.name.trim(),
          amount_centavos: dto.amountCentavos,
          semester: dto.semester.trim(),
          school_year: dto.schoolYear.trim(),
          is_active: true,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }

    const record: FeeItemRecord = {
      id: this.demoStore.nextId(),
      organization_id: dto.organizationId,
      name: dto.name.trim(),
      amount_centavos: dto.amountCentavos,
      semester: dto.semester.trim(),
      school_year: dto.schoolYear.trim(),
      is_active: true,
    };
    this.demoStore.feeItems.unshift(record);
    this.demoStore.persist();
    return record;
  }

  async deleteFeeItem(user: AuthenticatedUser, id: string) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { error } = await admin
        .from('fee_items')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw new BadRequestException(error.message);
      return { deleted: true };
    }

    const target = this.demoStore.feeItems.find((f) => f.id === id);
    if (!target) throw new NotFoundException('Fee item not found.');
    target.is_active = false;
    this.demoStore.persist();
    return { deleted: true };
  }

  async checkoutPayment(user: AuthenticatedUser, dto: CheckoutPaymentDto) {
    const methodTag =
      (dto.paymentMethod || 'xendit')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 10) || 'xendit';
    const invoiceRef = `xnd_inv_${methodTag}_${randomBytes(4).toString('hex')}`;
    const paymentRef = `xnd_pay_${methodTag}_${randomBytes(5).toString('hex')}`;
    const receiptNo = `OR-CCIS-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;
    const now = new Date().toISOString();
    const xenditSecretKey = process.env.XENDIT_SECRET_KEY
      ?.trim()
      .replace(/^["']|["']$/g, '');
    if (xenditSecretKey?.startsWith('xnd_public_')) {
      throw new BadRequestException(
        'XENDIT_SECRET_KEY is set to a Xendit public key (xnd_public_...). Replace it with a Secret Key (xnd_development_... or xnd_production_...) in backend/.env.',
      );
    }
    const frontendUrl =
      process.env.FRONTEND_URL?.trim() || 'http://localhost:3000';

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data: feeItem } = await admin
        .from('fee_items')
        .select('*')
        .eq('id', dto.feeItemId)
        .maybeSingle();
      if (!feeItem) throw new NotFoundException('Fee item not found.');

      const { data: alreadyPaid } = await admin
        .from('payments')
        .select('id')
        .eq('user_id', user.id)
        .eq('fee_item_id', dto.feeItemId)
        .eq('status', 'PAID')
        .maybeSingle();
      if (alreadyPaid) {
        throw new BadRequestException('This fee item is already settled.');
      }

      if (xenditSecretKey) {
        const { data: pendingPayment, error: pendingErr } = await admin
          .from('payments')
          .insert({
            user_id: user.id,
            fee_item_id: dto.feeItemId,
            amount_centavos: feeItem.amount_centavos,
            status: 'PENDING',
            xendit_invoice_id: null,
            xendit_payment_id: null,
            xendit_invoice_url: null,
            paid_at: null,
          })
          .select('*')
          .single();
        if (pendingErr) throw new BadRequestException(pendingErr.message);

        const authHeader = `Basic ${Buffer.from(`${xenditSecretKey}:`).toString('base64')}`;
        const xenditRes = await fetch('https://api.xendit.co/v2/invoices', {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            external_id: pendingPayment.id,
            amount: feeItem.amount_centavos / 100,
            currency: 'PHP',
            payer_email: user.email,
            description: `${feeItem.title || 'CCISLSG Fee'} (${feeItem.semester || ''} ${feeItem.school_year || ''})`.trim(),
            success_redirect_url: `${frontendUrl}/dashboard?tab=finance&payment=success`,
            failure_redirect_url: `${frontendUrl}/dashboard?tab=finance&payment=failed`,
          }),
        });

        const xenditData = (await xenditRes.json()) as {
          id?: string;
          invoice_url?: string;
          message?: string;
        };

        if (!xenditRes.ok || !xenditData.id || !xenditData.invoice_url) {
          await admin.from('payments').delete().eq('id', pendingPayment.id);
          throw new BadRequestException(
            xenditData.message || 'Failed to create Xendit invoice.',
          );
        }

        const { data: updatedPayment, error: updateErr } = await admin
          .from('payments')
          .update({
            xendit_invoice_id: xenditData.id,
            xendit_invoice_url: xenditData.invoice_url,
          })
          .eq('id', pendingPayment.id)
          .select('*')
          .single();
        if (updateErr) throw new BadRequestException(updateErr.message);

        return {
          payment: updatedPayment,
          invoiceUrl: xenditData.invoice_url,
        };
      }

      const { data: payment, error: payErr } = await admin
        .from('payments')
        .insert({
          user_id: user.id,
          fee_item_id: dto.feeItemId,
          amount_centavos: feeItem.amount_centavos,
          status: 'PAID',
          xendit_invoice_id: invoiceRef,
          xendit_payment_id: paymentRef,
          xendit_invoice_url: null,
          paid_at: now,
        })
        .select('*')
        .single();
      if (payErr) throw new BadRequestException(payErr.message);

      const { data: receipt, error: recErr } = await admin
        .from('receipts')
        .insert({
          payment_id: payment.id,
          receipt_no: receiptNo,
          receipt_url: `/dashboard?tab=finance&receipt=${receiptNo}`,
        })
        .select('*')
        .single();
      if (recErr) throw new BadRequestException(recErr.message);

      return { payment, receipt };
    }

    const feeItem = this.demoStore.feeItems.find(
      (f) => f.id === dto.feeItemId,
    );
    if (!feeItem) throw new NotFoundException('Fee item not found.');

    const existingPaid = this.demoStore.payments.find(
      (p) =>
        p.user_id === user.id &&
        p.fee_item_id === dto.feeItemId &&
        p.status === 'PAID',
    );
    if (existingPaid) {
      throw new BadRequestException('This fee item is already settled.');
    }

    const payment: PaymentRecord = {
      id: this.demoStore.nextId(),
      user_id: user.id,
      fee_item_id: feeItem.id,
      amount_centavos: feeItem.amount_centavos,
      status: 'PAID',
      xendit_invoice_id: invoiceRef,
      xendit_payment_id: paymentRef,
      xendit_invoice_url: null,
      paid_at: now,
    };
    this.demoStore.payments.unshift(payment);

    const receipt: ReceiptRecord = {
      id: this.demoStore.nextId(),
      payment_id: payment.id,
      receipt_no: receiptNo,
      receipt_url: `/dashboard?tab=finance&receipt=${receiptNo}`,
    };
    this.demoStore.receipts.push(receipt);
    this.demoStore.persist();

    return { payment, receipt };
  }

  async handleXenditWebhook(
    callbackToken: string | undefined,
    payload: Record<string, unknown>,
  ) {
    const expectedToken = process.env.XENDIT_WEBHOOK_TOKEN
      ?.trim()
      .replace(/^["']|["']$/g, '');
    if (expectedToken && callbackToken !== expectedToken) {
      throw new ForbiddenException('Invalid Xendit webhook callback token.');
    }

    const externalId =
      typeof payload.external_id === 'string' ? payload.external_id : null;
    const invoiceId = typeof payload.id === 'string' ? payload.id : null;
    const status =
      typeof payload.status === 'string' ? payload.status.toUpperCase() : '';
    const paymentId =
      typeof payload.payment_id === 'string'
        ? payload.payment_id
        : invoiceId || `xnd_pay_${randomBytes(5).toString('hex')}`;

    if (!externalId || (status !== 'PAID' && status !== 'SETTLED')) {
      return { received: true, ignored: true };
    }

    if (!this.supabaseService.isConfigured()) {
      return { received: true, demo: true };
    }

    const admin = this.supabaseService.getAdminClient();
    const { data: existing } = await admin
      .from('payments')
      .select('*')
      .eq('id', externalId)
      .maybeSingle();

    if (!existing) {
      throw new NotFoundException('Payment record not found.');
    }

    if (existing.status === 'PAID') {
      return { received: true, alreadyPaid: true };
    }

    const now = new Date().toISOString();
    const { error: updateErr } = await admin
      .from('payments')
      .update({
        status: 'PAID',
        xendit_invoice_id: invoiceId || existing.xendit_invoice_id,
        xendit_payment_id: paymentId,
        paid_at: now,
      })
      .eq('id', existing.id);

    if (updateErr) {
      throw new BadRequestException(updateErr.message);
    }

    const receiptNo = `OR-CCIS-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;
    await admin.from('receipts').upsert(
      {
        payment_id: existing.id,
        receipt_no: receiptNo,
        receipt_url: `/dashboard?tab=finance&receipt=${receiptNo}`,
      },
      { onConflict: 'payment_id' },
    );

    return { received: true, paid: true, receiptNo };
  }

  async createClearanceEvent(
    user: AuthenticatedUser,
    dto: CreateClearanceEventDto,
  ) {
    this.assertStaff(user);
    const collegeId = user.college?.id || this.demoStore.colleges[0]?.id;
    if (!collegeId) {
      throw new BadRequestException('A valid college_id is required.');
    }

    const defaultStatus: EventClearanceStatus = dto.defaultStatus || 'CLEARED';
    const now = new Date().toISOString();

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('clearance_events')
        .insert({
          college_id: collegeId,
          organization_id: dto.organizationId,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          event_date: dto.eventDate?.trim() || null,
          semester: dto.semester.trim(),
          default_status: defaultStatus,
          is_active: true,
          created_by: user.id,
          created_at: now,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);

      if (defaultStatus === 'BLOCKED') {
        const { data: existingClearances } = await admin
          .from('clearances')
          .select('user_id')
          .ilike('semester', dto.semester.trim());
        for (const row of (existingClearances || []) as Array<{
          user_id: string;
        }>) {
          const { data: sp } = await admin
            .from('student_profiles')
            .select('student_no')
            .eq('user_id', row.user_id)
            .maybeSingle();
          await this.syncSupabaseSemesterClearance(
            user.id,
            row.user_id,
            (sp?.student_no as string | null) ?? null,
            collegeId,
            dto.semester.trim(),
          );
        }
      }

      this.notifyRealtime('clearances');
      return data;
    }

    const org = this.demoStore.organizations.find(
      (o) => o.id === dto.organizationId,
    );
    if (!org) {
      throw new NotFoundException('Selected organization not found.');
    }

    const record: ClearanceEventRecord = {
      id: this.demoStore.nextId(),
      college_id: org.college_id || collegeId,
      organization_id: dto.organizationId,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      event_date: dto.eventDate?.trim() || null,
      semester: dto.semester.trim(),
      default_status: defaultStatus,
      is_active: true,
      created_by: user.id,
      created_at: now,
    };
    this.demoStore.clearanceEvents.unshift(record);

    for (const c of [...this.demoStore.clearances]) {
      if (c.semester.toLowerCase() === record.semester.toLowerCase()) {
        const sp = this.demoStore.studentProfiles.find(
          (p) => p.user_id === c.user_id,
        );
        this.syncDemoSemesterClearance(
          user.id,
          c.user_id,
          sp?.student_no ?? null,
          c.college_id,
          c.semester,
        );
      }
    }

    this.demoStore.persist();
    this.notifyRealtime('clearances');
    return record;
  }

  async deleteClearanceEvent(user: AuthenticatedUser, id: string) {
    this.assertStaff(user);

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data: ev } = await admin
        .from('clearance_events')
        .select('id, semester, college_id')
        .eq('id', id)
        .maybeSingle();
      if (!ev) throw new NotFoundException('Clearance event not found.');

      const { data: affected } = await admin
        .from('event_clearances')
        .select('user_id, student_no')
        .eq('event_id', id);

      const { error } = await admin
        .from('clearance_events')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw new BadRequestException(error.message);

      for (const row of (affected || []) as Array<{
        user_id: string;
        student_no: string | null;
      }>) {
        await this.syncSupabaseSemesterClearance(
          user.id,
          row.user_id,
          row.student_no,
          ev.college_id as string,
          ev.semester as string,
        );
      }

      this.notifyRealtime('clearances');
      return { deleted: true };
    }

    const target = this.demoStore.clearanceEvents.find((e) => e.id === id);
    if (!target) throw new NotFoundException('Clearance event not found.');
    target.is_active = false;

    for (const c of [...this.demoStore.clearances]) {
      if (c.semester.toLowerCase() === target.semester.toLowerCase()) {
        const sp = this.demoStore.studentProfiles.find(
          (p) => p.user_id === c.user_id,
        );
        this.syncDemoSemesterClearance(
          user.id,
          c.user_id,
          sp?.student_no ?? null,
          c.college_id,
          c.semester,
        );
      }
    }

    this.demoStore.persist();
    this.notifyRealtime('clearances');
    return { deleted: true };
  }

  async listEventClearanceRoster(
    user: AuthenticatedUser,
    eventId: string,
    params: {
      program?: string;
      year?: string;
      status?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    this.assertStaff(user);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(10, params.limit || 25));
    const programFilter =
      params.program && params.program !== 'ALL'
        ? params.program.toUpperCase()
        : null;
    const yearFilter =
      params.year && params.year !== 'ALL' ? params.year : null;
    const statusFilter =
      params.status && params.status !== 'ALL'
        ? (params.status.toUpperCase() as EventClearanceStatus)
        : null;
    const search = params.search?.trim().toLowerCase() || '';

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data: evRow } = await admin
        .from('clearance_events')
        .select('*')
        .eq('id', eventId)
        .maybeSingle();
      if (!evRow) throw new NotFoundException('Clearance event not found.');
      const event = evRow as ClearanceEventRecord;

      const [orgsRes, overridesRes, usersRes, profilesRes, studentsRes] =
        await Promise.all([
          admin.from('organizations').select('id, name, type'),
          admin.from('event_clearances').select('*').eq('event_id', eventId),
          admin.from('officers_table').select('id, full_name'),
          admin.from('student_profiles').select('user_id, student_no'),
          admin
            .from('students')
            .select(
              'id, student_no, full_name, program, year_level, organization_id, user_id, is_active',
            )
            .order('full_name', { ascending: true })
            .limit(5000),
        ]);

      const orgs = (orgsRes.data || []) as Array<{
        id: string;
        name: string;
        type: string;
      }>;
      const orgMap = new Map(orgs.map((o) => [o.id, o]));
      const eventOrg = orgMap.get(event.organization_id);
      const isCollegeWide =
        eventOrg?.type === 'LSG' || eventOrg?.type === 'COUNCIL';

      const usersNameMap = new Map(
        ((usersRes.data || []) as Array<{ id: string; full_name: string }>).map(
          (u) => [u.id, u.full_name],
        ),
      );
      const userIdByStudentNo = new Map(
        (
          (profilesRes.data || []) as Array<{
            user_id: string;
            student_no: string | null;
          }>
        )
          .filter((p) => Boolean(p.student_no))
          .map((p) => [p.student_no!.toLowerCase(), p.user_id]),
      );

      const overrides = (overridesRes.data || []) as EventClearanceRecord[];
      const overrideByNo = new Map<string, EventClearanceRecord>();
      const overrideByUser = new Map<string, EventClearanceRecord>();
      for (const ov of overrides) {
        if (ov.student_no) overrideByNo.set(ov.student_no.toLowerCase(), ov);
        if (ov.user_id) overrideByUser.set(ov.user_id, ov);
      }

      const eligibleStudents = (
        (studentsRes.data || []) as StudentMasterRecord[]
      ).filter(
        (s) => isCollegeWide || s.organization_id === event.organization_id,
      );

      let clearedCount = 0;
      let blockedCount = 0;

      const enriched = eligibleStudents.map((s) => {
        const resolvedUserId =
          s.user_id || userIdByStudentNo.get(s.student_no.toLowerCase()) || null;
        const ov =
          overrideByNo.get(s.student_no.toLowerCase()) ||
          (resolvedUserId ? overrideByUser.get(resolvedUserId) : undefined);
        const effectiveStatus: EventClearanceStatus = ov
          ? ov.status
          : event.default_status;
        if (effectiveStatus === 'CLEARED') clearedCount += 1;
        else blockedCount += 1;

        return {
          studentId: s.id,
          userId: resolvedUserId,
          studentNo: s.student_no,
          fullName: s.full_name,
          program: s.program,
          yearLevel: s.year_level,
          organizationName: orgMap.get(s.organization_id)?.name ?? s.program,
          status: effectiveStatus,
          remarks: ov?.remarks ?? null,
          updatedAt: ov?.updated_at ?? null,
          updatedByName: ov
            ? (usersNameMap.get(ov.updated_by) ?? 'Council Officer')
            : null,
          hasExplicitRecord: Boolean(ov),
        };
      });

      const filtered = enriched.filter((row) => {
        if (programFilter && row.program !== programFilter) return false;
        if (yearFilter && row.yearLevel !== yearFilter) return false;
        if (statusFilter && row.status !== statusFilter) return false;
        if (
          search &&
          !row.studentNo.toLowerCase().includes(search) &&
          !row.fullName.toLowerCase().includes(search)
        ) {
          return false;
        }
        return true;
      });

      const totalFiltered = filtered.length;
      const start = (page - 1) * limit;

      return {
        event,
        counts: {
          totalEligible: eligibleStudents.length,
          clearedCount,
          blockedCount,
        },
        items: filtered.slice(start, start + limit),
        totalFiltered,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
      };
    }

    const event = this.demoStore.clearanceEvents.find(
      (e) => e.id === eventId && e.is_active,
    );
    if (!event) throw new NotFoundException('Clearance event not found.');

    const orgMap = new Map(
      this.demoStore.organizations.map((o) => [o.id, o]),
    );
    const eventOrg = orgMap.get(event.organization_id);
    const isCollegeWide =
      eventOrg?.type === 'LSG' || eventOrg?.type === 'COUNCIL';

    const usersNameMap = new Map(
      this.demoStore.users.map((u) => [u.id, u.full_name]),
    );
    const userIdByStudentNo = new Map(
      this.demoStore.studentProfiles
        .filter((sp) => Boolean(sp.student_no))
        .map((sp) => [sp.student_no!.toLowerCase(), sp.user_id]),
    );

    const overrides = this.demoStore.eventClearances.filter(
      (ec) => ec.event_id === eventId,
    );
    const overrideByNo = new Map<string, EventClearanceRecord>();
    const overrideByUser = new Map<string, EventClearanceRecord>();
    for (const ov of overrides) {
      if (ov.student_no) overrideByNo.set(ov.student_no.toLowerCase(), ov);
      if (ov.user_id) overrideByUser.set(ov.user_id, ov);
    }

    const eligibleStudents = this.demoStore.students.filter(
      (s) => isCollegeWide || s.organization_id === event.organization_id,
    );

    let clearedCount = 0;
    let blockedCount = 0;

    const enriched = eligibleStudents.map((s) => {
      const resolvedUserId =
        userIdByStudentNo.get(s.student_no.toLowerCase()) || null;
      const ov =
        overrideByNo.get(s.student_no.toLowerCase()) ||
        (resolvedUserId ? overrideByUser.get(resolvedUserId) : undefined);
      const effectiveStatus: EventClearanceStatus = ov
        ? ov.status
        : event.default_status;
      if (effectiveStatus === 'CLEARED') clearedCount += 1;
      else blockedCount += 1;

      return {
        studentId: s.id,
        userId: resolvedUserId,
        studentNo: s.student_no,
        fullName: s.full_name,
        program: s.program,
        yearLevel: s.year_level,
        organizationName: orgMap.get(s.organization_id)?.name ?? s.program,
        status: effectiveStatus,
        remarks: ov?.remarks ?? null,
        updatedAt: ov?.updated_at ?? null,
        updatedByName: ov
          ? (usersNameMap.get(ov.updated_by) ?? 'Council Officer')
          : null,
        hasExplicitRecord: Boolean(ov),
      };
    });

    const filtered = enriched.filter((row) => {
      if (programFilter && row.program !== programFilter) return false;
      if (yearFilter && row.yearLevel !== yearFilter) return false;
      if (statusFilter && row.status !== statusFilter) return false;
      if (
        search &&
        !row.studentNo.toLowerCase().includes(search) &&
        !row.fullName.toLowerCase().includes(search)
      ) {
        return false;
      }
      return true;
    });

    const totalFiltered = filtered.length;
    const start = (page - 1) * limit;

    return {
      event,
      counts: {
        totalEligible: eligibleStudents.length,
        clearedCount,
        blockedCount,
      },
      items: filtered.slice(start, start + limit),
      totalFiltered,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
    };
  }

  async setStudentEventClearance(
    user: AuthenticatedUser,
    eventId: string,
    dto: SetEventClearanceDto,
  ) {
    this.assertStaff(user);
    if (!dto.userId?.trim() && !dto.studentNo?.trim()) {
      throw new BadRequestException(
        'Either userId or studentNo must be provided.',
      );
    }

    const now = new Date().toISOString();
    const cleanRemarks = dto.remarks?.trim() || null;

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data: evRow } = await admin
        .from('clearance_events')
        .select('*')
        .eq('id', eventId)
        .eq('is_active', true)
        .maybeSingle();
      if (!evRow) throw new NotFoundException('Clearance event not found.');
      const event = evRow as ClearanceEventRecord;

      const resolved = await this.resolveOrProvisionSupabaseStudent({
        userId: dto.userId,
        studentNo: dto.studentNo,
        collegeId: event.college_id,
      });

      const { data: existing } = await admin
        .from('event_clearances')
        .select('id')
        .eq('event_id', eventId)
        .eq('user_id', resolved.userId)
        .maybeSingle();

      let savedRecord: EventClearanceRecord;
      if (existing) {
        const { data, error } = await admin
          .from('event_clearances')
          .update({
            student_no: resolved.studentNo,
            status: dto.status,
            remarks: cleanRemarks,
            updated_by: user.id,
            updated_at: now,
          })
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw new BadRequestException(error.message);
        savedRecord = data as EventClearanceRecord;
      } else {
        const { data, error } = await admin
          .from('event_clearances')
          .insert({
            event_id: eventId,
            user_id: resolved.userId,
            student_no: resolved.studentNo,
            status: dto.status,
            remarks: cleanRemarks,
            updated_by: user.id,
            updated_at: now,
          })
          .select('*')
          .single();
        if (error) throw new BadRequestException(error.message);
        savedRecord = data as EventClearanceRecord;
      }

      await this.syncSupabaseSemesterClearance(
        user.id,
        resolved.userId,
        resolved.studentNo,
        event.college_id,
        event.semester,
      );

      this.notifyRealtime('clearances');
      return savedRecord;
    }

    const event = this.demoStore.clearanceEvents.find(
      (e) => e.id === eventId && e.is_active,
    );
    if (!event) throw new NotFoundException('Clearance event not found.');

    const resolved = this.resolveOrProvisionDemoStudent({
      userId: dto.userId,
      studentNo: dto.studentNo,
    });

    const existing = this.demoStore.eventClearances.find(
      (ec) =>
        ec.event_id === eventId &&
        (ec.user_id === resolved.userId ||
          (resolved.studentNo &&
            ec.student_no?.toLowerCase() === resolved.studentNo.toLowerCase())),
    );

    let savedRecord: EventClearanceRecord;
    if (existing) {
      existing.user_id = resolved.userId;
      existing.student_no = resolved.studentNo;
      existing.status = dto.status;
      existing.remarks = cleanRemarks;
      existing.updated_by = user.id;
      existing.updated_at = now;
      savedRecord = existing;
    } else {
      savedRecord = {
        id: this.demoStore.nextId(),
        event_id: eventId,
        user_id: resolved.userId,
        student_no: resolved.studentNo,
        status: dto.status,
        remarks: cleanRemarks,
        updated_by: user.id,
        updated_at: now,
      };
      this.demoStore.eventClearances.unshift(savedRecord);
    }

    this.syncDemoSemesterClearance(
      user.id,
      resolved.userId,
      resolved.studentNo,
      event.college_id,
      event.semester,
    );
    this.demoStore.persist();
    this.notifyRealtime('clearances');
    return savedRecord;
  }

  private resolveOrProvisionDemoStudent(input: {
    userId?: string;
    studentNo?: string;
  }): { userId: string; studentNo: string | null } {
    if (input.studentNo?.trim()) {
      const provisioned = this.demoStore.ensureUserForStudent(
        input.studentNo.trim(),
      );
      if (provisioned) {
        const sp = this.demoStore.studentProfiles.find(
          (p) => p.user_id === provisioned.id,
        );
        return {
          userId: provisioned.id,
          studentNo: sp?.student_no ?? input.studentNo.trim(),
        };
      }
    }

    if (input.userId?.trim()) {
      const directUser = this.demoStore.users.find(
        (u) => u.id === input.userId!.trim(),
      );
      if (directUser) {
        const sp = this.demoStore.studentProfiles.find(
          (p) => p.user_id === directUser.id,
        );
        return { userId: directUser.id, studentNo: sp?.student_no ?? null };
      }

      const masterById = this.demoStore.students.find(
        (s) => s.id === input.userId!.trim(),
      );
      if (masterById) {
        const provisioned = this.demoStore.ensureUserForStudent(
          masterById.student_no,
        );
        if (provisioned) {
          return {
            userId: provisioned.id,
            studentNo: masterById.student_no,
          };
        }
      }
    }

    throw new NotFoundException(
      'Student not found in CCIS directory or enrollment roster.',
    );
  }

  private async resolveOrProvisionSupabaseStudent(input: {
    userId?: string;
    studentNo?: string;
    collegeId: string;
  }): Promise<{ userId: string; studentNo: string | null }> {
    const admin = this.supabaseService.getAdminClient();

    if (input.userId?.trim()) {
      const { data: u } = await admin
        .from('officers_table')
        .select('id')
        .eq('id', input.userId.trim())
        .maybeSingle();
      if (u?.id) {
        const { data: sp } = await admin
          .from('student_profiles')
          .select('student_no')
          .eq('user_id', u.id)
          .maybeSingle();
        return {
          userId: u.id as string,
          studentNo: (sp?.student_no as string | null) ?? input.studentNo?.trim() ?? null,
        };
      }
    }

    const searchNo = input.studentNo?.trim();
    const { data: masterRow } = searchNo
      ? await admin
          .from('students')
          .select('*')
          .ilike('student_no', searchNo)
          .maybeSingle()
      : input.userId?.trim()
        ? await admin
            .from('students')
            .select('*')
            .eq('id', input.userId.trim())
            .maybeSingle()
        : { data: null };

    if (masterRow) {
      const master = masterRow as StudentMasterRecord;
      if (master.user_id) {
        return { userId: master.user_id, studentNo: master.student_no };
      }

      const { data: existingSp } = await admin
        .from('student_profiles')
        .select('user_id')
        .ilike('student_no', master.student_no)
        .maybeSingle();
      if (existingSp?.user_id) {
        return {
          userId: existingSp.user_id as string,
          studentNo: master.student_no,
        };
      }

      const email = `${master.student_no.toLowerCase()}@carsu.edu.ph`;
      const { data: byEmail } = await admin
        .from('officers_table')
        .select('id')
        .ilike('email', email)
        .maybeSingle();

      let targetUserId = byEmail?.id as string | undefined;
      if (!targetUserId) {
        const { data: created, error } = await admin
          .from('officers_table')
          .insert({
            email,
            full_name: master.full_name,
            role: 'STUDENT',
            college_id: master.college_id || input.collegeId,
            is_active: true,
            password_hash: null,
          })
          .select('id')
          .single();
        if (error || !created) {
          throw new BadRequestException(
            error?.message || 'Unable to provision student record.',
          );
        }
        targetUserId = created.id as string;
      }

      await admin.from('student_profiles').upsert(
        {
          user_id: targetUserId,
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
        .update({ user_id: targetUserId })
        .eq('id', master.id);

      return { userId: targetUserId, studentNo: master.student_no };
    }

    throw new NotFoundException(
      'Student not found in CCIS directory or enrollment roster.',
    );
  }

  private getDemoBlockingEventsForStudent(
    targetUserId: string,
    targetStudentNo: string | null,
    semester: string,
  ): ClearanceEventRecord[] {
    const master = targetStudentNo
      ? this.demoStore.findStudentMasterByNo(targetStudentNo)
      : null;
    const allowedOrgIds = new Set<string>();
    for (const org of this.demoStore.organizations) {
      if (org.type === 'LSG' || org.type === 'COUNCIL') {
        allowedOrgIds.add(org.id);
      }
    }
    if (master?.organization_id) allowedOrgIds.add(master.organization_id);
    for (const m of this.demoStore.memberships) {
      if (m.user_id === targetUserId && m.status === 'APPROVED') {
        allowedOrgIds.add(m.organization_id);
      }
    }

    return this.demoStore.clearanceEvents.filter((ev) => {
      if (
        !ev.is_active ||
        !allowedOrgIds.has(ev.organization_id) ||
        ev.semester.toLowerCase() !== semester.trim().toLowerCase()
      ) {
        return false;
      }
      const ov = this.demoStore.eventClearances.find(
        (ec) =>
          ec.event_id === ev.id &&
          (ec.user_id === targetUserId ||
            (targetStudentNo &&
              ec.student_no?.toLowerCase() === targetStudentNo.toLowerCase())),
      );
      const effective = ov ? ov.status : ev.default_status;
      return effective === 'BLOCKED';
    });
  }

  private syncDemoSemesterClearance(
    issuerUserId: string,
    targetUserId: string,
    targetStudentNo: string | null,
    collegeId: string,
    semester: string,
  ): void {
    const blocking = this.getDemoBlockingEventsForStudent(
      targetUserId,
      targetStudentNo,
      semester,
    );
    const nextStatus = blocking.length > 0 ? 'HOLD' : 'CLEARED';
    const now = new Date().toISOString();

    const existing = this.demoStore.clearances.find(
      (c) =>
        c.user_id === targetUserId &&
        c.college_id === collegeId &&
        c.semester.toLowerCase() === semester.trim().toLowerCase(),
    );

    if (existing) {
      existing.status = nextStatus;
      existing.issued_by = issuerUserId;
      existing.issued_at = now;
    } else {
      this.demoStore.clearances.unshift({
        id: this.demoStore.nextId(),
        user_id: targetUserId,
        college_id: collegeId,
        semester: semester.trim(),
        status: nextStatus,
        issued_by: issuerUserId,
        issued_at: now,
      });
    }
  }

  private async syncSupabaseSemesterClearance(
    issuerUserId: string,
    targetUserId: string,
    targetStudentNo: string | null,
    collegeId: string,
    semester: string,
  ): Promise<void> {
    const admin = this.supabaseService.getAdminClient();
    const [orgsRes, eventsRes, overridesRes, memsRes, masterRes] =
      await Promise.all([
        admin.from('organizations').select('id, type'),
        admin
          .from('clearance_events')
          .select('*')
          .eq('is_active', true)
          .ilike('semester', semester.trim()),
        admin.from('event_clearances').select('*').eq('user_id', targetUserId),
        admin
          .from('memberships')
          .select('organization_id')
          .eq('user_id', targetUserId)
          .eq('status', 'APPROVED'),
        targetStudentNo
          ? admin
              .from('students')
              .select('organization_id')
              .ilike('student_no', targetStudentNo)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    const allowedOrgIds = new Set<string>();
    for (const o of (orgsRes.data || []) as Array<{
      id: string;
      type: string;
    }>) {
      if (o.type === 'LSG' || o.type === 'COUNCIL') allowedOrgIds.add(o.id);
    }
    if (masterRes.data?.organization_id) {
      allowedOrgIds.add(masterRes.data.organization_id as string);
    }
    for (const m of (memsRes.data || []) as Array<{
      organization_id: string;
    }>) {
      allowedOrgIds.add(m.organization_id);
    }

    const overrides = (overridesRes.data || []) as EventClearanceRecord[];
    const applicableEvents = (
      (eventsRes.data || []) as ClearanceEventRecord[]
    ).filter((ev) => allowedOrgIds.has(ev.organization_id));

    const hasBlocked = applicableEvents.some((ev) => {
      const ov = overrides.find((ec) => ec.event_id === ev.id);
      const effective = ov ? ov.status : ev.default_status;
      return effective === 'BLOCKED';
    });

    const nextStatus = hasBlocked ? 'HOLD' : 'CLEARED';
    const now = new Date().toISOString();

    const { data: existing } = await admin
      .from('clearances')
      .select('id')
      .eq('user_id', targetUserId)
      .eq('college_id', collegeId)
      .ilike('semester', semester.trim())
      .maybeSingle();

    if (existing) {
      await admin
        .from('clearances')
        .update({
          status: nextStatus,
          issued_by: issuerUserId,
          issued_at: now,
        })
        .eq('id', existing.id);
    } else {
      await admin.from('clearances').insert({
        user_id: targetUserId,
        college_id: collegeId,
        semester: semester.trim(),
        status: nextStatus,
        issued_by: issuerUserId,
        issued_at: now,
      });
    }
  }

  async upsertClearance(user: AuthenticatedUser, dto: UpsertClearanceDto) {
    this.assertStaff(user);
    const collegeId =
      dto.collegeId ||
      user.college?.id ||
      this.demoStore.colleges[0]?.id;

    if (!collegeId) {
      throw new BadRequestException('A valid college_id is required.');
    }

    const now = new Date().toISOString();

    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      if (dto.status === 'CLEARED') {
        const { data: sp } = await admin
          .from('student_profiles')
          .select('student_no')
          .eq('user_id', dto.userId)
          .maybeSingle();
        const studentNo = (sp?.student_no as string | null) ?? null;
        const [orgsRes, eventsRes, overridesRes, memsRes, masterRes] =
          await Promise.all([
            admin.from('organizations').select('id, type'),
            admin
              .from('clearance_events')
              .select('*')
              .eq('is_active', true)
              .ilike('semester', dto.semester.trim()),
            admin
              .from('event_clearances')
              .select('*')
              .eq('user_id', dto.userId),
            admin
              .from('memberships')
              .select('organization_id')
              .eq('user_id', dto.userId)
              .eq('status', 'APPROVED'),
            studentNo
              ? admin
                  .from('students')
                  .select('organization_id')
                  .ilike('student_no', studentNo)
                  .maybeSingle()
              : Promise.resolve({ data: null }),
          ]);

        const allowedOrgIds = new Set<string>();
        for (const o of (orgsRes.data || []) as Array<{
          id: string;
          type: string;
        }>) {
          if (o.type === 'LSG' || o.type === 'COUNCIL') allowedOrgIds.add(o.id);
        }
        if (masterRes.data?.organization_id) {
          allowedOrgIds.add(masterRes.data.organization_id as string);
        }
        for (const m of (memsRes.data || []) as Array<{
          organization_id: string;
        }>) {
          allowedOrgIds.add(m.organization_id);
        }

        const overrides = (overridesRes.data || []) as EventClearanceRecord[];
        const blocking = (
          (eventsRes.data || []) as ClearanceEventRecord[]
        ).filter((ev) => {
          if (!allowedOrgIds.has(ev.organization_id)) return false;
          const ov = overrides.find((ec) => ec.event_id === ev.id);
          return (ov ? ov.status : ev.default_status) === 'BLOCKED';
        });

        if (blocking.length > 0) {
          throw new BadRequestException(
            `Cannot sign CLEARED while student is BLOCKED in event(s): ${blocking
              .map((b) => b.title)
              .join(', ')}. Clear the student in those event(s) first.`,
          );
        }
      }

      const { data: existing } = await admin
        .from('clearances')
        .select('id')
        .eq('user_id', dto.userId)
        .eq('college_id', collegeId)
        .eq('semester', dto.semester.trim())
        .maybeSingle();

      if (existing) {
        const { data, error } = await admin
          .from('clearances')
          .update({
            status: dto.status,
            issued_by: user.id,
            issued_at: now,
          })
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw new BadRequestException(error.message);
        this.notifyRealtime('clearances');
        return data;
      }

      const { data, error } = await admin
        .from('clearances')
        .insert({
          user_id: dto.userId,
          college_id: collegeId,
          semester: dto.semester.trim(),
          status: dto.status,
          issued_by: user.id,
          issued_at: now,
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      this.notifyRealtime('clearances');
      return data;
    }

    if (dto.status === 'CLEARED') {
      const sp = this.demoStore.studentProfiles.find(
        (p) => p.user_id === dto.userId,
      );
      const blocking = this.getDemoBlockingEventsForStudent(
        dto.userId,
        sp?.student_no ?? null,
        dto.semester,
      );
      if (blocking.length > 0) {
        throw new BadRequestException(
          `Cannot sign CLEARED while student is BLOCKED in event(s): ${blocking
            .map((b) => b.title)
            .join(', ')}. Clear the student in those event(s) first.`,
        );
      }
    }

    const existing = this.demoStore.clearances.find(
      (c) =>
        c.user_id === dto.userId &&
        c.college_id === collegeId &&
        c.semester.toLowerCase() === dto.semester.trim().toLowerCase(),
    );

    if (existing) {
      existing.status = dto.status;
      existing.issued_by = user.id;
      existing.issued_at = now;
      this.demoStore.persist();
      this.notifyRealtime('clearances');
      return existing;
    }

    const record: ClearanceRecord = {
      id: this.demoStore.nextId(),
      user_id: dto.userId,
      college_id: collegeId,
      semester: dto.semester.trim(),
      status: dto.status,
      issued_by: user.id,
      issued_at: now,
    };
    this.demoStore.clearances.unshift(record);
    this.demoStore.persist();
    this.notifyRealtime('clearances');
    return record;
  }

  async updateProfile(
    user: AuthenticatedUser,
    dto: UpdateStudentProfileDto,
  ): Promise<AuthenticatedUser> {
    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();

      if (dto.fullName !== undefined || dto.username !== undefined) {
        const updates: Record<string, unknown> = {};
        if (dto.fullName?.trim()) updates.full_name = dto.fullName.trim();
        if (dto.username !== undefined) {
          updates.username = dto.username.trim() || null;
        }
        if (Object.keys(updates).length > 0) {
          const { error } = await admin
            .from('officers_table')
            .update(updates)
            .eq('id', user.id);
          if (error) throw new BadRequestException(error.message);
        }
      }

      const profilePayload = {
        user_id: user.id,
        student_no: dto.studentNo?.trim() || null,
        contact_no: dto.contactNo?.trim() || null,
        region_code: dto.regionCode?.trim() || null,
        region_name: dto.regionName?.trim() || null,
        province_code: dto.provinceCode?.trim() || null,
        province_name: dto.provinceName?.trim() || null,
        city_code: dto.cityCode?.trim() || null,
        city_name: dto.cityName?.trim() || null,
        barangay_code: dto.barangayCode?.trim() || null,
        barangay_name: dto.barangayName?.trim() || null,
        banner_idx: dto.bannerIdx ?? 0,
        hub_status: dto.hubStatus?.trim() || 'Active on Hub',
        tagline: dto.tagline?.trim() || null,
        bio: dto.bio?.trim() || null,
        is_2fa_enabled: dto.is2FAEnabled ?? true,
        github_url: dto.githubUrl?.trim() || null,
        linkedin_url: dto.linkedinUrl?.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const { data: existingProfile } = await admin
        .from('student_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingProfile) {
        const { error } = await admin
          .from('student_profiles')
          .update(profilePayload)
          .eq('id', existingProfile.id);
        if (error) throw new BadRequestException(error.message);
      } else {
        const { error } = await admin
          .from('student_profiles')
          .insert(profilePayload);
        if (error) throw new BadRequestException(error.message);
      }

      const { data: updatedUser } = await admin
        .from('officers_table')
        .select('*')
        .eq('id', user.id)
        .single();
      return this.authService.hydrateSupabaseUser(updatedUser as UserRecord);
    }

    const targetUser = this.demoStore.users.find((u) => u.id === user.id);
    if (!targetUser) throw new NotFoundException('User not found.');

    if (dto.fullName?.trim()) {
      targetUser.full_name = dto.fullName.trim();
    }
    if (dto.username !== undefined) {
      targetUser.username = dto.username.trim() || null;
    }

    let profile = this.demoStore.studentProfiles.find(
      (sp) => sp.user_id === user.id,
    );
    if (!profile) {
      profile = {
        id: this.demoStore.nextId(),
        user_id: user.id,
        student_no: null,
        contact_no: null,
        region_code: null,
        region_name: null,
        province_code: null,
        province_name: null,
        city_code: null,
        city_name: null,
        barangay_code: null,
        barangay_name: null,
      };
      this.demoStore.studentProfiles.push(profile);
    }

    if (dto.studentNo !== undefined)
      profile.student_no = dto.studentNo.trim() || null;
    if (dto.contactNo !== undefined)
      profile.contact_no = dto.contactNo.trim() || null;
    if (dto.regionCode !== undefined)
      profile.region_code = dto.regionCode.trim() || null;
    if (dto.regionName !== undefined)
      profile.region_name = dto.regionName.trim() || null;
    if (dto.provinceCode !== undefined)
      profile.province_code = dto.provinceCode.trim() || null;
    if (dto.provinceName !== undefined)
      profile.province_name = dto.provinceName.trim() || null;
    if (dto.cityCode !== undefined)
      profile.city_code = dto.cityCode.trim() || null;
    if (dto.cityName !== undefined)
      profile.city_name = dto.cityName.trim() || null;
    if (dto.barangayCode !== undefined)
      profile.barangay_code = dto.barangayCode.trim() || null;
    if (dto.barangayName !== undefined)
      profile.barangay_name = dto.barangayName.trim() || null;

    this.demoStore.persist();
    return this.demoStore.buildAuthenticatedUser(targetUser);
  }

  async getMyConcerns(user: AuthenticatedUser) {
    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const isStaff = user.role !== 'STUDENT';
      let query = admin
        .from('student_concerns')
        .select('*')
        .order('created_at', { ascending: false });
      if (!isStaff) {
        query = query.eq('user_id', user.id);
      }
      const { data, error } = await query;
      if (error) throw new BadRequestException(error.message);
      const rows = data ?? [];
      if (!isStaff || rows.length === 0) return rows;

      const userIds = Array.from(
        new Set(rows.map((r: { user_id?: string }) => r.user_id).filter(Boolean)),
      ) as string[];
      const [usersRes, profilesRes] = await Promise.all([
        admin.from('officers_table').select('id, full_name').in('id', userIds),
        admin
          .from('student_profiles')
          .select('user_id, student_no')
          .in('user_id', userIds),
      ]);
      const nameById = new Map(
        (usersRes.data ?? []).map((u: { id: string; full_name: string }) => [
          u.id,
          u.full_name,
        ]),
      );
      const noById = new Map(
        (profilesRes.data ?? []).map(
          (p: { user_id: string; student_no: string | null }) => [
            p.user_id,
            p.student_no,
          ],
        ),
      );
      return rows.map((r: Record<string, unknown> & { user_id: string; is_anonymous?: boolean }) => ({
        ...r,
        sender_name: r.is_anonymous ? null : nameById.get(r.user_id) ?? null,
        student_no: r.is_anonymous ? null : noById.get(r.user_id) ?? null,
      }));
    }
    return [];
  }

  async createConcern(
    user: AuthenticatedUser,
    dto: CreateStudentConcernDto,
  ) {
    if (this.supabaseService.isConfigured()) {
      const admin = this.supabaseService.getAdminClient();
      const { data, error } = await admin
        .from('student_concerns')
        .insert({
          user_id: user.id,
          type: dto.type,
          category: dto.category.trim(),
          title: dto.subject.trim(),
          message: dto.message.trim(),
          is_anonymous: Boolean(dto.isAnonymous),
          status: 'Open',
        })
        .select('*')
        .single();
      if (error) throw new BadRequestException(error.message);
      return data;
    }
    return {
      id: `local-${Date.now()}`,
      user_id: user.id,
      type: dto.type,
      category: dto.category.trim(),
      title: dto.subject.trim(),
      message: dto.message.trim(),
      is_anonymous: Boolean(dto.isAnonymous),
      status: 'Open',
      created_at: new Date().toISOString(),
    };
  }
}
