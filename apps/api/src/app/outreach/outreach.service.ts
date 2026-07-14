import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  OnApplicationShutdown,
} from '@nestjs/common';
import { readFile } from 'fs/promises';
import { ConfigService } from '@nestjs/config';
import { SecretsService } from '../secrets/secrets.service';
import { AiProviderService } from '../integrations/ai-provider.service';
import { EventBusService } from '../events/event-bus.service';
import { QueueService } from '../queue/queue.service';
import { Job } from 'bullmq';
import { randomUUID } from 'crypto';
import {
  CampaignRecord,
  ContactRecord,
  GroupRecord,
  OutreachRepository,
  TemplateRecord,
  FollowupSequenceRecord,
  FollowupSequenceStepRecord,
  FollowupSequenceEnrollmentRecord,
} from './outreach.repository';

@Injectable()
export class OutreachService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(OutreachService.name);

  constructor(
    private readonly repo: OutreachRepository,
    private readonly secrets: SecretsService,
    private readonly config: ConfigService,
    private readonly aiProvider: AiProviderService,
    private readonly eventBus: EventBusService,
    private readonly queue: QueueService,
  ) {}

  // --- CONTACTS ---
  async listContacts(userId: string) {
    return this.repo.listContacts(userId);
  }

  async searchContacts(
    userId: string,
    options: {
      page: number;
      limit: number;
      search?: string;
      tags?: string[];
      groupId?: string;
    },
  ) {
    return this.repo.searchContacts(userId, options);
  }

  async createContact(userId: string, input: any) {
    return this.repo.createContact({ ...input, user_id: userId });
  }

  async updateContact(userId: string, id: string, update: any) {
    return this.repo.updateContact(userId, id, update);
  }

  async deleteContact(userId: string, id: string) {
    await this.repo.deleteContact(userId, id);
    return { success: true };
  }

  async bulkDeleteContacts(userId: string, ids: string[]) {
    await this.queue.addJob('bulkDeleteContacts', { userId, ids });
    return { success: true, message: 'Bulk delete queued' };
  }

  async importContactsCsv(
    userId: string,
    csvContent: string,
  ): Promise<{ imported: number }> {
    const lines = csvContent
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length <= 1) return { imported: 0 };

    const headers = lines[0]
      .split(',')
      .map((h) => h.trim().replace(/^["']|["']$/g, ''));
    let importedCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i]
        .split(',')
        .map((v) => v.trim().replace(/^["']|["']$/g, ''));
      if (values.length < headers.length) continue;

      const row: Record<string, string> = {};
      headers.forEach((header, idx) => {
        row[header.toLowerCase()] = values[idx] || '';
      });

      const email = row['email'];
      const name = row['name'] || email?.split('@')[0] || 'Unknown';

      if (!email) continue;

      await this.repo.createContact({
        user_id: userId,
        name,
        email,
        organization: row['organization'] || row['company'] || null,
        role: row['role'] || row['title'] || null,
        linkedin: row['linkedin'] || null,
        website: row['website'] || null,
        phone: row['phone'] || null,
        tags: row['tags']
          ? row['tags']
              .split(';')
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
        notes: row['notes'] || null,
      });
      importedCount++;
    }

    return { imported: importedCount };
  }

  // --- GROUPS ---
  async listGroups(userId: string) {
    return this.repo.listGroups(userId);
  }

  async createGroup(userId: string, name: string, description?: string) {
    return this.repo.createGroup(userId, name, description);
  }

  async renameGroup(userId: string, id: string, name: string) {
    await this.repo.renameGroup(userId, id, name);
    return { success: true };
  }

  async deleteGroup(userId: string, id: string) {
    await this.repo.deleteGroup(userId, id);
    return { success: true };
  }

  async listGroupMembers(userId: string, groupId: string) {
    return this.repo.listGroupMembers(userId, groupId);
  }

  async addContactToGroup(groupId: string, contactId: string) {
    await this.repo.addContactToGroup(groupId, contactId);
    return { success: true };
  }

  async removeContactFromGroup(groupId: string, contactId: string) {
    await this.repo.removeContactFromGroup(groupId, contactId);
    return { success: true };
  }

  // --- TEMPLATES ---
  async listTemplates(userId: string) {
    return this.repo.listTemplates(userId);
  }

  async findTemplate(userId: string, id: string) {
    return this.repo.findTemplateById(userId, id);
  }

  async createTemplate(userId: string, input: any) {
    return this.repo.createTemplate({ ...input, user_id: userId });
  }

  async updateTemplate(userId: string, id: string, update: any) {
    return this.repo.updateTemplate(userId, id, update);
  }

  async deleteTemplate(userId: string, id: string) {
    await this.repo.deleteTemplate(userId, id);
    return { success: true };
  }

  interpolate(text: string, contact: ContactRecord): string {
    return text
      .replace(/\{\{Name\}\}/gi, contact.name || '')
      .replace(/\{\{Organization\}\}/gi, contact.organization || '')
      .replace(/\{\{Role\}\}/gi, contact.role || '')
      .replace(/\{\{LinkedIn\}\}/gi, contact.linkedin || '')
      .replace(/\{\{Phone\}\}/gi, contact.phone || '')
      .replace(/\{\{Website\}\}/gi, contact.website || '');
  }

  // --- AI PERSONALIZATION ---
  async personalizeWithAI(
    userId: string,
    contactId: string,
    templateId: string,
    customInstructions?: string,
  ): Promise<{ subject: string; body: string }> {
    const contact = await this.repo.findContactById(userId, contactId);
    const template = await this.repo.findTemplateById(userId, templateId);
    if (!contact || !template) {
      throw new BadRequestException('Contact or Template not found');
    }

    // 1. Get base Gemini API Key
    const geminiKeyResult = await this.repo['database'].query<{
      encrypted_api_key: string | null;
    }>(
      'select encrypted_api_key from ai_provider_configs where user_id = $1 and provider = $2',
      [userId, 'gemini'],
    );
    const storedKey = geminiKeyResult.rows[0]?.encrypted_api_key;
    if (!storedKey) {
      throw new BadRequestException(
        'Gemini API key is not configured in Settings.',
      );
    }
    const apiKey = this.secrets.decrypt(storedKey);

    // Interpolate base variables
    const baseSubject = this.interpolate(template.subject, contact);
    const baseBody = this.interpolate(template.body, contact);

    try {
      const prompt = `
        You are personalizing an outreach email.
        Here is the contact details:
        Name: ${contact.name}
        Email: ${contact.email}
        Organization: ${contact.organization || 'Unknown'}
        Role: ${contact.role || 'Unknown'}
        LinkedIn: ${contact.linkedin || 'Unknown'}
        Website: ${contact.website || 'Unknown'}
        Notes: ${contact.notes || 'None'}

        Here is the base Email Subject:
        "${baseSubject}"

        Here is the base Email Body template:
        "${baseBody}"

        User Instructions for tailoring/adjusting tone or highlights:
        "${customInstructions || 'Make it sound professional, polite, and authentic.'}"

        Personalize the subject line and body. Keep the core pitch of the email template intact, but modify the intro/outro or highlights to match their notes, role, and organization naturally.
        Respond STRICTLY in JSON format with two fields "subject" and "body" (using HTML tags in the body for line breaks and formatting if needed). Do not output markdown blocks or extra text outside the JSON.
      `;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        },
      );

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini personalization API failed: ${errText}`);
      }

      const resJson = (await response.json()) as any;
      const responseText = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(responseText.trim());

      return {
        subject: parsed.subject || baseSubject,
        body: parsed.body || baseBody,
      };
    } catch (err: any) {
      this.logger.error('Failed to personalize email with Gemini', err);
      return {
        subject: baseSubject,
        body: baseBody,
      };
    }
  }

  // --- CAMPAIGNS & DELIVERY ---
  async listCampaigns(userId: string) {
    return this.repo.listCampaignes(userId);
  }

  async createAndLaunchCampaign(
    userId: string,
    name: string,
    templateId: string | null,
    senderAccountId: string,
    recipientIds: string[],
    personalizeWithAI = false,
    customAiInstructions = '',
    scheduledAt?: string,
    sequenceId?: string,
    resumeId?: string | null,
  ) {
    if (sequenceId) {
      const campaign = await this.repo.createCampaign({
        user_id: userId,
        name,
        template_id: null,
        sequence_id: sequenceId,
        sender_account_id: senderAccountId,
        status: 'completed',
        scheduled_at: scheduledAt ? new Date(scheduledAt) : null,
        resume_id: resumeId || null,
      });

      await this.enrollContactsInSequence(
        userId,
        sequenceId,
        recipientIds,
        senderAccountId,
        scheduledAt,
      );

      return campaign;
    }

    const campaign = await this.repo.createCampaign({
      user_id: userId,
      name,
      template_id: templateId,
      sender_account_id: senderAccountId,
      status: scheduledAt ? 'scheduled' : 'draft',
      scheduled_at: scheduledAt ? new Date(scheduledAt) : null,
      resume_id: resumeId || null,
    });

    const emailPayloads: {
      campaign_id: string;
      contact_id: string;
      subject: string;
      body: string;
    }[] = [];

    for (const contactId of recipientIds) {
      let subject = '';
      let body = '';

      if (templateId) {
        if (personalizeWithAI) {
          const aiResult = await this.personalizeWithAI(
            userId,
            contactId,
            templateId,
            customAiInstructions,
          );
          subject = aiResult.subject;
          body = aiResult.body;
        } else {
          const contact = await this.repo.findContactById(userId, contactId);
          const template = await this.repo.findTemplateById(userId, templateId);
          if (contact && template) {
            subject = this.interpolate(template.subject, contact);
            body = this.interpolate(template.body, contact);
          }
        }
      }

      if (subject && body) {
        emailPayloads.push({
          campaign_id: campaign.id,
          contact_id: contactId,
          subject,
          body,
        });
      }
    }

    await this.repo.addCampaignEmails(emailPayloads);

    if (!scheduledAt) {
      void this.processCampaignDelivery(userId, campaign.id);
    }

    return campaign;
  }

  async processCampaignDelivery(userId: string, campaignId: string) {
    await this.repo.updateCampaignStatus(userId, campaignId, 'processing');
    const queuedEmails = await this.repo.getQueuedEmailsForCampaign(campaignId);

    const campaignResult = await this.repo['database'].query<{
      resume_id: string | null;
    }>('select resume_id from outreach_campaigns where id = $1', [campaignId]);
    const resumeId = campaignResult.rows[0]?.resume_id;
    let resume = null;
    if (resumeId) {
      resume = await this.getResumeFile(userId, resumeId);
    }

    for (const email of queuedEmails) {
      let contactName = 'Unknown Contact';
      try {
        const contact = await this.repo.findContactById(
          userId,
          email.contact_id,
        );
        if (!contact) {
          await this.repo.updateCampaignEmailStatus(
            email.id,
            'failed',
            null,
            'Contact not found',
          );
          continue;
        }
        contactName = contact.name;

        const { id: sentId, threadId } = await this.sendGmailRaw(
          userId,
          email.campaign_id,
          contact.email,
          email.subject,
          email.body,
          resume,
        );

        await this.repo.updateCampaignEmailStatus(
          email.id,
          'sent',
          sentId,
          null,
          threadId,
        );
      } catch (err: any) {
        this.logger.error(`Failed to send campaign email ${email.id}`, err);
        await this.repo.updateCampaignEmailStatus(
          email.id,
          'failed',
          null,
          err.message || 'Unknown send error',
        );

        void this.eventBus.publish(
          this.eventBus.create('email.failed', {
            userId,
            contactName,
            error: err.message || 'Unknown send error',
          }),
        );
      }
    }

    await this.repo.updateCampaignStatus(userId, campaignId, 'completed');

    try {
      const campaigns = await this.repo.listCampaignes(userId);
      const campaign = campaigns.find((c) => c.id === campaignId);
      if (campaign) {
        void this.eventBus.publish(
          this.eventBus.create('campaign.completed', {
            userId,
            campaignName: campaign.name,
          }),
        );
      }
    } catch (evtErr) {
      this.logger.warn('Failed to publish campaign completion event', evtErr);
    }
  }

  async sendGmailRaw(
    userId: string,
    campaignId: string,
    toEmail: string,
    subject: string,
    body: string,
    resume?: { name: string; buffer: Buffer; mimeType: string } | null,
  ): Promise<{ id: string; threadId: string }> {
    const accountResult = await this.repo['database'].query<{
      id: string;
      encrypted_refresh_token: string;
      scopes: string[];
    }>(
      `select id, encrypted_refresh_token, scopes from connected_accounts where user_id = $1 and provider = $2`,
      [userId, 'google'],
    );
    const account = accountResult.rows[0];
    if (!account) throw new Error('Gmail connected account not found');

    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET');

    const refreshToken = this.secrets.decrypt(account.encrypted_refresh_token);
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId || '',
        client_secret: clientSecret || '',
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!tokenResponse.ok) {
      throw new Error('Gmail credentials token refresh failed');
    }

    const tokenData = (await tokenResponse.json()) as { access_token: string };
    const accessToken = tokenData.access_token;

    let rawMessage = '';

    if (resume) {
      const boundary = `__boundary_relation_${randomUUID()}__`;
      const base64File = resume.buffer.toString('base64');
      const chunkedBase64 = base64File.replace(/(.{76})/g, '$1\r\n');

      const messageParts = [
        `To: ${toEmail}`,
        `Subject: ${subject}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/html; charset=utf-8',
        'Content-Transfer-Encoding: 7bit',
        '',
        body,
        '',
        `--${boundary}`,
        `Content-Type: ${resume.mimeType}; name="${resume.name}"`,
        `Content-Disposition: attachment; filename="${resume.name}"`,
        'Content-Transfer-Encoding: base64',
        '',
        chunkedBase64,
        '',
        `--${boundary}--`,
      ];
      rawMessage = Buffer.from(messageParts.join('\r\n')).toString('base64url');
    } else {
      const messageParts = [
        `To: ${toEmail}`,
        `Subject: ${subject}`,
        'Content-Type: text/html; charset=utf-8',
        'MIME-Version: 1.0',
        '',
        body,
      ];
      rawMessage = Buffer.from(messageParts.join('\r\n')).toString('base64url');
    }

    const sendResponse = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawMessage }),
      },
    );

    if (!sendResponse.ok) {
      const errText = await sendResponse.text();
      throw new Error(`Gmail API send failed: ${errText}`);
    }

    const sendData = (await sendResponse.json()) as {
      id: string;
      threadId: string;
    };

    try {
      await this.applyOutreachLabel(accessToken, sendData.id);
    } catch (labelErr) {
      this.logger.warn('Failed to apply auto-label to sent email', labelErr);
    }

    return { id: sendData.id, threadId: sendData.threadId };
  }

  async applyOutreachLabel(accessToken: string, messageId: string) {
    const labelName = 'Prayatn-Outreach';

    // List labels
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/labels',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    let labelId = '';
    if (listRes.ok) {
      const data = (await listRes.json()) as {
        labels: { id: string; name: string }[];
      };
      const match = data.labels.find((l) => l.name === labelName);
      if (match) labelId = match.id;
    }

    // Create label if not exists
    if (!labelId) {
      const createRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/labels',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: labelName,
            labelListVisibility: 'labelShow',
            messageListVisibility: 'show',
          }),
        },
      );
      if (createRes.ok) {
        const newLabel = (await createRes.json()) as { id: string };
        labelId = newLabel.id;
      }
    }

    // Modify message to add label
    if (labelId) {
      await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ addLabelIds: [labelId] }),
        },
      );
    }
  }

  // --- OUTREACH DASHBOARD STATS ---
  async getDashboardStats(userId: string) {
    return this.repo.getDashboardStats(userId);
  }

  // --- SCHEDULER & PERIODIC TASKS ---
  private schedulerInterval!: NodeJS.Timeout;

  onModuleInit() {
    this.schedulerInterval = setInterval(() => {
      void this.runScheduledTasks();
    }, 30000); // Check every 30 seconds

    this.queue.registerHandler('bulkDeleteContacts', async (job: Job) => {
      const { userId, ids } = job.data as { userId: string; ids: string[] };
      this.logger.log(
        `Executing bulk delete for user ${userId}, ${ids.length} contacts`,
      );
      await this.repo.bulkDeleteContacts(userId, ids);
      await this.eventBus.publish(
        this.eventBus.create('BULK_DELETE_COMPLETE', { userId }),
      );
      return { success: true };
    });
  }

  onApplicationShutdown() {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
    }
  }

  async runScheduledTasks() {
    try {
      await this.processScheduledCampaigns();
      await this.processSequenceSteps();
      await this.syncReplies();
    } catch (err) {
      this.logger.error('Error running scheduled tasks', err);
    }
  }

  async processScheduledCampaigns() {
    const result = await this.repo['database'].query<{
      id: string;
      user_id: string;
    }>(
      "select id, user_id from outreach_campaigns where status = 'scheduled' and scheduled_at <= now()",
    );
    for (const row of result.rows) {
      this.logger.log(`Executing scheduled campaign ${row.id}`);
      await this.repo.updateCampaignStatus(row.user_id, row.id, 'processing');
      void this.processCampaignDelivery(row.user_id, row.id);
    }
  }

  async updateCampaignSchedule(
    userId: string,
    id: string,
    scheduledAt: string | null,
  ) {
    const date = scheduledAt ? new Date(scheduledAt) : null;
    const status = date ? 'scheduled' : 'draft';
    await this.repo.updateCampaignSchedule(userId, id, date, status);
    return { success: true };
  }

  async cancelCampaignSchedule(userId: string, id: string) {
    await this.repo.updateCampaignSchedule(userId, id, null, 'draft');
    return { success: true };
  }

  // --- SEQUENCES CRUD ---
  async listSequences(userId: string) {
    return this.repo.listSequences(userId);
  }

  async getSequence(userId: string, id: string) {
    const seq = await this.repo.findSequenceById(userId, id);
    if (!seq) throw new BadRequestException('Sequence not found');
    const steps = await this.repo.listSequenceSteps(id);
    return { ...seq, steps };
  }

  async createSequence(userId: string, input: { name: string; steps: any[] }) {
    const seq = await this.repo.createSequence(userId, input.name);
    if (input.steps && Array.isArray(input.steps)) {
      for (const step of input.steps) {
        await this.repo.createSequenceStep(
          seq.id,
          step.step_number,
          step.template_id,
          step.delay_value,
          step.delay_unit,
        );
      }
    }
    return this.getSequence(userId, seq.id);
  }

  async updateSequence(
    userId: string,
    id: string,
    input: { name: string; is_active: boolean; steps: any[] },
  ) {
    await this.repo.updateSequence(userId, id, input.name, input.is_active);
    await this.repo.deleteSequenceSteps(id);
    if (input.steps && Array.isArray(input.steps)) {
      for (const step of input.steps) {
        await this.repo.createSequenceStep(
          id,
          step.step_number,
          step.template_id,
          step.delay_value,
          step.delay_unit,
        );
      }
    }
    return this.getSequence(userId, id);
  }

  async deleteSequence(userId: string, id: string) {
    await this.repo.deleteSequence(userId, id);
    return { success: true };
  }

  // --- SEQUENCE ENROLLMENT ---
  async enrollContactsInSequence(
    userId: string,
    sequenceId: string,
    contactIds: string[],
    senderAccountId: string,
    scheduledAt?: string,
  ) {
    const enrollments = [];
    const firstSendAt = scheduledAt ? new Date(scheduledAt) : new Date();

    for (const contactId of contactIds) {
      const active = await this.repo.getActiveEnrollmentForContact(
        userId,
        contactId,
      );
      if (active) continue;

      const enrollment = await this.repo.enrollInSequence(
        userId,
        sequenceId,
        contactId,
        senderAccountId,
        firstSendAt,
      );
      enrollments.push(enrollment);
    }
    return enrollments;
  }

  async updateEnrollmentStatus(
    userId: string,
    enrollmentId: string,
    status: 'active' | 'paused',
  ) {
    const query = await this.repo['database'].query(
      'select 1 from followup_sequence_enrollments where user_id = $1 and id = $2',
      [userId, enrollmentId],
    );
    if (query.rowCount === 0)
      throw new BadRequestException('Enrollment not found');

    await this.repo.updateEnrollment(enrollmentId, { status });
    return { success: true };
  }

  async cancelEnrollment(userId: string, enrollmentId: string) {
    const query = await this.repo['database'].query(
      'select 1 from followup_sequence_enrollments where user_id = $1 and id = $2',
      [userId, enrollmentId],
    );
    if (query.rowCount === 0)
      throw new BadRequestException('Enrollment not found');

    await this.repo.updateEnrollment(enrollmentId, { status: 'completed' });
    return { success: true };
  }

  // --- SEQUENCE STEP PROCESSOR ---
  async processSequenceSteps() {
    const enrollments = await this.repo.listActiveEnrollments();
    for (const enrollment of enrollments) {
      try {
        await this.executeSequenceStep(enrollment);
      } catch (err) {
        this.logger.error(
          `Failed to process sequence enrollment ${enrollment.id}`,
          err,
        );
      }
    }
  }

  async executeSequenceStep(enrollment: FollowupSequenceEnrollmentRecord) {
    const userId = enrollment.user_id;
    const contact = await this.repo.findContactById(
      userId,
      enrollment.contact_id,
    );
    if (!contact) {
      await this.repo.updateEnrollment(enrollment.id, { status: 'completed' });
      return;
    }

    const replyCheck = await this.repo['database'].query<{ count: string }>(
      `
        select count(*) as count from campaign_emails e
        join outreach_campaigns c on e.campaign_id = c.id
        where c.user_id = $1 and e.contact_id = $2 and e.replied_at is not null
      `,
      [userId, enrollment.contact_id],
    );
    if (Number(replyCheck.rows[0].count) > 0) {
      await this.repo.updateEnrollment(enrollment.id, {
        status: 'stopped_replied',
      });
      return;
    }

    const steps = await this.repo.listSequenceSteps(enrollment.sequence_id);
    const currentStep = steps.find(
      (s) => s.step_number === enrollment.current_step_number,
    );
    if (!currentStep) {
      await this.repo.updateEnrollment(enrollment.id, { status: 'completed' });
      return;
    }

    const template = await this.repo.findTemplateById(
      userId,
      currentStep.template_id,
    );
    if (template) {
      const subject = this.interpolate(template.subject, contact);
      const body = this.interpolate(template.body, contact);

      const sequence = await this.repo.findSequenceById(
        userId,
        enrollment.sequence_id,
      );
      const campaignName = `${sequence?.name || 'Sequence'} - Step ${currentStep.step_number}`;

      const stepCampaign = await this.repo.createCampaign({
        user_id: userId,
        name: campaignName,
        template_id: currentStep.template_id,
        sequence_id: enrollment.sequence_id,
        sender_account_id: enrollment.sender_account_id,
        status: 'processing',
      });

      const emailId = randomUUID();
      await this.repo['database'].query(
        `
          insert into campaign_emails (id, campaign_id, contact_id, subject, body, status)
          values ($1, $2, $3, $4, $5, 'queued')
        `,
        [emailId, stepCampaign.id, contact.id, subject, body],
      );

      try {
        const { id: sentId, threadId } = await this.sendGmailRaw(
          userId,
          stepCampaign.id,
          contact.email,
          subject,
          body,
        );

        await this.repo.updateCampaignEmailStatus(
          emailId,
          'sent',
          sentId,
          null,
          threadId,
        );
        await this.repo.updateCampaignStatus(
          userId,
          stepCampaign.id,
          'completed',
        );
      } catch (err: any) {
        await this.repo.updateCampaignEmailStatus(
          emailId,
          'failed',
          null,
          err.message || 'Gmail send failed',
        );
        await this.repo.updateCampaignStatus(userId, stepCampaign.id, 'failed');

        void this.eventBus.publish(
          this.eventBus.create('email.failed', {
            userId,
            contactName: contact.name,
            error: err.message || 'Gmail send failed',
          }),
        );
      }
    }

    const nextStep = steps.find(
      (s) => s.step_number === enrollment.current_step_number + 1,
    );
    if (nextStep) {
      const now = new Date();
      let nextSendAt = new Date();
      if (nextStep.delay_unit === 'minutes') {
        nextSendAt = new Date(now.getTime() + nextStep.delay_value * 60 * 1000);
      } else if (nextStep.delay_unit === 'hours') {
        nextSendAt = new Date(
          now.getTime() + nextStep.delay_value * 60 * 60 * 1000,
        );
      } else {
        nextSendAt = new Date(
          now.getTime() + nextStep.delay_value * 24 * 60 * 60 * 1000,
        );
      }

      await this.repo.updateEnrollment(enrollment.id, {
        current_step_number: nextStep.step_number,
        last_sent_at: new Date(),
        next_send_at: nextSendAt,
      });
    } else {
      await this.repo.updateEnrollment(enrollment.id, {
        last_sent_at: new Date(),
        next_send_at: null,
        status: 'completed',
      });
    }
  }

  // --- GMAIL REPLY SYNC ---
  async syncReplies() {
    const accountsResult = await this.repo['database'].query<{
      user_id: string;
      id: string;
      email: string;
      encrypted_refresh_token: string;
    }>(
      `
        select user_id, id, email, encrypted_refresh_token
        from connected_accounts
        where provider = 'google' and status = 'connected'
      `,
    );

    for (const account of accountsResult.rows) {
      try {
        await this.syncRepliesForAccount(account);
      } catch (err) {
        this.logger.error(
          `Failed to sync replies for account ${account.email}`,
          err,
        );
      }
    }
  }

  async syncRepliesForAccount(account: {
    user_id: string;
    id: string;
    email: string;
    encrypted_refresh_token: string;
  }) {
    const userId = account.user_id;

    const pendingEmails = await this.repo['database'].query<{
      id: string;
      campaign_id: string;
      contact_id: string;
      sent_id: string;
      thread_id: string;
      subject: string;
      contact_email: string;
      contact_name: string;
    }>(
      `
        select e.id, e.campaign_id, e.contact_id, e.sent_id, e.thread_id, e.subject,
               c.email as contact_email, c.name as contact_name
        from campaign_emails e
        join outreach_campaigns cmp on e.campaign_id = cmp.id
        join contacts c on e.contact_id = c.id
        where cmp.user_id = $1 and e.status = 'sent' and e.replied_at is null and e.thread_id is not null
      `,
      [userId],
    );

    if (pendingEmails.rowCount === 0) return;

    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET');
    const refreshToken = this.secrets.decrypt(account.encrypted_refresh_token);

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId || '',
        client_secret: clientSecret || '',
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!tokenResponse.ok) return;
    const tokenData = (await tokenResponse.json()) as { access_token: string };
    const accessToken = tokenData.access_token;

    for (const email of pendingEmails.rows) {
      try {
        const threadRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/threads/${email.thread_id}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );

        if (!threadRes.ok) continue;
        const threadData = (await threadRes.json()) as { messages: any[] };

        if (threadData.messages && threadData.messages.length > 1) {
          const contactEmailNorm = email.contact_email.trim().toLowerCase();

          const reply = threadData.messages.find((msg) => {
            const headers = msg.payload?.headers || [];
            const fromHeader =
              headers.find((h: any) => h.name.toLowerCase() === 'from')
                ?.value || '';
            return fromHeader.toLowerCase().includes(contactEmailNorm);
          });

          if (reply) {
            const dateStr = reply.internalDate || Date.now().toString();
            const repliedAt = new Date(Number(dateStr));

            await this.repo['database'].query(
              'update campaign_emails set replied_at = $2, updated_at = now() where id = $1',
              [email.id, repliedAt],
            );

            void this.eventBus.publish(
              this.eventBus.create('reply.received', {
                userId,
                contactId: email.contact_id,
                contactName: email.contact_name,
                campaignId: email.campaign_id,
                subject: email.subject,
              }),
            );

            this.logger.log(
              `Detected reply on thread ${email.thread_id} from ${email.contact_email}`,
            );
          }
        }
      } catch (e) {
        this.logger.error(`Error checking reply for email ${email.id}`, e);
      }
    }
  }

  // --- ANALYTICS & INSIGHTS ---
  async getCampaignAnalytics(userId: string) {
    return this.repo.getCampaignAnalytics(userId);
  }

  async getContactAnalytics(userId: string) {
    return this.repo.getContactAnalytics(userId);
  }

  async getTemplateAnalytics(
    userId: string,
    startDate?: string,
    endDate?: string,
  ) {
    return this.repo.getTemplateAnalytics(userId, startDate, endDate);
  }

  async getOverallAnalytics(userId: string) {
    return this.repo.getOverallAnalytics(userId);
  }

  async getContactTimeline(userId: string, contactId: string) {
    return this.repo.getContactTimeline(userId, contactId);
  }

  async getRecentCampaigns(userId: string) {
    return this.repo.getRecentCampaigns(userId);
  }

  async getContactInsights(userId: string, contactId: string) {
    const contact = await this.repo.findContactById(userId, contactId);
    if (!contact) throw new BadRequestException('Contact not found');

    const sentEmails = await this.repo['database'].query<{
      id: string;
      subject: string;
      status: string;
      sent_at: Date | null;
      replied_at: Date | null;
      error: string | null;
    }>(
      `
        select e.id, e.subject, e.status, e.sent_at, e.replied_at, e.error
        from campaign_emails e
        join outreach_campaigns c on e.campaign_id = c.id
        where c.user_id = $1 and e.contact_id = $2
        order by e.created_at desc
      `,
      [userId, contactId],
    );

    const totalSent = sentEmails.rows.filter((e) => e.status === 'sent').length;
    const totalReplies = sentEmails.rows.filter(
      (e) => e.replied_at !== null,
    ).length;
    const totalFailed = sentEmails.rows.filter(
      (e) => e.status === 'failed',
    ).length;
    const lastOutreach =
      sentEmails.rows.find((e) => e.status === 'sent')?.sent_at || null;

    const suggestions: string[] = [];
    if (sentEmails.rowCount === 0) {
      suggestions.push('Draft initial outreach email');
      suggestions.push('Enroll in a follow-up sequence');
    } else {
      const lastEmail = sentEmails.rows[0];
      if (lastEmail.status === 'failed') {
        suggestions.push('Verify email address spelling');
        suggestions.push(
          'Resolve delivery error: ' + (lastEmail.error || 'unknown'),
        );
      } else if (lastEmail.replied_at) {
        suggestions.push('Review reply and draft response');
        suggestions.push('Add internal candidate notes');
      } else if (lastEmail.status === 'sent') {
        const sentTime = lastEmail.sent_at
          ? new Date(lastEmail.sent_at).getTime()
          : 0;
        const diffDays = (Date.now() - sentTime) / (1000 * 60 * 60 * 24);
        if (diffDays >= 3) {
          suggestions.push('Send a friendly follow-up email');
          suggestions.push('Enroll in automated follow-up sequence');
        } else {
          suggestions.push('Await reply from candidate');
        }
      }
    }

    const timeline = sentEmails.rows.map((e) => ({
      id: e.id,
      type: e.replied_at
        ? 'reply'
        : e.status === 'failed'
          ? 'fail'
          : 'outreach',
      title: e.replied_at
        ? 'Candidate Replied'
        : e.status === 'failed'
          ? 'Email Bounced'
          : 'Email Sent',
      description: e.subject,
      timestamp: e.replied_at || e.sent_at || new Date(),
    }));

    return {
      contact: {
        id: contact.id,
        name: contact.name,
        email: contact.email,
        organization: contact.organization,
        role: contact.role,
        linkedin: contact.linkedin,
        phone: contact.phone,
        tags: contact.tags,
      },
      interactionCount: totalSent + totalReplies + totalFailed,
      lastOutreachDate: lastOutreach,
      replyCount: totalReplies,
      replyHistory: sentEmails.rows
        .filter((e) => e.replied_at !== null)
        .map((e) => ({
          subject: 'Re: ' + e.subject,
          repliedAt: e.replied_at,
        })),
      suggestedNextActions: suggestions,
      timeline,
    };
  }

  async getResumeFile(
    userId: string,
    id: string,
  ): Promise<{ name: string; buffer: Buffer; mimeType: string } | null> {
    const result = await this.repo['database'].query<{
      name: string;
      file_path: string;
      mime_type: string;
    }>(
      'select name, file_path, mime_type from resumes where user_id = $1 and id = $2',
      [userId, id],
    );
    const row = result.rows[0];
    if (!row) return null;

    try {
      const buffer = await readFile(row.file_path);
      return {
        name: row.name,
        buffer,
        mimeType: row.mime_type,
      };
    } catch (e) {
      return null;
    }
  }
}
