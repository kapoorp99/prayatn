import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Delete, Edit, CheckCircle, Warning, Help } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import type { AiProviderConfigDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';
import { CommonTable, Column } from '../components/common-table';

interface ProviderRow {
  id: string;
  name: string;
  status: 'configured' | 'not_configured' | 'error';
  defaultModel: string | null;
  lastHealthCheckAt: string | null;
  supportedModels: string[];
  isPlaceholder?: boolean;
}

export function AiProvidersPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [config, setConfig] = useState<AiProviderConfigDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<'info' | 'error' | 'success'>('info');

  // Dialog states
  const [openDialog, setOpenDialog] = useState(false);
  const [activeProvider, setActiveProvider] = useState<ProviderRow | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const load = async () => {
    try {
      const next = await apiFetch<AiProviderConfigDto>(
        '/integrations/ai/gemini',
        { accessToken },
      );
      setConfig(next);
    } catch (err) {
      console.error('Failed to load Gemini config', err);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleOpenConfig = (provider: ProviderRow) => {
    setActiveProvider(provider);
    setApiKey('');
    setSelectedModel(provider.defaultModel || provider.supportedModels[0]);
    setTestResult(null);
    setOpenDialog(true);
  };

  const handleTest = async () => {
    if (!activeProvider) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiFetch<AiProviderConfigDto>(
        `/integrations/ai/${activeProvider.id}/test`,
        {
          method: 'POST',
          accessToken,
          body: JSON.stringify({ apiKey, defaultModel: selectedModel }),
        },
      );
      if (result.lastError) {
        setTestResult(`Test failed: ${result.lastError}`);
      } else {
        setTestResult('Success! Connection is working correctly.');
      }
    } catch (err: any) {
      setTestResult(`Test failed: ${err.message || 'Unknown network error'}`);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!activeProvider) return;
    try {
      const saved = await apiFetch<AiProviderConfigDto>(
        `/integrations/ai/${activeProvider.id}`,
        {
          method: 'POST',
          accessToken,
          body: JSON.stringify({ apiKey, defaultModel: selectedModel }),
        },
      );
      setConfig(saved);
      setMessageType('success');
      setMessage(`${activeProvider.name} configuration updated successfully.`);
      setOpenDialog(false);
    } catch (err: any) {
      setMessageType('error');
      setMessage(`Failed to save configuration: ${err.message}`);
    }
  };

  const handleDelete = async (providerId: string) => {
    if (!window.confirm(`Are you sure you want to clear the configuration for this provider?`)) return;
    try {
      await apiFetch(`/integrations/ai/${providerId}`, {
        method: 'DELETE',
        accessToken,
      });
      await load();
      setMessageType('info');
      setMessage(`Configuration cleared.`);
    } catch (err: any) {
      setMessageType('error');
      setMessage(`Failed to clear configuration: ${err.message}`);
    }
  };

  const providers: ProviderRow[] = [
    {
      id: 'gemini',
      name: 'Google Gemini',
      status: config?.status ?? 'not_configured',
      defaultModel: config?.defaultModel ?? null,
      lastHealthCheckAt: config?.lastHealthCheckAt ?? null,
      supportedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-3.5-flash'],
    },
    {
      id: 'openai',
      name: 'OpenAI (GPT-4o)',
      status: 'not_configured',
      defaultModel: null,
      lastHealthCheckAt: null,
      supportedModels: ['gpt-4o', 'gpt-4-turbo'],
      isPlaceholder: true,
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      status: 'not_configured',
      defaultModel: null,
      lastHealthCheckAt: null,
      supportedModels: ['claude-3-5-sonnet', 'claude-3-opus'],
      isPlaceholder: true,
    },
  ];

  const columns: Column<ProviderRow>[] = [
    {
      id: 'name',
      label: 'Provider',
      render: (row) => (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography sx={{ fontWeight: 700 }}>{row.name}</Typography>
          {row.isPlaceholder && (
            <Chip label="Coming Soon" size="small" variant="outlined" sx={{ height: 20 }} />
          )}
        </Stack>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      render: (row) => {
        if (row.isPlaceholder) return <Chip label="Unavailable" size="small" color="default" />;
        switch (row.status) {
          case 'configured':
            return <Chip icon={<CheckCircle />} label="Configured" size="small" color="success" />;
          case 'error':
            return <Chip icon={<Warning />} label="Error" size="small" color="error" />;
          default:
            return <Chip icon={<Help />} label="Not Configured" size="small" variant="outlined" />;
        }
      },
    },
    {
      id: 'defaultModel',
      label: 'Default Model',
      render: (row) => row.defaultModel || '—',
    },
    {
      id: 'lastHealthCheckAt',
      label: 'Last Checked',
      render: (row) =>
        row.lastHealthCheckAt
          ? new Date(row.lastHealthCheckAt).toLocaleString()
          : '—',
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Edit />}
            onClick={() => handleOpenConfig(row)}
            disabled={row.isPlaceholder}
          >
            Configure
          </Button>
          {!row.isPlaceholder && row.status !== 'not_configured' && (
            <IconButton
              size="small"
              color="error"
              onClick={() => handleDelete(row.id)}
              title="Clear Configuration"
            >
              <Delete />
            </IconButton>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={3}>
      <Stack>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          AI Providers
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Manage your API keys and default models for translation, optimization, and ATS parsing.
        </Typography>
      </Stack>

      {message && (
        <Alert severity={messageType} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}

      {config?.lastError && config.lastError.includes('quota') && (
        <Alert severity="warning">
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Gemini Free Tier Quota Exceeded (429)
          </Typography>
          <Typography variant="body2">
            The configured Gemini API key has exceeded its daily/minute token quota. Consider using a paid billing plan in Google AI Studio, or retry optimization queries after a short cooldown period.
          </Typography>
        </Alert>
      )}

      <CommonTable columns={columns} rows={providers} />

      {/* Configuration Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          Configure {activeProvider?.name}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 3 }}>
            Please enter your API Key and choose a default model to configure this AI Provider.
          </DialogContentText>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="API Key"
              type="password"
              fullWidth
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={activeProvider?.status === 'configured' ? '••••••••••••••••' : 'Enter API Key'}
              helperText={
                activeProvider?.status === 'configured'
                  ? 'Leave blank to keep your currently saved key.'
                  : ''
              }
            />
            <TextField
              select
              label="Default Model"
              fullWidth
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
            >
              {activeProvider?.supportedModels.map((item) => (
                <MenuItem key={item} value={item}>
                  {item}
                </MenuItem>
              ))}
            </TextField>

            {testResult && (
              <Alert severity={testResult.includes('failed') ? 'error' : 'success'}>
                {testResult}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button variant="outlined" onClick={handleTest} disabled={testing}>
            {testing ? 'Testing...' : 'Test Connection'}
          </Button>
          <Box sx={{ flexGrow: 1 }} />
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!apiKey && activeProvider?.status === 'not_configured'}
          >
            Save Configuration
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
