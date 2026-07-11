import {
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';

const sections = [
  [
    'Connected Accounts',
    'Google accounts, OAuth permissions, and account health.',
    '/settings/connected-accounts',
  ],
  [
    'AI Providers',
    'Gemini API key, model selection, and connection testing.',
    '/settings/ai-providers',
  ],
  [
    'AI Writing Preferences',
    'Default AI writing tone, creativity level, and response length settings.',
    '/settings/ai-preferences',
  ],
  [
    'Preferences',
    'Theme, timezone, language, folders, and notifications.',
    '/settings/preferences',
  ],
  ['Profile', 'Account identity and password settings.', '/profile'],
  ['Security', 'Authentication and session management foundation.', '/profile'],
];

export function SettingsPage() {
  return (
    <Stack spacing={3} sx={{ maxWidth: 880 }}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Settings
      </Typography>
      <Paper variant="outlined" sx={{ borderRadius: 2 }}>
        <List>
          {sections.map(([section, description, path]) => (
            <ListItemButton key={section} component={Link} to={path} divider>
              <ListItemText primary={section} secondary={description} />
            </ListItemButton>
          ))}
        </List>
      </Paper>
    </Stack>
  );
}
