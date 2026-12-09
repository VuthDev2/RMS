'use client';

import { createContext, useCallback, useContext, useRef, useState, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/language-context';

export interface ConfirmOptions {
  /** Body copy. The existing question shown by `window.confirm()` belongs here. */
  message: string;
  /** Short heading. Defaults to a localised "Are you sure?". */
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Styles the confirm button red and focuses Cancel instead. */
  destructive?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | undefined>(undefined);

/**
 * Promise-based replacement for `window.confirm()`. `await confirm({...})`
 * resolves true when the user accepts and false when they cancel, press Escape
 * or click outside — so call sites keep the same control flow as before.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { isKhmer } = useLanguage();
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setIsOpen(false);
    resolve?.(value);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    // A second prompt while one is open would strand the first promise.
    resolverRef.current?.(false);
    setRequest(options);
    setIsOpen(true);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const destructive = request?.destructive ?? false;
  const title = request?.title ?? (isKhmer ? 'តើអ្នកប្រាកដទេ?' : 'Are you sure?');
  const confirmLabel = request?.confirmLabel ?? (isKhmer ? 'យល់ព្រម' : 'Confirm');
  const cancelLabel = request?.cancelLabel ?? (isKhmer ? 'បោះបង់' : 'Cancel');

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <DialogContent
          className="max-w-md gap-5 rounded-2xl border-border/60 bg-card p-6"
          onEscapeKeyDown={() => settle(false)}
        >
          <DialogHeader className="gap-3">
            <div
              className={
                destructive
                  ? 'flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive'
                  : 'flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary'
              }
              aria-hidden="true"
            >
              <AlertTriangle className="size-5" />
            </div>
            <DialogTitle className="text-base font-bold leading-snug text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              {request?.message}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              size="default"
              className="h-10 cursor-pointer"
              autoFocus={destructive}
              onClick={() => settle(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              variant={destructive ? 'destructive' : 'default'}
              size="default"
              className="h-10 cursor-pointer"
              autoFocus={!destructive}
              onClick={() => settle(true)}
            >
              {confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within ConfirmProvider');
  }
  return context;
}
