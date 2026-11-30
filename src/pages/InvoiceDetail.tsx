import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Printer, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney } from '@/lib/format';
import { appConfig } from '@/config/app.config';
import { todayISO } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/layout/app-shell';
import { useToast } from '@/components/ui/toast';
import type { Invoice } from '@/lib/types';

export default function InvoiceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.get<{ invoice: Invoice }>(`/invoices/${id}`).then((r) => {
      setInvoice(r.invoice);
      setAmount(String(Math.max(0, r.invoice.total - r.invoice.paid)));
    }).catch(() => setInvoice(null));
  }, [id]);
  useEffect(load, [load]);

  if (!invoice) return <Card className="p-10 text-center text-xs text-muted-foreground">{t('common.loading')}</Card>;

  const due = Math.max(0, invoice.total - invoice.paid);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post<{ invoice: Invoice }>(`/invoices/${invoice!.id}/payments`, {
        amount: Number(amount),
        method,
        paid_at: `${todayISO()}T${new Date().toTimeString().slice(0, 5)}`,
      });
      setInvoice(res.invoice);
      setOpen(false);
      push(t('bill.saved'));
    } catch {
      push(t('error.generic'), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function voidInvoice() {
    const res = await api.patch<{ invoice: Invoice }>(`/invoices/${invoice!.id}`, { status: 'void' });
    setInvoice(res.invoice);
    push(t('notif.invoiceVoided'));
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link to="/billing" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t('bill.title')}
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" />{t('bill.print')}</Button>
          {due > 0 && invoice.status !== 'void' && (
            <Button size="sm" onClick={() => setOpen(true)}><Wallet className="h-4 w-4" />{t('bill.recordPayment')}</Button>
          )}
          {user?.role === 'admin' && invoice.status !== 'void' && (
            <Button variant="ghost" size="sm" className="text-destructive" onClick={voidInvoice}><Ban className="h-4 w-4" />{t('bill.void')}</Button>
          )}
        </div>
      </div>

      <Card className="print-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={appConfig.brand.logoMark} alt="" className="h-10 w-10 rounded-lg" />
            <div>
              <p className="text-base font-semibold">{t('app.name')}</p>
              <p className="text-[11px] text-muted-foreground">12 El-Geish Road, Smouha, Alexandria · +20 3 555 0180</p>
            </div>
          </div>
          <div className="text-end">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t('bill.number')}</p>
            <p className="text-lg font-semibold">{invoice.number}</p>
            <div className="mt-1 flex justify-end"><StatusBadge status={invoice.status} kind="bill" /></div>
          </div>
        </div>

        <div className="mt-7 grid gap-4 border-y border-border py-5 sm:grid-cols-2">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t('bill.patient')}</p>
            <p className="mt-1 text-sm font-medium">{invoice.first_name} {invoice.last_name}</p>
            <p className="text-xs text-muted-foreground">{invoice.patient_code}</p>
            {invoice.phone && <p className="text-xs text-muted-foreground" dir="ltr">{invoice.phone}</p>}
          </div>
          <div className="sm:text-end">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t('bill.issueDate')}</p>
            <p className="mt-1 text-sm">{formatDate(invoice.issue_date, lang)}</p>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">{t('bill.amountDue')}</p>
            <p className="text-sm font-semibold tabular">{formatMoney(due, lang)}</p>
          </div>
        </div>

        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="pb-2 text-start font-medium">{t('bill.description')}</th>
              <th className="pb-2 text-end font-medium">{t('bill.qty')}</th>
              <th className="pb-2 text-end font-medium">{t('bill.unitPrice')}</th>
              <th className="pb-2 text-end font-medium">{t('bill.lineTotal')}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items?.map((it) => (
              <tr key={it.id} className="border-t border-border/60">
                <td className="py-2.5">{it.description}</td>
                <td className="py-2.5 text-end tabular">{it.qty}</td>
                <td className="py-2.5 text-end tabular">{formatMoney(it.unit_price, lang)}</td>
                <td className="py-2.5 text-end tabular">{formatMoney(it.qty * it.unit_price, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 ms-auto w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between text-muted-foreground"><span>{t('bill.subtotal')}</span><span className="tabular">{formatMoney(invoice.subtotal, lang)}</span></div>
          {invoice.discount > 0 && <div className="flex justify-between text-muted-foreground"><span>{t('bill.discount')}</span><span className="tabular">−{formatMoney(invoice.discount, lang)}</span></div>}
          {invoice.tax_rate > 0 && <div className="flex justify-between text-muted-foreground"><span>{t('bill.tax')} ({invoice.tax_rate}%)</span><span className="tabular">{formatMoney(invoice.total - (invoice.subtotal - invoice.discount), lang)}</span></div>}
          <div className="flex justify-between border-t border-border pt-1.5 font-semibold"><span>{t('bill.total')}</span><span className="tabular">{formatMoney(invoice.total, lang)}</span></div>
          <div className="flex justify-between text-muted-foreground"><span>{t('common.paid')}</span><span className="tabular">{formatMoney(invoice.paid, lang)}</span></div>
          <div className="flex justify-between rounded-md bg-primary-soft px-2 py-1.5 font-semibold text-accent-foreground"><span>{t('bill.amountDue')}</span><span className="tabular">{formatMoney(due, lang)}</span></div>
        </div>

        <div className="mt-7 border-t border-border pt-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t('bill.payments')}</p>
          {invoice.payments && invoice.payments.length > 0 ? (
            <ul className="mt-2 divide-y divide-border/60 text-xs">
              {invoice.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">{formatDate(p.paid_at, lang)} · {t(`common.${p.method}` as 'common.cash')}</span>
                  <span className="font-medium tabular">{formatMoney(p.amount, lang)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">{t('bill.noPayments')}</p>
          )}
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('bill.recordPayment')}</DialogTitle></DialogHeader>
          <form onSubmit={pay} className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('bill.paymentAmount')}</Label>
              <Input type="number" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{t('bill.amountDue')}: {formatMoney(due, lang)}</p>
            </div>
            <div className="space-y-1.5">
              <Label>{t('bill.paymentMethod')}</Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="cash">{t('common.cash')}</option>
                <option value="card">{t('common.card')}</option>
                <option value="transfer">{t('common.transfer')}</option>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('common.saving') : t('bill.recordPayment')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
