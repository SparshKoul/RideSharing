import React from 'react';
import { Users, Clock, Sparkles, Car, Bike, Zap, Crown } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';

const ICONS = { car: Car, bike: Bike, sparkles: Sparkles, users: Users, zap: Zap, crown: Crown };

const sentenceCase = (text) => text.charAt(0) + text.slice(1).toLowerCase();

export default function RideOptionCard({
  category,
  isSelected,
  onSelect,
}) {
  const Icon = ICONS[category.iconType] || Car;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={!!isSelected}
      onClick={onSelect}
      className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
        isSelected ? 'border-2 border-black bg-white' : 'border-2 border-transparent hover:bg-[#f6f6f6]'
      }`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef]" aria-hidden="true">
        <Icon size={20} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-base font-bold">{category.name}</span>
          <span className="inline-flex items-center gap-1 text-sm text-[#5e5e5e]">
            <Users size={14} aria-hidden="true" />
            <span className="sr-only">Seats: </span>
            {category.capacity}
          </span>
          {category.badge && (
            <span className="rounded-full bg-[#efefef] px-2 py-0.5 text-xs font-medium">
              {sentenceCase(category.badge)}
            </span>
          )}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-sm text-[#5e5e5e]">
          <Clock size={14} aria-hidden="true" />
          {category.etaMinutes} min away
        </span>
        {category.tagline && (
          <span className="mt-0.5 block truncate text-sm text-[#757575]">{category.tagline}</span>
        )}
      </span>

      <span className="shrink-0 text-right text-base font-bold">{formatCurrency(category.estimatedFare)}</span>
    </button>
  );
}
