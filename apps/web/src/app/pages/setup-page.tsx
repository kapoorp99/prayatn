import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Paper, Stack, TextField, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiFetch } from '../lib/http-client';
import { useAuthStore } from '../stores/auth-store';

const setupSchema = z
  .object({
    username: z.string().min(3).max(40),
    fullName: z.string().min(3).max(40),
    password: z.string().min(8),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords must match',
    path: ['confirmPassword'],
  });

type SetupForm = z.infer<typeof setupSchema>;

export function SetupPage() {
  const [complete, setComplete] = useState(false);
  const navigate = useNavigate();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const form = useForm<SetupForm>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      username: '',
      fullName: '',
      password: '',
      confirmPassword: '',
    },
  });

  const submit = form.handleSubmit(async (values) => {
    await apiFetch('/setup', {
      method: 'POST',
      body: JSON.stringify({
        username: values.username,
        fullName: values.fullName,
        password: values.password,
      }),
    });
    setComplete(true);
    await bootstrap();
  });

  if (complete) {
    return (
      <AuthFrame title="Setup complete">
        <Stack spacing={2}>
          <Typography color="text.secondary">
            Your administrator account is ready.
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate('/login', { replace: true })}
          >
            Continue to login
          </Button>
        </Stack>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Create administrator">
      <Stack component="form" spacing={2} onSubmit={submit}>
        <TextField
          label="Username"
          {...form.register('username')}
          error={Boolean(form.formState.errors.username)}
          helperText={form.formState.errors.username?.message}
        />
        <TextField
          label="Full name"
          {...form.register('fullName')}
          error={Boolean(form.formState.errors.fullName)}
          helperText={form.formState.errors.fullName?.message}
        />
        <TextField
          label="Password"
          type="password"
          {...form.register('password')}
          error={Boolean(form.formState.errors.password)}
          helperText={form.formState.errors.password?.message}
        />
        <TextField
          label="Confirm password"
          type="password"
          {...form.register('confirmPassword')}
          error={Boolean(form.formState.errors.confirmPassword)}
          helperText={form.formState.errors.confirmPassword?.message}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={form.formState.isSubmitting}
        >
          Create account
        </Button>
      </Stack>
    </AuthFrame>
  );
}

function AuthFrame({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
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
        sx={{ width: '100%', maxWidth: 440, p: 3, borderRadius: 2 }}
      >
        <Stack spacing={3}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          {children}
          <Typography variant="body2" color="text.secondary">
            <Link to="/login">Already set up?</Link>
          </Typography>
        </Stack>
      </Paper>
    </Stack>
  );
}
