import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/lib/auth';
import { appConfig, type ModuleKey } from '@/config/app.config';
import { useI18n } from '@/lib/i18n';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Appointments from '@/pages/Appointments';
import Patients from '@/pages/Patients';
import PatientDetail from '@/pages/PatientDetail';
import Billing from '@/pages/Billing';
import InvoiceDetail from '@/pages/InvoiceDetail';
import Staff from '@/pages/Staff';
import Services from '@/pages/Services';
import SettingsPage from '@/pages/Settings';
import NotFound from '@/pages/NotFound';

function Guard({ module, children }: { module: ModuleKey; children: React.ReactNode }) {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!appConfig.modules[module]) return <Navigate to="/" replace />;
  const allowed = user ? appConfig.roleModules[user.role]?.includes(module) : false;
  if (!allowed) return <div className="py-16 text-center text-sm text-muted-foreground">{t('error.forbidden')}</div>;
  return <>{children}</>;
}

export function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        {t('common.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<AppShell />}>
        <Route index element={<Guard module="dashboard"><Dashboard /></Guard>} />
        <Route path="appointments" element={<Guard module="appointments"><Appointments /></Guard>} />
        <Route path="patients" element={<Guard module="patients"><Patients /></Guard>} />
        <Route path="patients/:id" element={<Guard module="patients"><PatientDetail /></Guard>} />
        <Route path="billing" element={<Guard module="billing"><Billing /></Guard>} />
        <Route path="billing/:id" element={<Guard module="billing"><InvoiceDetail /></Guard>} />
        <Route path="staff" element={<Guard module="staff"><Staff /></Guard>} />
        <Route path="services" element={<Guard module="services"><Services /></Guard>} />
        <Route path="settings" element={<Guard module="settings"><SettingsPage /></Guard>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
