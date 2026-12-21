import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export const SelectMenu = ({
  value,
  onChange,
  options = [],
  buttonClassName = '',
  containerClassName = 'inline-block shrink-0',
  menuAlign = 'right',
  ariaLabel = 'Chọn tùy chọn',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={rootRef} className={`relative ${containerClassName}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-all ${buttonClassName}`}
      >
        <span>{current?.label || ''}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`absolute ${menuAlign === 'left' ? 'left-0' : 'right-0'} mt-1.5 min-w-full w-max rounded-xl bg-white border border-slate-200/90 shadow-lg py-1 z-50`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
                <button
                key={opt.value}
                type="button"
                data-no-lift="true"
                onClick={() => {
                  setOpen(false);
                  if (opt.value !== value) onChange?.(opt.value);
                }}
                className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-3 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-clay-50/80 text-clay-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 text-clay-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

