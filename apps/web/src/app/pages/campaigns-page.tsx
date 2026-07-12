import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add,
  Campaign,
  CheckCircle,
  Error,
  HourglassEmpty,
  Launch,
  Schedule,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';
import { CommonTable } from '../components/common-table';

interface CampaignDto {
  id: string;
  name: string;
  template_id: string;
  sender_account_id: string;
  status: 'draft' | 'processing' | 'completed' | 'failed';
  total: number;
  sent: number;
  failed: number;
  queued: number;
  created_at: string;
}

interface ConnectedAccount {
  id: string;
  email: string;
  displayName: string | null;
  scopes: string[];
}

interface Contact {
  id: string;
  name: string;
  email: string;
  role: string | null;
  organization: string | null;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
}

interface ContactGroup {
  id: string;
  name: string;
  description: string | null;
}

export function CampaignsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [sequences, setSequences] = useState<any[]>([]);
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [resumes, setResumes] = useState<any[]>([]);

  const [message, setMessage] = useState<string | null>(null);

  // Wizard State
  const [openWizard, setOpenWizard] = useState(false);
  const [activeStep, setActiveStep] = useState(0);

  // Form selections
  const [campaignName, setCampaignName] = useState('');
  const [outreachType, setOutreachType] = useState<'template' | 'sequence'>(
    'template',
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedSequenceId, setSelectedSequenceId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [campaignGroupId, setCampaignGroupId] = useState('');
  const [personalizeWithAI, setPersonalizeWithAI] = useState(false);
  const [customAiInstructions, setCustomAiInstructions] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState('');

  // Reschedule state
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false);
  const [rescheduleCampaignId, setRescheduleCampaignId] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');

  // AI Outreach Assistant states
  const [openAiAssistant, setOpenAiAssistant] = useState(false);
  const [aiAssistantContactId, setAiAssistantContactId] = useState('');
  const [aiAssistantTemplateId, setAiAssistantTemplateId] = useState('');
  const [aiAssistantInstructions, setAiAssistantInstructions] = useState('');
  const [generatedSubject, setGeneratedSubject] = useState('');
  const [generatedBody, setGeneratedBody] = useState('');
  const [isGeneratingEmail, setIsGeneratingEmail] = useState(false);

  const loadData = async () => {
    try {
      const fetchedCampaigns = await apiFetch<CampaignDto[]>(
        '/outreach/campaigns',
        { accessToken },
      );
      setCampaigns(fetchedCampaigns);

      const fetchedAccounts = await apiFetch<ConnectedAccount[]>(
        '/integrations/google/accounts',
        { accessToken },
      );
      setAccounts(
        fetchedAccounts.filter((acc) =>
          acc.scopes.some((s) => s.toLowerCase().includes('gmail')),
        ),
      );

      const fetchedContacts = await apiFetch<Contact[]>('/outreach/contacts', {
        accessToken,
      });
      setContacts(fetchedContacts);

      const fetchedTemplates = await apiFetch<EmailTemplate[]>(
        '/outreach/templates',
        { accessToken },
      );
      setTemplates(fetchedTemplates);

      const fetchedSequences = await apiFetch<any[]>('/outreach/sequences', {
        accessToken,
      });
      setSequences(fetchedSequences);

      const fetchedGroups = await apiFetch<ContactGroup[]>('/outreach/groups', {
        accessToken,
      });
      setGroups(fetchedGroups);

      const fetchedResumes = await apiFetch<any[]>('/resumes', { accessToken });
      setResumes(fetchedResumes);
    } catch (err) {
      console.error('Failed to load campaigns wizard data', err);
    }
  };

  useEffect(() => {
    void loadData();
  }, [accessToken]);

  const handleNext = () => {
    if (activeStep === 0) {
      if (!campaignName || !selectedAccountId) {
        alert('Please fill out all Campaign setup fields.');
        return;
      }
      if (outreachType === 'template' && !selectedTemplateId) {
        alert('Please select a Template.');
        return;
      }
      if (outreachType === 'sequence' && !selectedSequenceId) {
        alert('Please select a Sequence.');
        return;
      }
    }
    if (activeStep === 1 && selectedContactIds.length === 0) {
      alert('Please select at least one recipient.');
      return;
    }
    setActiveStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleLaunch = async () => {
    try {
      await apiFetch('/outreach/campaigns', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          name: campaignName,
          templateId: outreachType === 'template' ? selectedTemplateId : null,
          sequenceId: outreachType === 'sequence' ? selectedSequenceId : null,
          senderAccountId: selectedAccountId,
          recipientIds: selectedContactIds,
          personalizeWithAI:
            outreachType === 'template' ? personalizeWithAI : false,
          customAiInstructions:
            outreachType === 'template' ? customAiInstructions : '',
          scheduledAt: scheduledAt || null,
          resumeId: selectedResumeId || null,
        }),
      });
      setMessage(
        scheduledAt
          ? 'Campaign scheduled successfully.'
          : 'Campaign launched successfully in the background.',
      );
      setOpenWizard(false);
      setCampaignName('');
      setSelectedTemplateId('');
      setSelectedSequenceId('');
      setOutreachType('template');
      setScheduledAt('');
      setSelectedAccountId('');
      setSelectedContactIds([]);
      setPersonalizeWithAI(false);
      setCustomAiInstructions('');
      setSelectedResumeId('');
      setActiveStep(0);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to launch campaign');
    }
  };

  const handleCancelSchedule = async (campaignId: string) => {
    if (
      !window.confirm(
        'Are you sure you want to cancel the schedule for this campaign?',
      )
    )
      return;
    try {
      await apiFetch(`/outreach/campaigns/${campaignId}/cancel-schedule`, {
        method: 'POST',
        accessToken,
      });
      setMessage('Campaign schedule cancelled.');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to cancel schedule');
    }
  };

  const handleOpenReschedule = (campaign: CampaignDto) => {
    setRescheduleCampaignId(campaign.id);
    setRescheduleTime(
      campaign.scheduled_at
        ? new Date(campaign.scheduled_at).toISOString().slice(0, 16)
        : '',
    );
    setRescheduleDialogOpen(true);
  };

  const handleSaveReschedule = async () => {
    if (!rescheduleTime) {
      alert('Please select a date and time.');
      return;
    }
    try {
      await apiFetch(`/outreach/campaigns/${rescheduleCampaignId}/schedule`, {
        method: 'PATCH',
        accessToken,
        body: JSON.stringify({ scheduledAt: rescheduleTime }),
      });
      setMessage('Campaign rescheduled successfully.');
      setRescheduleDialogOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to reschedule campaign');
    }
  };

  const handleSelectContact = (id: string) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleGenerateOutreachEmail = async () => {
    if (!aiAssistantContactId || !aiAssistantTemplateId) {
      alert('Please select both a Contact and a Template.');
      return;
    }
    setIsGeneratingEmail(true);
    try {
      const contact = contacts.find((c) => c.id === aiAssistantContactId);
      const template = templates.find((t) => t.id === aiAssistantTemplateId);
      if (!contact || !template) return;

      const templateBody = await apiFetch<any>(
        `/outreach/templates/${aiAssistantTemplateId}`,
        { accessToken },
      ).then((res) => res || { body: '', subject: '' });

      const result = await apiFetch<{ subject: string; body: string }>(
        '/ai/outreach/generate',
        {
          method: 'POST',
          accessToken,
          body: JSON.stringify({
            contactName: contact.name,
            contactInfo: `${contact.role || ''} at ${contact.organization || ''}. ${aiAssistantInstructions ? `Instructions: ${aiAssistantInstructions}` : ''}`,
            campaignTemplateBody: templateBody.body || '',
            subjectTemplate: templateBody.subject || '',
          }),
        },
      );
      setGeneratedSubject(result.subject);
      setGeneratedBody(result.body);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to generate personalized email.');
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  const columns = [
    {
      id: 'name',
      label: 'Campaign Name',
      render: (row: CampaignDto) => (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Campaign color="primary" />
          <Typography sx={{ fontWeight: 700 }}>{row.name}</Typography>
        </Stack>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      render: (row: CampaignDto) => {
        switch (row.status) {
          case 'completed':
            return (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: 'center', color: 'success.main' }}
              >
                <CheckCircle fontSize="inherit" />
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Completed
                </Typography>
              </Stack>
            );
          case 'scheduled':
            return (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: 'center', color: 'secondary.main' }}
              >
                <Schedule fontSize="inherit" />
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Scheduled
                </Typography>
              </Stack>
            );
          case 'processing':
            return (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: 'center', color: 'warning.main' }}
              >
                <HourglassEmpty fontSize="inherit" />
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  Sending...
                </Typography>
              </Stack>
            );
          default:
            return (
              <Stack
                direction="row"
                spacing={0.5}
                sx={{ alignItems: 'center', color: 'text.secondary' }}
              >
                <HourglassEmpty fontSize="inherit" />
                <Typography variant="caption">{row.status}</Typography>
              </Stack>
            );
        }
      },
    },
    {
      id: 'progress',
      label: 'Delivery Stats (Sent / Failed / Total)',
      render: (row: CampaignDto) => (
        <Typography variant="body2">
          {row.sent} sent | {row.failed} failed | {row.total} total
        </Typography>
      ),
    },
    {
      id: 'created_at',
      label: 'Launched / Scheduled',
      render: (row: CampaignDto) => {
        if (row.status === 'scheduled' && row.scheduled_at) {
          return (
            <Typography
              variant="body2"
              sx={{ color: 'secondary.main', fontWeight: 600 }}
            >
              {new Date(row.scheduled_at).toLocaleString()}
            </Typography>
          );
        }
        return new Date(row.created_at).toLocaleString();
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row: CampaignDto) => {
        if (row.status === 'scheduled') {
          return (
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleOpenReschedule(row)}
              >
                Reschedule
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                onClick={() => handleCancelSchedule(row.id)}
              >
                Cancel
              </Button>
            </Stack>
          );
        }
        return null;
      },
    },
  ];

  const steps =
    outreachType === 'template'
      ? ['Setup', 'Recipients', 'Personalization', 'Review & Launch']
      : ['Setup', 'Recipients', 'Review & Launch'];

  return (
    <Stack spacing={3}>
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Outreach Campaigns
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Coordinate bulk email campaigns using connected Gmail accounts and
            custom templates.
          </Typography>
        </Stack>
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<Campaign />}
            onClick={() => setOpenAiAssistant(true)}
          >
            AI Email Writer
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setOpenWizard(true)}
          >
            New Campaign
          </Button>
        </Stack>
      </Stack>

      {message && (
        <Alert severity="success" onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      <CommonTable columns={columns} rows={campaigns} />

      {/* Campaign Wizard Dialog */}
      <Dialog
        open={openWizard}
        onClose={() => setOpenWizard(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Create Outreach Campaign
        </DialogTitle>
        <DialogContent>
          <Stepper activeStep={activeStep} sx={{ py: 2 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <Box sx={{ mt: 2, minHeight: 300 }}>
            {/* Step 0: Setup */}
            {activeStep === 0 && (
              <Stack spacing={3} sx={{ mt: 1 }}>
                <TextField
                  label="Campaign Name"
                  fullWidth
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="e.g. Q3 Recruiter Outreach"
                />

                <FormControl component="fieldset">
                  <RadioGroup
                    row
                    value={outreachType}
                    onChange={(e) => {
                      setOutreachType(
                        e.target.value as 'template' | 'sequence',
                      );
                      setSelectedTemplateId('');
                      setSelectedSequenceId('');
                    }}
                  >
                    <FormControlLabel
                      value="template"
                      control={<Radio />}
                      label="Standard Template Campaign"
                    />
                    <FormControlLabel
                      value="sequence"
                      control={<Radio />}
                      label="Automated Follow-up Sequence"
                    />
                  </RadioGroup>
                </FormControl>

                {outreachType === 'template' ? (
                  <FormControl fullWidth>
                    <InputLabel>Outreach Email Template</InputLabel>
                    <Select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      label="Outreach Email Template"
                    >
                      {templates.map((tpl) => (
                        <MenuItem key={tpl.id} value={tpl.id}>
                          {tpl.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                ) : (
                  <FormControl fullWidth>
                    <InputLabel>Follow-up Sequence</InputLabel>
                    <Select
                      value={selectedSequenceId}
                      onChange={(e) => setSelectedSequenceId(e.target.value)}
                      label="Follow-up Sequence"
                    >
                      {sequences.map((seq) => (
                        <MenuItem key={seq.id} value={seq.id}>
                          {seq.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}

                <FormControl fullWidth>
                  <InputLabel>Sender Gmail Account</InputLabel>
                  <Select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    label="Sender Gmail Account"
                  >
                    {accounts.map((acc) => (
                      <MenuItem key={acc.id} value={acc.id}>
                        {acc.displayName || acc.email} ({acc.email})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel>Attach Resume (Optional)</InputLabel>
                  <Select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    label="Attach Resume (Optional)"
                  >
                    <MenuItem value="">
                      <em>None (No Resume Attachment)</em>
                    </MenuItem>
                    {resumes.map((res) => (
                      <MenuItem key={res.id} value={res.id}>
                        {res.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 1 }}>
                  Scheduling (Optional)
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Schedule Date & Time"
                      type="datetime-local"
                      fullWidth
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Time Zone"
                      fullWidth
                      value={timezone}
                      disabled
                      helperText="Calculated from your browser timezone settings."
                    />
                  </Grid>
                </Grid>
              </Stack>
            )}

            {/* Step 1: Recipients */}
            {activeStep === 1 && (
              <Stack spacing={2} sx={{ mt: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Select Recipient Contacts ({selectedContactIds.length}{' '}
                  selected)
                </Typography>

                <FormControl fullWidth size="small">
                  <InputLabel>Select from Contact Group</InputLabel>
                  <Select
                    label="Select from Contact Group"
                    value={campaignGroupId}
                    onChange={async (e) => {
                      const groupId = e.target.value;
                      setCampaignGroupId(groupId);
                      if (!groupId) return;
                      try {
                        const members = await apiFetch<Contact[]>(
                          `/outreach/groups/${groupId}/members`,
                          { accessToken },
                        );
                        const memberIds = members.map((m) => m.id);
                        setSelectedContactIds(memberIds);
                      } catch (err) {
                        console.error('Failed to load group members', err);
                      }
                    }}
                  >
                    <MenuItem value="">-- Select Group --</MenuItem>
                    {groups.map((g) => (
                      <MenuItem key={g.id} value={g.id}>
                        {g.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TableContainer
                  component={Paper}
                  variant="outlined"
                  sx={{ maxHeight: 280, overflowY: 'auto' }}
                >
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          <Checkbox
                            checked={
                              selectedContactIds.length === contacts.length &&
                              contacts.length > 0
                            }
                            onChange={(e) =>
                              setSelectedContactIds(
                                e.target.checked
                                  ? contacts.map((c) => c.id)
                                  : [],
                              )
                            }
                          />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>
                          Organization
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {contacts.map((contact) => (
                        <TableRow
                          key={contact.id}
                          hover
                          onClick={() => handleSelectContact(contact.id)}
                        >
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={selectedContactIds.includes(contact.id)}
                            />
                          </TableCell>
                          <TableCell>{contact.name}</TableCell>
                          <TableCell>{contact.email}</TableCell>
                          <TableCell>{contact.organization || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Stack>
            )}

            {/* Step 2: AI Personalization (only for template) */}
            {outreachType === 'template' && activeStep === 2 && (
              <Stack spacing={3} sx={{ mt: 1 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={personalizeWithAI}
                      onChange={(e) => setPersonalizeWithAI(e.target.checked)}
                    />
                  }
                  label="Enable AI Personalized Email Drafting (utilizing Gemini)"
                />
                {personalizeWithAI && (
                  <TextField
                    label="Custom AI Personalization Instructions"
                    fullWidth
                    multiline
                    rows={4}
                    value={customAiInstructions}
                    onChange={(e) => setCustomAiInstructions(e.target.value)}
                    placeholder="e.g. Focus on my TypeScript & NestJS backend experience, reference their notes if available, keep tone professional."
                    helperText="Gemini will customize the templates subject/body individually for each recipient contact based on these guidelines."
                  />
                )}
              </Stack>
            )}

            {/* Review & Launch */}
            {((outreachType === 'template' && activeStep === 3) ||
              (outreachType === 'sequence' && activeStep === 2)) && (
              <Stack spacing={2} sx={{ mt: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Review Campaign Details
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">
                      Campaign Name
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {campaignName}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">
                      Outreach Type
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {outreachType === 'template'
                        ? 'Standard Template'
                        : 'Follow-up Sequence'}
                    </Typography>
                  </Grid>
                  {outreachType === 'template' ? (
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary">
                        Template Selected
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {
                          templates.find((t) => t.id === selectedTemplateId)
                            ?.name
                        }
                      </Typography>
                    </Grid>
                  ) : (
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary">
                        Sequence Selected
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {
                          sequences.find((s) => s.id === selectedSequenceId)
                            ?.name
                        }
                      </Typography>
                    </Grid>
                  )}
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">
                      Sender Account
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {accounts.find((a) => a.id === selectedAccountId)?.email}
                    </Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" color="text.secondary">
                      Recipients Count
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {selectedContactIds.length} contacts
                    </Typography>
                  </Grid>
                  {outreachType === 'template' && (
                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary">
                        AI Personalization
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {personalizeWithAI
                          ? 'Enabled (Google Gemini)'
                          : 'Disabled'}
                      </Typography>
                    </Grid>
                  )}
                  {scheduledAt && (
                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary">
                        Scheduled Send Time
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 700, color: 'secondary.main' }}
                      >
                        {new Date(scheduledAt).toLocaleString()} ({timezone})
                      </Typography>
                    </Grid>
                  )}
                </Grid>
              </Stack>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenWizard(false)}>Cancel</Button>
          <Box sx={{ flexGrow: 1 }} />
          {activeStep > 0 && <Button onClick={handleBack}>Back</Button>}
          {activeStep < steps.length - 1 ? (
            <Button variant="contained" onClick={handleNext}>
              Next
            </Button>
          ) : (
            <Button variant="contained" color="success" onClick={handleLaunch}>
              {scheduledAt ? 'Schedule Campaign' : 'Launch Campaign'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Reschedule Campaign Dialog */}
      <Dialog
        open={rescheduleDialogOpen}
        onClose={() => setRescheduleDialogOpen(false)}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          Reschedule Campaign Send Time
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2, minWidth: 280 }}>
            <TextField
              label="New Send Date & Time"
              type="datetime-local"
              fullWidth
              value={rescheduleTime}
              onChange={(e) => setRescheduleTime(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setRescheduleDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveReschedule}>
            Save Schedule
          </Button>
        </DialogActions>
      </Dialog>

      {/* AI Email Writer Assistant Dialog */}
      <Dialog
        open={openAiAssistant}
        onClose={() => setOpenAiAssistant(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          AI Personalized Outreach Writer
        </DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Personalize a template for a specific contact using your
              AI-configured preferences and professional profile details.
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Recipient Contact</InputLabel>
                  <Select
                    value={aiAssistantContactId}
                    onChange={(e) => setAiAssistantContactId(e.target.value)}
                    label="Recipient Contact"
                  >
                    {contacts.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name} ({c.email})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Outreach Template</InputLabel>
                  <Select
                    value={aiAssistantTemplateId}
                    onChange={(e) => setAiAssistantTemplateId(e.target.value)}
                    label="Outreach Template"
                  >
                    {templates.map((t) => (
                      <MenuItem key={t.id} value={t.id}>
                        {t.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <TextField
              label="Custom Instructions / Focus Areas (Optional)"
              multiline
              rows={2}
              value={aiAssistantInstructions}
              onChange={(e) => setAiAssistantInstructions(e.target.value)}
              placeholder="e.g. Focus on our conversation at the tech meetup; emphasize my Kubernetes project experience."
              fullWidth
            />

            <Button
              variant="contained"
              onClick={handleGenerateOutreachEmail}
              disabled={
                isGeneratingEmail ||
                !aiAssistantContactId ||
                !aiAssistantTemplateId
              }
            >
              {isGeneratingEmail
                ? 'Generating Personalization...'
                : 'Generate Email with AI'}
            </Button>

            {(generatedSubject || generatedBody) && (
              <Stack
                spacing={2}
                sx={{
                  mt: 2,
                  p: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  AI Personalization Result
                </Typography>
                <TextField
                  label="Subject Line"
                  value={generatedSubject}
                  onChange={(e) => setGeneratedSubject(e.target.value)}
                  fullWidth
                  size="small"
                />
                <TextField
                  label="Email Body"
                  value={generatedBody}
                  onChange={(e) => setGeneratedBody(e.target.value)}
                  multiline
                  rows={8}
                  fullWidth
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `Subject: ${generatedSubject}\n\n${generatedBody}`,
                      );
                      alert('Copied personalized email!');
                    }}
                  >
                    Copy Output
                  </Button>
                  <Button
                    variant="contained"
                    onClick={() => {
                      // Apply: Save to template drafts or download
                      setOpenAiAssistant(false);
                      setMessage(
                        'Outreach email personalization generated and copied to clipboard.',
                      );
                    }}
                  >
                    Apply to Outreach
                  </Button>
                </Stack>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenAiAssistant(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
