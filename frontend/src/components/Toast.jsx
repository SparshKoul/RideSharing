import React from 'react';
import { useRide } from '../hooks/useRide';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ICONS = {
  success: <CheckCircle2 size={20} className="shrink-0 text-[#4ade80]" />,
  error: <AlertCircle size={20} className="shrink-0 text-[#f87171]" />,
  info: <Info size={20} className="shrink-0 text-white" />,
};

export default function Toast() {
  const { notifications, removeToast } = useRide();

  if (!notifications || notifications.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 md:bottom-6"
      role="status"
      aria-live="polite"
    >
      {notifications.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 rounded-xl bg-black px-4 py-3.5 text-white shadow-[0_4px_16px_rgba(0,0,0,0.24)]"
        >
          {ICONS[toast.type] || ICONS.info}
          <div className="flex-1 text-sm font-medium leading-snug">{toast.message}</div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            className="rounded-full p-1 text-white/60 transition-colors hover:bg-white/15 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
