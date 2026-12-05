import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './components/common/ToastContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LoadingState } from './components/common/States';
import { LandingPage } from './pages/landing/LandingPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';

const DashboardPage = lazy(() =>
  import('./pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const CasesListPage = lazy(() =>
  import('./pages/cases/CasesListPage').then((m) => ({ default: m.CasesListPage }))
);
const CaseDetailPage = lazy(() =>
  import('./pages/cases/CaseDetailPage').then((m) => ({ default: m.CaseDetailPage }))
);
const EvidenceUploadPage = lazy(() =>
  import('./pages/evidence/EvidenceUploadPage').then((m) => ({ default: m.EvidenceUploadPage }))
);
const IntelligenceWorkspacePage = lazy(() =>
  import('./pages/evidence/IntelligenceWorkspacePage').then((m) => ({
    default: m.IntelligenceWorkspacePage,
  }))
);
const TimelinePage = lazy(() =>
  import('./pages/timeline/TimelinePage').then((m) => ({ default: m.TimelinePage }))
);
const GraphPage = lazy(() =>
  import('./pages/evidence/GraphPage').then((m) => ({ default: m.GraphPage }))
);
const IntegrityPage = lazy(() =>
  import('./pages/evidence/IntegrityPage').then((m) => ({ default: m.IntegrityPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);

const PageLoader: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <LoadingState label="Loading module..." />
  </div>
);

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                  </Route>

                  <Route element={<ProtectedRoute />}>
                    <Route path="/app" element={<AppLayout />}>
                      <Route index element={<DashboardPage />} />
                      <Route path="cases" element={<CasesListPage />} />
                      <Route path="cases/:caseId" element={<CaseDetailPage />} />
                      <Route path="cases/:caseId/upload" element={<EvidenceUploadPage />} />
                      <Route
                        path="cases/:caseId/intelligence"
                        element={<IntelligenceWorkspacePage />}
                      />
                      <Route path="cases/:caseId/timeline" element={<TimelinePage />} />
                      <Route path="cases/:caseId/graph" element={<GraphPage />} />
                      <Route path="cases/:caseId/integrity" element={<IntegrityPage />} />
                      <Route path="cases/:caseId/reports" element={<ReportsPage />} />
                    </Route>
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </MotionConfig>
    </ThemeProvider>
  );
};

export default App;
