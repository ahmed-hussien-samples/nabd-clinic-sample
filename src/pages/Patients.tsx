import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, UserPlus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate } from '@/lib/format';
import { age, initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Patient } from '@/lib/types';

export default function Patients() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(params.get('new') === '1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', email: '', gender: 'female', dob: '', address: '', blood_type: '', allergies: '' });

  useEffect(() => {
    const id = setTimeout(() => {
      setLoading(true);
      api
        .get<{ patients: Patient[]; total: number }>(`/patients?q=${encodeURIComponent(query)}`)
        .then((res) => {
          setPatients(res.patients);
          setTotal(res.total);
        })
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(id);
  }, [query]);

  function closeDialog(next: boolean) {
    setOpen(next);
    if (!next && params.get('new')) {
      params.delete('new');
      setParams(params, { replace: true });
    }
    if (!next) setError('');
  }

  async function addPatient(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/patients', {
        ...form,
        email: form.email || undefined,
        dob: form.dob || undefined,
        gender: form.gender as 'male' | 'female' | 'other',
      });
      push(t('pat.added'));
      closeDialog(false);
      setForm({ first_name: '', last_name: '', phone: '', email: '', gender: 'female', dob: '', address: '', blood_type: '', allergies: '' });
      setQuery((q) => q);
      const res = await api.get<{ patients: Patient[]; total: number }>('/patients');
      setPatients(res.patients);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.generic'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={t('pat.title')}
        subtitle={t('pat.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><UserPlus className="h-4 w-4" />{t('pat.new')}</Button>}
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('pat.search')} className="ps-9" />
        </div>
        <p className="text-xs text-muted-foreground sm:ms-2">{total} {t('pat.title').toLowerCase()}</p>
      </div>

      {loading ? (
        <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>
      ) : patients.length === 0 ? (
        <EmptyState title={t('common.noResults')} hint={t('pat.search')} />
      ) : (
        <>
          <div className="grid gap-2.5 sm:hidden">
            {patients.map((p) => (
              <Link key={p.id} to={`/patients/${p.id}`} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 shadow-card">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
                  {initials(`${p.first_name} ${p.last_name}`)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.first_name} {p.last_name}</span>
                  <span className="block text-[11px] text-muted-foreground">{p.code} · {p.phone}</span>
                </span>
                <span className="text-[11px] text-muted-foreground">{age(p.dob) ? t('pat.years', { age: age(p.dob)! }) : ''}</span>
              </Link>
            ))}
          </div>

          <Card className="hidden overflow-hidden sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="h-10 px-5 text-start font-medium">{t('appt.patient')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('pat.code')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('common.phone')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('pat.age')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('pat.bloodType')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('pat.created')}</th>
                  <th className="h-10 px-5" />
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-accent-foreground">
                          {initials(`${p.first_name} ${p.last_name}`)}
                        </span>
                        <span className="font-medium">{p.first_name} {p.last_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{p.code}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground" dir="ltr">{p.phone}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{age(p.dob) ?? '—'}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{p.blood_type || '—'}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{formatDate(p.created_at, lang)}</td>
                    <td className="px-5 py-3 text-end">
                      <Button variant="ghost" size="sm" asChild className="text-xs"><Link to={`/patients/${p.id}`}>{t('pat.open')}</Link></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent wide>
          <DialogHeader>
            <DialogTitle>{t('pat.newFile')}</DialogTitle>
            <DialogDescription>{t('pat.subtitle')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={addPatient} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('pat.firstName')}</Label>
              <Input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.lastName')}</Label>
              <Input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('common.phone')}</Label>
              <Input required dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('common.email')} <span className="text-muted-foreground">({t('common.optional')})</span></Label>
              <Input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.gender')}</Label>
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="female">{t('pat.female')}</option>
                <option value="male">{t('pat.male')}</option>
                <option value="other">{t('pat.other')}</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.dob')}</Label>
              <Input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.bloodType')}</Label>
              <Input value={form.blood_type} onChange={(e) => setForm({ ...form, blood_type: e.target.value })} placeholder="O+" />
            </div>
            <div className="space-y-1.5">
              <Label>{t('pat.allergies')}</Label>
              <Input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('pat.address')}</Label>
              <Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive sm:col-span-2">{error}</p>}
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => closeDialog(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('pat.adding') : t('pat.add')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <p className="mt-4 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
        <Users className="h-3 w-3" /> {t('dash.totalPatients')}: {total}
      </p>
    </div>
  );
}
