import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  FormControl,
  Select,
} from '@mui/material';
import { Add, Delete, Edit, Email } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string | null;
}

export function TemplatesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  // Dialog state
  const [openDialog, setOpenDialog] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<Partial<EmailTemplate> | null>(null);

  // AI Writing Assistant states
  const [aiAction, setAiAction] = useState<'rewrite' | 'grammar' | 'tone' | 'expand' | 'shorten' | 'summarize'>('rewrite');
  const [targetTone, setTargetTone] = useState('professional');
  const [aiResultText, setAiResultText] = useState<string | null>(null);
  const [isProcessingAi, setIsProcessingAi] = useState(false);

  const handleAssistWriting = async () => {
    if (!activeTemplate?.body) return;
    setIsProcessingAi(true);
    setAiResultText(null);
    try {
      const output = await apiFetch<string>('/ai/writing/assist', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          text: activeTemplate.body,
          action: aiAction,
          targetTone,
        }),
      });
      setAiResultText(output);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'AI Assistant failed');
    } finally {
      setIsProcessingAi(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const next = await apiFetch<EmailTemplate[]>('/outreach/templates', { accessToken });
      setTemplates(next);
    } catch (err) {
      console.error('Failed to load templates', err);
    }
  };

  useEffect(() => {
    void loadTemplates();
  }, [accessToken]);

  const handleSave = async () => {
    if (!activeTemplate?.name || !activeTemplate?.subject || !activeTemplate?.body) {
      setMessage('Name, Subject and Body are required.');
      return;
    }
    try {
      if (activeTemplate.id) {
        await apiFetch(`/outreach/templates/${activeTemplate.id}`, {
          method: 'PATCH',
          accessToken,
          body: JSON.stringify(activeTemplate),
        });
      } else {
        await apiFetch('/outreach/templates', {
          method: 'POST',
          accessToken,
          body: JSON.stringify(activeTemplate),
        });
      }
      setMessage('Template saved successfully.');
      setOpenDialog(false);
      await loadTemplates();
    } catch (err: any) {
      setMessage(err.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this template?')) return;
    try {
      await apiFetch(`/outreach/templates/${id}`, { method: 'DELETE', accessToken });
      setMessage('Template deleted successfully.');
      await loadTemplates();
    } catch (err: any) {
      setMessage(err.message || 'Failed to delete');
    }
  };

  const renderVariablesHelper = () => {
    const vars = [
      { code: '{{Name}}', desc: 'Contact name' },
      { code: '{{Organization}}', desc: 'Contact company' },
      { code: '{{Role}}', desc: 'Contact title/role' },
      { code: '{{Phone}}', desc: 'Contact phone' },
      { code: '{{Website}}', desc: 'Contact website' },
    ];
    return (
      <Paper variant="outlined" sx={{ p: 2, bgcolor: '#fbfbfb', borderRadius: 2 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>
          Available Placeholders
        </Typography>
        <Grid container spacing={1}>
          {vars.map((v) => (
            <Grid size={{ xs: 6 }} key={v.code}>
              <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>
                {v.code}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {v.desc}
              </Typography>
            </Grid>
          ))}
        </Grid>
      </Paper>
    );
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Email Templates
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Draft, organize, and preview reusable templates with dynamic variables for candidate outreach.
          </Typography>
        </Stack>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setActiveTemplate({ name: '', subject: '', body: '', category: 'General' });
            setOpenDialog(true);
          }}
        >
          Create Template
        </Button>
      </Stack>

      {message && (
        <Alert severity="info" onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      <Grid container spacing={3}>
        {templates.map((tpl) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={tpl.id}>
            <Card variant="outlined" sx={{ borderRadius: 3, display: 'flex', flexDirection: 'column', height: '100%' }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                  <Email color="primary" />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    {tpl.name}
                  </Typography>
                </Stack>
                {tpl.category && (
                  <Chip label={tpl.category} size="small" variant="outlined" sx={{ mb: 2, height: 20 }} />
                )}
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, mb: 0.5 }}>
                  Subject: {tpl.subject}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    fontFamily: 'monospace',
                    fontSize: '0.75rem',
                    bgcolor: '#f9f9f9',
                    p: 1,
                    borderRadius: 1,
                  }}
                >
                  {tpl.body}
                </Typography>
              </CardContent>
              <CardActions sx={{ justifyContent: 'flex-end', px: 2, pb: 2 }}>
                <Button
                  size="small"
                  startIcon={<Edit />}
                  onClick={() => {
                    setActiveTemplate(tpl);
                    setOpenDialog(true);
                  }}
                >
                  Edit
                </Button>
                <Button size="small" color="error" startIcon={<Delete />} onClick={() => handleDelete(tpl.id)}>
                  Delete
                </Button>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Template Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {activeTemplate?.id ? 'Edit Template' : 'Create Template'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Stack spacing={2.5}>
                <TextField
                  label="Template Name"
                  fullWidth
                  value={activeTemplate?.name || ''}
                  onChange={(e) => setActiveTemplate({ ...activeTemplate, name: e.target.value })}
                />
                <TextField
                  label="Category"
                  fullWidth
                  value={activeTemplate?.category || ''}
                  onChange={(e) => setActiveTemplate({ ...activeTemplate, category: e.target.value })}
                />
                <TextField
                  label="Email Subject"
                  fullWidth
                  value={activeTemplate?.subject || ''}
                  onChange={(e) => setActiveTemplate({ ...activeTemplate, subject: e.target.value })}
                />
                <TextField
                  label="Email Body (Plain Text or HTML)"
                  fullWidth
                  multiline
                  rows={8}
                  value={activeTemplate?.body || ''}
                  onChange={(e) => setActiveTemplate({ ...activeTemplate, body: e.target.value })}
                />
              </Stack>
            </Grid>

            {/* Sidebar Helpers & Preview */}
            <Grid size={{ xs: 12, md: 5 }}>
              <Stack spacing={3}>
                {/* AI Writing Assistant Section */}
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, borderColor: 'secondary.light', bgcolor: 'action.hover' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    AI Writing Assistant
                  </Typography>
                  <Stack spacing={1.5}>
                    <FormControl fullWidth size="small">
                      <Select
                        value={aiAction}
                        onChange={(e) => setAiAction(e.target.value as any)}
                        size="small"
                      >
                        <MenuItem value="rewrite">Rewrite Content</MenuItem>
                        <MenuItem value="grammar">Correct Grammar & Spelling</MenuItem>
                        <MenuItem value="tone">Adjust Writing Tone</MenuItem>
                        <MenuItem value="expand">Expand Details</MenuItem>
                        <MenuItem value="shorten">Make Concise</MenuItem>
                        <MenuItem value="summarize">Summarize Content</MenuItem>
                      </Select>
                    </FormControl>

                    {aiAction === 'tone' && (
                      <FormControl fullWidth size="small">
                        <Select
                          value={targetTone}
                          onChange={(e) => setTargetTone(e.target.value)}
                          size="small"
                        >
                          <MenuItem value="professional">Professional</MenuItem>
                          <MenuItem value="casual">Casual</MenuItem>
                          <MenuItem value="persuasive">Persuasive</MenuItem>
                          <MenuItem value="authoritative">Authoritative</MenuItem>
                          <MenuItem value="friendly">Friendly</MenuItem>
                        </Select>
                      </FormControl>
                    )}

                    <Button
                      variant="outlined"
                      size="small"
                      onClick={handleAssistWriting}
                      disabled={isProcessingAi || !activeTemplate?.body}
                    >
                      {isProcessingAi ? 'AI editing...' : 'Improve Text'}
                    </Button>

                    {aiResultText && (
                      <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'background.paper', borderRadius: 1, border: '1px solid #dcdcdc' }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                          Suggested Revision:
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', maxHeight: 150, overflowY: 'auto', mb: 1, fontSize: '0.8rem' }}>
                          {aiResultText}
                        </Typography>
                        <Stack direction="row" spacing={1}>
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            onClick={() => {
                              setActiveTemplate({ ...activeTemplate, body: aiResultText });
                              setAiResultText(null);
                            }}
                          >
                            Accept
                          </Button>
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            onClick={() => setAiResultText(null)}
                          >
                            Reject
                          </Button>
                        </Stack>
                      </Box>
                    )}
                  </Stack>
                </Paper>

                {renderVariablesHelper()}
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                    Personalization Live Preview
                  </Typography>
                  <Divider sx={{ mb: 1.5 }} />
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                    Subject:
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 2 }}>
                    {(activeTemplate?.subject || '')
                      .replace(/\{\{Name\}\}/gi, 'Alice Recruiter')
                      .replace(/\{\{Organization\}\}/gi, 'TechCorp')}
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                    Body Preview:
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      minHeight: 120,
                      maxHeight: 180,
                      overflowY: 'auto',
                      bgcolor: '#fafafa',
                      fontSize: '0.75rem',
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {(activeTemplate?.body || '')
                      .replace(/\{\{Name\}\}/gi, 'Alice Recruiter')
                      .replace(/\{\{Organization\}\}/gi, 'TechCorp')
                      .replace(/\{\{Role\}\}/gi, 'Senior Fullstack Engineer')}
                  </Paper>
                </Paper>
              </Stack>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            Save Template
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
const Divider = ({ sx }: any) => <Box sx={{ borderBottom: '1px solid #e0e0e0', my: 1, ...sx }} />;
