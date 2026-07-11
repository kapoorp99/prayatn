import {
  Button,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import type { ApplicationPreferencesDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

const defaults: ApplicationPreferencesDto = {
  theme: 'system',
  timezone: 'Asia/Calcutta',
  language: 'en',
  dateFormat: 'dd/MM/yyyy',
  notificationsEnabled: true,
  defaultResumeFolder: '',
  defaultDownloadFolder: '',
};

export function PreferencesPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [form, setForm] = useState<ApplicationPreferencesDto>(defaults);

  useEffect(() => {
    void apiFetch<ApplicationPreferencesDto>('/preferences', {
      accessToken,
    }).then(setForm);
  }, []);

  const update = (patch: Partial<ApplicationPreferencesDto>) =>
    setForm((current) => ({ ...current, ...patch }));
  const save = async () =>
    setForm(
      await apiFetch<ApplicationPreferencesDto>('/preferences', {
        method: 'PUT',
        accessToken,
        body: JSON.stringify(form),
      }),
    );

  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Preferences
      </Typography>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
        <Stack spacing={2}>
          <TextField
            select
            label="Theme"
            value={form.theme}
            onChange={(event) =>
              update({
                theme: event.target.value as ApplicationPreferencesDto['theme'],
              })
            }
          >
            {['system', 'light', 'dark'].map((item) => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Timezone"
            value={form.timezone}
            onChange={(event) => update({ timezone: event.target.value })}
          />
          <TextField
            label="Language"
            value={form.language}
            onChange={(event) => update({ language: event.target.value })}
          />
          <TextField
            label="Date format"
            value={form.dateFormat}
            onChange={(event) => update({ dateFormat: event.target.value })}
          />
          <TextField
            label="Default resume folder"
            value={form.defaultResumeFolder ?? ''}
            onChange={(event) =>
              update({ defaultResumeFolder: event.target.value })
            }
          />
          <TextField
            label="Default download folder"
            value={form.defaultDownloadFolder ?? ''}
            onChange={(event) =>
              update({ defaultDownloadFolder: event.target.value })
            }
          />
          <FormControlLabel
            control={
              <Switch
                checked={form.notificationsEnabled}
                onChange={(event) =>
                  update({ notificationsEnabled: event.target.checked })
                }
              />
            }
            label="Notifications"
          />
          <Button
            variant="contained"
            onClick={save}
            sx={{ alignSelf: 'flex-start' }}
          >
            Save preferences
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
