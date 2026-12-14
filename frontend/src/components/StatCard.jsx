import React from 'react';

// `color` is still passed by older call sites; the light theme uses one style.
export default function StatCard({ title, value, subtitle, icon: Icon, trend }) {
  return (
    <div className="flex flex-col rounded-2xl bg-[#f6f6f6] p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-[#5e5e5e]">{title}</span>
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
            <Icon size={18} />
          </span>
        )}
      </div>
      <div className="mt-3 text-3xl font-bold leading-none">{value}</div>
      {(subtitle || trend) && (
        <div className="mt-2 flex items-center gap-2 text-sm text-[#5e5e5e]">
          {trend && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-black">{trend}</span>}
          {subtitle && <span>{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
