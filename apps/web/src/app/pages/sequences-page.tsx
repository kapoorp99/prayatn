import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add,
  ArrowDownward,
  ArrowUpward,
  Delete,
  Edit,
  PlayArrow,
  Timeline,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';
import { CommonTable } from '../components/common-table';

interface SequenceStep {
  id?: string;
  step_number: number;
  template_id: string;
  delay_value: number;
  delay_unit: 'minutes' | 'hours' | 'days';
}

interface SequenceDto {
  id: string;
  name: string;
  is_active: boolean;
  steps: SequenceStep[];
  created_at: string;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
}

export function SequencesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [sequences, setSequences] = useState<SequenceDto[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog State
  const [openDialog, setOpenDialog] = useState(false);
  const [activeSequence, setActiveSequence] = useState<Partial<SequenceDto> | null>(null);
  const [name, setName] = useState('');
  const [steps, setSteps] = useState<SequenceStep[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [severity, setSeverity] = useState<'success' | 'error'>('success');

  const loadData = async () => {
    try {
      const fetchedSeqs = await apiFetch<SequenceDto[]>('/outreach/sequences', { accessToken });
      const detailedSeqs = await Promise.all(
        fetchedSeqs.map(async (s) => {
          return apiFetch<SequenceDto>(`/outreach/sequences/${s.id}`, { accessToken });
        })
      );
      setSequences(detailedSeqs);

      const fetchedTemplates = await apiFetch<EmailTemplate[]>('/outreach/templates', { accessToken });
      setTemplates(fetchedTemplates);
    } catch (err) {
      console.error('Failed to load sequences data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [accessToken]);

  const handleOpenCreate = () => {
    setActiveSequence(null);
    setName('');
    setSteps([]);
    setOpenDialog(true);
  };

  const handleOpenEdit = (seq: SequenceDto) => {
    setActiveSequence(seq);
    setName(seq.name);
    setSteps([...seq.steps].sort((a, b) => a.step_number - b.step_number));
    setOpenDialog(true);
  };

  const handleAddStep = () => {
    const newStepNum = steps.length + 1;
    setSteps([
      ...steps,
      {
        step_number: newStepNum,
        template_id: templates[0]?.id || '',
        delay_value: 1,
        delay_unit: 'days',
      },
    ]);
  };

  const handleDeleteStep = (index: number) => {
    const nextSteps = steps.filter((_, idx) => idx !== index);
    // Recalculate step numbers
    nextSteps.forEach((step, idx) => {
      step.step_number = idx + 1;
    });
    setSteps(nextSteps);
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === steps.length - 1) return;

    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    const nextSteps = [...steps];
    
    // Swap steps
    const temp = nextSteps[index];
    nextSteps[index] = nextSteps[targetIdx];
    nextSteps[targetIdx] = temp;

    // Recalculate step numbers
    nextSteps.forEach((step, idx) => {
      step.step_number = idx + 1;
    });
    setSteps(nextSteps);
  };

  const handleStepFieldChange = (index: number, field: keyof SequenceStep, value: any) => {
    const nextSteps = [...steps];
    nextSteps[index] = {
      ...nextSteps[index],
      [field]: value,
    };
    setSteps(nextSteps);
  };

  const handleSaveSequence = async () => {
    if (!name.trim()) {
      alert('Please provide a sequence name.');
      return;
    }

    if (steps.length === 0) {
      alert('Please add at least one step.');
      return;
    }

    // Verify templates
    const missingTemplate = steps.some((s) => !s.template_id);
    if (missingTemplate) {
      alert('Please select a template for all steps.');
      return;
    }

    try {
      const payload = {
        name,
        is_active: activeSequence ? activeSequence.is_active : true,
        steps,
      };

      if (activeSequence?.id) {
        await apiFetch(`/outreach/sequences/${activeSequence.id}`, {
          method: 'PATCH',
          accessToken,
          body: JSON.stringify(payload),
        });
        setSeverity('success');
        setMessage('Sequence updated successfully.');
      } else {
        await apiFetch('/outreach/sequences', {
          method: 'POST',
          accessToken,
          body: JSON.stringify(payload),
        });
        setSeverity('success');
        setMessage('Sequence created successfully.');
      }
      setOpenDialog(false);
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Operation failed');
    }
  };

  const handleDeleteSequence = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this sequence?')) return;
    try {
      await apiFetch(`/outreach/sequences/${id}`, { method: 'DELETE', accessToken });
      setSeverity('success');
      setMessage('Sequence deleted successfully.');
      await loadData();
    } catch (err: any) {
      setSeverity('error');
      setMessage(err.message || 'Failed to delete sequence');
    }
  };

  const handleToggleActive = async (seq: SequenceDto) => {
    try {
      await apiFetch(`/outreach/sequences/${seq.id}`, {
        method: 'PATCH',
        accessToken,
        body: JSON.stringify({
          name: seq.name,
          is_active: !seq.is_active,
          steps: seq.steps,
        }),
      });
      await loadData();
    } catch (err) {
      console.error('Failed to toggle sequence status', err);
    }
  };

  const columns = [
    {
      id: 'name',
      label: 'Sequence Name',
      render: (r: SequenceDto) => (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Timeline sx={{ color: '#673ab7' }} />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {r.name}
          </Typography>
        </Stack>
      ),
    },
    {
      id: 'steps',
      label: 'Steps count',
      render: (r: SequenceDto) => (
        <Typography variant="body2">{r.steps?.length || 0} step(s)</Typography>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      render: (r: SequenceDto) => (
        <Chip
          label={r.is_active ? 'Active' : 'Inactive'}
          color={r.is_active ? 'success' : 'default'}
          size="small"
          onClick={() => handleToggleActive(r)}
          sx={{ cursor: 'pointer' }}
        />
      ),
    },
    {
      id: 'created',
      label: 'Created',
      render: (r: SequenceDto) => (
        <Typography variant="caption" color="text.secondary">
          {new Date(r.created_at).toLocaleDateString()}
        </Typography>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (r: SequenceDto) => (
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => handleOpenEdit(r)}>
            <Edit fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" onClick={() => handleDeleteSequence(r.id)}>
            <Delete fontSize="small" />
          </IconButton>
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={4}>
      {message && (
        <Alert severity={severity} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      {/* Header card with gradient */}
      <Paper
        sx={{
          p: 4,
          borderRadius: 4,
          background: 'linear-gradient(135deg, #311b92 0%, #673ab7 100%)',
          color: '#ffffff',
          boxShadow: '0px 10px 30px rgba(103, 58, 183, 0.15)',
        }}
      >
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack spacing={1}>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              Outreach Sequences
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.8, maxWidth: 600 }}>
              Build automated drip campaigns to automatically follow up with candidates or contacts until they reply.
            </Typography>
          </Stack>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<Add />}
            onClick={handleOpenCreate}
            sx={{
              bgcolor: '#ffffff',
              color: '#673ab7',
              fontWeight: 700,
              '&:hover': { bgcolor: '#f3e5f5' },
            }}
          >
            Create Sequence
          </Button>
        </Stack>
      </Paper>

      {/* Main Table */}
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CommonTable
          columns={columns}
          rows={sequences}
        />
      </Card>

      {/* Sequence Builder Dialog */}
      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {activeSequence ? 'Edit Follow-up Sequence' : 'Create Follow-up Sequence'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4} sx={{ mt: 1 }}>
            <TextField
              label="Sequence Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              variant="outlined"
            />

            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                Sequence Steps (Drip Flow)
              </Typography>
              
              {steps.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2, bgcolor: '#fbfbfb' }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    No steps added yet. Add steps to define follow-up templates and send delays.
                  </Typography>
                  <Button variant="outlined" startIcon={<Add />} onClick={handleAddStep}>
                    Add Step 1
                  </Button>
                </Paper>
              ) : (
                <Stack spacing={3}>
                  {steps.map((step, idx) => (
                    <Card variant="outlined" key={idx} sx={{ borderRadius: 2 }}>
                      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                        <Grid container spacing={2} sx={{ alignItems: 'center' }}>
                          <Grid item xs={12} sm={1} sx={{ textAlign: 'center' }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: '#673ab7' }}>
                              #{step.step_number}
                            </Typography>
                          </Grid>
                          
                          <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Template</InputLabel>
                              <Select
                                value={step.template_id}
                                label="Template"
                                onChange={(e) => handleStepFieldChange(idx, 'template_id', e.target.value)}
                              >
                                {templates.map((t) => (
                                  <MenuItem key={t.id} value={t.id}>
                                    {t.name}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>
                          </Grid>

                          <Grid item xs={6} sm={2}>
                            <TextField
                              label="Delay"
                              type="number"
                              size="small"
                              value={step.delay_value}
                              onChange={(e) => handleStepFieldChange(idx, 'delay_value', Number(e.target.value))}
                              inputProps={{ min: 1 }}
                              fullWidth
                            />
                          </Grid>

                          <Grid item xs={6} sm={2}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Unit</InputLabel>
                              <Select
                                value={step.delay_unit}
                                label="Unit"
                                onChange={(e) => handleStepFieldChange(idx, 'delay_unit', e.target.value)}
                              >
                                <MenuItem value="minutes">Minutes</MenuItem>
                                <MenuItem value="hours">Hours</MenuItem>
                                <MenuItem value="days">Days</MenuItem>
                              </Select>
                            </FormControl>
                          </Grid>

                          <Grid item xs={12} sm={3}>
                            <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                              <IconButton
                                size="small"
                                disabled={idx === 0}
                                onClick={() => handleMoveStep(idx, 'up')}
                              >
                                <ArrowUpward fontSize="small" />
                              </IconButton>
                              <IconButton
                                size="small"
                                disabled={idx === steps.length - 1}
                                onClick={() => handleMoveStep(idx, 'down')}
                              >
                                <ArrowDownward fontSize="small" />
                              </IconButton>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDeleteStep(idx)}
                              >
                                <Delete fontSize="small" />
                              </IconButton>
                            </Stack>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                  
                  <Box>
                    <Button variant="outlined" startIcon={<Add />} onClick={handleAddStep}>
                      Add Step {steps.length + 1}
                    </Button>
                  </Box>
                </Stack>
              )}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveSequence} sx={{ bgcolor: '#673ab7', '&:hover': { bgcolor: '#512da8' } }}>
            Save Sequence
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
