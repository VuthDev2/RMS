'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Banknote, Check, Loader2, RefreshCcw, X, AlertTriangle, Info } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/language-context';

interface AlertRow {
  id: string;
  amount_usd: number | string;
  amount_khr: number | string;
  currency: string;
  transaction_ref: string | null;
  raw_text: string | null;
  status: 'matched' | 'unmatched' | 'ignored';
  received_at: string;
  invoice_number: string | null;
  month_year: string | null;
  room_number: string | null;
}

interface OpenInvoice {
  id: string;
  invoice_number: string;
  month_year: string;
  room_number: string;
  balance_usd: number | string;
}

export function PaywayAlertsPanel() {
  const { language } = useLanguage();
  const isKh = language === 'kh';
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [openInvoices, setOpenInvoices] = useState<OpenInvoice[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    return fetch('/api/payments/alerts')
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data.success) {
          setError(data?.error || 'Could not load payments.');
          return;
        }
        setAlerts(data.alerts || []);
        setOpenInvoices(data.openInvoices || []);
        setConfigured(!!data.webhookConfigured);
      })
      .catch(() => setError('Could not reach the server.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (alertId: string, payload: { invoiceId?: string; ignore?: boolean }) => {
    setBusy(alertId);
    setError(null);
    try {
      const res = await fetch(`/api/payments/alerts/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.error || 'Could not update this payment.');
        return;
      }
      setLoading(true);
      await load();
    } catch {
      setError('Could not reach the server.');
    } finally {
      setBusy(null);
    }
  };

  const unmatched = alerts.filter(a => a.status === 'unmatched');
  const recent = alerts.filter(a => a.status !== 'unmatched').slice(0, 5);

  return (
    <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Banknote className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {isKh ? 'ការជូនដំណឹង PayWay' : 'PayWay Payments'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isKh
                ? 'ការបង់ប្រាក់ ABA / PayWay ដែលផ្គូផ្គងតាមចំនួនទឹកប្រាក់'
                : 'ABA / PayWay alerts matched to invoices by amount'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {unmatched.length > 0 && (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs font-bold">
              {unmatched.length} {isKh ? 'ត្រូវពិនិត្យ' : 'to review'}
            </Badge>
          )}
          <Button variant="ghost" size="icon" className="size-9" onClick={load} disabled={loading}>
            <RefreshCcw className={cn('size-3.5', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {!configured && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/40 border border-border/60 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0 mt-0.5" />
          <span>
            {isKh
              ? 'ការផ្គូផ្គង PayWay ស្វ័យប្រវត្តិមិនទាន់បានបើកដំណើរការនៅឡើយទេ។ អ្នកនៅតែអាចពិនិត្យ និងផ្គូផ្គងការបង់ប្រាក់ខាងក្រោមបាន។'
              : 'Automatic PayWay matching is not enabled yet. You can still review and match payments manually below.'}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-600">
          <AlertTriangle className="size-3.5" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {isKh ? 'កំពុងផ្ទុក...' : 'Loading payments…'}
        </div>
      ) : unmatched.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">
          {isKh
            ? 'គ្មានការបង់ប្រាក់មិនទាន់ផ្គូផ្គងទេ។ ការបង់ប្រាក់ទាំងអស់ត្រូវបានអនុវត្តរួចរាល់។'
            : 'No unmatched payments. Every recorded payment has been applied to an invoice.'}
        </p>
      ) : (
        <div className="space-y-2">
          {unmatched.map(alert => (
            <div
              key={alert.id}
              className="p-3 rounded-xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/5 space-y-2"
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="text-xs space-y-0.5 min-w-0">
                  <div className="font-mono font-bold text-sm">
                    ${Number(alert.amount_usd).toFixed(2)}
                    <span className="text-xs text-muted-foreground font-normal ml-2">
                      {Math.round(Number(alert.amount_khr)).toLocaleString()} ៛
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {alert.transaction_ref ? `Ref ${alert.transaction_ref} · ` : ''}
                    {new Date(alert.received_at).toLocaleString('en-GB')}
                  </div>
                  {alert.raw_text && (
                    <p className="text-xs text-muted-foreground line-clamp-2 break-words">{alert.raw_text}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={selection[alert.id] || ''}
                    onChange={e => setSelection(prev => ({ ...prev, [alert.id]: e.target.value }))}
                    className="h-9 rounded-lg border border-border bg-background px-2 text-xs max-w-[220px]"
                  >
                    <option value="">Select an invoice…</option>
                    {openInvoices.map(inv => (
                      <option key={inv.id} value={inv.id}>
                        Room {inv.room_number} · {inv.month_year} · ${Number(inv.balance_usd).toFixed(2)}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    className="h-9 text-xs gap-1"
                    disabled={!selection[alert.id] || busy === alert.id}
                    onClick={() => act(alert.id, { invoiceId: selection[alert.id] })}
                  >
                    {busy === alert.id ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
                    Match
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-9 text-xs gap-1 text-muted-foreground"
                    disabled={busy === alert.id}
                    onClick={() => act(alert.id, { ignore: true })}
                  >
                    <X className="size-3" /> Ignore
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-border/40">
          <p className="text-micro font-bold uppercase tracking-widest text-muted-foreground/60">Recently settled</p>
          {recent.map(alert => (
            <div key={alert.id} className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground truncate">
                {alert.status === 'ignored' ? 'Ignored' : `Room ${alert.room_number || '—'}`}
                {alert.invoice_number ? ` · ${alert.invoice_number}` : ''}
              </span>
              <span className="font-mono">${Number(alert.amount_usd).toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
