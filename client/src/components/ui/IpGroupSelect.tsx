import React, { useState, useRef, useEffect } from 'react';
import { X, ChevronDown, Search } from 'lucide-react';
import { clsx } from 'clsx';

interface IpGroupSelectProps {
  label?: string;
  /** Map of group name → CIDR list, from the environment's ip_group_map */
  groups: Record<string, string[]>;
  /** Currently selected group names */
  value: string[];
  onChange: (value: string[]) => void;
  hint?: string;
}

export function IpGroupSelect({ label, groups, value, onChange, hint }: IpGroupSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const groupNames = Object.keys(groups).sort();
  const filtered = groupNames.filter(
    (name) =>
      name.toLowerCase().includes(search.toLowerCase()) && !value.includes(name)
  );

  function toggle(name: string) {
    if (value.includes(name)) {
      onChange(value.filter((v) => v !== name));
    } else {
      onChange([...value, name]);
      setSearch('');
    }
  }

  function remove(name: string) {
    onChange(value.filter((v) => v !== name));
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search when opening
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  const hasGroups = groupNames.length > 0;

  return (
    <div className="flex flex-col gap-1" ref={containerRef}>
      {label && <label className="text-sm font-medium text-gray-300">{label}</label>}

      {/* Selected tags + trigger */}
      <div
        className={clsx(
          'flex flex-wrap gap-1.5 min-h-[40px] bg-gray-800 border rounded-lg px-3 py-2 cursor-pointer',
          'focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-transparent',
          open ? 'border-brand-500 ring-2 ring-brand-500' : 'border-gray-600'
        )}
        onClick={() => {
          if (hasGroups) setOpen((v) => !v);
        }}
      >
        {value.map((name) => (
          <span
            key={name}
            className="inline-flex items-center gap-1 bg-brand-700/40 text-brand-300 border border-brand-600/50 rounded px-1.5 py-0.5 text-xs"
          >
            {name}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); remove(name); }}
              className="text-brand-400 hover:text-white"
            >
              <X size={10} />
            </button>
          </span>
        ))}

        <span className="flex-1 flex items-center justify-end text-gray-500 ml-auto">
          {!hasGroups ? (
            <span className="text-xs text-gray-600 mr-1">No IP groups in this environment</span>
          ) : (
            <span className="text-xs text-gray-500 mr-1">
              {value.length === 0 ? 'Select IP groups…' : ''}
            </span>
          )}
          <ChevronDown size={14} className={clsx('transition-transform', open && 'rotate-180')} />
        </span>
      </div>

      {/* Dropdown */}
      {open && hasGroups && (
        <div className="relative z-50">
          <div className="absolute w-full mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-xl overflow-hidden">
            {/* Search */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700">
              <Search size={13} className="text-gray-400 shrink-0" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search groups…"
                className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') { setOpen(false); setSearch(''); }
                  if (e.key === 'Enter' && filtered.length === 1) { toggle(filtered[0]); }
                }}
              />
            </div>

            {/* Options */}
            <div className="max-h-52 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-3 py-2 text-xs text-gray-500">
                  {search ? 'No matching groups' : 'All groups already selected'}
                </p>
              ) : (
                filtered.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggle(name)}
                    className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:bg-gray-700 flex items-start gap-2"
                  >
                    <span className="font-medium min-w-0 truncate">{name}</span>
                    <span className="text-xs text-gray-500 ml-auto shrink-0">
                      {groups[name].join(', ')}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
}
