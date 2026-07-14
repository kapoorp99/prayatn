import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { EventBusService } from '../events/event-bus.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OutreachService } from './outreach.service';

@UseGuards(JwtAuthGuard)
@Controller('outreach')
export class OutreachController {
  constructor(
    private readonly service: OutreachService,
    private readonly eventBus: EventBusService,
  ) {}

  @Sse('events')
  events(@CurrentUser('sub') userId: string): Observable<MessageEvent> {
    return new Observable((subscriber) => {
      // Create a handler that pushes events if they belong to this user
      const handler = async (event: any) => {
        if (event.payload?.userId === userId) {
          subscriber.next({ data: event });
        }
      };

      // We subscribe to all relevant domain events.
      this.eventBus.subscribe('BULK_DELETE_COMPLETE', handler);

      // In a real app, you would want to return a cleanup function here,
      // but EventBusService currently lacks an unsubscribe method.
    });
  }

  // --- CONTACTS ---
  @Get('contacts')
  listContacts(@CurrentUser('sub') userId: string) {
    return this.service.listContacts(userId);
  }

  @Get('contacts/search')
  searchContacts(
    @CurrentUser('sub') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('tags') tags?: string,
    @Query('groupId') groupId?: string,
  ) {
    return this.service.searchContacts(userId, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      search,
      tags: tags ? tags.split(',') : [],
      groupId,
    });
  }

  @Post('contacts')
  createContact(@CurrentUser('sub') userId: string, @Body() body: any) {
    return this.service.createContact(userId, body);
  }

  @Patch('contacts/:id')
  updateContact(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.updateContact(userId, id, body);
  }

  @Delete('contacts/:id')
  deleteContact(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteContact(userId, id);
  }

  @Post('contacts/bulk-delete')
  bulkDelete(@CurrentUser('sub') userId: string, @Body('ids') ids: string[]) {
    return this.service.bulkDeleteContacts(userId, ids);
  }

  @Post('contacts/import')
  importCsv(@CurrentUser('sub') userId: string, @Body('csv') csv: string) {
    return this.service.importContactsCsv(userId, csv);
  }

  // --- GROUPS ---
  @Get('groups')
  listGroups(@CurrentUser('sub') userId: string) {
    return this.service.listGroups(userId);
  }

  @Post('groups')
  createGroup(
    @CurrentUser('sub') userId: string,
    @Body('name') name: string,
    @Body('description') desc?: string,
  ) {
    return this.service.createGroup(userId, name, desc);
  }

  @Patch('groups/:id')
  renameGroup(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body('name') name: string,
  ) {
    return this.service.renameGroup(userId, id, name);
  }

  @Delete('groups/:id')
  deleteGroup(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteGroup(userId, id);
  }

  @Get('groups/:id/members')
  listMembers(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.listGroupMembers(userId, id);
  }

  @Post('groups/:id/members')
  addMember(@Param('id') id: string, @Body('contactId') contactId: string) {
    return this.service.addContactToGroup(id, contactId);
  }

  @Delete('groups/:id/members/:contactId')
  removeMember(@Param('id') id: string, @Param('contactId') contactId: string) {
    return this.service.removeContactFromGroup(id, contactId);
  }

  // --- TEMPLATES ---
  @Get('templates')
  listTemplates(@CurrentUser('sub') userId: string) {
    return this.service.listTemplates(userId);
  }

  @Get('templates/:id')
  getTemplate(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.findTemplate(userId, id);
  }

  @Post('templates')
  createTemplate(@CurrentUser('sub') userId: string, @Body() body: any) {
    return this.service.createTemplate(userId, body);
  }

  @Patch('templates/:id')
  updateTemplate(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.updateTemplate(userId, id, body);
  }

  @Delete('templates/:id')
  deleteTemplate(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteTemplate(userId, id);
  }

  // --- AI PERSONALIZATION ---
  @Post('personalize')
  personalize(
    @CurrentUser('sub') userId: string,
    @Body('contactId') contactId: string,
    @Body('templateId') templateId: string,
    @Body('customInstructions') customInstructions?: string,
  ) {
    return this.service.personalizeWithAI(
      userId,
      contactId,
      templateId,
      customInstructions,
    );
  }

  // --- CAMPAIGNS ---
  @Get('campaigns')
  listCampaigns(@CurrentUser('sub') userId: string) {
    return this.service.listCampaigns(userId);
  }

  @Post('campaigns')
  launchCampaign(
    @CurrentUser('sub') userId: string,
    @Body('name') name: string,
    @Body('templateId') templateId: string | null,
    @Body('senderAccountId') senderAccountId: string,
    @Body('recipientIds') recipientIds: string[],
    @Body('personalizeWithAI') personalizeWithAI?: boolean,
    @Body('customAiInstructions') customAiInstructions?: string,
    @Body('scheduledAt') scheduledAt?: string,
    @Body('sequenceId') sequenceId?: string,
    @Body('resumeId') resumeId?: string | null,
  ) {
    return this.service.createAndLaunchCampaign(
      userId,
      name,
      templateId,
      senderAccountId,
      recipientIds,
      personalizeWithAI ?? false,
      customAiInstructions ?? '',
      scheduledAt,
      sequenceId,
      resumeId,
    );
  }

  // --- DASHBOARD ---
  @Get('dashboard')
  dashboard(@CurrentUser('sub') userId: string) {
    return this.service.getDashboardStats(userId);
  }

  // --- ANALYTICS ---
  @Get('analytics/overview')
  analyticsOverview(@CurrentUser('sub') userId: string) {
    return this.service.getOverallAnalytics(userId);
  }

  @Get('analytics/campaigns')
  analyticsCampaigns(@CurrentUser('sub') userId: string) {
    return this.service.getCampaignAnalytics(userId);
  }

  @Get('analytics/contacts')
  analyticsContacts(@CurrentUser('sub') userId: string) {
    return this.service.getContactAnalytics(userId);
  }

  @Get('analytics/templates')
  analyticsTemplates(
    @CurrentUser('sub') userId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.service.getTemplateAnalytics(userId, startDate, endDate);
  }

  @Get('contacts/:id/timeline')
  contactTimeline(
    @CurrentUser('sub') userId: string,
    @Param('id') contactId: string,
  ) {
    return this.service.getContactTimeline(userId, contactId);
  }

  @Get('contacts/:id/insights')
  contactInsights(
    @CurrentUser('sub') userId: string,
    @Param('id') contactId: string,
  ) {
    return this.service.getContactInsights(userId, contactId);
  }

  @Get('campaigns/recent')
  recentCampaigns(@CurrentUser('sub') userId: string) {
    return this.service.getRecentCampaigns(userId);
  }

  // --- SCHEDULING ---
  @Patch('campaigns/:id/schedule')
  rescheduleCampaign(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body('scheduledAt') scheduledAt: string | null,
  ) {
    return this.service.updateCampaignSchedule(userId, id, scheduledAt);
  }

  @Post('campaigns/:id/cancel-schedule')
  cancelCampaignSchedule(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.service.cancelCampaignSchedule(userId, id);
  }

  // --- SEQUENCES ---
  @Get('sequences')
  listSequences(@CurrentUser('sub') userId: string) {
    return this.service.listSequences(userId);
  }

  @Get('sequences/:id')
  getSequence(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.getSequence(userId, id);
  }

  @Post('sequences')
  createSequence(
    @CurrentUser('sub') userId: string,
    @Body() body: { name: string; steps: any[] },
  ) {
    return this.service.createSequence(userId, body);
  }

  @Patch('sequences/:id')
  updateSequence(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: { name: string; is_active: boolean; steps: any[] },
  ) {
    return this.service.updateSequence(userId, id, body);
  }

  @Delete('sequences/:id')
  deleteSequence(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteSequence(userId, id);
  }

  @Post('sequences/:id/enroll')
  enrollInSequence(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body('contactIds') contactIds: string[],
    @Body('senderAccountId') senderAccountId: string,
    @Body('scheduledAt') scheduledAt?: string,
  ) {
    return this.service.enrollContactsInSequence(
      userId,
      id,
      contactIds,
      senderAccountId,
      scheduledAt,
    );
  }

  @Post('sequences/enrollments/:id/status')
  updateEnrollmentStatus(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body('status') status: 'active' | 'paused',
  ) {
    return this.service.updateEnrollmentStatus(userId, id, status);
  }

  @Delete('sequences/enrollments/:id')
  cancelEnrollment(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.service.cancelEnrollment(userId, id);
  }
}
