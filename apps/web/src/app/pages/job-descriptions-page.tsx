import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Delete, Edit, Add, Link as LinkIcon } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import type { JobDescriptionDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function JobDescriptionsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [jds, setJds] = useState<JobDescriptionDto[]>([]);
  const [open, setOpen] = useState(false);
  const [editingJd, setEditingJd] = useState<JobDescriptionDto | null>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [rawText, setRawText] = useState('');
  const [url, setUrl] = useState('');

  const load = async () => {
    try {
      const list = await apiFetch<JobDescriptionDto[]>('/job-descriptions', {
        accessToken,
      });
      setJds(list);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleOpen = (jd?: JobDescriptionDto) => {
    if (jd) {
      setEditingJd(jd);
      setTitle(jd.title);
      setCompany(jd.company || '');
      setRawText(jd.rawText);
      setUrl(jd.url || '');
    } else {
      setEditingJd(null);
      setTitle('');
      setCompany('');
      setRawText('');
      setUrl('');
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingJd(null);
  };

  const handleSave = async () => {
    try {
      if (editingJd) {
        await apiFetch(`/job-descriptions/${editingJd.id}`, {
          method: 'PUT',
          accessToken,
          body: JSON.stringify({ title, company, rawText, url }),
        });
      } else {
        await apiFetch('/job-descriptions', {
          method: 'POST',
          accessToken,
          body: JSON.stringify({ title, company, rawText, url }),
        });
      }
      void load();
      handleClose();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this job description?')) return;
    try {
      await apiFetch(`/job-descriptions/${id}`, {
        method: 'DELETE',
        accessToken,
      });
      void load();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Job Descriptions
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => handleOpen()}
          sx={{ borderRadius: 2 }}
        >
          Add Job Description
        </Button>
      </Stack>

      {jds.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}>
          <Typography color="text.secondary">
            No job descriptions saved yet. Add one to start analyzing your resumes!
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {jds.map((jd) => (
            <Grid item xs={12} md={6} key={jd.id}>
              <Card variant="outlined" sx={{ borderRadius: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Stack>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {jd.title}
                      </Typography>
                      {jd.company && (
                        <Typography variant="subtitle1" color="text.secondary">
                          {jd.company}
                        </Typography>
                      )}
                    </Stack>
                    <Stack direction="row" spacing={0.5}>
                      {jd.url && (
                        <IconButton
                          size="small"
                          href={jd.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <LinkIcon fontSize="small" />
                        </IconButton>
                      )}
                      <IconButton size="small" onClick={() => handleOpen(jd)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => handleDelete(jd.id)}>
                        <Delete fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mt: 2,
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {jd.rawText}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Save / Edit Dialog */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingJd ? 'Edit Job Description' : 'Add Job Description'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Job Title"
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <TextField
              label="Company Name"
              fullWidth
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
            <TextField
              label="Job Posting URL"
              fullWidth
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <TextField
              label="Job Description Text"
              fullWidth
              multiline
              rows={12}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              required
              helperText="Paste the full job description details here"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!title || !rawText}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
