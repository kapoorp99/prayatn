import { Button, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

export function UnauthorizedPage() {
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Unauthorized
      </Typography>
      <Button component={Link} to="/login" variant="contained">
        Sign in
      </Button>
    </Stack>
  );
}
