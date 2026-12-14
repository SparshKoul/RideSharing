import React, { useState, useRef, useEffect, useId } from 'react';
import { MapPin, X, Check, LocateFixed, Loader2 } from 'lucide-react';
import { MOCK_LOCATIONS } from '../data/locations';
import { geoSearch, reverseGeocode } from '../utils/api';
import { getCurrentPosition } from '../utils/geolocation';

const MIN_CHARS = 3;
const CURRENT = { id: '__current__', name: 'Use current location', address: 'Find me with GPS', current: true };

export default function LocationInput({
  label,
  value,
  onChange,
  placeholder = 'Search location',
  isPickup = false,
  error,
  near, // optional { lat, lng } to bias search results
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(value?.name || '');
  const [search, setSearch] = useState({ q: '', status: 'idle', results: [], error: '' });
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const id = useId();
  const listId = `${id}-list`;
  const errorId = `${id}-error`;

  useEffect(() => {
    setSearchQuery(value?.name || '');
  }, [value]);

  // Close and restore the committed value when focus or a click leaves the field
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchQuery(value?.name || '');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('focusin', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('focusin', handleClickOutside);
    };
  }, [value]);

  const trimmed = searchQuery.trim();
  const shouldSearch = isOpen && trimmed.length >= MIN_CHARS && trimmed !== value?.name;
  const nearLat = near?.lat;
  const nearLng = near?.lng;

  // Debounced address search; a newer query aborts the older request
  useEffect(() => {
    if (!shouldSearch) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ q: trimmed, status: 'loading', results: [], error: '' });
      geoSearch(trimmed, { lat: nearLat, lng: nearLng }, controller.signal)
        .then((results) => setSearch({ q: trimmed, status: 'done', results, error: '' }))
        .catch((err) => {
          if (err.name !== 'AbortError') setSearch({ q: trimmed, status: 'error', results: [], error: err.message });
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [shouldSearch, trimmed, nearLat, nearLng]);

  const query = trimmed.toLowerCase();
  const suggested = MOCK_LOCATIONS.filter(
    (loc) => !query || query === value?.name?.toLowerCase() || loc.name.toLowerCase().includes(query) || loc.address.toLowerCase().includes(query)
  );
  const searchDone = search.q === trimmed && search.status !== 'loading';
  const options = shouldSearch ? (searchDone ? search.results : []) : [CURRENT, ...suggested];

  let statusText = '';
  if (shouldSearch && !searchDone) statusText = 'Searching…';
  else if (shouldSearch && search.status === 'error') statusText = search.error || "Couldn't search right now. Try again.";
  else if (shouldSearch && !options.length) statusText = 'No matching places. Try a nearby landmark or area.';
  else if (!shouldSearch && trimmed && trimmed !== value?.name && trimmed.length < MIN_CHARS) statusText = `Type at least ${MIN_CHARS} letters to search any address.`;

  const commit = (place) => {
    onChange(place);
    setSearchQuery(place?.name || '');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const locateMe = async () => {
    setGeoError('');
    setLocating(true);
    try {
      const { lat, lng } = await getCurrentPosition();
      const place = await reverseGeocode(lat, lng).catch(() => null);
      commit(
        place?.name
          ? place
          : { id: `place:${lat},${lng}`, name: 'Current location', address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng }
      );
    } catch (err) {
      setGeoError(err.message);
      setIsOpen(false);
    } finally {
      setLocating(false);
    }
  };

  const handleSelect = (option) => (option.current ? locateMe() : commit(option));

  const handleClear = (e) => {
    e.stopPropagation();
    onChange(null);
    setSearchQuery('');
    setGeoError('');
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setSearchQuery(value?.name || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      containerRef.current?.querySelector('[data-option]')?.focus();
    } else if (e.key === 'Enter' && isOpen) {
      e.preventDefault();
      const first = options.find((o) => !o.current);
      if (first) handleSelect(first);
    }
  };

  const handleOptionKeyDown = (e) => {
    const all = [...containerRef.current.querySelectorAll('[data-option]')];
    const i = all.indexOf(e.currentTarget);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      all[Math.min(i + 1, all.length - 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (i === 0 ? inputRef.current : all[i - 1])?.focus();
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.focus();
    }
  };

  const shownError = error || geoError;
  const fieldLabel = label || (isPickup ? 'Pickup location' : 'Dropoff location');

  return (
    <div className="relative w-full" ref={containerRef}>
      <label htmlFor={id} className="sr-only">
        {fieldLabel}
      </label>

      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex cursor-text items-center gap-4 rounded-lg bg-[#f3f3f3] px-4 py-3.5 transition-shadow focus-within:ring-2 focus-within:ring-black ${
          shownError ? 'ring-2 ring-[#c0392b]' : ''
        }`}
      >
        <span
          className={`relative z-10 h-2.5 w-2.5 shrink-0 bg-black ring-4 ring-[#f3f3f3] ${isPickup ? 'rounded-full' : ''}`}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-invalid={!!shownError}
          aria-describedby={shownError ? errorId : undefined}
          aria-busy={locating}
          value={locating ? 'Finding your location…' : searchQuery}
          readOnly={locating}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setGeoError('');
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-base font-medium text-black placeholder:text-[#757575] focus:outline-none"
        />

        {searchQuery && !locating && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={`Clear ${fieldLabel.toLowerCase()}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5e5e5e] hover:bg-[#e2e2e2] hover:text-black focus-visible:outline-2 focus-visible:outline-black"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {shownError && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-[#c0392b]" role="alert">
          {shownError}
        </p>
      )}

      {isOpen && !locating && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${fieldLabel} suggestions`}
          className="absolute left-0 right-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-xl border border-[#e2e2e2] bg-white py-1 shadow-[0_4px_16px_rgba(0,0,0,0.16)]"
        >
          {options.map((loc, index) => {
            const isCurrent = !loc.current && value?.id === loc.id;
            const Icon = loc.current ? LocateFixed : MapPin;
            return (
              <React.Fragment key={loc.id}>
              {!shouldSearch && index === 1 && (
                <p className="px-4 pb-1 pt-3 text-xs font-medium text-[#5e5e5e]" aria-hidden="true">
                  Suggested places
                </p>
              )}
              <button
                type="button"
                role="option"
                aria-selected={isCurrent}
                data-option
                onClick={() => handleSelect(loc)}
                onKeyDown={handleOptionKeyDown}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#f6f6f6] focus:bg-[#f6f6f6] focus:outline-none"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efefef]" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium">{loc.name}</span>
                  <span className="block truncate text-sm text-[#5e5e5e]">{loc.address}</span>
                </span>
                {isCurrent && <Check size={18} className="shrink-0" aria-hidden="true" />}
              </button>
              </React.Fragment>
            );
          })}
          {statusText && (
            <p className="flex items-center gap-2 px-4 py-4 text-sm text-[#5e5e5e]" role="status">
              {shouldSearch && !searchDone && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              {statusText}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
