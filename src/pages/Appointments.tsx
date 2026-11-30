import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Plus, Stethoscope } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatTime } from '@/lib/format';
import { addDays, cn, startOfWeek, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, StatusBadge } from '@/components/layout/app-shell';
import type { Appointment, Patient, Service } from '@/lib/types';

interface Doctor { id: number; name: string; specialty: string | null }
const STATUSES = ['scheduled', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show'] as const;

export default function Appointments() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(todayISO());
  const [view, setView] = useState<'day' | 'week'>('day');
  const [status, setStatus] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(params.get('new') === '1');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patient_id: '', doctor_id: '', service_id: '', start_at: `${todayISO()}T09:00`, notes: '' });

  const range = useMemo(() => {
    if (view === 'day') return { from: date, to: date };
    const from = startOfWeek(date);
    return { from, to: addDays(from, 6) };
  }, [date, view]);

  const load = useCallback(() => {
    setLoading(true);
    const query = new URLSearchParams({ from: range.from, to: range.to });
    if (status) query.set('status', status);
    api
      .get<{ appointments: Appointment[] }>(`/appointments?${query}`)
      .then((res) => setAppointments(res.appointments))
      .finally(() => setLoading(false));
  }, [range.from, range.to, status]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!open) return;
    api.get<{ patients: Patient[] }>('/patients?limit=200').then((r) => setPatients(r.patients));
    api.get<{ doctors: Doctor[] }>('/doctors').then((r) => setDoctors(r.doctors));
    api.get<{ services: Service[] }>('/services').then((r) => setServices(r.services));
  }, [open]);

  function closeDialog(next: boolean) {
    setOpen(next);
    if (!next && params.get('new')) {
      params.delete('new');
      setParams(params, { replace: true });
    }
    if (!next) setError('');
  }

  async function book(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/appointments', {
        patient_id: Number(form.patient_id),
        doctor_id: Number(form.doctor_id),
        service_id: form.service_id ? Number(form.service_id) : null,
        start_at: form.start_at,
        notes: form.notes || undefined,
      });
      push(t('appt.created'));
      closeDialog(false);
      load();
    } catch (err) {
      const message = err instanceof Error ? err.message : t('error.generic');
      setError(message.includes('slot') ? t('appt.conflict') : message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(appointment: Appointment, next: string) {
    try {
      await api.patch(`/appointments/${appointment.id}`, { status: next });
      setAppointments((prev) => prev.map((a) => (a.id === appointment.id ? { ...a, status: next as Appointment['status'] } : a)));
      push(t('notif.appointmentMoved'));
    } catch {
      push(t('error.generic'), 'error');
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    appointments.forEach((a) => {
      const key = a.start_at.slice(0, 10);
      map.set(key, [...(map.get(key) || []), a]);
    });
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [appointments]);

  const dayLabel = formatDate(`${date}T12:00`, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div>
      <PageHeader
        title={t('appt.title')}
        subtitle={t('appt.subtitle')}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />{t('appt.new')}
          </Button>
        }
      />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, view === 'day' ? -1 : -7))} aria-label={t('common.back')}>
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} className="h-9 w-[9.5rem] text-xs" />
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, view === 'day' ? 1 : 7))} aria-label={t('common.view')}>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDate(todayISO())}>{t('common.today')}</Button>
        </div>
        <div className="flex items-center gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full text-xs sm:w-44">
            <option value="">{t('appt.filterStatus')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(`appt.status.${s}` as 'appt.status.scheduled')}</option>
            ))}
          </Select>
          <div className="inline-flex rounded-md border border-border p-0.5">
            {(['day', 'week'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn('rounded px-2.5 py-1 text-xs font-medium transition-colors', view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                {t(v === 'day' ? 'appt.day' : 'appt.week')}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">{view === 'day' ? dayLabel : `${formatDate(range.from, lang, { day: 'numeric', month: 'short' })} – ${formatDate(range.to, lang, { day: 'numeric', month: 'short' })}`}</p>
        <p className="text-xs text-muted-foreground">{t('appt.count', { count: appointments.length })}</p>
      </div>

      {loading ? (
        <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>
      ) : appointments.length === 0 ? (
        <EmptyState
          title={t('appt.empty')}
          hint={t('appt.subtitle')}
          action={<Button size="sm" variant="outline" className="mt-2" onClick={() => setOpen(true)}><CalendarPlus className="h-4 w-4" />{t('appt.new')}</Button>}
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([day, items]) => (
            <section key={day}>
              {view === 'week' && (
                <div className="mb-2 flex items-center gap-2 px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{formatDate(`${day}T12:00`, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
                  <span className="text-[11px] text-muted-foreground">{items.length}</span>
                </div>
              )}
              <Card className="overflow-hidden">
                <ul className="divide-y divide-border">
                  {items.map((appt) => (
                    <li key={appt.id} className="flex flex-col gap-2 p-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                      <div className="flex shrink-0 items-baseline gap-1.5 sm:w-32">
                        <span className="whitespace-nowrap text-sm font-semibold tabular">{formatTime(appt.start_at, lang)}</span>
                        <span className="whitespace-nowrap text-[11px] text-muted-foreground">– {formatTime(appt.end_at, lang)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link to={`/patients/${appt.patient_id}`} className="text-sm font-medium hover:underline">
                          {appt.first_name} {appt.last_name}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />{lang === 'ar' ? appt.service_ar || appt.service_en : appt.service_en}</span>
                          <span>·</span>
                          <span>{appt.doctor_name}</span>
                          {appt.notes && <><span>·</span><span className="truncate italic">{appt.notes}</span></>}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        <StatusBadge status={appt.status} kind="appt" />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="h-8 text-xs">{t('common.actions')}</Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {appt.status === 'scheduled' && <DropdownMenuItem onClick={() => changeStatus(appt, 'confirmed')}>{t('appt.markConfirmed')}</DropdownMenuItem>}
                            {['scheduled', 'confirmed'].includes(appt.status) && <DropdownMenuItem onClick={() => changeStatus(appt, 'arrived')}>{t('appt.markArrived')}</DropdownMenuItem>}
                            {['arrived', 'confirmed'].includes(appt.status) && <DropdownMenuItem onClick={() => changeStatus(appt, 'completed')}>{t('appt.markCompleted')}</DropdownMenuItem>}
                            {['scheduled', 'confirmed'].includes(appt.status) && <DropdownMenuItem onClick={() => changeStatus(appt, 'no_show')}>{t('appt.markNoShow')}</DropdownMenuItem>}
                            {!['cancelled', 'completed'].includes(appt.status) && (
                              <DropdownMenuItem destructive onClick={() => changeStatus(appt, 'cancelled')}>{t('appt.cancel')}</DropdownMenuItem>
                            )}
                            <DropdownMenuItem asChild>
                              <Link to={`/patients/${appt.patient_id}`}>{t('pat.open')}</Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('appt.new')}</DialogTitle>
            <DialogDescription>{t('appt.subtitle')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={book} className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('appt.patient')}</Label>
              <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                <option value="">{t('appt.selectPatient')}</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} · {p.code}</option>
                ))}
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('appt.doctor')}</Label>
                <Select required value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}>
                  <option value="">{t('appt.selectDoctor')}</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('appt.service')}</Label>
                <Select value={form.service_id} onChange={(e) => setForm({ ...form, service_id: e.target.value })}>
                  <option value="">{t('appt.selectService')}</option>
                  {services.filter((s) => s.active).map((s) => (
                    <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en} · {s.duration_min} {t('common.minutes')}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t('appt.dateTime')}</Label>
              <Input type="datetime-local" required value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('appt.notes')} <span className="text-muted-foreground">({t('common.optional')})</span></Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => closeDialog(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('appt.booking') : t('appt.book')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <p className="mt-4 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
        <Clock className="h-3 w-3" /> {t('common.week')}: {appointments.length}
      </p>
    </div>
  );
}
