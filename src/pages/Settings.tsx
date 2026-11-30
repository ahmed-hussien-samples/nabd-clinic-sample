import { useEffect, useState } from 'react';
import { Info, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { appConfig } from '@/config/app.config';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';

export default function Settings() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<{ settings: Record<string, string> }>('/settings').then((r) => setValues(r.settings));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/settings', values);
      push(t('set.saved'));
    } catch {
      push(t('error.generic'), 'error');
    } finally {
      setSaving(false);
    }
  }

  const modules = Object.entries(appConfig.modules);

  return (
    <div className="max-w-3xl">
      <PageHeader title={t('set.title')} subtitle={t('set.subtitle')} />

      <Card>
        <CardHeader><CardTitle>{t('set.clinicInfo')}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('set.clinicName')}</Label>
              <Input value={values.clinic_name || ''} onChange={(e) => setValues({ ...values, clinic_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('set.phone')}</Label>
              <Input dir="ltr" value={values.clinic_phone || ''} onChange={(e) => setValues({ ...values, clinic_phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('set.currency')}</Label>
              <Input value={values.currency || ''} onChange={(e) => setValues({ ...values, currency: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('set.address')}</Label>
              <Input value={values.clinic_address || ''} onChange={(e) => setValues({ ...values, clinic_address: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('set.slotMinutes')}</Label>
              <Input type="number" min="5" value={values.slot_minutes || ''} onChange={(e) => setValues({ ...values, slot_minutes: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('set.taxRate')}</Label>
              <Input type="number" min="0" value={values.tax_rate || ''} onChange={(e) => setValues({ ...values, tax_rate: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" disabled={saving}><Save className="h-4 w-4" />{saving ? t('common.saving') : t('common.save')}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center gap-2"><Info className="h-4 w-4 text-muted-foreground" /><CardTitle>{t('set.about')}</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <p>{t('set.aboutBody')}</p>
          <div>
            <p className="font-medium text-foreground">{t('set.reSkin')}</p>
            <p className="mt-0.5">{t('set.reSkinBody')}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-border p-3">
              <p className="font-medium text-foreground">{t('common.language')}</p>
              <p className="mt-1">EN / AR · RTL · {lang === 'ar' ? 'العربية' : 'English'}</p>
            </div>
            <div className="rounded-md border border-border p-3">
              <p className="font-medium text-foreground">{t('nav.menu')}</p>
              <p className="mt-1">{modules.filter(([, on]) => on).map(([k]) => t(`nav.${k}` as 'nav.dashboard')).join(' · ')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
