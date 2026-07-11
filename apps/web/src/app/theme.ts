import { createTheme } from '@mui/material/styles';

export function createAppTheme() {
  return createTheme({
    palette: {
      mode: 'light',
      primary: {
        main: '#1f6f5b',
      },
      secondary: {
        main: '#4a5568',
      },
      background: {
        default: '#f7f8fb',
      },
    },
    shape: {
      borderRadius: 8,
    },
    typography: {
      fontFamily: ['Inter', 'Segoe UI', 'Arial', 'sans-serif'].join(','),
      button: {
        textTransform: 'none',
        fontWeight: 600,
      },
    },
  });
}
