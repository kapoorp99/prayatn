import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  Delete,
  Edit,
  UploadFile,
  Search,
  CheckCircle,
  Error as ErrorIcon,
  Refresh,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ResumeDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function ResumesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<ResumeDto[]>([]);
  const [search, setSearch] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [selectedResume, setSelectedResume] = useState<ResumeDto | null>(null);
  const [newName, setNewName] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      const list = await apiFetch<ResumeDto[]>('/resumes', { accessToken });
      setResumes(list);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken]);

  useEffect(() => {
    const isParsing = resumes.some(
      (r) => r.parsingStatus === 'pending' || r.parsingStatus === 'processing',
    );
    if (!isParsing) return;

    const interval = setInterval(() => {
      void load();
    }, 3000);
    return () => clearInterval(interval);
  }, [resumes]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      await fetch(`http://localhost:3000/resumes/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });
      void load();
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleRenameOpen = (resume: ResumeDto, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedResume(resume);
    setNewName(resume.name);
    setRenameOpen(true);
  };

  const handleRenameClose = () => {
    setRenameOpen(false);
    setSelectedResume(null);
  };

  const handleRenameSave = async () => {
    if (!selectedResume) return;
    try {
      await apiFetch(`/resumes/${selectedResume.id}`, {
        method: 'PATCH',
        accessToken,
        body: JSON.stringify({ name: newName }),
      });
      void load();
      handleRenameClose();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this resume?')) return;
    try {
      await apiFetch(`/resumes/${id}`, { method: 'DELETE', accessToken });
      void load();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRetryParse = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiFetch(`/resumes/${id}/parse`, { method: 'POST', accessToken });
      void load();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredResumes = resumes.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Resume Library
        </Typography>
        <Button
          component="label"
          variant="contained"
          startIcon={uploading ? <CircularProgress size={20} color="inherit" /> : <UploadFile />}
          disabled={uploading}
          sx={{ borderRadius: 2 }}
        >
          {uploading ? 'Uploading...' : 'Upload Resume'}
          <input
            type="file"
            hidden
            accept=".pdf,.docx"
            onChange={handleFileUpload}
          />
        </Button>
      </Stack>

      <TextField
        placeholder="Search resumes..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ maxWidth: 480 }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            ),
          },
        }}
      />

      {filteredResumes.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}>
          <Typography color="text.secondary">
            No resumes found. Upload your first PDF or Word document resume!
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {filteredResumes.map((resume) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={resume.id}>
              <Card variant="outlined" sx={{ borderRadius: 2, height: '100%' }}>
                <CardActionArea
                  onClick={() => navigate(`/resumes/${resume.id}`)}
                  disabled={resume.parsingStatus === 'pending' || resume.parsingStatus === 'processing'}
                >
                  <CardContent>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Typography
                        variant="h6"
                        sx={{
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '75%',
                        }}
                      >
                        {resume.name}
                      </Typography>
                      <Stack direction="row" spacing={0.5}>
                        <IconButton
                          size="small"
                          onClick={(e) => handleRenameOpen(resume, e)}
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={(e) => handleDelete(resume.id, e)}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Stack>

                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Size: {(resume.fileSize / 1024).toFixed(1)} KB
                    </Typography>

                    <Box sx={{ mt: 2 }}>
                      {resume.parsingStatus === 'completed' && (
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <CheckCircle color="success" fontSize="small" />
                          <Typography variant="caption" color="success.main">
                            Ready
                          </Typography>
                        </Stack>
                      )}
                      {(resume.parsingStatus === 'pending' ||
                        resume.parsingStatus === 'processing') && (
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <CircularProgress size={16} />
                          <Typography variant="caption" color="text.secondary">
                            Parsing resume...
                          </Typography>
                        </Stack>
                      )}
                      {resume.parsingStatus === 'failed' && (
                        <Stack spacing={1}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            <ErrorIcon color="error" fontSize="small" />
                            <Typography variant="caption" color="error">
                              Parsing failed
                            </Typography>
                          </Stack>
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<Refresh />}
                            onClick={(e) => handleRetryParse(resume.id, e)}
                            sx={{ mt: 0.5 }}
                          >
                            Retry
                          </Button>
                        </Stack>
                      )}
                    </Box>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Rename Dialog */}
      <Dialog open={renameOpen} onClose={handleRenameClose} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>Rename Resume</DialogTitle>
        <DialogContent>
          <TextField
            label="Resume Name"
            fullWidth
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            sx={{ mt: 1 }}
            required
          />
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={handleRenameClose}>Cancel</Button>
          <Button variant="contained" onClick={handleRenameSave} disabled={!newName}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
