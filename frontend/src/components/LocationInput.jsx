import React, { useState, useRef, useEffect, useId } from 'react';
import { MapPin, X, Check } from 'lucide-react';
import { MOCK_LOCATIONS } from '../data/locations';

export default function LocationInput({
  label,
  value,
  onChange,
  placeholder = 'Search location',
  isPickup = false,
  error,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(value?.name || '');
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

  const query = searchQuery.toLowerCase();
  const filteredLocations = MOCK_LOCATIONS.filter((loc) =>
    loc.name.toLowerCase().includes(query) ||
    loc.address.toLowerCase().includes(query)
  );

  const handleSelect = (loc) => {
    onChange(loc);
    setSearchQuery(loc.name);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange(null);
    setSearchQuery('');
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
    } else if (e.key === 'Enter' && isOpen && filteredLocations.length) {
      e.preventDefault();
      handleSelect(filteredLocations[0]);
    }
  };

  const handleOptionKeyDown = (e) => {
    const options = [...containerRef.current.querySelectorAll('[data-option]')];
    const i = options.indexOf(e.currentTarget);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      options[Math.min(i + 1, options.length - 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (i === 0 ? inputRef.current : options[i - 1])?.focus();
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <label htmlFor={id} className="sr-only">
        {label || (isPickup ? 'Pickup location' : 'Dropoff location')}
      </label>

      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex cursor-text items-center gap-4 rounded-lg bg-[#f3f3f3] px-4 py-3.5 transition-shadow focus-within:ring-2 focus-within:ring-black ${
          error ? 'ring-2 ring-[#c0392b]' : ''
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
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-base font-medium text-black placeholder:text-[#757575] focus:outline-none"
        />

        {searchQuery && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={`Clear ${label || (isPickup ? 'pickup' : 'dropoff')}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5e5e5e] hover:bg-[#e2e2e2] hover:text-black focus-visible:outline-2 focus-visible:outline-black"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-[#c0392b]">
          {error}
        </p>
      )}

      {isOpen && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label || 'Location'} suggestions`}
          className="absolute left-0 right-0 top-full z-40 mt-2 max-h-72 overflow-y-auto rounded-xl border border-[#e2e2e2] bg-white py-1 shadow-[0_4px_16px_rgba(0,0,0,0.16)]"
        >
          {filteredLocations.length > 0 ? (
            filteredLocations.map((loc) => {
              const isCurrent = value?.id === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  role="option"
                  aria-selected={isCurrent}
                  data-option
                  onClick={() => handleSelect(loc)}
                  onKeyDown={handleOptionKeyDown}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#f6f6f6] focus:bg-[#f6f6f6] focus:outline-none"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#efefef]" aria-hidden="true">
                    <MapPin size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{loc.name}</span>
                    <span className="block truncate text-sm text-[#5e5e5e]">{loc.address}</span>
                  </span>
                  {isCurrent && <Check size={18} className="shrink-0" aria-hidden="true" />}
                </button>
              );
            })
          ) : (
            <p className="px-4 py-4 text-sm text-[#5e5e5e]">No matching locations</p>
          )}
        </div>
      )}
    </div>
  );
}
