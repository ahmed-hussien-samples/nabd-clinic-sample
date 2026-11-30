import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock, Plus, Receipt, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/layout/app-shell';
import type { Invoice } from '@/lib/types';

interface DashAppointment {
  id: number; start_at: string; status: string; first_name: string; last_name: string; patient_id: number;
  patient_code: string; doctor_name: string; service_en: string | null; service_ar: string | null;
}

interface DashData {
  stats: { totalPatients: number; todayAppointments: number; waiting: number; monthRevenue: number; outstanding: number };
  schedule: DashAppointment[];
  week: { day: string; n: number }[];
  recentInvoices: (Pick<Invoice, 'id' | 'number' | 'total' | 'status' | 'issue_date' | 'first_name' | 'last_name'> & { paid: number })[];
}

export default function Dashboard() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [data, setData] = useState<DashData | null>(null);

  useEffect(() => {
    api.get<DashData>(`/dashboard?date=${todayISO()}`).then(setData).catch(() => setData(null));
  }, []);

  const stats = useMemo(() => {
    if (!data) return [];
    return [
      { label: t('dash.totalPatients'), value: String(data.stats.totalPatients), icon: Users, hint: t('common.all') },
      { label: t('dash.todayAppointments'), value: String(data.stats.todayAppointments), icon: CalendarDays, hint: formatDate(new Date().toISOString(), lang, { weekday: 'long', day: 'numeric', month: 'long' }) },
      { label: t('dash.waiting'), value: String(data.stats.waiting), icon: Clock, hint: t('common.today') },
      { label: t('dash.monthRevenue'), value: formatMoney(data.stats.monthRevenue, lang), icon: Wallet, hint: `${t('dash.outstanding')}: ${formatMoney(data.stats.outstanding, lang)}` },
    ];
  }, [data, lang, t]);

  const weekMax = Math.max(1, ...(data?.week.map((d) => d.n) || [1]));
  const next = data?.schedule.find((a) => ['scheduled', 'confirmed', 'arrived'].includes(a.status));

  return (
    <div>
      <PageHeader
        title={t('dash.greeting', { name: user?.name?.replace(/^Dr\.\s*/, '') || '' })}
        subtitle={t('dash.subtitle')}
        actions={
          <>
            <Button variant="outline" size="sm" asChild><Link to="/patients?new=1"><UserPlus className="h-4 w-4" />{t('dash.newPatient')}</Link></Button>
            <Button size="sm" asChild><Link to="/appointments?new=1"><Plus className="h-4 w-4" />{t('dash.newAppointment')}</Link></Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="min-w-0 overflow-hidden p-4 sm:p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft text-accent-foreground">
                <stat.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 break-words text-xl font-semibold tabular tracking-tight sm:text-2xl">{stat.value}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{stat.hint}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t('dash.schedule')}</CardTitle>
            <Button variant="ghost" size="sm" asChild className="text-xs">
              <Link to="/appointments">{t('dash.viewAll')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {!data ? (
              <div className="px-5 py-10 text-center text-xs text-muted-foreground">{t('common.loading')}</div>
            ) : data.schedule.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-muted-foreground">{t('dash.noSchedule')}</div>
            ) : (
              <ul className="divide-y divide-border">
                {data.schedule.map((appt) => (
                  <li key={appt.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="w-14 shrink-0 text-xs font-medium tabular text-muted-foreground">{formatTime(appt.start_at, lang)}</span>
                    <span className={cn('h-9 w-1 shrink-0 rounded-full', appt.status === 'completed' ? 'bg-emerald-500' : appt.status === 'arrived' ? 'bg-amber-500' : 'bg-primary/40')} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/patients/${appt.patient_id}`} className="block truncate text-sm font-medium hover:underline">
                        {appt.first_name} {appt.last_name}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {lang === 'ar' ? appt.service_ar || appt.service_en : appt.service_en} · {appt.doctor_name}
                      </p>
                    </div>
                    <StatusBadge status={appt.status} kind="appt" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t('dash.upcoming')}</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {next ? (
                <div>
                  <p className="text-sm font-medium">{next.first_name} {next.last_name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{lang === 'ar' ? next.service_ar || next.service_en : next.service_en}</p>
                  <div className="mt-3 flex items-center justify-between rounded-md bg-muted px-3 py-2">
                    <span className="text-xs text-muted-foreground">{formatTime(next.start_at, lang)}</span>
                    <StatusBadge status={next.status} kind="appt" />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t('dash.noneToday')}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t('dash.weekLoad')}</CardTitle></CardHeader>
            <CardContent>
              <div className="flex h-28 items-end gap-2">
                {(data?.week || []).map((d) => (
                  <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] tabular text-muted-foreground">{d.n}</span>
                    <div className="w-full rounded-t bg-primary/80" style={{ height: `${Math.max(6, (d.n / weekMax) * 80)}px` }} />
                    <span className="text-[10px] text-muted-foreground">{new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'narrow' }).format(new Date(d.day))}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t('dash.recentInvoices')}</CardTitle>
          <Button variant="ghost" size="sm" asChild className="text-xs">
            <Link to="/billing">{t('dash.viewAll')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-border">
            {(data?.recentInvoices || []).map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Receipt className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <Link to={`/billing/${inv.id}`} className="block truncate text-sm font-medium hover:underline">{inv.number}</Link>
                  <p className="truncate text-[11px] text-muted-foreground">{inv.first_name} {inv.last_name} · {formatDate(inv.issue_date, lang)}</p>
                </div>
                <span className="text-sm font-medium tabular">{formatMoney(inv.total, lang)}</span>
                <StatusBadge status={inv.status} kind="bill" />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
