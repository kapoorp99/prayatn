import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  Download,
  Timeline,
  Assessment,
  AutoAwesome,
  FilePresent,
  CompareArrows,
} from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type {
  ResumeDto,
  ResumeVersionDto,
  JobDescriptionDto,
  ResumeAnalysisDto,
  ResumeOptimizationJobDto,
} from '@prayatn/shared-types';
import { useAuthStore } from '../stores/auth-store';
import { apiFetch } from '../lib/http-client';
import { MarkdownPreview } from '../components/markdown-preview';
import { VisualComparator } from '../components/visual-comparator';

export function ResumeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const accessToken = useAuthStore((state) => state.accessToken);

  const [tab, setTab] = useState(0);
  const [resume, setResume] = useState<ResumeDto | null>(null);
  const [versions, setVersions] = useState<ResumeVersionDto[]>([]);
  const [jds, setJds] = useState<JobDescriptionDto[]>([]);
  const [analyses, setAnalyses] = useState<ResumeAnalysisDto[]>([]);

  // Selected JD for analysis/optimization
  const [selectedJdId, setSelectedJdId] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');

  // Analysis state
  const [analyzing, setAnalyzing] = useState(false);
  const [latestAnalysis, setLatestAnalysis] = useState<ResumeAnalysisDto | null>(null);

  // Optimization state
  const [instructions, setInstructions] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [optJobId, setOptJobId] = useState<string | null>(null);
  const [optStatus, setOptStatus] = useState<'pending' | 'processing' | 'completed' | 'failed' | null>(null);
  const [optimizedText, setOptimizedText] = useState<string | null>(null);
  const [optError, setOptError] = useState<string | null>(null);

  // AI Resume Assistant states
  const [aiSectionText, setAiSectionText] = useState('');
  const [aiSectionName, setAiSectionName] = useState('Experience');
  const [aiAssistantOutput, setAiAssistantOutput] = useState<string | null>(null);
  const [aiAssistantLoading, setAiAssistantLoading] = useState(false);

  // Version comparison state
  const [compVerA, setCompVerA] = useState('');
  const [compVerB, setCompVerB] = useState('');
  const [comparisonText, setComparisonText] = useState<{ label: string; details: string } | null>(null);

  const handleRunResumeAssistant = async () => {
    if (!aiSectionText) return;
    setAiAssistantLoading(true);
    setAiAssistantOutput(null);
    try {
      const selectedJd = jds.find((j) => j.id === selectedJdId);
      const outputText = await apiFetch<string>('/ai/resume/optimize', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          text: aiSectionText,
          section: aiSectionName,
          jobDescriptionText: selectedJd?.rawText || undefined,
        }),
      });
      setAiAssistantOutput(outputText);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'AI Assistant request failed.');
    } finally {
      setAiAssistantLoading(false);
    }
  };

  const loadData = async () => {
    if (!id) return;
    try {
      const res = await apiFetch<ResumeDto>(`/resumes/${id}`, { accessToken });
      setResume(res);

      const vers = await apiFetch<ResumeVersionDto[]>(`/resumes/${id}/versions`, { accessToken });
      setVersions(vers);

      const jobDescs = await apiFetch<JobDescriptionDto[]>('/job-descriptions', { accessToken });
      setJds(jobDescs);
      if (jobDescs.length > 0) {
        setSelectedJdId(jobDescs[0].id);
      }

      const ans = await apiFetch<ResumeAnalysisDto[]>(`/resumes/${id}/analyses`, { accessToken });
      setAnalyses(ans);
      if (ans.length > 0) {
        setLatestAnalysis(ans[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    void loadData();
  }, [id]);

  // Poll optimization status
  useEffect(() => {
    if (!optJobId || !id) return;
    const interval = setInterval(async () => {
      try {
        const job = await apiFetch<ResumeOptimizationJobDto>(
          `/resumes/optimization/jobs/${optJobId}`,
          { accessToken },
        );
        setOptStatus(job.status);
        if (job.status === 'completed') {
          setOptimizedText(job.optimizedText || '');
          setOptJobId(null);
          setOptimizing(false);
        } else if (job.status === 'failed') {
          setOptError(job.error || 'Optimization failed');
          setOptJobId(null);
          setOptimizing(false);
        }
      } catch (err) {
        console.error(err);
        setOptimizing(false);
        setOptJobId(null);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [optJobId]);

  const handleDownload = async () => {
    if (!resume) return;
    try {
      const response = await fetch(`http://localhost:3000/resumes/${resume.id}/download`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resume.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAnalyze = async () => {
    if (!id || !selectedJdId) return;
    setAnalyzing(true);
    setLatestAnalysis(null);
    try {
      const newAnalysis = await apiFetch<ResumeAnalysisDto>(`/resumes/${id}/analyze`, {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          jobDescriptionId: selectedJdId,
          versionId: selectedVersionId || undefined,
        }),
      });
      setLatestAnalysis(newAnalysis);
      void loadData();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Analysis failed. Make sure Gemini is configured.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleOptimize = async () => {
    if (!id || !selectedJdId) return;
    setOptimizing(true);
    setOptimizedText(null);
    setOptError(null);
    setOptStatus('pending');
    try {
      const res = await apiFetch<{ jobId: string }>(`/resumes/${id}/optimize`, {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          jobDescriptionId: selectedJdId,
          versionId: selectedVersionId || undefined,
          instructions,
        }),
      });
      setOptJobId(res.jobId);
    } catch (err: any) {
      console.error(err);
      setOptError(err.message || 'Failed to queue optimization');
      setOptimizing(false);
    }
  };

  const handleSaveOptimized = async () => {
    if (!id || !optimizedText || !resume) return;
    try {
      const title = jds.find((j) => j.id === selectedJdId)?.title || 'Job';
      await apiFetch(`/resumes/${id}/versions`, {
        method: 'POST',
        accessToken,
        body: JSON.stringify({
          name: `Optimized for ${title}`,
          text: optimizedText,
          sections: resume.parsedSections || {}, // Placeholder
        }),
      });
      setOptimizedText(null);
      setInstructions('');
      void loadData();
      setTab(3); // Switch to Version Timeline
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadOptimized = () => {
    if (!optimizedText || !resume) return;
    const blob = new Blob([optimizedText], { type: 'text/markdown' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optimized_${resume.name.split('.')[0]}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!id) return;
    if (!confirm('Are you sure you want to restore this version to be the active content?')) return;
    try {
      await apiFetch(`/resumes/${id}/versions/${versionId}/restore`, {
        method: 'POST',
        accessToken,
      });
      void loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCompareVersions = () => {
    const verA = versions.find((v) => v.id === compVerA);
    const verB = versions.find((v) => v.id === compVerB);
    if (!verA || !verB) return;

    setComparisonText({
      label: `Comparing: ${verA.name} (V${verA.versionNumber}) vs ${verB.name} (V${verB.versionNumber})`,
      details: `--- VERSION ${verA.versionNumber} ---\n${verA.parsedText}\n\n--- VERSION ${verB.versionNumber} ---\n${verB.parsedText}`,
    });
  };

  if (!resume) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {resume.name}
          </Typography>
          <Typography variant="subtitle2" color="text.secondary">
            Size: {(resume.fileSize / 1024).toFixed(1)} KB | Uploaded:{' '}
            {new Date(resume.createdAt).toLocaleDateString()}
          </Typography>
        </Stack>
        <Button variant="outlined" startIcon={<Download />} onClick={handleDownload}>
          Download Original
        </Button>
      </Stack>

      <Paper variant="outlined" sx={{ borderRadius: 2 }}>
        <Tabs value={tab} onChange={(e, next) => setTab(next)} variant="scrollable">
          <Tab icon={<FilePresent />} label="Active Content" />
          <Tab icon={<Assessment />} label="Job Analysis" />
          <Tab icon={<AutoAwesome />} label="AI Optimizer" />
          <Tab icon={<Timeline />} label="Versions & Timeline" />
        </Tabs>

        <Divider />

        <Box sx={{ p: 3 }}>
          {/* Tab 0: Active Content */}
          {tab === 0 && (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                  Parsed Resume Text
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 3,
                    maxHeight: 520,
                    overflowY: 'auto',
                    bgcolor: '#ffffff',
                    borderRadius: 2,
                  }}
                >
                  {resume.parsedText ? (
                    <MarkdownPreview markdown={resume.parsedText} />
                  ) : (
                    <Typography color="text.secondary" variant="body2">
                      Parsing failed or empty raw text.
                    </Typography>
                  )}
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                {/* AI Resume Assistant Panel */}
                <Card variant="outlined" sx={{ borderRadius: 2, mb: 3, borderColor: 'primary.light', bgcolor: 'action.hover' }}>
                  <CardContent>
                    <Stack spacing={2}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <AutoAwesome color="primary" /> AI Resume Assistant
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Rewrite sections, improve bullet points, or optimize specific statements using AI and a target Job Description.
                      </Typography>

                      <FormControl fullWidth size="small">
                        <InputLabel>Target Section / Action</InputLabel>
                        <Select
                          value={aiSectionName}
                          onChange={(e) => setAiSectionName(e.target.value)}
                          label="Target Section / Action"
                        >
                          <MenuItem value="Experience">Optimize Work Experience</MenuItem>
                          <MenuItem value="Summary">Generate/Optimize Summary</MenuItem>
                          <MenuItem value="Bullet Points">Improve Bullet Points</MenuItem>
                          <MenuItem value="Skills">Rewrite Skills Section</MenuItem>
                        </Select>
                      </FormControl>

                      <TextField
                        label="Text to Rewrite / Improve"
                        multiline
                        rows={3}
                        value={aiSectionText}
                        onChange={(e) => setAiSectionText(e.target.value)}
                        placeholder="Paste text or bullet points here..."
                        fullWidth
                      />

                      <Button
                        variant="contained"
                        onClick={handleRunResumeAssistant}
                        disabled={aiAssistantLoading || !aiSectionText}
                        startIcon={<AutoAwesome />}
                      >
                        {aiAssistantLoading ? 'AI Working...' : 'Improve with AI'}
                      </Button>

                      {aiAssistantOutput && (
                        <Box sx={{ mt: 2, p: 2, bgcolor: 'background.paper', borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>AI Output Preview</Typography>
                          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', mb: 2 }}>{aiAssistantOutput}</Typography>
                          <Button
                            variant="outlined"
                            size="small"
                            onClick={() => {
                              setOptimizedText(aiAssistantOutput);
                              setTab(2); // Switch to AI Optimizer tab to save/download
                            }}
                          >
                            Send to Optimizer Tab
                          </Button>
                        </Box>
                      )}
                    </Stack>
                  </CardContent>
                </Card>

                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                  Structured Sections
                </Typography>
                {resume.parsedSections ? (
                  <Stack spacing={2}>
                    {Object.entries(resume.parsedSections).map(([section, content]) => (
                      <Card key={section} variant="outlined" sx={{ borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'capitalize' }}>
                            {section}
                          </Typography>
                          <Divider sx={{ my: 1 }} />
                          {Array.isArray(content) ? (
                            <List dense sx={{ p: 0 }}>
                              {content.map((item, i) => (
                                <ListItem key={i} disableGutters sx={{ py: 0.5 }}>
                                  <ListItemText
                                    primary={item}
                                    primaryTypographyProps={{ variant: 'body2' }}
                                  />
                                </ListItem>
                              ))}
                            </List>
                          ) : (
                            <Typography variant="body2">{content || 'N/A'}</Typography>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary">No structured sections extracted.</Typography>
                )}
              </Grid>
            </Grid>
          )}

          {/* Tab 1: Job Analysis */}
          {tab === 1 && (
            <Stack spacing={3}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                ATS Compatibility Checker
              </Typography>
              <Grid container spacing={2} sx={{ alignItems: 'center' }}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Job Description</InputLabel>
                    <Select
                      value={selectedJdId}
                      onChange={(e) => setSelectedJdId(e.target.value)}
                      label="Job Description"
                    >
                      {jds.map((j) => (
                        <MenuItem key={j.id} value={j.id}>
                          {j.title} {j.company ? `(${j.company})` : ''}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Version (Optional)</InputLabel>
                    <Select
                      value={selectedVersionId}
                      onChange={(e) => setSelectedVersionId(e.target.value)}
                      label="Version (Optional)"
                    >
                      <MenuItem value="">Active Content (Latest)</MenuItem>
                      {versions.map((v) => (
                        <MenuItem key={v.id} value={v.id}>
                          V{v.versionNumber} - {v.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Button
                    variant="contained"
                    onClick={handleAnalyze}
                    disabled={analyzing || !selectedJdId}
                    fullWidth
                  >
                    {analyzing ? <CircularProgress size={24} color="inherit" /> : 'Run ATS Analysis'}
                  </Button>
                </Grid>
              </Grid>

              {latestAnalysis && (
                <Grid container spacing={3} sx={{ mt: 1 }}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 3,
                        textAlign: 'center',
                        borderRadius: 2,
                        bgcolor:
                          latestAnalysis.atsScore >= 80
                            ? '#e8f5e9'
                            : latestAnalysis.atsScore >= 50
                            ? '#fff3e0'
                            : '#ffebee',
                      }}
                    >
                      <Typography variant="h2" sx={{ fontWeight: 800 }}>
                        {latestAnalysis.atsScore}%
                      </Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 1 }}>
                        ATS Compatibility Score
                      </Typography>
                    </Paper>
                  </Grid>

                  <Grid size={{ xs: 12, md: 8 }}>
                    <Stack spacing={2}>
                      <Card variant="outlined" sx={{ borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            Missing Skills & Keywords
                          </Typography>
                          <Divider sx={{ my: 1 }} />
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                            {latestAnalysis.missingSkills.map((s, i) => (
                              <Paper key={i} variant="outlined" sx={{ px: 1.5, py: 0.5, borderRadius: 3, bgcolor: '#fff8f8', borderColor: '#ffcdd2' }}>
                                <Typography variant="caption" color="error.main" sx={{ fontWeight: 700 }}>
                                  {s}
                                </Typography>
                              </Paper>
                            ))}
                          </Stack>
                        </CardContent>
                      </Card>

                      <Card variant="outlined" sx={{ borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            Keywords Matches
                          </Typography>
                          <Divider sx={{ my: 1 }} />
                          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                            {latestAnalysis.keywordMatches.map((k, i) => (
                              <Paper
                                key={i}
                                variant="outlined"
                                sx={{
                                  px: 1.5,
                                  py: 0.5,
                                  borderRadius: 3,
                                  bgcolor: k.matched ? '#f1f8e9' : '#fafafa',
                                  borderColor: k.matched ? '#d0e7b8' : '#e0e0e0',
                                }}
                              >
                                <Typography variant="caption" color={k.matched ? 'success.main' : 'text.secondary'}>
                                  {k.keyword}
                                </Typography>
                              </Paper>
                            ))}
                          </Stack>
                        </CardContent>
                      </Card>

                      <Card variant="outlined" sx={{ borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            AI Improvement Suggestions
                          </Typography>
                          <Divider sx={{ my: 1 }} />
                          <List dense>
                            {latestAnalysis.suggestions.map((s, i) => (
                              <ListItem key={i} disableGutters>
                                <ListItemText primary={s} />
                              </ListItem>
                            ))}
                          </List>
                        </CardContent>
                      </Card>
                    </Stack>
                  </Grid>
                </Grid>
              )}
            </Stack>
          )}

          {/* Tab 2: AI Optimizer */}
          {tab === 2 && (
            <Stack spacing={3}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                AI Resume Tailoring Workspace
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Target Job Description</InputLabel>
                    <Select
                      value={selectedJdId}
                      onChange={(e) => setSelectedJdId(e.target.value)}
                      label="Target Job Description"
                    >
                      {jds.map((j) => (
                        <MenuItem key={j.id} value={j.id}>
                          {j.title} {j.company ? `(${j.company})` : ''}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Base Version</InputLabel>
                    <Select
                      value={selectedVersionId}
                      onChange={(e) => setSelectedVersionId(e.target.value)}
                      label="Base Version"
                    >
                      <MenuItem value="">Active Content (Latest)</MenuItem>
                      {versions.map((v) => (
                        <MenuItem key={v.id} value={v.id}>
                          V{v.versionNumber} - {v.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>

              <TextField
                label="Custom Optimization Guidelines (Optional)"
                placeholder="e.g. Focus on my Node.js experience, keep it to one page, highlight team leadership skills."
                multiline
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />

              <Button
                variant="contained"
                onClick={handleOptimize}
                disabled={optimizing || !selectedJdId}
                startIcon={<AutoAwesome />}
              >
                {optimizing ? (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <CircularProgress size={20} color="inherit" />
                    <Typography variant="body2">
                      Optimizing Resume ({optStatus || 'queued'})...
                    </Typography>
                  </Stack>
                ) : (
                  'Generate AI Optimized Resume'
                )}
              </Button>

              {optError && <Alert severity="error">{optError}</Alert>}

              {optimizedText && (
                <Stack spacing={2} sx={{ mt: 2 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Optimized Resume Output (Markdown Preview)
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 3,
                      maxHeight: 480,
                      overflowY: 'auto',
                      bgcolor: '#ffffff',
                      borderRadius: 2,
                    }}
                  >
                    <MarkdownPreview markdown={optimizedText} />
                  </Paper>
                  <Stack direction="row" spacing={1}>
                    <Button variant="contained" onClick={handleSaveOptimized}>
                      Save as New Version
                    </Button>
                    <Button variant="outlined" startIcon={<Download />} onClick={handleDownloadOptimized}>
                      Download Markdown
                    </Button>
                  </Stack>
                </Stack>
              )}
            </Stack>
          )}

          {/* Tab 3: Versions & Timeline */}
          {tab === 3 && (
            <Stack spacing={4}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 5 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Version Timeline
                  </Typography>
                  <List>
                    <ListItem sx={{ mb: 1, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                      <ListItemText
                        primary="Active Content (Current)"
                        secondary="Represents your active profile/resume state"
                      />
                    </ListItem>
                    {versions.map((ver) => (
                      <Paper
                        key={ver.id}
                        variant="outlined"
                        sx={{ p: 2, mb: 1.5, borderRadius: 2 }}
                      >
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                          <Stack>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              V{ver.versionNumber} - {ver.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Created: {new Date(ver.createdAt).toLocaleString()}
                            </Typography>
                          </Stack>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => handleRestoreVersion(ver.id)}
                          >
                            Restore Active
                          </Button>
                        </Stack>
                      </Paper>
                    ))}
                  </List>
                </Grid>

                <Grid size={{ xs: 12, md: 7 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Compare Versions
                  </Typography>
                  <Stack spacing={2} direction="row" sx={{ alignItems: 'center', mb: 2 }}>
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                      <InputLabel>Version A</InputLabel>
                      <Select
                        value={compVerA}
                        onChange={(e) => setCompVerA(e.target.value)}
                        label="Version A"
                      >
                        {versions.map((v) => (
                          <MenuItem key={v.id} value={v.id}>
                            V{v.versionNumber} - {v.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <CompareArrows />
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                      <InputLabel>Version B</InputLabel>
                      <Select
                        value={compVerB}
                        onChange={(e) => setCompVerB(e.target.value)}
                        label="Version B"
                      >
                        {versions.map((v) => (
                          <MenuItem key={v.id} value={v.id}>
                            V{v.versionNumber} - {v.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <Button variant="outlined" onClick={handleCompareVersions} disabled={!compVerA || !compVerB}>
                      Compare
                    </Button>
                  </Stack>

                  {comparisonText && (
                    <Stack spacing={1}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {comparisonText.label}
                      </Typography>
                      <VisualComparator
                        textA={versions.find((v) => v.id === compVerA)?.parsedText || ''}
                        textB={versions.find((v) => v.id === compVerB)?.parsedText || ''}
                        labelA={`Version A (V${versions.find((v) => v.id === compVerA)?.versionNumber})`}
                        labelB={`Version B (V${versions.find((v) => v.id === compVerB)?.versionNumber})`}
                      />
                    </Stack>
                  )}
                </Grid>
              </Grid>
            </Stack>
          )}
        </Box>
      </Paper>
    </Stack>
  );
}
