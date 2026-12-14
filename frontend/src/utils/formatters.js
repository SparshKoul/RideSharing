/**
 * Format currency to Indian Rupees symbol (₹)
 */
export function formatCurrency(amount) {
  if (amount === undefined || amount === null) return '₹0';
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

/**
 * Format distance in km
 */
export function formatDistance(distanceKm) {
  if (!distanceKm) return '0 km';
  return `${Number(distanceKm).toFixed(1)} km`;
}

/**
 * Format duration in minutes / hours
 */
export function formatDuration(durationMins) {
  if (!durationMins) return '0 mins';
  const mins = Math.round(durationMins);
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remainder = mins % 60;
    return remainder > 0 ? `${hours}h ${remainder}m` : `${hours}h`;
  }
  return `${mins} mins`;
}

/**
 * Format timestamp to readable date/time
 */
export function formatDateTime(isoString) {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  return date.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Short, readable trip reference for display (full id stays in URLs). */
export const shortRideId = (id) => String(id ?? '').replace(/-/g, '').slice(0, 8).toUpperCase();

/**
 * 4-digit trip PIN the rider shows and the driver must enter to start the trip.
 * shortcut: rides carry no server OTP yet, so it is derived from the ride id; use ride.otp once the backend issues one.
 */
export function getRidePin(ride) {
  if (ride?.otp != null) return String(ride.otp);
  return String([...String(ride?.id ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 10000, 7)).padStart(4, '0');
}

/**
 * Status label + badge colours (light theme). Only StatusBadge reads the colour fields.
 */
const STATUS_STYLES = {
  searching: ['Finding driver', 'text-black', 'bg-[#efefef]', 'border-transparent', 'bg-black'],
  driver_assigned: ['Driver assigned', 'text-[#1a56db]', 'bg-[#e8effd]', 'border-transparent', 'bg-[#1a56db]'],
  driver_arriving: ['Driver arriving', 'text-[#8a5300]', 'bg-[#fff4e0]', 'border-transparent', 'bg-[#c47a00]'],
  in_progress: ['On trip', 'text-[#05944f]', 'bg-[#e6f4ec]', 'border-transparent', 'bg-[#05944f]'],
  completed: ['Completed', 'text-[#05944f]', 'bg-[#e6f4ec]', 'border-transparent', 'bg-[#05944f]'],
  cancelled: ['Cancelled', 'text-[#b3261e]', 'bg-[#fdecec]', 'border-transparent', 'bg-[#b3261e]'],
};

export function getStatusDetails(status) {
  const [label, textColor, bgColor, borderColor, dotColor] =
    STATUS_STYLES[status] || [status || 'Unknown', 'text-[#5e5e5e]', 'bg-[#efefef]', 'border-transparent', 'bg-[#757575]'];
  return { label, textColor, bgColor, borderColor, dotColor };
}
