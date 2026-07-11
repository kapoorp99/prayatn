import { zodResolver } from '@hookform/resolvers/zod';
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
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Delete, Edit, Add, CloudUpload } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type {
  UserDto,
  ResumeDto,
  ProfessionalProfileDto,
  ExperienceItemDto,
  EducationItemDto,
  ProjectItemDto,
  CertificationItemDto,
  PortfolioLinkDto,
  SocialLinkDto,
} from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

const profileSchema = z.object({
  username: z.string().min(3).max(40),
  fullName: z.string().min(3).max(80),
});
const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const setSession = useAuthStore((state) => state.setSession);

  const [activeTab, setActiveTab] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Resume list for parsing
  const [resumes, setResumes] = useState<ResumeDto[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [isImporting, setIsImporting] = useState(false);

  // Professional Profile state
  const [profileData, setProfileData] = useState<ProfessionalProfileDto>({
    skills: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    portfolioLinks: [],
    socialLinks: [],
  });

  // Modal forms states
  const [modalOpen, setModalOpen] = useState<string | null>(null); // 'experience' | 'education' | 'project' | 'certification' | 'portfolio' | 'social'
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [skillInput, setSkillInput] = useState('');

  // Dialog Form values
  const [expForm, setExpForm] = useState<ExperienceItemDto>({ company: '', role: '', startDate: '', endDate: '', description: '' });
  const [eduForm, setEduForm] = useState<EducationItemDto>({ school: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', description: '' });
  const [projectForm, setProjectForm] = useState<ProjectItemDto>({ name: '', description: '', url: '', technologies: [] });
  const [certForm, setCertForm] = useState<CertificationItemDto>({ name: '', issuer: '', date: '', url: '' });
  const [portForm, setPortForm] = useState<PortfolioLinkDto>({ label: '', url: '' });
  const [socialForm, setSocialForm] = useState<SocialLinkDto>({ platform: '', url: '' });

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: user?.username ?? '',
      fullName: user?.fullName ?? '',
    },
  });
  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  // Load profile and resumes
  useEffect(() => {
    const loadData = async () => {
      try {
        const profile = await apiFetch<ProfessionalProfileDto>('/ai/profile', { accessToken });
        if (profile) setProfileData(profile);
      } catch (err) {
        console.error('Failed to load professional profile', err);
      }

      try {
        const resumeList = await apiFetch<ResumeDto[]>('/resumes', { accessToken });
        if (resumeList) setResumes(resumeList);
      } catch (err) {
        console.error('Failed to load resumes', err);
      }
    };
    loadData();
  }, [accessToken]);

  const updateProfile = profileForm.handleSubmit(async (values) => {
    try {
      const updated = await apiFetch<UserDto>('/users/me', {
        method: 'PATCH',
        accessToken,
        body: JSON.stringify(values),
      });
      const state = useAuthStore.getState();
      setSession({
        user: updated,
        accessToken: state.accessToken ?? '',
        refreshToken: state.refreshToken ?? '',
      });
      setMessage('Account profile updated.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update account profile.');
    }
  });

  const changePassword = passwordForm.handleSubmit(async (values) => {
    try {
      await apiFetch('/users/me/password', {
        method: 'PATCH',
        accessToken,
        body: JSON.stringify(values),
      });
      passwordForm.reset();
      setMessage('Password changed successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to change password.');
    }
  });

  const handleImportResume = async () => {
    if (!selectedResumeId) return;
    setIsImporting(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const updatedProfile = await apiFetch<ProfessionalProfileDto>('/ai/profile/import', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({ resumeId: selectedResumeId }),
      });
      setProfileData(updatedProfile);
      setMessage('Professional details successfully imported and structured from resume!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to import details from resume.');
    } finally {
      setIsImporting(false);
    }
  };

  const saveProfessionalProfile = async (updated: ProfessionalProfileDto) => {
    try {
      const saved = await apiFetch<ProfessionalProfileDto>('/ai/profile', {
        method: 'PUT',
        accessToken,
        body: JSON.stringify(updated),
      });
      setProfileData(saved);
      setMessage('Professional profile saved successfully.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save professional profile.');
    }
  };

  // Skills
  const handleAddSkill = () => {
    if (!skillInput.trim()) return;
    const skills = [...profileData.skills];
    if (!skills.includes(skillInput.trim())) {
      skills.push(skillInput.trim());
      const updated = { ...profileData, skills };
      saveProfessionalProfile(updated);
    }
    setSkillInput('');
  };

  const handleRemoveSkill = (skill: string) => {
    const skills = profileData.skills.filter((s) => s !== skill);
    const updated = { ...profileData, skills };
    saveProfessionalProfile(updated);
  };

  // Experience Modal
  const openExperienceModal = (index: number | null = null) => {
    if (index !== null) {
      setExpForm(profileData.experience[index]);
      setEditingIndex(index);
    } else {
      setExpForm({ company: '', role: '', startDate: '', endDate: '', description: '' });
      setEditingIndex(null);
    }
    setModalOpen('experience');
  };

  const saveExperience = () => {
    const experience = [...profileData.experience];
    if (editingIndex !== null) {
      experience[editingIndex] = expForm;
    } else {
      experience.push(expForm);
    }
    saveProfessionalProfile({ ...profileData, experience });
    setModalOpen(null);
  };

  // Education Modal
  const openEducationModal = (index: number | null = null) => {
    if (index !== null) {
      setEduForm(profileData.education[index]);
      setEditingIndex(index);
    } else {
      setEduForm({ school: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', description: '' });
      setEditingIndex(null);
    }
    setModalOpen('education');
  };

  const saveEducation = () => {
    const education = [...profileData.education];
    if (editingIndex !== null) {
      education[editingIndex] = eduForm;
    } else {
      education.push(eduForm);
    }
    saveProfessionalProfile({ ...profileData, education });
    setModalOpen(null);
  };

  // Projects Modal
  const openProjectModal = (index: number | null = null) => {
    if (index !== null) {
      setProjectForm(profileData.projects[index]);
      setEditingIndex(index);
    } else {
      setProjectForm({ name: '', description: '', url: '', technologies: [] });
      setEditingIndex(null);
    }
    setModalOpen('project');
  };

  const saveProject = () => {
    const projects = [...profileData.projects];
    if (editingIndex !== null) {
      projects[editingIndex] = projectForm;
    } else {
      projects.push(projectForm);
    }
    saveProfessionalProfile({ ...profileData, projects });
    setModalOpen(null);
  };

  // Certifications Modal
  const openCertModal = (index: number | null = null) => {
    if (index !== null) {
      setCertForm(profileData.certifications[index]);
      setEditingIndex(index);
    } else {
      setCertForm({ name: '', issuer: '', date: '', url: '' });
      setEditingIndex(null);
    }
    setModalOpen('certification');
  };

  const saveCert = () => {
    const certifications = [...profileData.certifications];
    if (editingIndex !== null) {
      certifications[editingIndex] = certForm;
    } else {
      certifications.push(certForm);
    }
    saveProfessionalProfile({ ...profileData, certifications });
    setModalOpen(null);
  };

  // Links Modal
  const openPortModal = (index: number | null = null) => {
    if (index !== null) {
      setPortForm(profileData.portfolioLinks[index]);
      setEditingIndex(index);
    } else {
      setPortForm({ label: '', url: '' });
      setEditingIndex(null);
    }
    setModalOpen('portfolio');
  };

  const savePort = () => {
    const portfolioLinks = [...profileData.portfolioLinks];
    if (editingIndex !== null) {
      portfolioLinks[editingIndex] = portForm;
    } else {
      portfolioLinks.push(portForm);
    }
    saveProfessionalProfile({ ...profileData, portfolioLinks });
    setModalOpen(null);
  };

  const openSocialModal = (index: number | null = null) => {
    if (index !== null) {
      setSocialForm(profileData.socialLinks[index]);
      setEditingIndex(index);
    } else {
      setSocialForm({ platform: '', url: '' });
      setEditingIndex(null);
    }
    setModalOpen('social');
  };

  const saveSocial = () => {
    const socialLinks = [...profileData.socialLinks];
    if (editingIndex !== null) {
      socialLinks[editingIndex] = socialForm;
    } else {
      socialLinks.push(socialForm);
    }
    saveProfessionalProfile({ ...profileData, socialLinks });
    setModalOpen(null);
  };

  const deleteItem = (key: keyof ProfessionalProfileDto, index: number) => {
    const items = [...(profileData[key] as any[])];
    items.splice(index, 1);
    saveProfessionalProfile({ ...profileData, [key]: items });
  };

  return (
    <Stack spacing={3} sx={{ maxWidth: 960 }}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Profile
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={activeTab} onChange={(_, val) => { setActiveTab(val); setMessage(null); setErrorMsg(null); }}>
          <Tab label="Account Settings" />
          <Tab label="Professional Profile" />
        </Tabs>
      </Box>

      {message ? <Alert severity="success">{message}</Alert> : null}
      {errorMsg ? <Alert severity="error">{errorMsg}</Alert> : null}

      {activeTab === 0 && (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Stack component="form" spacing={2} onSubmit={updateProfile}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Account Details</Typography>
              <TextField
                label="Username"
                {...profileForm.register('username')}
                error={Boolean(profileForm.formState.errors.username)}
                helperText={profileForm.formState.errors.username?.message}
              />
              <TextField
                label="Full name"
                {...profileForm.register('fullName')}
                error={Boolean(profileForm.formState.errors.fullName)}
                helperText={profileForm.formState.errors.fullName?.message}
              />
              <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}>
                Save Profile
              </Button>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Stack component="form" spacing={2} onSubmit={changePassword}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Security Settings</Typography>
              <TextField
                label="Current password"
                type="password"
                {...passwordForm.register('currentPassword')}
              />
              <TextField
                label="New password"
                type="password"
                {...passwordForm.register('newPassword')}
                error={Boolean(passwordForm.formState.errors.newPassword)}
                helperText={passwordForm.formState.errors.newPassword?.message}
              />
              <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}>
                Change Password
              </Button>
            </Stack>
          </Paper>
        </Stack>
      )}

      {activeTab === 1 && (
        <Stack spacing={3}>
          {/* Resume Import Section */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Import from Resume</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Have a parsed resume? Let AI extract and structure your skills, experience, education, and projects directly into your profile.
            </Typography>
            <Stack direction="row" spacing={2} alignItems="center">
              <FormControl sx={{ minWidth: 300 }}>
                <InputLabel>Select Resume</InputLabel>
                <Select
                  value={selectedResumeId}
                  label="Select Resume"
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                >
                  {resumes.map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.name} ({r.parsingStatus})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="contained"
                startIcon={<CloudUpload />}
                disabled={!selectedResumeId || isImporting}
                onClick={handleImportResume}
              >
                {isImporting ? 'Importing...' : 'Import Details'}
              </Button>
            </Stack>
          </Paper>

          {/* Skills Section */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Skills Manager</Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <TextField
                label="Add Skill"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddSkill(); }}
                size="small"
              />
              <Button variant="outlined" onClick={handleAddSkill}>Add</Button>
            </Stack>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {profileData.skills.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No skills added yet.</Typography>
              ) : (
                profileData.skills.map((skill) => (
                  <Chip
                    key={skill}
                    label={skill}
                    onDelete={() => handleRemoveSkill(skill)}
                    color="primary"
                    variant="outlined"
                  />
                ))
              )}
            </Box>
          </Paper>

          {/* Experience Section */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Experience</Typography>
              <Button startIcon={<Add />} onClick={() => openExperienceModal()}>Add Experience</Button>
            </Stack>
            <Stack spacing={2}>
              {profileData.experience.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No experience added yet.</Typography>
              ) : (
                profileData.experience.map((exp, idx) => (
                  <Card key={idx} variant="outlined">
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{exp.role}</Typography>
                          <Typography variant="subtitle2" color="text.secondary">{exp.company} | {exp.startDate} - {exp.endDate}</Typography>
                          <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>{exp.description}</Typography>
                        </Box>
                        <Stack direction="row">
                          <IconButton onClick={() => openExperienceModal(idx)}><Edit size="small" /></IconButton>
                          <IconButton onClick={() => deleteItem('experience', idx)} color="error"><Delete size="small" /></IconButton>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))
              )}
            </Stack>
          </Paper>

          {/* Education Section */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Education</Typography>
              <Button startIcon={<Add />} onClick={() => openEducationModal()}>Add Education</Button>
            </Stack>
            <Stack spacing={2}>
              {profileData.education.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No education added yet.</Typography>
              ) : (
                profileData.education.map((edu, idx) => (
                  <Card key={idx} variant="outlined">
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{edu.degree} in {edu.fieldOfStudy}</Typography>
                          <Typography variant="subtitle2" color="text.secondary">{edu.school} | {edu.startDate} - {edu.endDate}</Typography>
                          {edu.description && <Typography variant="body2" sx={{ mt: 1 }}>{edu.description}</Typography>}
                        </Box>
                        <Stack direction="row">
                          <IconButton onClick={() => openEducationModal(idx)}><Edit size="small" /></IconButton>
                          <IconButton onClick={() => deleteItem('education', idx)} color="error"><Delete size="small" /></IconButton>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))
              )}
            </Stack>
          </Paper>

          {/* Projects Section */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Projects</Typography>
              <Button startIcon={<Add />} onClick={() => openProjectModal()}>Add Project</Button>
            </Stack>
            <Stack spacing={2}>
              {profileData.projects.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No projects added yet.</Typography>
              ) : (
                profileData.projects.map((proj, idx) => (
                  <Card key={idx} variant="outlined">
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                        <Box>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{proj.name}</Typography>
                          {proj.url && <Typography variant="caption" color="primary">{proj.url}</Typography>}
                          <Typography variant="body2" sx={{ mt: 1 }}>{proj.description}</Typography>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                            {proj.technologies?.map((t: string) => (
                              <Chip key={t} label={t} size="small" variant="outlined" />
                            ))}
                          </Box>
                        </Box>
                        <Stack direction="row">
                          <IconButton onClick={() => openProjectModal(idx)}><Edit size="small" /></IconButton>
                          <IconButton onClick={() => deleteItem('projects', idx)} color="error"><Delete size="small" /></IconButton>
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                ))
              )}
            </Stack>
          </Paper>

          {/* Certifications, Portfolio & Socials */}
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>Certifications</Typography>
                  <Button startIcon={<Add />} onClick={() => openCertModal()}>Add</Button>
                </Stack>
                <Stack spacing={2}>
                  {profileData.certifications.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No certifications.</Typography>
                  ) : (
                    profileData.certifications.map((c, idx) => (
                      <Stack key={idx} direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{c.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{c.issuer} | {c.date}</Typography>
                        </Box>
                        <Stack direction="row">
                          <IconButton onClick={() => openCertModal(idx)} size="small"><Edit /></IconButton>
                          <IconButton onClick={() => deleteItem('certifications', idx)} color="error" size="small"><Delete /></IconButton>
                        </Stack>
                      </Stack>
                    ))
                  )}
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>Portfolio & Socials</Typography>
                  <Stack direction="row" spacing={1}>
                    <Button startIcon={<Add />} onClick={() => openPortModal()} size="small">Portfolio</Button>
                    <Button startIcon={<Add />} onClick={() => openSocialModal()} size="small">Social</Button>
                  </Stack>
                </Stack>
                <Stack spacing={2}>
                  {profileData.portfolioLinks.map((p, idx) => (
                    <Stack key={`p-${idx}`} direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{p.label}</Typography>
                        <Typography variant="caption" color="primary">{p.url}</Typography>
                      </Box>
                      <Stack direction="row">
                        <IconButton onClick={() => openPortModal(idx)} size="small"><Edit /></IconButton>
                        <IconButton onClick={() => deleteItem('portfolioLinks', idx)} color="error" size="small"><Delete /></IconButton>
                      </Stack>
                    </Stack>
                  ))}
                  {profileData.socialLinks.map((s, idx) => (
                    <Stack key={`s-${idx}`} direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{s.platform}</Typography>
                        <Typography variant="caption" color="primary">{s.url}</Typography>
                      </Box>
                      <Stack direction="row">
                        <IconButton onClick={() => openSocialModal(idx)} size="small"><Edit /></IconButton>
                        <IconButton onClick={() => deleteItem('socialLinks', idx)} color="error" size="small"><Delete /></IconButton>
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </Stack>
      )}

      {/* Experience Dialog */}
      <Dialog open={modalOpen === 'experience'} onClose={() => setModalOpen(null)}>
        <DialogTitle>{editingIndex !== null ? 'Edit Experience' : 'Add Experience'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="Company" value={expForm.company} onChange={(e) => setExpForm({ ...expForm, company: e.target.value })} fullWidth />
            <TextField label="Role" value={expForm.role} onChange={(e) => setExpForm({ ...expForm, role: e.target.value })} fullWidth />
            <Grid container spacing={2}>
              <Grid item xs={6}><TextField label="Start Date" placeholder="MM/YYYY" value={expForm.startDate} onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })} fullWidth /></Grid>
              <Grid item xs={6}><TextField label="End Date" placeholder="Present or MM/YYYY" value={expForm.endDate} onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })} fullWidth /></Grid>
            </Grid>
            <TextField label="Description" multiline rows={3} value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveExperience} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Education Dialog */}
      <Dialog open={modalOpen === 'education'} onClose={() => setModalOpen(null)}>
        <DialogTitle>{editingIndex !== null ? 'Edit Education' : 'Add Education'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="School" value={eduForm.school} onChange={(e) => setEduForm({ ...eduForm, school: e.target.value })} fullWidth />
            <TextField label="Degree" value={eduForm.degree} onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })} fullWidth />
            <TextField label="Field of Study" value={eduForm.fieldOfStudy} onChange={(e) => setEduForm({ ...eduForm, fieldOfStudy: e.target.value })} fullWidth />
            <Grid container spacing={2}>
              <Grid item xs={6}><TextField label="Start Date" value={eduForm.startDate} onChange={(e) => setEduForm({ ...eduForm, startDate: e.target.value })} fullWidth /></Grid>
              <Grid item xs={6}><TextField label="End Date" value={eduForm.endDate} onChange={(e) => setEduForm({ ...eduForm, endDate: e.target.value })} fullWidth /></Grid>
            </Grid>
            <TextField label="Description" multiline rows={2} value={eduForm.description} onChange={(e) => setEduForm({ ...eduForm, description: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveEducation} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Projects Dialog */}
      <Dialog open={modalOpen === 'project'} onClose={() => setModalOpen(null)}>
        <DialogTitle>{editingIndex !== null ? 'Edit Project' : 'Add Project'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="Name" value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} fullWidth />
            <TextField label="URL" value={projectForm.url || ''} onChange={(e) => setProjectForm({ ...projectForm, url: e.target.value })} fullWidth />
            <TextField label="Description" multiline rows={3} value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} fullWidth />
            <TextField
              label="Technologies (comma separated)"
              value={projectForm.technologies?.join(', ') || ''}
              onChange={(e) => setProjectForm({ ...projectForm, technologies: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveProject} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Certifications Dialog */}
      <Dialog open={modalOpen === 'certification'} onClose={() => setModalOpen(null)}>
        <DialogTitle>{editingIndex !== null ? 'Edit Certification' : 'Add Certification'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="Name" value={certForm.name} onChange={(e) => setCertForm({ ...certForm, name: e.target.value })} fullWidth />
            <TextField label="Issuer" value={certForm.issuer} onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })} fullWidth />
            <TextField label="Date" value={certForm.date} onChange={(e) => setCertForm({ ...certForm, date: e.target.value })} fullWidth />
            <TextField label="Credential URL" value={certForm.url || ''} onChange={(e) => setCertForm({ ...certForm, url: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveCert} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Portfolio Dialog */}
      <Dialog open={modalOpen === 'portfolio'} onClose={() => setModalOpen(null)}>
        <DialogTitle>Portfolio Link</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="Label (e.g. Website, Github)" value={portForm.label} onChange={(e) => setPortForm({ ...portForm, label: e.target.value })} fullWidth />
            <TextField label="URL" value={portForm.url} onChange={(e) => setPortForm({ ...portForm, url: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={savePort} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>

      {/* Social Dialog */}
      <Dialog open={modalOpen === 'social'} onClose={() => setModalOpen(null)}>
        <DialogTitle>Social Link</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1, minWidth: 350 }}>
            <TextField label="Platform (e.g. LinkedIn, Twitter)" value={socialForm.platform} onChange={(e) => setSocialForm({ ...socialForm, platform: e.target.value })} fullWidth />
            <TextField label="URL" value={socialForm.url} onChange={(e) => setSocialForm({ ...socialForm, url: e.target.value })} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModalOpen(null)}>Cancel</Button>
          <Button onClick={saveSocial} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
