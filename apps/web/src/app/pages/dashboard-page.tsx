import {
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
} from '@mui/material';
import {
  Description,
  Work,
  Analytics,
  CheckCircle,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import type {
  ResumeDto,
  ResumeAnalysisDto,
  ResumeWorkspaceStatsDto,
} from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function DashboardPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [stats, setStats] = useState<ResumeWorkspaceStatsDto | null>(null);
  const [outreachCount, setOutreachCount] = useState(0);
  const [recentResumes, setRecentResumes] = useState<ResumeDto[]>([]);
  const [recentAnalyses, setRecentAnalyses] = useState<ResumeAnalysisDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const statsData = await apiFetch<ResumeWorkspaceStatsDto>('/resumes/stats', {
          accessToken,
        });
        setStats(statsData);

        const resumes = await apiFetch<ResumeDto[]>('/resumes', { accessToken });
        setRecentResumes(resumes.slice(0, 5));

        const analyses = await apiFetch<ResumeAnalysisDto[]>('/analyses', {
          accessToken,
        });
        setRecentAnalyses(analyses.slice(0, 5));

        try {
          const outreachStats = await apiFetch<any>('/outreach/dashboard', { accessToken });
          setOutreachCount(outreachStats?.activeCampaigns || 0);
        } catch (e) {
          console.error('Failed to load outreach stats', e);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    void loadDashboard();
  }, []);

  if (loading) {
    return (
      <Stack sx={{ alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
        <CircularProgress />
      </Stack>
    );
  }

  return (
    <Stack spacing={4}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Dashboard
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={3}>
        <Grid item xs={12} sm={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, display: 'flex', alignItems: 'center' }}>
            <Description fontSize="large" color="primary" sx={{ mr: 2 }} />
            <Stack>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {stats?.resumeCount ?? 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Resumes Saved
              </Typography>
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, display: 'flex', alignItems: 'center' }}>
            <Work fontSize="large" color="success" sx={{ mr: 2 }} />
            <Stack>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {stats?.jobDescriptionCount ?? 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Job Descriptions
              </Typography>
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, display: 'flex', alignItems: 'center' }}>
            <Analytics fontSize="large" color="info" sx={{ mr: 2 }} />
            <Stack>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {stats?.analysisCount ?? 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                ATS Analyses
              </Typography>
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, display: 'flex', alignItems: 'center' }}>
            <Analytics fontSize="large" color="secondary" sx={{ mr: 2 }} />
            <Stack>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {outreachCount}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Active Campaigns
              </Typography>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {/* Recent Activity lists */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Recently Uploaded Resumes
              </Typography>
              {recentResumes.length === 0 ? (
                <Typography color="text.secondary" variant="body2">No resumes uploaded yet.</Typography>
              ) : (
                <List dense>
                  {recentResumes.map((res) => (
                    <ListItem key={res.id} divider>
                      <ListItemText
                        primary={res.name}
                        secondary={`Size: ${(res.fileSize / 1024).toFixed(1)} KB | Status: ${res.parsingStatus}`}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Recent Analyses
              </Typography>
              {recentAnalyses.length === 0 ? (
                <Typography color="text.secondary" variant="body2">No analyses performed yet.</Typography>
              ) : (
                <List dense>
                  {recentAnalyses.map((an) => (
                    <ListItem key={an.id} divider>
                      <ListItemText
                        primary={`ATS Compatibility Scorecard`}
                        secondary={`Score: ${an.atsScore}% | Checked: ${new Date(an.createdAt).toLocaleDateString()}`}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}
