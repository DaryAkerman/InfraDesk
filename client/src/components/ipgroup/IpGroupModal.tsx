import { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { IpGroup } from '../../types/ipGroup';

interface IpGroupModalProps {
  open: boolean;
  onClose: () => void;
  existingGroups: IpGroup[];
  onSave: (group: IpGroup) => Promise<void>;
  mode: 'create' | 'edit';
  initialGroup?: IpGroup;
}

const IP_OR_CIDR_REGEX =
  /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(\/(\d{1,2}))?$/;

function isValidIpOrCidr(value: string): boolean {
  const m = IP_OR_CIDR_REGEX.exec(value.trim());
  if (!m) return false;
  const octets = [m[1], m[2], m[3], m[4]].map(Number);
  if (!octets.every((o) => o >= 0 && o <= 255)) return false;
  if (m[6] !== undefined) {
    const prefix = Number(m[6]);
    if (prefix < 0 || prefix > 32) return false;
  }
  return true;
}

function emptyForm(): { name: string; addresses: string[] } {
  return { name: '', addresses: [''] };
}

export function IpGroupModal({
  open,
  onClose,
  existingGroups,
  onSave,
  mode,
  initialGroup,
}: IpGroupModalProps) {
  const [name, setName] = useState('');
  const [addresses, setAddresses] = useState<string[]>(['']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (initialGroup) {
        setName(initialGroup.name);
        setAddresses(initialGroup.addresses.length > 0 ? [...initialGroup.addresses] : ['']);
      } else {
        const empty = emptyForm();
        setName(empty.name);
        setAddresses(empty.addresses);
      }
      setErrors({});
    }
  }, [open, initialGroup]);

  function validate(): boolean {
    const errs: Record<string, string> = {};
    const NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9\-_.]*$/;

    if (mode === 'create') {
      if (!name.trim()) {
        errs['name'] = 'Name is required.';
      } else if (!NAME_REGEX.test(name.trim())) {
        errs['name'] =
          'Must start with a letter or digit and contain only letters, digits, hyphens, underscores, or dots.';
      } else if (existingGroups.some((g) => g.name === name.trim())) {
        errs['name'] = `A group named "${name.trim()}" already exists.`;
      }
    }

    const nonEmpty = addresses.map((a) => a.trim()).filter((a) => a.length > 0);
    if (nonEmpty.length === 0) {
      errs['addresses'] = 'At least one address is required.';
    } else {
      addresses.forEach((addr, i) => {
        const trimmed = addr.trim();
        if (trimmed && !isValidIpOrCidr(trimmed)) {
          errs[`addr_${i}`] = `"${trimmed}" is not a valid IPv4 address or CIDR (e.g. 10.0.0.0/24).`;
        }
      });
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    try {
      const cleanAddresses = addresses.map((a) => a.trim()).filter((a) => a.length > 0);
      await onSave({ name: mode === 'edit' ? (initialGroup?.name ?? name.trim()) : name.trim(), addresses: cleanAddresses });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  function addAddress() {
    setAddresses((prev) => [...prev, '']);
  }

  function removeAddress(i: number) {
    setAddresses((prev) => prev.filter((_, idx) => idx !== i));
  }

  function updateAddress(i: number, value: string) {
    setAddresses((prev) => prev.map((a, idx) => (idx === i ? value : a)));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'New IP Group' : `Edit: ${initialGroup?.name}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} loading={saving}>
            {mode === 'create' ? 'Create' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Name (create only) */}
        {mode === 'create' && (
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5">
              Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ipg-dev-myapp-p-01"
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
            />
            {errors['name'] && (
              <p className="text-xs text-red-400 mt-1">{errors['name']}</p>
            )}
          </div>
        )}

        {/* Addresses */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-gray-400">
              IP Addresses / CIDR Ranges <span className="text-red-400">*</span>
            </label>
            <button
              type="button"
              onClick={addAddress}
              className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1"
            >
              <Plus size={12} />
              Add
            </button>
          </div>

          {errors['addresses'] && (
            <p className="text-xs text-red-400 mb-2">{errors['addresses']}</p>
          )}

          <div className="space-y-2">
            {addresses.map((addr, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={addr}
                  onChange={(e) => updateAddress(i, e.target.value)}
                  placeholder="10.0.0.0/24 or 10.0.0.1"
                  className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
                />
                {addresses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAddress(i)}
                    className="text-gray-500 hover:text-red-400 transition-colors"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
            {/* Per-address errors */}
            {addresses.map((_, i) =>
              errors[`addr_${i}`] ? (
                <p key={`err_${i}`} className="text-xs text-red-400">
                  {errors[`addr_${i}`]}
                </p>
              ) : null
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
