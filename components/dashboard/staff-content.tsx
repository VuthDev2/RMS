'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Mail,
  Phone,
  Plus,
  Trash2,
  Loader2,
  RefreshCcw,
  CheckCircle2,
  Power,
  Lock,
  Link2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { cn, getErrorMessage } from '@/lib/utils';
import { useLanguage } from '@/contexts/language-context';
import { useConfirm } from '@/contexts/confirm-context';
import { toast } from 'sonner';

interface StaffRole {
  id: string;
  name: string;
  modules: string[];
}

interface StaffMember {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role_id: string | null;
  role_name: string | null;
  is_active: boolean;
  invite_token?: string;
}

const MODULES = [
  { id: 'rooms', en: 'Rooms', kh: 'បន្ទប់' },
  { id: 'residents', en: 'Residents', kh: 'អ្នកជួល' },
  { id: 'meters', en: 'Meters', kh: 'ម៉ែត្រ' },
  { id: 'maintenance', en: 'Maintenance', kh: 'ជួសជុល' },
  { id: 'payments', en: 'Invoices', kh: 'វិក្កយបត្រ' },
  { id: 'expenses', en: 'Expenses', kh: 'ចំណាយ' },
  { id: 'reports', en: 'Reports', kh: 'របាយការណ៍' },
  { id: 'settings', en: 'Settings', kh: 'ការកំណត់' },
];

