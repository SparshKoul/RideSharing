import React from 'react';
import { Star, Phone } from 'lucide-react';

export default function DriverCard({ driver, compact = false }) {
  if (!driver) return null;

  return (
    <div className="rounded-2xl border border-[#e2e2e2] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-lg font-bold text-white"
          aria-hidden="true"
        >
          {driver.name?.charAt(0).toUpperCase()}
        </span>

        <div className="min-w-0 flex-1">
          <h4 className="truncate text-base font-bold">{driver.name}</h4>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-[#5e5e5e]">
            <span className="inline-flex items-center gap-1 font-medium text-black">
              <Star size={14} fill="currentColor" aria-hidden="true" />
              {driver.rating}
            </span>
            <span aria-hidden="true">·</span>
            <span>{driver.tripsCompleted}+ trips</span>
            {driver.yearsExperience && (
              <>
                <span aria-hidden="true">·</span>
                <span>{driver.yearsExperience}</span>
              </>
            )}
          </div>
        </div>

        <a
          href={`tel:${driver.phone}`}
          onClick={(e) => {
            e.preventDefault();
            alert(`Simulated call to ${driver.name} at ${driver.phone}`);
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efefef] transition-colors hover:bg-[#e2e2e2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          aria-label={`Call ${driver.name} (demo)`}
          title="Call driver (demo)"
        >
          <Phone size={18} />
        </a>
      </div>

      {driver.vehicle && !compact && (
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-[#e2e2e2] pt-4">
          <div className="min-w-0">
            <div className="truncate text-base font-medium">{driver.vehicle.model}</div>
            {driver.vehicle.color && <div className="text-sm text-[#5e5e5e]">{driver.vehicle.color}</div>}
          </div>
          <div
            className="shrink-0 rounded-md border-2 border-black px-2.5 py-1 text-sm font-bold tracking-wide"
            aria-label={`Plate number ${driver.vehicle.plateNumber}`}
          >
            {driver.vehicle.plateNumber}
          </div>
        </div>
      )}
    </div>
  );
}
