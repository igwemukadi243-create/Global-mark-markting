import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { GM_EASE } from './motion/MotionPrimitives';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  meta?: string;
}

interface SelectMenuProps<T extends string = string> {
  id?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

export function SelectMenu<T extends string = string>({
  id,
  value,
  options,
  onChange,
  placeholder = 'Sélectionner...',
  size = 'md',
  align = 'left',
  ariaLabel,
  className = '',
  disabled = false,
}: SelectMenuProps<T>) {
  const autoId = useId();
  const controlId = id || autoId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const computeDirection = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = Math.min(options.length * 50 + 16, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUp(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  };

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      computeDirection();
      setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleViewportChange = () => {
      computeDirection();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleViewportChange);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [open, options.length]);

  const handleSelect = (nextValue: T) => {
    onChange(nextValue);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        computeDirection();
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      } else {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        computeDirection();
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : options.length - 1);
        setOpen(true);
      } else {
        setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
      }
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const option = options[highlightedIndex];
      if (option) handleSelect(option.value);
    }
  };

  const buttonPadding = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        className={`w-full flex items-center justify-between gap-2.5 rounded-lg border text-left transition-colors ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
        } ${buttonPadding} ${
          open
            ? 'bg-[#121218] border-violet-500 text-[#F4F4F5]'
            : 'bg-[#0B0B0F] border-[#24242F] hover:border-[#3A3A4A] text-[#F4F4F5]'
        }`}
      >
        <span className="flex items-baseline justify-between gap-2 min-w-0 flex-1">
          <span className={`truncate ${selectedOption ? 'text-[#F4F4F5]' : 'text-[#71717A]'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.meta && (
            <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums shrink-0">
              {selectedOption.meta}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#F4F4F5]' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={controlId}
            initial={{ opacity: 0, scale: 0.97, y: openUp ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: openUp ? 4 : -4 }}
            transition={{ duration: 0.16, ease: GM_EASE }}
            style={{ transformOrigin: openUp ? 'bottom center' : 'top center' }}
            className={`absolute z-50 min-w-full w-max max-w-[min(360px,calc(100vw-2.5rem))] max-h-64 overflow-y-auto studio-scroll rounded-xl bg-[#16161F] border border-[#2C2C3B] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.75)] p-1.5 ${
              openUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            } ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(opt.value)}
                  className={`flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-violet-600/20 text-white'
                      : isHighlighted
                        ? 'bg-[#222230] text-[#F4F4F5]'
                        : 'text-[#D4D4D8]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium leading-snug">{opt.label}</span>
                      {opt.meta && (
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            isSelected ? 'text-[#C4B5FD]' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {opt.meta}
                        </span>
                      )}
                    </div>
                    {opt.description && (
                      <p className="mt-0.5 text-xs text-[#8E8E9E] leading-snug">
                        {opt.description}
                      </p>
                    )}
                  </div>
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 transition-all duration-150 ${
                      isSelected ? 'text-[#A78BFA] opacity-100 scale-100' : 'opacity-0 scale-75'
                    }`}
                  />
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