export function StaffContent({ tier: _tier = 'pro', role: _role = 'admin' }: { tier?: string; role?: string }) {
  const { language } = useLanguage();
  const confirm = useConfirm();
  const isKh = language === 'kh';

  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [isOwner, setIsOwner] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('');
  const [roleName, setRoleName] = useState('');
  const [roleModules, setRoleModules] = useState<string[]>(['rooms', 'residents', 'maintenance']);

  const load = useCallback(() => {
    return fetch('/api/staff')
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data.success) throw new Error(data.error || 'Failed to load team');
        setRoles((data.roles || []).map((role: { modules?: string[] }) => ({ ...role, modules: role.modules || [] })));
        setMembers(data.members || []);
        setIsOwner(data.isOwner !== false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load team');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const active = members.filter((m) => m.is_active).length;
    return { total: members.length, active, roles: roles.length };
  }, [members, roles]);

  const toggleModule = (id: string) => {
    setRoleModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const createRole = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/staff/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: roleName, modules: roleModules }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create role');
      setRoleName('');
      setRoleModules(['rooms', 'residents', 'maintenance']);
      setShowRoleForm(false);
      setLoading(true);
      await load();
      toast.success(isKh ? 'បានបង្កើតតួនាទីថ្មី' : 'Role created');
    } catch (err) {
      setError(getErrorMessage(err) || 'Failed to create role');
    } finally {
      setSaving(false);
    }
  };

  const addMember = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: name, email, phone, roleId: roleId || null }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to add member');
      setName('');
      setEmail('');
      setPhone('');
      setRoleId('');
      setShowMemberForm(false);
      setLoading(true);
      await load();
      toast.success(isKh ? 'បានបន្ថែមសមាជិកក្រុម' : 'Team member added');
    } catch (err) {
      setError(getErrorMessage(err) || 'Failed to add member');
    } finally {
      setSaving(false);
    }
  };

  const patchMember = async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/staff/members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setLoading(true);
      await load();
      toast.success(isKh ? 'បានធ្វើបច្ចុប្បន្នភាព' : 'Changes saved');
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || (isKh ? 'មិនអាចធ្វើបច្ចុប្បន្នភាពបានទេ' : 'Could not save changes'));
    }
  };

  const copyInvite = async (member: StaffMember) => {
    if (!member.invite_token) return;
    const url = `${window.location.origin}/invite/${member.invite_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(member.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt(isKh ? 'ចម្លងតំណអញ្ជើញ' : 'Copy invite link', url);
    }
  };

  const removeMember = async (id: string) => {
    const ok = await confirm({
      title: isKh ? 'លុបសមាជិកនេះ?' : 'Remove this team member?',
      message: isKh
        ? 'សមាជិកនេះនឹងលែងមានសិទ្ធិចូលប្រើផ្ទាំងគ្រប់គ្រងទៀតទេ។'
        : 'They will lose access to the dashboard immediately.',
      confirmLabel: isKh ? 'លុប' : 'Remove',
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/staff/members/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setLoading(true);
      await load();
      toast.success(isKh ? 'បានលុបសមាជិក' : 'Member removed');
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || (isKh ? 'មិនអាចលុបសមាជិកបានទេ' : 'Could not remove the member'));
    }
  };

  const removeRole = async (id: string) => {
    const ok = await confirm({
      title: isKh ? 'លុបតួនាទីនេះ?' : 'Delete this role?',
      message: isKh
        ? 'សមាជិកទាំងអស់ដែលមានតួនាទីនេះនឹងបាត់បង់សិទ្ធិចូលប្រើ។'
        : 'Every member holding this role loses its access.',
      confirmLabel: isKh ? 'លុប' : 'Delete',
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/staff/roles?roleId=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setLoading(true);
      await load();
      toast.success(isKh ? 'បានលុបតួនាទី' : 'Role deleted');
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || (isKh ? 'មិនអាចលុបតួនាទីបានទេ' : 'Could not delete the role'));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Users className="size-5 text-primary" />
            {isKh ? 'ក្រុមការងារ & សិទ្ធិ' : 'Team & permissions'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isKh
              ? 'អញ្ជើញបុគ្គលិកតាមអ៊ីមែល ហើយកំណត់ម៉ូឌុលដែលពួកគេអាចប្រើ។'
              : 'Invite staff by email and decide which modules their role can open.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} className="h-9 rounded-xl text-xs gap-1.5">
            <RefreshCcw className="size-3.5" /> {isKh ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
          </Button>
          {isOwner && (
            <>
              <Button variant="outline" size="sm" onClick={() => setShowRoleForm((v) => !v)} className="h-9 rounded-xl text-xs gap-1.5">
                <ShieldCheck className="size-3.5" /> {isKh ? 'តួនាទីថ្មី' : 'New role'}
              </Button>
              <Button size="sm" onClick={() => setShowMemberForm((v) => !v)} className="h-9 rounded-xl text-xs gap-1.5">
                <UserPlus className="size-3.5" /> {isKh ? 'បន្ថែមសមាជិក' : 'Add member'}
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive"
        >
          {error}
        </div>
      )}

      {!isOwner && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
          <Lock className="size-3.5" /> {isKh ? 'មានតែម្ចាស់ផ្ទះទេដែលអាចកែសម្រួលក្រុម។' : 'Only the property owner can change the team.'}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: isKh ? 'សមាជិក' : 'Members', value: stats.total },
          { label: isKh ? 'សកម្ម' : 'Active', value: stats.active },
          { label: isKh ? 'តួនាទី' : 'Roles', value: stats.roles },
        ].map((s) => (
          <Card key={s.label} className="p-4 rounded-xl border border-border bg-card shadow-2xs">
            <p className="text-micro uppercase tracking-wide text-muted-foreground font-semibold">{s.label}</p>
            <p className="text-2xl font-bold text-foreground mt-1 tabular-nums">{s.value}</p>
          </Card>
        ))}
      </div>

      {showRoleForm && isOwner && (
        <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="size-4 text-primary" /> {isKh ? 'តួនាទីថ្មី' : 'New role'}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role-name" className="text-xs">{isKh ? 'ឈ្មោះតួនាទី' : 'Role name'}</Label>
            <Input id="role-name" value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder={isKh ? 'អ្នកគិតលុយ' : 'Front desk'} className="h-9 text-xs rounded-xl" />
          </div>
          <div className="space-y-2">
            <div id="role-modules-label" className="text-xs font-medium leading-none">
              {isKh ? 'ម៉ូឌុលដែលអនុញ្ញាត' : 'Allowed modules'}
            </div>
            <div role="group" aria-labelledby="role-modules-label" className="flex flex-wrap gap-2">
              {MODULES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleModule(m.id)}
                  aria-pressed={roleModules.includes(m.id)}
                  className={cn(
                    'px-3 h-9 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                    roleModules.includes(m.id)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {isKh ? m.kh : m.en}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowRoleForm(false)} className="h-9 rounded-xl text-xs">
              {isKh ? 'បោះបង់' : 'Cancel'}
            </Button>
            <Button size="sm" onClick={createRole} disabled={saving || !roleName.trim() || roleModules.length === 0} className="h-9 rounded-xl text-xs gap-1.5">
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {isKh ? 'បង្កើត' : 'Create role'}
            </Button>
          </div>
        </Card>
      )}

      {showMemberForm && isOwner && (
        <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <UserPlus className="size-4 text-primary" /> {isKh ? 'បន្ថែមសមាជិកក្រុម' : 'Add team member'}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-name" className="text-xs">{isKh ? 'ឈ្មោះពេញ' : 'Full name'}</Label>
              <Input id="member-name" value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-xs rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-email" className="text-xs">{isKh ? 'អ៊ីមែល' : 'Email'}</Label>
              <Input id="member-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@example.com" className="h-9 text-xs rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-phone" className="text-xs">{isKh ? 'ទូរស័ព្ទ' : 'Phone'}</Label>
              <Input id="member-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="012 345 678" className="h-9 text-xs rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-role" className="text-xs">{isKh ? 'តួនាទី' : 'Role'}</Label>
              <select
                id="member-role"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
              >
                <option value="">{isKh ? 'គ្មានតួនាទី' : 'No role yet'}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {isKh
              ? 'បុគ្គលិកត្រូវចុះឈ្មោះដោយអ៊ីមែលនេះ។ ពួកគេនឹងឃើញតែម៉ូឌុលក្នុងតួនាទីរបស់ពួកគេ។'
              : 'The staff member signs up with this email and then only reaches the modules granted to their role.'}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowMemberForm(false)} className="h-9 rounded-xl text-xs">
              {isKh ? 'បោះបង់' : 'Cancel'}
            </Button>
            <Button size="sm" onClick={addMember} disabled={saving || !name.trim() || !email.trim()} className="h-9 rounded-xl text-xs gap-1.5">
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {isKh ? 'បន្ថែម' : 'Add member'}
            </Button>
          </div>
        </Card>
      )}

      <Card className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border/60 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">{isKh ? 'សមាជិកក្រុម' : 'Team members'}</h2>
          <Badge variant="outline" className="text-xs">{members.length}</Badge>
        </div>

        {loading ? (
          <div role="status" className="p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 aria-hidden className="size-5 animate-spin" />
            {isKh ? 'កំពុងផ្ទុក…' : 'Loading…'}
          </div>
        ) : members.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="size-8 mx-auto text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">
              {isKh ? 'មិនទាន់មានសមាជិកក្រុមនៅឡើយទេ។' : 'No team members yet — add one to share the workload.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {members.map((m) => (
              <div key={m.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div aria-hidden className="size-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                  {m.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground truncate">{m.full_name}</p>
                    {!m.is_active && (
                      <Badge variant="outline" className="text-xs text-muted-foreground">{isKh ? 'ផ្អាក' : 'Inactive'}</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                    <span className="flex items-center gap-1"><Mail className="size-3" />{m.email}</span>
                    {m.phone && <span className="flex items-center gap-1"><Phone className="size-3" />{m.phone}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isOwner ? (
                    <select
                      value={m.role_id || ''}
                      onChange={(e) => patchMember(m.id, { roleId: e.target.value })}
                      aria-label={isKh ? `តួនាទីសម្រាប់ ${m.full_name}` : `Role for ${m.full_name}`}
                      className="h-9 rounded-lg border border-border bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    >
                      <option value="">{isKh ? 'គ្មានតួនាទី' : 'No role'}</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  ) : (
                    <Badge variant="outline" className="text-xs">{m.role_name || '—'}</Badge>
                  )}

                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs gap-1',
                      m.is_active ? 'text-emerald-600 border-emerald-500/30' : 'text-muted-foreground'
                    )}
                  >
                    <CheckCircle2 className="size-2.5" /> {m.is_active ? (isKh ? 'សកម្ម' : 'Active') : (isKh ? 'ផ្អាក' : 'Inactive')}
                  </Badge>

                  {isOwner && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copyInvite(m)}
                        aria-label={copiedId === m.id ? (isKh ? 'បានចម្លងតំណអញ្ជើញ' : 'Invite link copied') : (isKh ? 'ចម្លងតំណអញ្ជើញ' : 'Copy invite link')}
                        className={cn('size-9 rounded-lg', copiedId === m.id ? 'text-emerald-600' : 'text-muted-foreground hover:text-foreground')}
                        title={copiedId === m.id ? (isKh ? 'បានចម្លង' : 'Copied') : (isKh ? 'ចម្លងតំណអញ្ជើញ' : 'Copy invite link')}
                      >
                        {copiedId === m.id ? <CheckCircle2 className="size-3.5" /> : <Link2 className="size-3.5" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => patchMember(m.id, { isActive: !m.is_active })}
                        aria-label={
                          m.is_active
                            ? (isKh ? `ផ្អាក ${m.full_name}` : `Deactivate ${m.full_name}`)
                            : (isKh ? `ដំណើរការ ${m.full_name}` : `Activate ${m.full_name}`)
                        }
                        className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
                        title={m.is_active ? 'Deactivate' : 'Activate'}
                      >
                        <Power className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeMember(m.id)}
                        aria-label={isKh ? `លុប ${m.full_name}` : `Remove ${m.full_name}`}
                        className="size-9 rounded-lg text-muted-foreground hover:text-destructive"
                        title="Remove"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border/60 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">{isKh ? 'តួនាទី & សិទ្ធិ' : 'Roles & permissions'}</h2>
          <Badge variant="outline" className="text-xs">{roles.length}</Badge>
        </div>
        {roles.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted-foreground">
            {isKh ? 'មិនទាន់មានតួនាទីទេ។' : 'No roles defined yet.'}
          </p>
        ) : (
          <div className="divide-y divide-border/60">
            {roles.map((r) => (
              <div key={r.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <div className="sm:w-40 shrink-0 flex items-center gap-2">
                  <ShieldCheck className="size-3.5 text-primary" />
                  <span className="text-sm font-semibold text-foreground">{r.name}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {(r.modules || []).map((mod) => (
                    <Badge key={mod} variant="secondary" className="text-xs font-medium">
                      {MODULES.find((m) => m.id === mod)?.[isKh ? 'kh' : 'en'] || mod}
                    </Badge>
                  ))}
                </div>
                {isOwner && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRole(r.id)}
                    aria-label={isKh ? `លុបតួនាទី ${r.name}` : `Delete role ${r.name}`}
                    className="size-9 rounded-lg text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export default StaffContent;
