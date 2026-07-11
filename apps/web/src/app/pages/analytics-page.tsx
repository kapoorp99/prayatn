import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  BarChart,
  Campaign,
  CheckCircle,
  Email,
  Error,
  People,
  TrendingUp,
  AutoAwesome,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';
import { CommonTable } from '../components/common-table';

interface OverviewData {
  totalCampaigns: number;
  totalContacts: number;
  totalEmailsSent: number;
  totalEmailsFailed: number;
  totalTemplates: number;
  overallSuccessRate: number;
  dailyTrend: { day: string; sent: number; failed: number }[];
}

interface CampaignAnalytics {
  id: string;
  name: string;
  status: string;
  total: number;
  sent: number;
  failed: number;
  successRate: number;
  createdAt: string;
}

interface ContactAnalytics {
  id: string;
  name: string;
  email: string;
  emailsSent: number;
  lastContacted: string | null;
}

interface TemplateAnalytics {
  id: string;
  name: string;
  subject: string;
  timesUsed: number;
  sent: number;
  failed: number;
  replies: number;
  replyRate: number;
  successRate: number;
}

export function AnalyticsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [overview, setOverview] = useState<any | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignAnalytics[]>([]);
  const [contacts, setContacts] = useState<ContactAnalytics[]>([]);
  const [templates, setTemplates] = useState<TemplateAnalytics[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadAll = async () => {
    try {
      const [o, c, ct] = await Promise.all([
        apiFetch<any>('/outreach/analytics/overview', { accessToken }),
        apiFetch<CampaignAnalytics[]>('/outreach/analytics/campaigns', { accessToken }),
        apiFetch<ContactAnalytics[]>('/outreach/analytics/contacts', { accessToken }),
      ]);
      setOverview(o);
      setCampaigns(c);
      setContacts(ct);
    } catch (err) {
      console.error('Failed to load analytics', err);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      let url = '/outreach/analytics/templates';
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      const data = await apiFetch<TemplateAnalytics[]>(url, { accessToken });
      setTemplates(data);
    } catch (err) {
      console.error('Failed to load templates analytics', err);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [accessToken]);

  useEffect(() => {
    void loadTemplates();
  }, [startDate, endDate, accessToken]);

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
  };

  if (loading) {
    return (
      <Stack sx={{ minHeight: 400, justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress />
      </Stack>
    );
  }

  const statCards = [
    { title: 'Total Campaigns', value: overview?.totalCampaigns ?? 0, icon: <Campaign sx={{ fontSize: 32, color: '#3f51b5' }} />, color: '#3f51b5' },
    { title: 'Emails Sent', value: overview?.totalEmailsSent ?? 0, icon: <Email sx={{ fontSize: 32, color: '#2e7d32' }} />, color: '#2e7d32' },
    { title: 'Contacts Reached', value: overview?.totalContacts ?? 0, icon: <People sx={{ fontSize: 32, color: '#0288d1' }} />, color: '#0288d1' },
    { title: 'Success Rate', value: `${overview?.overallSuccessRate ?? 0}%`, icon: <TrendingUp sx={{ fontSize: 32, color: '#ed6c02' }} />, color: '#ed6c02' },
    { title: 'AI Personalizations', value: overview?.totalAiPersonalizations ?? 0, icon: <AutoAwesome sx={{ fontSize: 32, color: '#673ab7' }} />, color: '#673ab7' },
  ];

  const statusChip = (status: string) => {
    const map: Record<string, { color: 'success' | 'error' | 'warning' | 'info'; label: string }> = {
      completed: { color: 'success', label: 'Completed' },
      failed: { color: 'error', label: 'Failed' },
      processing: { color: 'warning', label: 'Processing' },
      draft: { color: 'info', label: 'Draft' },
    };
    const cfg = map[status] || { color: 'info' as const, label: status };
    return <Chip size="small" color={cfg.color} label={cfg.label} />;
  };

  const campaignColumns = [
    { id: 'name', label: 'Campaign', render: (r: CampaignAnalytics) => <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography> },
    { id: 'status', label: 'Status', render: (r: CampaignAnalytics) => statusChip(r.status) },
    { id: 'delivery', label: 'Delivery', render: (r: CampaignAnalytics) => (
      <Typography variant="body2">{r.sent} sent / {r.failed} failed / {r.total} total</Typography>
    ) },
    { id: 'successRate', label: 'Success Rate', render: (r: CampaignAnalytics) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <LinearProgress
          variant="determinate"
          value={r.successRate}
          sx={{ width: 80, height: 6, borderRadius: 3, bgcolor: '#e0e0e0' }}
          color={r.successRate >= 80 ? 'success' : r.successRate >= 50 ? 'warning' : 'error'}
        />
        <Typography variant="caption">{r.successRate}%</Typography>
      </Stack>
    ) },
    { id: 'date', label: 'Launched', render: (r: CampaignAnalytics) => (
      <Typography variant="caption" color="text.secondary">{new Date(r.createdAt).toLocaleDateString()}</Typography>
    ) },
  ];

  const contactColumns = [
    { id: 'name', label: 'Contact', render: (r: ContactAnalytics) => (
      <Stack>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography>
        <Typography variant="caption" color="text.secondary">{r.email}</Typography>
      </Stack>
    ) },
    { id: 'emailsSent', label: 'Emails Sent', render: (r: ContactAnalytics) => (
      <Chip size="small" variant="outlined" label={`${r.emailsSent} emails`} />
    ) },
    { id: 'lastContacted', label: 'Last Contacted', render: (r: ContactAnalytics) => (
      <Typography variant="caption" color="text.secondary">
        {r.lastContacted ? new Date(r.lastContacted).toLocaleDateString() : 'Never'}
      </Typography>
    ) },
  ];

  const templateColumns = [
    { id: 'name', label: 'Template', render: (r: TemplateAnalytics) => (
      <Stack>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography>
        <Typography variant="caption" color="text.secondary">{r.subject}</Typography>
      </Stack>
    ) },
    { id: 'timesUsed', label: 'Campaigns', render: (r: TemplateAnalytics) => (
      <Chip size="small" variant="outlined" label={`${r.timesUsed} campaigns`} />
    ) },
    { id: 'delivery', label: 'Delivery', render: (r: TemplateAnalytics) => (
      <Stack direction="row" spacing={0.5}>
        <Chip size="small" color="success" variant="outlined" icon={<CheckCircle />} label={`${r.sent}`} sx={{ fontSize: '0.7rem' }} />
        <Chip size="small" color="error" variant="outlined" icon={<Error />} label={`${r.failed}`} sx={{ fontSize: '0.7rem' }} />
      </Stack>
    ) },
    { id: 'replies', label: 'Replies', render: (r: TemplateAnalytics) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Chip size="small" color="primary" variant="outlined" label={`${r.replies || 0} replies`} sx={{ fontSize: '0.7rem' }} />
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'primary.main' }}>
          ({r.replyRate || 0}%)
        </Typography>
      </Stack>
    ) },
    { id: 'successRate', label: 'Success Rate', render: (r: TemplateAnalytics) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <LinearProgress
          variant="determinate"
          value={r.successRate}
          sx={{ width: 80, height: 6, borderRadius: 3, bgcolor: '#e0e0e0' }}
          color={r.successRate >= 80 ? 'success' : r.successRate >= 50 ? 'warning' : 'error'}
        />
        <Typography variant="caption">{r.successRate}%</Typography>
      </Stack>
    ) },
  ];

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Outreach Analytics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Measure outreach performance across campaigns, contacts, and templates.
          </Typography>
        </Stack>
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: '#ffffff', display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', width: { xs: '100%', md: 'auto' }, mt: { xs: 2, md: 0 } }}>
          <TextField
            label="Start Date"
            type="date"
            size="small"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 140 }}
          />
          <TextField
            label="End Date"
            type="date"
            size="small"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 140 }}
          />
          {(startDate || endDate) && (
            <Button variant="outlined" size="small" onClick={handleClearFilters}>
              Clear
            </Button>
          )}
        </Paper>
      </Stack>

      {/* Overview Cards */}
      <Grid container spacing={3}>
        {statCards.map((card) => (
          <Grid key={card.title} size={{ xs: 12, sm: 6, md: 3 }}>
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                borderLeft: `4px solid ${card.color}`,
              }}
            >
              <Box sx={{ mr: 2 }}>{card.icon}</Box>
              <Stack>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {card.value}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {card.title}
                </Typography>
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Daily Trend (simple text-based) */}
      {overview && overview.dailyTrend.length > 0 && (
        <Card variant="outlined" sx={{ borderRadius: 2 }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Email Activity (Last 30 Days)
            </Typography>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
              {overview.dailyTrend.map((d) => (
                <Paper
                  key={d.day}
                  variant="outlined"
                  sx={{
                    p: 1,
                    minWidth: 70,
                    textAlign: 'center',
                    borderRadius: 1,
                    bgcolor: d.sent > 0 ? 'rgba(46,125,50,0.08)' : 'transparent',
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {new Date(d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: '#2e7d32' }}>
                    {d.sent}
                  </Typography>
                  {d.failed > 0 && (
                    <Typography variant="caption" sx={{ color: '#d32f2f' }}>
                      {d.failed} failed
                    </Typography>
                  )}
                </Paper>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* Tabbed Data Tables */}
      <Card variant="outlined" sx={{ borderRadius: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tab label={`Campaigns (${campaigns.length})`} />
          <Tab label={`Contacts (${contacts.length})`} />
          <Tab label={`Templates (${templates.length})`} />
        </Tabs>
        <CardContent>
          {tab === 0 && <CommonTable columns={campaignColumns} rows={campaigns} />}
          {tab === 1 && <CommonTable columns={contactColumns} rows={contacts} />}
          {tab === 2 && <CommonTable columns={templateColumns} rows={templates} />}
        </CardContent>
      </Card>
    </Stack>
  );
}
