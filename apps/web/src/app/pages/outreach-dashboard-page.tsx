import {
  Box,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
  Chip,
} from '@mui/material';
import {
  Campaign,
  Send,
  Warning,
  Pending,
  BarChart,
  Email,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

interface Stats {
  activeCampaigns: number;
  emailsQueued: number;
  emailsSent: number;
  failedDeliveries: number;
}

export function OutreachDashboardPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [next, recent] = await Promise.all([
          apiFetch<Stats>('/outreach/dashboard', { accessToken }),
          apiFetch<any[]>('/outreach/campaigns/recent', { accessToken }),
        ]);
        setStats(next);
        setRecentCampaigns(recent);
      } catch (err) {
        console.error('Failed to load stats', err);
      } finally {
        setLoading(false);
      }
    };
    void loadStats();
  }, [accessToken]);

  if (loading) {
    return (
      <Stack sx={{ minHeight: 400, justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress />
      </Stack>
    );
  }

  const statCards = [
    {
      title: 'Active Campaigns',
      value: stats?.activeCampaigns ?? 0,
      icon: <Campaign sx={{ fontSize: 32, color: '#3f51b5' }} />,
      bg: 'linear-gradient(135deg, rgba(63, 81, 181, 0.08) 0%, rgba(63, 81, 181, 0.02) 100%)',
      borderColor: '#3f51b5',
    },
    {
      title: 'Emails Sent',
      value: stats?.emailsSent ?? 0,
      icon: <Send sx={{ fontSize: 32, color: '#2e7d32' }} />,
      bg: 'linear-gradient(135deg, rgba(46, 125, 50, 0.08) 0%, rgba(46, 125, 50, 0.02) 100%)',
      borderColor: '#2e7d32',
    },
    {
      title: 'Emails Queued',
      value: stats?.emailsQueued ?? 0,
      icon: <Pending sx={{ fontSize: 32, color: '#ed6c02' }} />,
      bg: 'linear-gradient(135deg, rgba(237, 108, 2, 0.08) 0%, rgba(237, 108, 2, 0.02) 100%)',
      borderColor: '#ed6c02',
    },
    {
      title: 'Failed Deliveries',
      value: stats?.failedDeliveries ?? 0,
      icon: <Warning sx={{ fontSize: 32, color: '#d32f2f' }} />,
      bg: 'linear-gradient(135deg, rgba(211, 47, 47, 0.08) 0%, rgba(211, 47, 47, 0.02) 100%)',
      borderColor: '#d32f2f',
    },
  ];

  return (
    <Stack spacing={4}>
      {/* Gradient Welcome Banner */}
      <Paper
        sx={{
          p: 4,
          borderRadius: 4,
          background: 'linear-gradient(135deg, #111827 0%, #1f2937 100%)',
          color: '#ffffff',
          boxShadow: '0px 10px 30px rgba(0, 0, 0, 0.1)',
        }}
      >
        <Stack spacing={1}>
          <Typography variant="h4" sx={{ fontWeight: 800 }}>
            Outreach Workspace
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.8, maxWidth: 600 }}>
            Organize contact lists, personalize emails utilizing Gemini, and launch outreach campaigns directly from your inbox.
          </Typography>
        </Stack>
      </Paper>

      {/* Stats Summary Grid */}
      <Grid container spacing={3}>
        {statCards.map((card, i) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
            <Card
              variant="outlined"
              sx={{
                borderRadius: 3,
                background: card.bg,
                border: `1.5px solid ${card.borderColor}33`,
                transition: 'transform 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.05)',
                },
              }}
            >
              <CardContent>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                      {card.title}
                    </Typography>
                    <Typography variant="h3" sx={{ fontWeight: 800, mt: 1 }}>
                      {card.value}
                    </Typography>
                  </Stack>
                  {card.icon}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Details Row */}
      <Grid container spacing={3}>
        {/* Recent Deliveries */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Stack direction="row" sx={{ alignItems: 'center', mb: 2 }} spacing={1}>
                <BarChart />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Recent Delivery Log
                </Typography>
              </Stack>
              {recentCampaigns.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, borderRadius: 2, textAlign: 'center', bgcolor: '#fbfbfb' }}>
                  <Email sx={{ fontSize: 40, color: 'text.secondary', mb: 1 }} />
                  <Typography variant="body2" color="text.secondary">
                    Launch a campaign to view live delivery statistics, tracking, and automatic Gmail labeling results.
                  </Typography>
                </Paper>
              ) : (
                <Stack spacing={2}>
                  {recentCampaigns.map((c) => (
                    <Paper
                      key={c.id}
                      variant="outlined"
                      sx={{
                        p: 2,
                        borderRadius: 3,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Stack spacing={0.5}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 705 }}>
                          {c.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {c.sent} sent • {c.failed} failed • {c.total} total
                        </Typography>
                      </Stack>
                      <Chip
                        label={c.status}
                        color={c.status === 'completed' ? 'success' : c.status === 'processing' ? 'warning' : 'default'}
                        size="small"
                      />
                    </Paper>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Instructions */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Getting Started
              </Typography>
              <List>
                <ListItem sx={{ px: 0 }}>
                  <ListItemText
                    primary="1. Connect Gmail Account"
                    secondary="Ensure your Google integration is linked in Settings > Connected Accounts."
                  />
                </ListItem>
                <ListItem sx={{ px: 0 }}>
                  <ListItemText
                    primary="2. Import Contacts"
                    secondary="Upload your CSV sheet containing candidate or recruiter emails."
                  />
                </ListItem>
                <ListItem sx={{ px: 0 }}>
                  <ListItemText
                    primary="3. Write Reusable Templates"
                    secondary="Define placeholders like {{Name}} or {{Role}} to automate copy."
                  />
                </ListItem>
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}
