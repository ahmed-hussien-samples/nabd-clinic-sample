import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Receipt, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney } from '@/lib/format';
import { cn, todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, StatusBadge } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Invoice, Patient, Service } from '@/lib/types';

const FILTERS = ['all', 'unpaid', 'partial', 'paid', 'void'] as const;

export default function Billing() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ patient_id: '', issue_date: todayISO(), discount: '0', tax_rate: '0' });
  const [items, setItems] = useState([{ description: '', qty: '1', unit_price: '' }]);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get<{ invoices: Invoice[] }>(`/invoices${filter === 'all' ? '' : `?status=${filter}`}`)
      .then((res) => setInvoices(res.invoices))
      .finally(() => setLoading(false));
  }, [filter]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!open) return;
    api.get<{ patients: Patient[] }>('/patients?limit=200').then((r) => setPatients(r.patients));
    api.get<{ services: Service[] }>('/services').then((r) => setServices(r.services));
  }, [open]);

  const totals = useMemo(() => {
    const total = invoices.reduce((s, i) => s + i.total, 0);
    const paid = invoices.reduce((s, i) => s + i.paid, 0);
    return { total, paid, due: Math.max(0, total - paid) };
  }, [invoices]);

  const preview = useMemo(() => {
    const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_price) || 0), 0);
    const discount = Number(form.discount) || 0;
    const tax = Number(form.tax_rate) || 0;
    return { subtotal, total: Math.max(0, subtotal - discount) * (1 + tax / 100) };
  }, [items, form.discount, form.tax_rate]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const valid = items.filter((it) => it.description.trim() && Number(it.unit_price) >= 0);
    if (!valid.length) {
      setError(t('bill.needItem'));
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<{ invoice: Invoice }>('/invoices', {
        patient_id: Number(form.patient_id),
        issue_date: form.issue_date,
        discount: Number(form.discount) || 0,
        tax_rate: Number(form.tax_rate) || 0,
        items: valid.map((it) => ({ description: it.description, qty: Number(it.qty) || 1, unit_price: Number(it.unit_price) || 0 })),
      });
      push(t('common.saved'));
      setOpen(false);
      setItems([{ description: '', qty: '1', unit_price: '' }]);
      setForm({ patient_id: '', issue_date: todayISO(), discount: '0', tax_rate: '0' });
      navigate(`/billing/${res.invoice.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.generic'));
    } finally {
      setSaving(false);
    }
  }

  function addServiceLine(serviceId: string) {
    const svc = services.find((s) => String(s.id) === serviceId);
    if (!svc) return;
    setItems((prev) => {
      const empty = prev.findIndex((it) => !it.description);
      const line = { description: lang === 'ar' ? svc.name_ar : svc.name_en, qty: '1', unit_price: String(svc.price) };
      if (empty >= 0) {
        const next = [...prev];
        next[empty] = line;
        return next;
      }
      return [...prev, line];
    });
  }

  return (
    <div>
      <PageHeader
        title={t('bill.title')}
        subtitle={t('bill.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('bill.new')}</Button>}
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        {[
          { label: t('bill.total'), value: totals.total },
          { label: t('common.paid'), value: totals.paid },
          { label: t('bill.amountDue'), value: totals.due },
        ].map((s, i) => (
          <Card key={s.label} className={cn('p-3.5', i === 2 && 'border-primary/30 bg-primary-soft/40')}>
            <p className="text-[11px] text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-base font-semibold tabular sm:text-lg">{formatMoney(s.value, lang)}</p>
          </Card>
        ))}
      </div>

      <div className="mb-3 flex gap-1 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              filter === f ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {f === 'all' ? t('common.all') : t(`bill.status.${f}` as 'bill.status.paid')}
          </button>
        ))}
      </div>

      {loading ? (
        <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>
      ) : invoices.length === 0 ? (
        <EmptyState title={t('bill.empty')} hint={t('bill.subtitle')} />
      ) : (
        <>
          <div className="grid gap-2.5 sm:hidden">
            {invoices.map((inv) => (
              <Link key={inv.id} to={`/billing/${inv.id}`} className="rounded-lg border border-border bg-card p-3.5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{inv.number}</span>
                  <StatusBadge status={inv.status} kind="bill" />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{inv.first_name} {inv.last_name}</p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{formatDate(inv.issue_date, lang)}</span>
                  <span className="font-medium tabular">{formatMoney(inv.total, lang)}</span>
                </div>
              </Link>
            ))}
          </div>

          <Card className="hidden overflow-hidden sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="h-10 px-5 text-start font-medium">{t('bill.number')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('bill.patient')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('bill.issueDate')}</th>
                  <th className="h-10 px-3 text-end font-medium">{t('bill.total')}</th>
                  <th className="h-10 px-3 text-end font-medium">{t('common.paid')}</th>
                  <th className="h-10 px-3 text-start font-medium">{t('common.status')}</th>
                  <th className="h-10 px-5" />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3 font-medium">{inv.number}</td>
                    <td className="px-3 py-3">
                      <Link to={`/patients/${inv.patient_id}`} className="hover:underline">{inv.first_name} {inv.last_name}</Link>
                      <span className="ms-1.5 text-[11px] text-muted-foreground">{inv.patient_code}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{formatDate(inv.issue_date, lang)}</td>
                    <td className="px-3 py-3 text-end tabular">{formatMoney(inv.total, lang)}</td>
                    <td className="px-3 py-3 text-end tabular text-muted-foreground">{formatMoney(inv.paid, lang)}</td>
                    <td className="px-3 py-3"><StatusBadge status={inv.status} kind="bill" /></td>
                    <td className="px-5 py-3 text-end">
                      <Button variant="ghost" size="sm" asChild className="text-xs"><Link to={`/billing/${inv.id}`}>{t('common.view')}</Link></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent wide>
          <DialogHeader><DialogTitle>{t('bill.new')}</DialogTitle></DialogHeader>
          <form onSubmit={create} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('bill.patient')}</Label>
                <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                  <option value="">{t('bill.selectPatient')}</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} · {p.code}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('bill.issueDate')}</Label>
                <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>{t('bill.items')}</Label>
                <Select className="h-8 w-auto text-xs" value="" onChange={(e) => addServiceLine(e.target.value)}>
                  <option value="">+ {t('nav.services')}</option>
                  {services.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en} · {s.price}</option>)}
                </Select>
              </div>
              <div className="space-y-2">
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_3.5rem_5.5rem_2rem] gap-2">
                    <Input placeholder={t('bill.description')} value={it.description} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))} />
                    <Input type="number" min="1" step="1" value={it.qty} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x)))} />
                    <Input type="number" min="0" step="1" placeholder="0" value={it.unit_price} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, unit_price: e.target.value } : x)))} />
                    <Button type="button" variant="ghost" size="icon" onClick={() => setItems(items.length > 1 ? items.filter((_, i) => i !== idx) : items)} aria-label={t('common.cancel')}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button type="button" variant="ghost" size="sm" className="text-xs" onClick={() => setItems([...items, { description: '', qty: '1', unit_price: '' }])}>
                <Plus className="h-3.5 w-3.5" /> {t('bill.addItem')}
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>{t('bill.discount')}</Label><Input type="number" min="0" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t('bill.tax')} %</Label><Input type="number" min="0" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} /></div>
            </div>

            <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm">
              <span className="text-xs text-muted-foreground">{t('bill.total')}</span>
              <span className="font-semibold tabular">{formatMoney(preview.total, lang)}</span>
            </div>

            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('bill.creating') : t('bill.create')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <p className="mt-4 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
        <Receipt className="h-3 w-3" /> {invoices.length} {t('bill.title').toLowerCase()}
      </p>
    </div>
  );
}
