import { useCallback, useEffect, useState } from 'react';
import { Plus, UserCog } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { initials } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { StaffMember } from '@/lib/types';

const roleTone = { admin: 'violet', doctor: 'teal', receptionist: 'blue' } as const;

export default function Staff() {
  const { t } = useI18n();
  const { push } = useToast();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', role: 'doctor', specialty: '', phone: '', password: '' });

  const load = useCallback(() => {
    api.get<{ staff: StaffMember[] }>('/staff').then((r) => setStaff(r.staff)).catch(() => setStaff([]));
  }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/staff', { ...form, password: form.password || undefined, specialty: form.specialty || undefined, phone: form.phone || undefined });
      push(t('staff.added'));
      setOpen(false);
      setForm({ name: '', email: '', role: 'doctor', specialty: '', phone: '', password: '' });
      load();
    } catch (err) {
      const message = err instanceof Error ? err.message : t('error.generic');
      setError(message.includes('already') ? t('staff.emailTaken') : message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(member: StaffMember) {
    await api.patch(`/staff/${member.id}`, { active: !member.active });
    load();
  }

  return (
    <div>
      <PageHeader
        title={t('staff.title')}
        subtitle={t('staff.subtitle')}
        actions={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('staff.add')}</Button>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {staff.map((member) => (
          <Card key={member.id} className="p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
                {initials(member.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">{member.name}</p>
                  {!member.active && <Badge variant="slate">{t('common.inactive')}</Badge>}
                </div>
                <p className="truncate text-[11px] text-muted-foreground">{member.specialty || member.email}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <Badge variant={roleTone[member.role]}>{t(`role.${member.role}` as 'role.admin')}</Badge>
                  {member.phone && <span className="text-[11px] text-muted-foreground" dir="ltr">{member.phone}</span>}
                </div>
              </div>
            </div>
            <div className="mt-3 flex justify-end border-t border-border pt-2.5">
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => toggle(member)}>
                {member.active ? t('staff.deactivate') : t('staff.activate')}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('staff.add')}</DialogTitle></DialogHeader>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5"><Label>{t('common.name')}</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('common.email')}</Label><Input type="email" required dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('staff.role')}</Label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="doctor">{t('role.doctor')}</option>
                  <option value="receptionist">{t('role.receptionist')}</option>
                  <option value="admin">{t('role.admin')}</option>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>{t('staff.specialty')}</Label><Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>{t('common.phone')}</Label><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t('staff.password')}</Label><Input type="text" placeholder="clinic1234" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            </div>
            {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('staff.adding') : t('staff.add')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <p className="mt-4 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
        <UserCog className="h-3 w-3" /> {staff.length} {t('staff.title').toLowerCase()}
      </p>
    </div>
  );
}
