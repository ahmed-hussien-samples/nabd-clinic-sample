import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, FileHeart, Languages, Moon, Receipt, Sun } from 'lucide-react';
import { appConfig } from '@/config/app.config';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const demoAccounts = [
  { email: 'admin@clinic.demo', password: 'admin1234', role: 'admin' as const },
  { email: 'sherif@clinic.demo', password: 'doctor1234', role: 'doctor' as const },
  { email: 'reception@clinic.demo', password: 'reception1234', role: 'receptionist' as const },
];

export default function Login() {
  const { login } = useAuth();
  const { t, lang, toggleLang } = useI18n();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch {
      setError(t('login.failed'));
    } finally {
      setBusy(false);
    }
  }

  function useAccount(account: (typeof demoAccounts)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div className="flex items-center gap-3">
          <img src={appConfig.brand.logoMark} alt="" className="h-11 w-11 rounded-xl bg-white/10 p-0.5" />
          <div className="leading-tight">
            <p className="text-base font-semibold">{lang === 'ar' ? appConfig.brand.nameAr : appConfig.brand.name}</p>
            <p className="text-xs text-primary-foreground/70">{lang === 'ar' ? appConfig.brand.productAr : appConfig.brand.product}</p>
          </div>
        </div>

        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight">
            {lang === 'ar' ? appConfig.brand.taglineAr : appConfig.brand.tagline}
          </h1>
          <ul className="mt-8 space-y-4 text-sm text-primary-foreground/85">
            <li className="flex items-start gap-3">
              <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? 'جدول يومي واضح لكل طبيب، مع تأكيد وإلغاء بضغطة.' : 'A clear daily board per doctor, with confirm and cancel in one tap.'}</span>
            </li>
            <li className="flex items-start gap-3">
              <FileHeart className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? 'ملفات المرضى والزيارات والعلامات الحيوية في مكان واحد.' : 'Patient files, visit notes and vitals in one place.'}</span>
            </li>
            <li className="flex items-start gap-3">
              <Receipt className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? 'فواتير ومدفوعات ومتابعة للمتبقي بدون جداول منفصلة.' : 'Invoices, payments and outstanding balances without a second system.'}</span>
            </li>
          </ul>
        </div>

        <p className="text-[11px] text-primary-foreground/60">{t('sample.banner')}</p>
        <div className="pointer-events-none absolute -bottom-24 -end-24 h-72 w-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-10 -end-10 h-40 w-40 rounded-full border border-white/10" />
      </div>

      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex items-center gap-2 lg:hidden">
            <img src={appConfig.brand.logoMark} alt="" className="h-8 w-8 rounded-lg" />
            <span className="text-sm font-semibold">{t('app.name')}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleLang} aria-label={t('common.language')}>
              <Languages className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={toggle} aria-label={t('common.theme')}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h2 className="text-2xl font-semibold tracking-tight">{t('login.title')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('login.subtitle')}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">{t('login.email')}</Label>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t('login.password')}</Label>
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? t('login.signingIn') : t('login.submit')}
              {!busy && <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
            </Button>
          </form>

          <div className="mt-8 rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-medium">{t('login.demoTitle')}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{t('login.demoNote')}</p>
            <div className="mt-3 space-y-1.5">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => useAccount(account)}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-start text-xs transition-colors hover:bg-muted"
                >
                  <span>
                    <span className="block font-medium">{t(`role.${account.role}` as 'role.admin')}</span>
                    <span className="block text-[11px] text-muted-foreground">{account.email}</span>
                  </span>
                  <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{account.password}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
