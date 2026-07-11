import {
  Card,
  CardContent,
  Chip,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { CheckCircle, Assignment } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import type { ResumeAnalysisDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function AnalysesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [analyses, setAnalyses] = useState<ResumeAnalysisDto[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const list = await apiFetch<ResumeAnalysisDto[]>('/analyses', {
          accessToken,
        });
        setAnalyses(list);
      } catch (err) {
        console.error(err);
      }
    };
    void load();
  }, []);

  return (
    <Stack spacing={3}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        ATS Analyses History
      </Typography>

      {analyses.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}>
          <Typography color="text.secondary">
            No analyses performed yet. Navigate to your Resumes and click 'Run ATS Analysis'!
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {analyses.map((an) => (
            <Grid item xs={12} key={an.id}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Stack spacing={0.5}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Assignment color="action" />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          ATS Scorecard
                        </Typography>
                        <Chip
                          label={`${an.atsScore}% Score`}
                          color={
                            an.atsScore >= 80
                              ? 'success'
                              : an.atsScore >= 50
                              ? 'warning'
                              : 'error'
                          }
                          size="small"
                        />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Performed: {new Date(an.createdAt).toLocaleString()}
                      </Typography>
                    </Stack>
                  </Stack>

                  <Grid container spacing={2} sx={{ mt: 1 }}>
                    <Grid item xs={12} md={6}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        Missing Skills
                      </Typography>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                        {an.missingSkills.length === 0 ? (
                          <Typography variant="body2" color="text.secondary">None</Typography>
                        ) : (
                          an.missingSkills.map((s, i) => (
                            <Chip key={i} label={s} size="small" color="error" variant="outlined" />
                          ))
                        )}
                      </Stack>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        Top Recommendations
                      </Typography>
                      <List dense>
                        {an.suggestions.slice(0, 3).map((s, i) => (
                          <ListItem key={i} disableGutters sx={{ py: 0.2 }}>
                            <ListItemText
                              primary={s}
                              primaryTypographyProps={{ variant: 'body2' }}
                            />
                          </ListItem>
                        ))}
                      </List>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
