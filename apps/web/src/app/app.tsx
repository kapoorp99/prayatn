import { CssBaseline, ThemeProvider } from '@mui/material';
import { AppRoutes } from './routes';
import { createAppTheme } from './theme';

export function App() {
  return (
    <ThemeProvider theme={createAppTheme()}>
      <CssBaseline />
      <AppRoutes />
    </ThemeProvider>
  );
}

export default App;
