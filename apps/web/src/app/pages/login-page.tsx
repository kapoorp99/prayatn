import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuthStore } from '../stores/auth-store';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    await login(values.username, values.password);
    const from = (location.state as { from?: string } | null)?.from ?? '/app';
    navigate(from, { replace: true });
  });

  return (
    <Stack
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        p: 2,
      }}
    >
      <Paper
        variant="outlined"
        sx={{ width: '100%', maxWidth: 420, p: 3, borderRadius: 2 }}
      >
        <Stack component="form" spacing={2} onSubmit={submit}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Sign in
          </Typography>
          <TextField
            label="Username"
            {...form.register('username')}
            error={Boolean(form.formState.errors.username)}
          />
          <TextField
            label="Password"
            type="password"
            {...form.register('password')}
            error={Boolean(form.formState.errors.password)}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={form.formState.isSubmitting}
          >
            Login
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
