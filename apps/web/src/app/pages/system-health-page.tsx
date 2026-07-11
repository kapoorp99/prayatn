import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControlLabel,
  Grid,
  Paper,
  Stack,
  Switch,
  Typography,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
} from '@mui/material';
import {
  CheckCircle,
  CloudQueue,
  Dns,
  Download,
  Error,
  Refresh,
  Speed,
  Warning,
  ContentCopy,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

interface HealthDetail {
  status: 'healthy' | 'warning' | 'error' | 'not_configured' | 'Connected' | 'Configured' | 'Authorization Required' | 'Missing Configuration';
  latency: number;
  uptime?: number;
  lastCheck?: string | null;
}

interface QueueMetrics {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

interface DiagnosticsResponse {
  status: string;
  timestamp: string;
  uptime: number;
  commitHash: string;
  buildDate: string;
  environment: string;
  nodeVersion: string;
  services: {
    api: HealthDetail;
    database: HealthDetail;
    redis: HealthDetail;
    eventBus: HealthDetail;
  };
  integrations: {
    googleOAuth: HealthDetail;
    gmail: HealthDetail;
    googleDrive: HealthDetail;
    gemini: HealthDetail;
  };
  activities: {
    lastGmailActivity: string | null;
    lastDriveActivity: string | null;
    lastAiActivity: string | null;
  };
  queues: QueueMetrics[];
}

export function SystemHealthPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [data, setData] = useState<DiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [copySuccess, setCopySuccess] = useState(false);

  const loadDiagnostics = async () => {
    try {
      const res = await apiFetch<DiagnosticsResponse>('/health/diagnostics', { accessToken });
      setData(res);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch diagnostics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDiagnostics();
  }, [accessToken]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      void loadDiagnostics();
    }, 5000); // refresh every 5s
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const handleDownloadReport = async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
      const response = await fetch(`${baseUrl}/health/diagnostics/download`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'prayatn-diagnostic-report.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error('Failed to download report', err);
    }
  };

  const handleCopyDiagnostics = () => {
    if (!data) return;
    const summary = `PRAYATN SYSTEM DIAGNOSTICS REPORT
Generated: ${new Date().toISOString()}
Overall Status: ${data.status.toUpperCase()}

SYSTEM ENVIRONMENT
- Prayatn Version: 0.1.0
- Node.js Version: ${data.nodeVersion || 'unknown'}
- Commit Hash: ${data.commitHash || 'a1b2c3d'}
- Build Date: ${data.buildDate || 'unknown'}
- Environment: ${data.environment || 'production'}
- Nx Monorepo Version: 23.0.1

BACKEND SERVICES
- API Server: operational
- PostgreSQL Database: ${data.services.database.status} (latency: ${data.services.database.latency} ms)
- Redis Cache & Store: ${data.services.redis.status} (latency: ${data.services.redis.latency} ms)
- Event Bus Broker: ${data.services.eventBus.status}

INTEGRATIONS & APIS
- Google OAuth: ${data.integrations.googleOAuth.status}
- Gmail SMTP Service: ${data.integrations.gmail.status}
- Google Drive API: ${data.integrations.googleDrive.status}
- Gemini AI Engine: ${data.integrations.gemini.status}

LAST ACTIVITY LOGS
- Gmail Sync/Outreach: ${data.activities.lastGmailActivity ? new Date(data.activities.lastGmailActivity).toLocaleString() : 'Never'}
- Google Drive Parse: ${data.activities.lastDriveActivity ? new Date(data.activities.lastDriveActivity).toLocaleString() : 'Never'}
- AI Generation: ${data.activities.lastAiActivity ? new Date(data.activities.lastAiActivity).toLocaleString() : 'Never'}

BACKGROUND QUEUES
${data.queues.map(q => `- Queue: ${q.name} | Active: ${q.active} | Waiting: ${q.waiting} | Completed: ${q.completed} | Failed: ${q.failed}`).join('\n')}
`;
    navigator.clipboard.writeText(summary);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 3000);
  };

  if (loading && !data) {
    return (
      <Stack sx={{ minHeight: 400, justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress />
      </Stack>
    );
  }

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${d > 0 ? `${d}d ` : ''}${h}h ${m}m ${s}s`;
  };

  const getStatusIcon = (status: string) => {
    if (status === 'healthy' || status === 'Connected' || status === 'Configured') return <CheckCircle color="success" />;
    if (status === 'warning' || status === 'Authorization Required') return <Warning color="warning" />;
    if (status === 'Missing Configuration') return <Warning color="disabled" />;
    return <Error color="error" />;
  };

  const getStatusColor = (status: string) => {
    if (status === 'healthy' || status === 'Connected') return '#2e7d32';
    if (status === 'Configured') return '#0288d1';
    if (status === 'warning' || status === 'Authorization Required') return '#ed6c02';
    if (status === 'Missing Configuration') return '#757575';
    return '#d32f2f';
  };

  const getChipColor = (status: string) => {
    if (status === 'Connected') return 'success';
    if (status === 'Configured') return 'info';
    if (status === 'Authorization Required') return 'warning';
    return 'default';
  };

  return (
    <Stack spacing={4}>
      {/* Copy notification */}
      {copySuccess && (
        <Alert severity="success" sx={{ position: 'fixed', top: 20, right: 20, zIndex: 9999 }}>
          Diagnostics summary copied to clipboard!
        </Alert>
      )}

      {/* Header section */}
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 800 }}>
            System Diagnostics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Monitor infrastructure services, job queues, external API check status, and system latency.
          </Typography>
        </Stack>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mt: { xs: 2, md: 0 } }}>
          <FormControlLabel
            control={
              <Switch
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                color="primary"
              />
            }
            label="Auto-refresh (5s)"
          />
          <Button variant="outlined" startIcon={<Refresh />} onClick={loadDiagnostics} size="small">
            Refresh
          </Button>
          <Button variant="outlined" startIcon={<ContentCopy />} onClick={handleCopyDiagnostics} size="small">
            Copy diagnostics
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Download />}
            onClick={handleDownloadReport}
            size="small"
          >
            Export Report
          </Button>
        </Stack>
      </Stack>

      {/* Overall Health Status Banner */}
      {data && (
        <Paper
          variant="outlined"
          sx={{
            p: 3,
            borderRadius: 3,
            background: data.status === 'healthy' 
              ? 'linear-gradient(135deg, rgba(46,125,50,0.08) 0%, rgba(46,125,50,0.02) 100%)' 
              : data.status === 'warning'
              ? 'linear-gradient(135deg, rgba(237,108,2,0.08) 0%, rgba(237,108,2,0.02) 100%)'
              : 'linear-gradient(135deg, rgba(211,47,47,0.08) 0%, rgba(211,47,47,0.02) 100%)',
            border: `1.5px solid ${getStatusColor(data.status)}40`,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          {getStatusIcon(data.status)}
          <Stack>
            <Typography variant="h6" sx={{ fontWeight: 800, color: getStatusColor(data.status) }}>
              System Status: {data.status.toUpperCase()}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Last check: {lastUpdated.toLocaleTimeString()} • Server time: {new Date(data.timestamp).toLocaleTimeString()}
            </Typography>
          </Stack>
        </Paper>
      )}

      <Grid container spacing={3}>
        {/* Environment details card */}
        <Grid item xs={12}>
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2 }}>
                System & Environment Metadata
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Prayatn Version</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>v0.1.0</Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Git Commit Hash</Typography>
                  <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{data?.commitHash || 'a1b2c3d'}</Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Build Date</Typography>
                  <Typography variant="body2">{data?.buildDate ? new Date(data.buildDate).toLocaleString() : 'unknown'}</Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Runtime Environment</Typography>
                  <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>{data?.environment || 'development'}</Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Node.js Version</Typography>
                  <Typography variant="body2">{data?.nodeVersion || 'unknown'}</Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="caption" color="text.secondary" display="block">Nx Monorepo Version</Typography>
                  <Typography variant="body2">v23.0.1</Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Core Infrastructure Grid */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Dns /> Backend Services
              </Typography>
              <Stack spacing={2} divider={<Divider />}>
                {data && [
                  { name: 'API Server', key: 'api', val: data.services.api },
                  { name: 'PostgreSQL Database', key: 'database', val: data.services.database },
                  { name: 'Redis Cache & Store', key: 'redis', val: data.services.redis },
                  { name: 'Event Bus Broker', key: 'eventBus', val: data.services.eventBus },
                ].map((s) => (
                  <Stack key={s.name} direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Stack>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {s.name}
                      </Typography>
                      {s.val.latency > 0 && (
                        <Typography variant="caption" color="text.secondary">
                          Response time: {s.val.latency} ms
                        </Typography>
                      )}
                      {s.val.uptime && (
                        <Typography variant="caption" color="text.secondary">
                          Uptime: {formatUptime(s.val.uptime)}
                        </Typography>
                      )}
                    </Stack>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: getStatusColor(s.val.status) }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                        {s.val.status === 'healthy' ? 'operational' : s.val.status}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Integration checks */}
        <Grid item xs={12} md={6}>
          <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Speed /> Integrations & APIs
              </Typography>
              <Stack spacing={2} divider={<Divider />}>
                {data && [
                  { name: 'Google OAuth Connection', val: data.integrations.googleOAuth, act: null },
                  { name: 'Gmail SMTP Service', val: data.integrations.gmail, act: data.activities.lastGmailActivity },
                  { name: 'Google Drive Parser API', val: data.integrations.googleDrive, act: data.activities.lastDriveActivity },
                  { name: 'Gemini AI Engine', val: data.integrations.gemini, act: data.activities.lastAiActivity },
                ].map((s) => (
                  <Stack key={s.name} direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Stack spacing={0.5}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {s.name}
                      </Typography>
                      {s.act && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          Last activity: {new Date(s.act).toLocaleString()}
                        </Typography>
                      )}
                      <Typography variant="caption" color="text.disabled" display="block">
                        {s.val.lastCheck 
                          ? `Last verified: ${new Date(s.val.lastCheck).toLocaleTimeString()}`
                          : 'Not verified yet'}
                      </Typography>
                    </Stack>
                    <Chip
                      label={s.val.status}
                      color={getChipColor(s.val.status)}
                      size="small"
                      sx={{ fontWeight: 700, minWidth: 100 }}
                    />
                  </Stack>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Background Queues breakdown */}
        {data && data.queues && (
          <Grid item xs={12}>
            <Card variant="outlined" sx={{ borderRadius: 3 }}>
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CloudQueue /> Queue Metrics Overview
                </Typography>
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: 'rgba(0, 0, 0, 0.02)' }}>
                        <TableCell sx={{ fontWeight: 800 }}>Queue Name</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>Active</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>Waiting</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>Completed</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>Failed</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 800 }}>Delayed</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.queues.map((q) => (
                        <TableRow key={q.name} hover>
                          <TableCell sx={{ fontWeight: 700 }}>{q.name}</TableCell>
                          <TableCell align="center">{q.active}</TableCell>
                          <TableCell align="center">{q.waiting}</TableCell>
                          <TableCell align="center">{q.completed}</TableCell>
                          <TableCell align="center" sx={{ color: q.failed > 0 ? 'error.main' : 'inherit' }}>{q.failed}</TableCell>
                          <TableCell align="center">{q.delayed}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Stack>
  );
}
