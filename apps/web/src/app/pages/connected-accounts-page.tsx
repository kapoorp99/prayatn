import {
  Button,
  Chip,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import type { ConnectedAccountDto, OAuthStartDto } from '@prayatn/shared-types';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

export function ConnectedAccountsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [accounts, setAccounts] = useState<ConnectedAccountDto[]>([]);

  const load = async () => {
    setAccounts(
      await apiFetch<ConnectedAccountDto[]>('/integrations/google/accounts', {
        accessToken,
      }),
    );
  };

  useEffect(() => {
    void load();
  }, []);

  const connect = async () => {
    const start = await apiFetch<OAuthStartDto>(
      '/integrations/google/connect',
      {
        method: 'POST',
        accessToken,
      },
    );
    window.location.href = start.authorizationUrl;
  };

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', gap: 2 }}
      >
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Google Accounts
        </Typography>
        <Button variant="contained" onClick={connect}>
          Connect Google account
        </Button>
      </Stack>
      {accounts.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
          <Typography color="text.secondary">
            No Google accounts connected yet.
          </Typography>
        </Paper>
      ) : null}
      {accounts.map((account) => (
        <AccountCard key={account.id} account={account} reload={load} />
      ))}
    </Stack>
  );
}

function AccountCard({
  account,
  reload,
}: {
  account: ConnectedAccountDto;
  reload: () => Promise<void>;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [alias, setAlias] = useState(account.alias ?? '');

  const save = async (isDefault = account.isDefault) => {
    await apiFetch(`/integrations/google/accounts/${account.id}`, {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify({ alias: alias || null, isDefault }),
    });
    await reload();
  };

  const disconnect = async () => {
    await apiFetch(`/integrations/google/accounts/${account.id}`, {
      method: 'DELETE',
      accessToken,
    });
    await reload();
  };

  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ justifyContent: 'space-between', gap: 1 }}
        >
          <Stack>
            <Typography sx={{ fontWeight: 700 }}>{account.email}</Typography>
            <Typography variant="body2" color="text.secondary">
              {account.displayName ?? 'Google account'}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Chip
              label={account.status}
              color={account.status === 'connected' ? 'success' : 'warning'}
            />
            {account.isDefault ? <Chip label="Default" /> : null}
          </Stack>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          {account.scopes.map((scope) => (
            <Chip
              key={scope}
              label={
                scope.includes('gmail')
                  ? 'Gmail'
                  : scope.includes('drive')
                    ? 'Drive'
                    : scope
              }
              size="small"
            />
          ))}
        </Stack>
        <TextField
          label="Display alias"
          value={alias}
          onChange={(event) => setAlias(event.target.value)}
        />
        <Stack direction="row" spacing={1}>
          <Button variant="contained" onClick={() => void save()}>
            Save
          </Button>
          <Button onClick={() => void save(true)}>Set default</Button>
          <Button color="error" onClick={() => void disconnect()}>
            Disconnect
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
