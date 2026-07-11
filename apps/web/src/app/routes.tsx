import type { ReactElement } from 'react';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './shell/app-shell';
import { DashboardPage } from './pages/dashboard-page';
import { LoginPage } from './pages/login-page';
import { NotFoundPage } from './pages/not-found-page';
import { ProfilePage } from './pages/profile-page';
import { SettingsPage } from './pages/settings-page';
import { ConnectedAccountsPage } from './pages/connected-accounts-page';
import { AiProvidersPage } from './pages/ai-providers-page';
import { PreferencesPage } from './pages/preferences-page';
import { SetupPage } from './pages/setup-page';
import { UnauthorizedPage } from './pages/unauthorized-page';
import { useAuthStore } from './stores/auth-store';
import { ResumesPage } from './pages/resumes-page';
import { ResumeDetailsPage } from './pages/resume-details-page';
import { JobDescriptionsPage } from './pages/job-descriptions-page';
import { AnalysesPage } from './pages/analyses-page';
import { OutreachDashboardPage } from './pages/outreach-dashboard-page';
import { ContactsPage } from './pages/contacts-page';
import { TemplatesPage } from './pages/templates-page';
import { CampaignsPage } from './pages/campaigns-page';
import { AiActivityPage } from './pages/ai-activity-page';
import { AiPreferencesPage } from './pages/ai-preferences-page';
import { AnalyticsPage } from './pages/analytics-page';
import { SequencesPage } from './pages/sequences-page';
import { SystemHealthPage } from './pages/system-health-page';

function BootstrapGate({ children }: { children: ReactElement }) {
  const location = useLocation();
  const initialized = useAuthStore((state) => state.initialized);
  const setupAvailable = useAuthStore((state) => state.setupAvailable);
  const bootstrap = useAuthStore((state) => state.bootstrap);

  useEffect(() => {
    if (!initialized) {
      void bootstrap();
    }
  }, [bootstrap, initialized]);

  if (!initialized) {
    return null;
  }

  if (setupAvailable && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />;
  }

  if (!setupAvailable && location.pathname === '/setup') {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function ProtectedRoute({ children }: { children: ReactElement }) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export function AppRoutes() {
  return (
    <BootstrapGate>
      <Routes>
        <Route path="setup" element={<SetupPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/app" replace />} />
          <Route path="app" element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="settings/connected-accounts"
            element={<ConnectedAccountsPage />}
          />
          <Route path="settings/ai-providers" element={<AiProvidersPage />} />
          <Route path="settings/preferences" element={<PreferencesPage />} />
          <Route path="settings/ai-preferences" element={<AiPreferencesPage />} />
          <Route path="settings/system-health" element={<SystemHealthPage />} />
          <Route path="ai/activity" element={<AiActivityPage />} />
          <Route path="resumes" element={<ResumesPage />} />
          <Route path="resumes/:id" element={<ResumeDetailsPage />} />
          <Route path="job-descriptions" element={<JobDescriptionsPage />} />
          <Route path="analyses" element={<AnalysesPage />} />
          <Route path="outreach" element={<OutreachDashboardPage />} />
          <Route path="outreach/contacts" element={<ContactsPage />} />
          <Route path="outreach/templates" element={<TemplatesPage />} />
          <Route path="outreach/campaigns" element={<CampaignsPage />} />
          <Route path="outreach/sequences" element={<SequencesPage />} />
          <Route path="outreach/analytics" element={<AnalyticsPage />} />
        </Route>
        <Route path="404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </BootstrapGate>
  );
}
