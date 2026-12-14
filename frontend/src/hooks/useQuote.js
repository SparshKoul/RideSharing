import { useEffect, useState } from 'react';
import { quoteRide } from '../utils/api';

const hasCoords = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);

/**
 * Server quote for a pickup → destination (public endpoint). Debounced 300 ms;
 * a newer route aborts the older request so stale prices never show.
 */
export function useQuote(pickup, destination) {
  const key =
    hasCoords(pickup) && hasCoords(destination) ? `${pickup.lat},${pickup.lng}|${destination.lat},${destination.lng}` : null;
  const [result, setResult] = useState({ key: null, quote: null, error: '' });

  useEffect(() => {
    if (!key) return undefined;
    const [from, to] = key.split('|').map((part) => {
      const [lat, lng] = part.split(',').map(Number);
      return { lat, lng };
    });
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      quoteRide(from, to, controller.signal)
        .then((quote) => setResult({ key, quote, error: '' }))
        .catch((err) => {
          if (err.name !== 'AbortError') setResult({ key, quote: null, error: err.message || "Couldn't get prices." });
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  const current = key !== null && result.key === key;
  return {
    quote: current ? result.quote : null,
    error: current ? result.error : '',
    loading: key !== null && !current,
  };
}
