"use client";

import * as React from "react";
import { CheckCircle2Icon, Loader2, XCircle } from "lucide-react";

type ToastStatus = "loading" | "success" | "error";

interface ToastItem {
  id: string;
  status: ToastStatus;
  message: string;
}

type Listener = (items: ToastItem[]) => void;

let toasts: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener([...toasts]);
  }
}

function addToast(item: ToastItem) {
  toasts = [...toasts, item];
  emit();
}

function updateToast(id: string, patch: Partial<ToastItem>) {
  toasts = toasts.map((t) => (t.id === id ? { ...t, ...patch } : t));
  emit();
}

function removeToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export const toast = {
  promise<T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((err: unknown) => string);
    }
  ): Promise<T> {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    addToast({ id, status: "loading", message: messages.loading });

    return promise
      .then((data) => {
        const msg =
          typeof messages.success === "function"
            ? messages.success(data)
            : messages.success;
        updateToast(id, { status: "success", message: msg });
        window.setTimeout(() => removeToast(id), 3500);
        return data;
      })
      .catch((err) => {
        const msg =
          typeof messages.error === "function"
            ? messages.error(err)
            : messages.error;
        updateToast(id, { status: "error", message: msg });
        window.setTimeout(() => removeToast(id), 4500);
        throw err;
      });
  },
};

export function ToastViewport() {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    setItems([...toasts]);
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[120] flex w-full max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-2.5 rounded-xl border border-ccis-ink/15 bg-white px-4 py-3 text-xs font-medium text-ccis-ink shadow-lg"
        >
          {item.status === "loading" && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ccis-orange" />
          )}
          {item.status === "success" && (
            <CheckCircle2Icon className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          {item.status === "error" && (
            <XCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}
