'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, Printer, Copy, Check, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';

interface PortalLink {
  roomId: string;
  roomNumber: string;
  floor: number | null;
  roomType: string;
  tenantName: string | null;
  url: string;
}

function qrSrc(url: string, size = 180) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(url)}`;
}

export function PortalLinksDialog({
  open,
  onOpenChange,
  propertyId,
  propertyName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyId: string | null;
  propertyName?: string;
}) {
  const [links, setLinks] = useState<PortalLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!propertyId) return Promise.resolve();
    return fetch(`/api/portal/links?propertyId=${encodeURIComponent(propertyId)}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data.success) {
          setError(data?.error || 'Could not build portal links.');
          return;
        }
        setLinks(data.links || []);
      })
      .catch(() => setError('Could not reach the server.'))
      .finally(() => setLoading(false));
  }, [propertyId]);

  // Opening the dialog flips its spinner during render, then the effect loads.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setLoading(true);
  }

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError('Clipboard is blocked — select the link and copy it manually.');
    }
  };

  /**
   * The poster is rendered into a fresh window so printing/saving as PDF never
   * includes the dashboard chrome.
   */
  const printPoster = () => {
    if (links.length === 0) return;
    const win = window.open('', '_blank', 'width=900,height=1200');
    if (!win) {
      setError('Your browser blocked the print window. Allow pop-ups and try again.');
      return;
    }
    const title = propertyName || 'Tenant access';
    const cells = links
      .map(
        (l) => `
        <div class="card">
          <img src="${qrSrc(l.url, 220)}" alt="QR for room ${l.roomNumber}" />
          <div class="room">Room ${l.roomNumber}</div>
          <div class="meta">Floor ${l.floor ?? '—'} · ${l.roomType}</div>
          <div class="hint">Scan to see your bill &amp; report issues</div>
        </div>`
      )
      .join('');

    win.document.write(`<!doctype html><html><head><title>${title} — tenant QR codes</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 32px; color: #111; }
        h1 { font-size: 22px; margin: 0 0 4px; }
        p.sub { margin: 0 0 24px; color: #666; font-size: 12px; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .card { border: 1px solid #e5e7eb; border-radius: 14px; padding: 14px; text-align: center; page-break-inside: avoid; }
        .card img { width: 100%; max-width: 220px; height: auto; }
        .room { font-size: 16px; font-weight: 700; margin-top: 8px; }
        .meta { font-size: 11px; color: #666; }
        .hint { font-size: 10px; color: #999; margin-top: 6px; }
        @media print { body { padding: 12mm; } .grid { grid-template-columns: repeat(3, 1fr); } }
      </style></head><body>
      <h1>${title}</h1>
      <p class="sub">Scan the QR code for your room to view your invoice and report maintenance issues.</p>
      <div class="grid">${cells}</div>
      </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 600);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-6 rounded-2xl bg-card border-border shadow-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <QrCode className="size-4 text-primary" />
            Tenant access · {propertyName || 'Property'}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Each room has its own signed link and QR code. Print the sheet and put it in the room, or send the link to the tenant.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Building links…
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-600">
            <AlertTriangle className="size-4" /> {error}
          </div>
        ) : links.length === 0 ? (
          <p className="text-xs text-muted-foreground py-12 text-center">
            This property has no rooms yet. Add a room first, then generate its QR code.
          </p>
        ) : (
          <>
            <div className="flex justify-end">
              <Button size="sm" className="h-9 text-xs gap-1.5" onClick={printPoster}>
                <Printer className="size-3.5" /> Print / Save PDF
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {links.map((link) => (
                <div key={link.roomId} className="p-3 rounded-xl border border-border bg-background text-center space-y-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability. */}
                  <img
                    src={qrSrc(link.url, 150)}
                    alt={`QR code for room ${link.roomNumber}`}
                    className="w-full max-w-[130px] mx-auto rounded-md"
                  />
                  <div className="text-sm font-bold">Room {link.roomNumber}</div>
                  <div className="text-micro text-muted-foreground uppercase tracking-wider">
                    Floor {link.floor ?? '—'} · {link.roomType}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {link.tenantName || 'Vacant'}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 w-full text-xs gap-1"
                    onClick={() => copy(link.url)}
                  >
                    {copied === link.url ? <Check className="size-3" /> : <Copy className="size-3" />}
                    {copied === link.url ? 'Copied' : 'Copy link'}
                  </Button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Links are signed and room-specific — a tenant cannot view another room by editing the URL.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
