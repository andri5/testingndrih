import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import LoginPage from './pages/LoginPage'
import LandingPage from './pages/LandingPage'
import AboutPage from './pages/AboutPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SharedRunPage from './pages/SharedRunPage'
import SharedBugPage from './pages/SharedBugPage'
import SharedTestRunPage from './pages/SharedTestRunPage'
import SharedProjectPage from './pages/SharedProjectPage'
import DashboardPage from './pages/DashboardPage'
import ScenariosPage from './pages/ScenariosPage'
import ScenarioDetailPage from './pages/ScenarioDetailPage'
import TestRunsPage from './pages/TestRunsPage'
import TestRunDetailPage from './pages/TestRunDetailPage'
import ReportsPage from './pages/ReportsPage'
import IssuesPage from './pages/IssuesPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectBoardPage from './pages/ProjectBoardPage'
import MyTasksPage from './pages/MyTasksPage'
import SettingsPage from './pages/SettingsPage'
import AdminPage from './pages/AdminPage'
import ChainsPage from './pages/ChainsPage'
import ChainBuilderPage from './pages/ChainBuilderPage'
import ChainExecutorPage from './pages/ChainExecutorPage'
import SchedulerPage from './pages/SchedulerPage'
import ParallelExecutionPage from './pages/ParallelExecutionPage'
import BrowserMatrixPage from './pages/BrowserMatrixPage'
import SmokeTestPage from './pages/SmokeTestPage'
import StressTestPage from './pages/StressTestPage'
import SecurityTestPage from './pages/SecurityTestPage'
import ApiTestingPage from './pages/ApiTestingPage'
import EnvironmentsPage from './pages/EnvironmentsPage'
import VisualRegressionPage from './pages/VisualRegressionPage'
import SmokeTestHelpPage from './pages/SmokeTestHelpPage'
import StressTestHelpPage from './pages/StressTestHelpPage'
import SecurityTestHelpPage from './pages/SecurityTestHelpPage'
import PricingPage from './pages/PricingPage'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import NotFoundPage from './pages/NotFoundPage'
import LandingNotFoundPage from './pages/LandingNotFoundPage'
import MaintenancePage from './pages/MaintenancePage'
import SessionExpiredPage from './pages/SessionExpiredPage'
import ForbiddenPage from './pages/ForbiddenPage'
import ServerErrorPage from './pages/ServerErrorPage'
import ErrorBoundary from './components/ErrorBoundary'
import OfflineBanner from './components/OfflineBanner'
import ServerHealthMonitor from './components/ServerHealthMonitor'
import SiteTracker from './components/SiteTracker'
import { useAuthStore } from './store/authStore'
import { useSettingsStore } from './store/settingsStore'
import { getPublicLang, legacyEnglishRedirectTarget } from './utils/landingRoutes'

function LegacyEnglishRedirect() {
  const { pathname } = useLocation()
  return <Navigate to={legacyEnglishRedirectTarget(pathname)} replace />
}

function PublicLandingPage() {
  const { pathname } = useLocation()
  const lang = getPublicLang(pathname)
  return <LandingPage lang={lang} />
}

function PublicAboutPage() {
  const { pathname } = useLocation()
  const lang = getPublicLang(pathname)
  return <AboutPage lang={lang} />
}

function NotFoundRoute() {
  const token = useAuthStore((state) => state.token)
  const { pathname } = useLocation()
  if (token) return <NotFoundPage />
  return <LandingNotFoundPage lang={getPublicLang(pathname)} />
}

