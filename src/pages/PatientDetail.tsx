import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, FilePlus2, Mail, MapPin, Phone, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { age, initials, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Appointment, Invoice, MedicalRecord, Patient } from '@/lib/types';

interface Detail {
  patient: Patient;
  records: MedicalRecord[];
  appointments: Appointment[];
  invoices: Invoice[];
}

export default function PatientDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [data, setData] = useState<Detail | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ visit_date: `${todayISO()}T10:00`, chief_complaint: '', diagnosis: '', treatment: '', bp: '', pulse: '', temperature: '', weight: '', notes: '' });

  const load = useCallback(() => {
    api.get<Detail>(`/patients/${id}`).then(setData).catch(() => setData(null));
  }, [id]);
  useEffect(load, [load]);

  if (!data) {
    return <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>;
  }

  const p = data.patient;
  const canWriteRecord = user?.role === 'admin' || user?.role === 'doctor';
  const lastVisit = data.records[0]?.visit_date;

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/patients/${id}/records`, {
        visit_date: form.visit_date,
        chief_complaint: form.chief_complaint || undefined,
        diagnosis: form.diagnosis || undefined,
        treatment: form.treatment || undefined,
        bp: form.bp || undefined,
        pulse: form.pulse ? Number(form.pulse) : undefined,
        temperature: form.temperature ? Number(form.temperature) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
        notes: form.notes || undefined,
      });
      push(t('pat.recordAdded'));
      setOpen(false);
      setForm({ visit_date: `${todayISO()}T10:00`, chief_complaint: '', diagnosis: '', treatment: '', bp: '', pulse: '', temperature: '', weight: '', notes: '' });
      load();
    } catch {
      push(t('error.generic'), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <Link to="/patients" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t('pat.title')}
      </Link>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-accent-foreground">
                {initials(`${p.first_name} ${p.last_name}`)}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold leading-tight">{p.first_name} {p.last_name}</h1>
                <p className="text-xs text-muted-foreground">{p.code}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {p.gender && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{t(`pat.${p.gender}` as 'pat.male')}</span>}
              {p.dob && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{t('pat.years', { age: age(p.dob) ?? 0 })}</span>}
              {p.blood_type && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">{p.blood_type}</span>}
            </div>

            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex items-start gap-2">
                <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <div><dt className="sr-only">{t('common.phone')}</dt><dd dir="ltr">{p.phone}</dd></div>
              </div>
              {p.email && (
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <div><dt className="sr-only">{t('common.email')}</dt><dd className="break-all">{p.email}</dd></div>
                </div>
              )}
              {p.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <div><dt className="sr-only">{t('pat.address')}</dt><dd>{p.address}</dd></div>
                </div>
              )}
              {p.allergies && (
                <div className="flex items-start gap-2 text-red-700 dark:text-red-300">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div><dt className="text-[11px] font-medium">{t('pat.allergies')}</dt><dd>{p.allergies}</dd></div>
                </div>
              )}
            </dl>

            <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
              <div><dt className="text-[11px] text-muted-foreground">{t('pat.totalVisits')}</dt><dd className="mt-0.5 text-base font-semibold tabular">{data.records.length}</dd></div>
              <div><dt className="text-[11px] text-muted-foreground">{t('pat.lastVisit')}</dt><dd className="mt-0.5 text-xs font-medium">{lastVisit ? formatDate(lastVisit, lang) : t('pat.noVisits')}</dd></div>
              <div><dt className="text-[11px] text-muted-foreground">{t('pat.created')}</dt><dd className="mt-0.5 text-xs">{formatDate(p.created_at, lang)}</dd></div>
              <div><dt className="text-[11px] text-muted-foreground">{t('pat.invoices')}</dt><dd className="mt-0.5 text-base font-semibold tabular">{data.invoices.length}</dd></div>
            </dl>

            <div className="mt-5 flex flex-col gap-2">
              {canWriteRecord && <Button size="sm" onClick={() => setOpen(true)}><FilePlus2 className="h-4 w-4" />{t('pat.addRecord')}</Button>}
              <Button size="sm" variant="outline" asChild><Link to="/appointments?new=1"><CalendarPlus className="h-4 w-4" />{t('appt.new')}</Link></Button>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Tabs defaultValue="records">
            <TabsList>
              <TabsTrigger value="records">{t('pat.records')}</TabsTrigger>
              <TabsTrigger value="appointments">{t('pat.history')}</TabsTrigger>
              <TabsTrigger value="invoices">{t('pat.invoices')}</TabsTrigger>
            </TabsList>

            <TabsContent value="records" className="mt-3 space-y-3">
              {data.records.length === 0 && (
                <Card className="p-8 text-center text-xs text-muted-foreground">{t('pat.noRecords')}</Card>
              )}
              {data.records.map((r) => (
                <Card key={r.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{r.diagnosis || r.chief_complaint || t('pat.records')}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDate(r.visit_date, lang)} · {r.doctor_name}</p>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{r.id}</span>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    {r.chief_complaint && <p><span className="text-muted-foreground">{t('pat.complaint')}: </span>{r.chief_complaint}</p>}
                    {r.treatment && <p><span className="text-muted-foreground">{t('pat.treatment')}: </span>{r.treatment}</p>}
                  </div>
                  {(r.bp || r.pulse || r.temperature || r.weight) && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3 text-[11px]">
                      {r.bp && <span className="rounded bg-muted px-2 py-1">{t('pat.bp')}: <b className="tabular">{r.bp}</b></span>}
                      {r.pulse && <span className="rounded bg-muted px-2 py-1">{t('pat.pulse')}: <b className="tabular">{r.pulse}</b></span>}
                      {r.temperature && <span className="rounded bg-muted px-2 py-1">{t('pat.temp')}: <b className="tabular">{r.temperature}°</b></span>}
                      {r.weight && <span className="rounded bg-muted px-2 py-1">{t('pat.weight')}: <b className="tabular">{r.weight} kg</b></span>}
                    </div>
                  )}
                  {r.notes && <p className="mt-3 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{r.notes}</p>}
                </Card>
              ))}
            </TabsContent>

            <TabsContent value="appointments" className="mt-3">
              <Card className="overflow-hidden">
                <ul className="divide-y divide-border">
                  {data.appointments.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                      <div className="w-24 shrink-0 text-xs text-muted-foreground">
                        <p className="font-medium text-foreground">{formatDate(a.start_at, lang, { day: 'numeric', month: 'short' })}</p>
                        <p>{formatTime(a.start_at, lang)}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{lang === 'ar' ? a.service_ar || a.service_en : a.service_en}</p>
                        <p className="text-[11px] text-muted-foreground">{a.doctor_name}</p>
                      </div>
                      <StatusBadge status={a.status} kind="appt" />
                    </li>
                  ))}
                </ul>
              </Card>
            </TabsContent>

            <TabsContent value="invoices" className="mt-3">
              <Card className="overflow-hidden">
                {data.invoices.length === 0 ? (
                  <p className="p-8 text-center text-xs text-muted-foreground">{t('pat.noInvoices')}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.invoices.map((inv) => (
                      <li key={inv.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                        <Link to={`/billing/${inv.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{inv.number}</Link>
                        <span className="text-xs text-muted-foreground">{formatDate(inv.issue_date, lang)}</span>
                        <span className="text-sm tabular">{formatMoney(inv.total, lang)}</span>
                        <StatusBadge status={inv.status} kind="bill" />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent wide>
          <DialogHeader><DialogTitle>{t('pat.addRecord')}</DialogTitle></DialogHeader>
          <form onSubmit={saveRecord} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('pat.visitDate')}</Label>
              <Input type="datetime-local" required value={form.visit_date} onChange={(e) => setForm({ ...form, visit_date: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('pat.complaint')}</Label>
              <Input value={form.chief_complaint} onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.diagnosis')}</Label>
              <Input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.treatment')}</Label>
              <Input value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} />
            </div>
            <div className="space-y-1.5"><Label>{t('pat.bp')}</Label><Input value={form.bp} onChange={(e) => setForm({ ...form, bp: e.target.value })} placeholder="120/80" /></div>
            <div className="space-y-1.5"><Label>{t('pat.pulse')}</Label><Input type="number" value={form.pulse} onChange={(e) => setForm({ ...form, pulse: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('pat.temp')}</Label><Input type="number" step="0.1" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('pat.weight')}</Label><Input type="number" step="0.1" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('common.notes')}</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('common.saving') : t('pat.saveRecord')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
