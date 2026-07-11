import {
  Alert,
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import type { AiPreferencesDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function AiPreferencesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<AiPreferencesDto>({
    defaultModel: 'gemini-2.5-flash',
    writingTone: 'professional',
    creativityLevel: 0.7,
    responseLength: 'medium',
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const data = await apiFetch<AiPreferencesDto>('/ai/preferences', { accessToken });
        if (data) setPreferences(data);
      } catch (err: any) {
        console.error('Failed to fetch AI preferences', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrefs();
  }, [accessToken]);

  const handleSave = async () => {
    setMessage(null);
    setErrorMsg(null);
    try {
      const data = await apiFetch<AiPreferencesDto>('/ai/preferences', {
        method: 'PUT',
        accessToken,
        body: JSON.stringify(preferences),
      });
      if (data) {
        setPreferences(data);
        setMessage('AI preferences saved successfully.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save AI preferences.');
    }
  };

  if (loading) {
    return <Typography>Loading preferences...</Typography>;
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 640 }}>
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          AI Settings & Preferences
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Configure default behavior, preferred model, and writing style parameters for all AI operations.
        </Typography>
      </Box>

      {message && <Alert severity="success">{message}</Alert>}
      {errorMsg && <Alert severity="error">{errorMsg}</Alert>}

      <Paper variant="outlined" sx={{ p: 4, borderRadius: 2 }}>
        <Stack spacing={3}>
          <FormControl fullWidth>
            <InputLabel>Default AI Model</InputLabel>
            <Select
              value={preferences.defaultModel}
              label="Default AI Model"
              onChange={(e) =>
                setPreferences({ ...preferences, defaultModel: e.target.value })
              }
            >
              <MenuItem value="gemini-2.5-flash">Gemini 2.5 Flash (Fast & Efficient)</MenuItem>
              <MenuItem value="gemini-2.5-pro">Gemini 2.5 Pro (Deep Reasoning & Optimization)</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel>Writing Tone</InputLabel>
            <Select
              value={preferences.writingTone}
              label="Writing Tone"
              onChange={(e) =>
                setPreferences({ ...preferences, writingTone: e.target.value })
              }
            >
              <MenuItem value="professional">Professional</MenuItem>
              <MenuItem value="casual">Casual</MenuItem>
              <MenuItem value="persuasive">Persuasive</MenuItem>
              <MenuItem value="authoritative">Authoritative</MenuItem>
              <MenuItem value="friendly">Friendly</MenuItem>
            </Select>
          </FormControl>

          <Box>
            <Typography variant="body1" sx={{ fontWeight: 600, mb: 1 }}>
              Creativity Level (Temperature): {preferences.creativityLevel}
            </Typography>
            <Slider
              value={preferences.creativityLevel}
              min={0}
              max={1}
              step={0.1}
              marks
              valueLabelDisplay="auto"
              onChange={(_, value) =>
                setPreferences({ ...preferences, creativityLevel: value as number })
              }
            />
            <Typography variant="caption" color="text.secondary">
              Lower values are more precise and deterministic; higher values are more creative and varied.
            </Typography>
          </Box>

          <FormControl fullWidth>
            <InputLabel>Default Output Length</InputLabel>
            <Select
              value={preferences.responseLength}
              label="Default Output Length"
              onChange={(e) =>
                setPreferences({
                  ...preferences,
                  responseLength: e.target.value as any,
                })
              }
            >
              <MenuItem value="short">Short (Concise summaries, brief points)</MenuItem>
              <MenuItem value="medium">Medium (Standard email lengths, average detail)</MenuItem>
              <MenuItem value="long">Long (Comprehensive analyses, detailed descriptions)</MenuItem>
            </Select>
          </FormControl>

          <Button
            variant="contained"
            onClick={handleSave}
            sx={{ alignSelf: 'flex-start' }}
          >
            Save Preferences
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
