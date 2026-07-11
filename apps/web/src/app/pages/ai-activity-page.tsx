import {
  Box,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  Button,
} from '@mui/material';
import { useEffect, useState } from 'react';
import type { AiActivityDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function AiActivityPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [history, setHistory] = useState<AiActivityDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<string>('all');

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await apiFetch<AiActivityDto[]>('/ai/activity', { accessToken });
        if (data) setHistory(data);
      } catch (err) {
        console.error('Failed to fetch AI activity history', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [accessToken]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.outputText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(item.inputContext).toLowerCase().includes(searchTerm.toLowerCase());

    const matchesAgent = selectedAgent === 'all' || item.agentType === selectedAgent;

    return matchesSearch && matchesAgent;
  });

  if (loading) {
    return <Typography>Loading activity log...</Typography>;
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          AI Activity History
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Review, search, and restore text from your previous AI generation runs.
        </Typography>
      </Box>

      {/* Filters */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={8}>
            <TextField
              label="Search history content"
              placeholder="Search output text or action parameters..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Filter by Agent</InputLabel>
              <Select
                value={selectedAgent}
                label="Filter by Agent"
                onChange={(e) => setSelectedAgent(e.target.value)}
              >
                <MenuItem value="all">All Agents</MenuItem>
                <MenuItem value="resume">Resume Agent</MenuItem>
                <MenuItem value="outreach">Outreach Agent</MenuItem>
                <MenuItem value="writing">Writing Agent</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* History List */}
      <Stack spacing={2}>
        {filteredHistory.length === 0 ? (
          <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            No history logs found matching filters.
          </Typography>
        ) : (
          filteredHistory.map((item) => (
            <Card key={item.id} variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip
                        label={item.agentType.toUpperCase()}
                        color={
                          item.agentType === 'resume'
                            ? 'primary'
                            : item.agentType === 'outreach'
                            ? 'success'
                            : 'secondary'
                        }
                        size="small"
                      />
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                        Action: {item.action}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(item.createdAt).toLocaleString()}
                    </Typography>
                  </Stack>

                  {/* Context Info */}
                  {item.inputContext && Object.keys(item.inputContext).length > 0 && (
                    <Box sx={{ bgcolor: 'action.hover', p: 1, borderRadius: 1 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
                        Context Parameters:
                      </Typography>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                        {JSON.stringify(item.inputContext)}
                      </Typography>
                    </Box>
                  )}

                  {/* Content Preview */}
                  <Box
                    sx={{
                      bgcolor: 'background.default',
                      p: 2,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography
                      variant="body2"
                      sx={{
                        whiteSpace: 'pre-wrap',
                        fontFamily: 'monospace',
                        maxHeight: '200px',
                        overflowY: 'auto',
                      }}
                    >
                      {item.outputText}
                    </Typography>
                  </Box>

                  <Stack direction="row" justifyContent="flex-end" spacing={1}>
                    <Button size="small" variant="outlined" onClick={() => handleCopy(item.outputText)}>
                      Copy Output
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </Stack>
  );
}
