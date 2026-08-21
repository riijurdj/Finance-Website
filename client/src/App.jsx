import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary';
import ProtectedRoute from './components/common/ProtectedRoute';
import ThemeSync from './components/common/ThemeSync';
import AppLayout from './components/layout/AppLayout';
import { ROUTES } from './constants/routes';

const Landing = lazy(() => import('./pages/Landing'));
const Demo = lazy(() => import('./pages/Demo'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const FinancialInbox = lazy(() => import('./pages/FinancialInbox'));
const Accounts = lazy(() => import('./pages/Accounts'));
const Goals = lazy(() => import('./pages/Goals'));
const Portfolio = lazy(() => import('./pages/Portfolio'));
const StockDetail = lazy(() => import('./pages/StockDetail'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Trading = lazy(() => import('./pages/Trading'));
const Watchlist = lazy(() => import('./pages/Watchlist'));
const AIAdvisor = lazy(() => import('./pages/AIAdvisor'));
const Settings = lazy(() => import('./pages/Settings'));
const SettingsSecurity = lazy(() => import('./pages/SettingsSecurity'));
const SettingsData = lazy(() => import('./pages/SettingsData'));
const SettingsTags = lazy(() => import('./pages/SettingsTags'));
const SettingsCategories = lazy(() => import('./pages/SettingsCategories'));
const SettingsAI = lazy(() => import('./pages/SettingsAI'));
const Rules = lazy(() => import('./pages/Rules'));
const Recurring = lazy(() => import('./pages/Recurring'));
const Subscriptions = lazy(() => import('./pages/Subscriptions'));
const Admin = lazy(() => import('./pages/Admin'));
const IpoTracker = lazy(() => import('./pages/IpoTracker'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback() {
  return <div className="p-8 text-sm text-text-tertiary">Loading…</div>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeSync />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path={ROUTES.LANDING} element={<Landing />} />
          <Route path={ROUTES.DEMO} element={<Demo />} />
          <Route path={ROUTES.LOGIN} element={<Login />} />
          <Route path={ROUTES.REGISTER} element={<Register />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
              <Route path={ROUTES.FINANCIAL_INBOX} element={<FinancialInbox />} />
              <Route path={ROUTES.ACCOUNTS} element={<Accounts />} />
              <Route path={ROUTES.GOALS} element={<Goals />} />
              <Route path={ROUTES.PORTFOLIO} element={<Portfolio />} />
              <Route path={ROUTES.STOCK_DETAIL} element={<StockDetail />} />
              <Route path={ROUTES.EXPENSES} element={<Expenses />} />
              <Route path={ROUTES.BUDGETS} element={<Budgets />} />
              <Route path={ROUTES.TRADING} element={<Trading />} />
              <Route path={ROUTES.WATCHLIST} element={<Watchlist />} />
              <Route path={ROUTES.AI_ADVISOR} element={<AIAdvisor />} />
              <Route path={ROUTES.SETTINGS} element={<Settings />} />
              <Route path={ROUTES.SETTINGS_SECURITY} element={<SettingsSecurity />} />
              <Route path={ROUTES.SETTINGS_DATA} element={<SettingsData />} />
              <Route path={ROUTES.SETTINGS_TAGS} element={<SettingsTags />} />
              <Route path={ROUTES.SETTINGS_CATEGORIES} element={<SettingsCategories />} />
              <Route path={ROUTES.SETTINGS_AI} element={<SettingsAI />} />
              <Route path={ROUTES.RULES} element={<Rules />} />
              <Route path={ROUTES.RECURRING} element={<Recurring />} />
              <Route path={ROUTES.SUBSCRIPTIONS} element={<Subscriptions />} />
              <Route path={ROUTES.ADMIN} element={<Admin />} />
              <Route path={ROUTES.IPO_TRACKER} element={<IpoTracker />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
