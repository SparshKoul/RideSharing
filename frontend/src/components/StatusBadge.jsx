import React from 'react';
import { getStatusDetails } from '../utils/formatters';

const LIVE = new Set(['searching', 'driver_assigned', 'driver_arriving', 'in_progress']);

export default function StatusBadge({ status, size = 'sm' }) {
  const details = getStatusDetails(status);
  const sizeClasses = size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${details.bgColor} ${details.textColor} ${sizeClasses}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${details.dotColor} ${LIVE.has(status) ? 'uber-pulse-soft' : ''}`} aria-hidden="true" />
      {details.label}
    </span>
  );
}
