import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';

/**
 * Shared custom dropdown for Admin filter bars.
 * Replaces native <select> with Wayfare warm-paper styling, optional search, and status dots.
 */
export function AdminFilterSelect({
  icon: Icon,
  value,
  onChange,
  options = [],
  placeholder = 'Chọn...',
  searchable = false,
  searchPlaceholder = 'Tìm nhanh...',
  className = '',
  menuWidthClass = 'min-w-[200px]',
  align = 'left',
  defaultValue = 'all',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  useEffect(() => {
    if (!open) {
      setQuery('');
      return undefined;
    }
    if (searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, searchable]);

  const selected =
    normalizedOptions.find((opt) => String(opt.value) === String(value)) ||
    normalizedOptions[0];

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label?.toLowerCase().includes(q) ||
        opt.sublabel?.toLowerCase().includes(q)
    );
  }, [normalizedOptions, query]);

  const isFiltered = value !== undefined && value !== null && String(value) !== String(defaultValue) && String(value) !== '';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`h-[38px] px-3 rounded-[6px] border text-xs font-bold flex items-center justify-between gap-2.5 transition-all cursor-pointer w-full ${
          open || isFiltered
            ? 'bg-[#FFFDF8] border-clay-500/75 text-ink-900 shadow-2xs ring-2 ring-clay-500/15'
            : 'bg-[#F8F4EC] border-ink-200/80 text-ink-700 hover:bg-[#F2ECE0] hover:border-ink-300'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {Icon ? (
            <Icon className="w-3.5 h-3.5 text-ink-500 shrink-0" />
          ) : selected?.dot ? (
            <span className={`w-2 h-2 rounded-full shrink-0 ${selected.dot}`} />
          ) : null}
          <span className="truncate">{selected?.label || placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-ink-500 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-1.5 w-full ${menuWidthClass} bg-[#FFFDF8] border border-ink-200/90 rounded-[8px] shadow-xl z-50 overflow-hidden`}
        >
          {searchable && (
            <div className="p-2 border-b border-ink-100 bg-[#F8F4EC]/70">
              <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-[5px] bg-white border border-ink-200/80 focus-within:border-clay-500">
                <Search className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent border-0 outline-none text-xs text-ink-800 placeholder:text-ink-400"
                />
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-ink-400 text-center">
                Không tìm thấy kết quả
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-clay-50 text-clay-800 font-bold'
                        : 'text-ink-700 hover:bg-[#F8F4EC] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {opt.dot && (
                        <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`} />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="block text-[10px] text-ink-400 font-normal truncate">
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-clay-600 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

