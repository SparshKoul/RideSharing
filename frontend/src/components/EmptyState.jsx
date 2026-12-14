import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({
  title = 'Nothing here yet',
  description = 'There are no records to display right now.',
  actionLabel,
  onAction,
  icon: Icon = Inbox,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-[#f6f6f6] px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white">
        <Icon size={26} strokeWidth={1.8} />
      </div>
      <h4 className="text-xl font-bold">{title}</h4>
      <p className="mt-2 max-w-sm text-base leading-6 text-[#5e5e5e]">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="uber-btn uber-btn-primary mt-6">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