export default function App() {
  const token = useAuthStore((state) => state.token)
  const refreshUser = useAuthStore((state) => state.refreshUser)
  const init = useSettingsStore((state) => state.init)

  useEffect(() => {
    init()
    if (token) {
      refreshUser()
    }
  }, [])

  return (
    <ErrorBoundary>
      <Toaster
        position="top-center"
        containerStyle={{
          top: 12,
          left: 12,
          right: 12,
        }}
        toastOptions={{
          duration: 3500,
          className: 'max-w-[calc(100vw-1.5rem)] sm:max-w-sm',
          style: {
            background: '#ffffff',
            color: '#12202a',
            border: '1px solid #d5e0e0',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
            fontSize: '13px',
            wordBreak: 'break-word',
          },
          success: {
            iconTheme: { primary: '#0F766E', secondary: '#ffffff' },
          },
          error: {
            iconTheme: { primary: '#DC2626', secondary: '#ffffff' },
          },
        }}
      />
      <OfflineBanner />
      <Router>
      <ServerHealthMonitor />
      <SiteTracker />
      <Routes>
        {/* Public home — English default at / */}
        <Route
          path="/"
          element={token ? <Navigate to="/dashboard" replace /> : <PublicLandingPage />}
        />
        <Route
          path="/id"
          element={token ? <Navigate to="/dashboard" replace /> : <PublicLandingPage />}
        />
        <Route
          path="/about"
          element={token ? <Navigate to="/dashboard" replace /> : <PublicAboutPage />}
        />
        <Route
          path="/id/about"
          element={token ? <Navigate to="/dashboard" replace /> : <PublicAboutPage />}
        />
        <Route
          path="/pricing"
          element={token ? <Navigate to="/dashboard" replace /> : <PricingPage />}
        />
        <Route
          path="/id/pricing"
          element={token ? <Navigate to="/dashboard" replace /> : <PricingPage />}
        />
        <Route path="/en" element={<Navigate to="/" replace />} />
        <Route path="/en/about" element={<Navigate to="/about" replace />} />
        <Route path="/en/*" element={<LegacyEnglishRedirect />} />

        {/* Auth */}
        <Route
          path="/login"
          element={token ? <Navigate to="/dashboard" /> : <LoginPage />}
        />
        <Route
          path="/register"
          element={token ? <Navigate to="/dashboard" /> : <RegisterPage />}
        />
        <Route
          path="/forgot-password"
          element={token ? <Navigate to="/dashboard" /> : <ForgotPasswordPage />}
        />
        <Route
          path="/reset-password/:token"
          element={token ? <Navigate to="/dashboard" /> : <ResetPasswordPage />}
        />
        <Route path="/share/runs/:token" element={<SharedRunPage />} />
        <Route path="/share/bugs/:token" element={<SharedBugPage />} />
        <Route path="/share/test-runs/:token" element={<SharedTestRunPage />} />
        <Route path="/share/projects/:token" element={<SharedProjectPage />} />

        {/* Protected Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        {/* Analytics dashboard hidden for now — redirect so old bookmarks don't land on it */}
        <Route path="/analytics" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/scenarios"
          element={
            <ProtectedRoute>
              <ScenariosPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scenarios/:id"
          element={
            <ProtectedRoute>
              <ScenarioDetailPage />
            </ProtectedRoute>
          }
        />
        {/* Execution page hidden for now — prefer Test Runs for Manual QA cycles */}
        <Route path="/execution" element={<Navigate to="/test-runs" replace />} />
        <Route
          path="/test-runs"
          element={
            <ProtectedRoute>
              <TestRunsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/test-runs/:id"
          element={
            <ProtectedRoute>
              <TestRunDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
        <Route path="/chains" element={<AdminRoute><ChainsPage /></AdminRoute>} />
        <Route path="/chains/:chainId" element={<AdminRoute><ChainBuilderPage /></AdminRoute>} />
        <Route path="/chains/:chainId/execute" element={<AdminRoute><ChainExecutorPage /></AdminRoute>} />
        <Route path="/scheduler" element={<AdminRoute><SchedulerPage /></AdminRoute>} />
        <Route path="/parallel" element={<AdminRoute><ParallelExecutionPage /></AdminRoute>} />
        <Route path="/browser-matrix" element={<AdminRoute><BrowserMatrixPage /></AdminRoute>} />
        <Route path="/smoke-test" element={<AdminRoute><SmokeTestPage /></AdminRoute>} />
        <Route path="/stress-test" element={<AdminRoute><StressTestPage /></AdminRoute>} />
        <Route path="/security-test" element={<AdminRoute><SecurityTestPage /></AdminRoute>} />
        <Route path="/api-testing" element={<AdminRoute><ApiTestingPage /></AdminRoute>} />
        <Route
          path="/issues"
          element={
            <ProtectedRoute>
              <IssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/my-tasks"
          element={
            <ProtectedRoute>
              <MyTasksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:projectId"
          element={
            <ProtectedRoute>
              <ProjectBoardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/environments" element={<ProtectedRoute><EnvironmentsPage /></ProtectedRoute>} />
        <Route path="/visual-regression" element={<AdminRoute><VisualRegressionPage /></AdminRoute>} />

        {/* Help Pages */}
        <Route path="/help/smoke-test" element={<AdminRoute><SmokeTestHelpPage /></AdminRoute>} />
        <Route path="/help/stress-test" element={<AdminRoute><StressTestHelpPage /></AdminRoute>} />
        <Route path="/help/security-test" element={<AdminRoute><SecurityTestHelpPage /></AdminRoute>} />

        {/* Maintenance */}
        <Route path="/maintenance" element={<MaintenancePage />} />

        {/* Session expired */}
        <Route path="/session-expired" element={<SessionExpiredPage />} />

        {/* Forbidden */}
        <Route path="/forbidden" element={<ForbiddenPage />} />

        {/* Server error */}
        <Route path="/server-error" element={<ServerErrorPage />} />

        <Route path="*" element={<NotFoundRoute />} />
      </Routes>
    </Router>
    </ErrorBoundary>
  )
}
