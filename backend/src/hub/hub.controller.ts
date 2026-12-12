import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { interval, map, merge, Observable } from 'rxjs';
import { AuthGuard } from '../auth/guards/auth.guard';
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
import { AuthenticatedUser } from './erd.types';
import { HubService } from './hub.service';

@Controller('hub')
@UseGuards(AuthGuard)
export class HubController {
  constructor(private readonly hubService: HubService) {}

  @Get('snapshot')
  getSnapshot(@Req() req: { user: AuthenticatedUser }) {
    return this.hubService.getSnapshot(req.user);
  }

  @Sse('stream')
  streamUpdates(): Observable<MessageEvent> {
    const heartbeats$ = interval(25000).pipe(
      map(() => ({
        data: { type: 'ping', ts: Date.now() },
      })),
    );
    const updates$ = this.hubService.updates$.pipe(
      map((evt) => ({
        data: evt,
      })),
    );
    return merge(updates$, heartbeats$);
  }

  @Get('students')
  listStudents(
    @Req() req: { user: AuthenticatedUser },
    @Query('program') program?: string,
    @Query('year') year?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.hubService.listStudents(req.user, {
      program,
      year,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
    });
  }

  @Post('organizations')
  createOrganization(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.hubService.createOrganization(req.user, dto);
  }

  @Post('organizations/:id/officers')
  assignOfficer(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') organizationId: string,
    @Body() dto: AssignOfficerDto,
  ) {
    return this.hubService.assignOfficer(req.user, organizationId, dto);
  }

  @Post('organizations/:id/requirements')
  addRequirement(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') organizationId: string,
    @Body() dto: CreateRequirementDto,
  ) {
    return this.hubService.addRequirement(req.user, organizationId, dto);
  }

  @Post('memberships')
  applyMembership(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: ApplyMembershipDto,
  ) {
    return this.hubService.applyMembership(req.user, dto);
  }

  @Patch('memberships/:id/status')
  updateMembershipStatus(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') membershipId: string,
    @Body() dto: UpdateMembershipStatusDto,
  ) {
    return this.hubService.updateMembershipStatus(req.user, membershipId, dto);
  }

  @Post('announcements')
  createAnnouncement(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.hubService.createAnnouncement(req.user, dto);
  }

  @Delete('announcements/:id')
  deleteAnnouncement(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') id: string,
  ) {
    return this.hubService.deleteAnnouncement(req.user, id);
  }

  @Post('fee-items')
  createFeeItem(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CreateFeeItemDto,
  ) {
    return this.hubService.createFeeItem(req.user, dto);
  }

  @Delete('fee-items/:id')
  deleteFeeItem(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') id: string,
  ) {
    return this.hubService.deleteFeeItem(req.user, id);
  }

  @Post('payments/checkout')
  checkoutPayment(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CheckoutPaymentDto,
  ) {
    return this.hubService.checkoutPayment(req.user, dto);
  }

  @Post('clearances')
  upsertClearance(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: UpsertClearanceDto,
  ) {
    return this.hubService.upsertClearance(req.user, dto);
  }

  @Post('clearance-events')
  createClearanceEvent(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CreateClearanceEventDto,
  ) {
    return this.hubService.createClearanceEvent(req.user, dto);
  }

  @Delete('clearance-events/:id')
  deleteClearanceEvent(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') id: string,
  ) {
    return this.hubService.deleteClearanceEvent(req.user, id);
  }

  @Get('clearance-events/:id/roster')
  listEventClearanceRoster(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') eventId: string,
    @Query('program') program?: string,
    @Query('year') year?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.hubService.listEventClearanceRoster(req.user, eventId, {
      program,
      year,
      status,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
  }

  @Post('clearance-events/:id/students')
  setStudentEventClearance(
    @Req() req: { user: AuthenticatedUser },
    @Param('id') eventId: string,
    @Body() dto: SetEventClearanceDto,
  ) {
    return this.hubService.setStudentEventClearance(req.user, eventId, dto);
  }

  @Patch('profile')
  async updateProfile(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: UpdateStudentProfileDto,
  ) {
    const user = await this.hubService.updateProfile(req.user, dto);
    return { user };
  }

  @Get('profile/concerns')
  getMyConcerns(@Req() req: { user: AuthenticatedUser }) {
    return this.hubService.getMyConcerns(req.user);
  }

  @Post('profile/concerns')
  createConcern(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: CreateStudentConcernDto,
  ) {
    return this.hubService.createConcern(req.user, dto);
  }
}

@Controller('hub/payments/xendit')
export class XenditWebhookController {
  constructor(private readonly hubService: HubService) {}

  @Post('webhook')
  handleWebhook(
    @Headers('x-callback-token') callbackToken: string | undefined,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.hubService.handleXenditWebhook(callbackToken, payload);
  }
}
