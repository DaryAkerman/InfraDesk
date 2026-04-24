import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IpGroupModal } from './IpGroupModal';
import type { IpGroup, EnvironmentKey } from '../../types/ipGroup';
import { useIpGroupStore } from '../../store/ipGroupStore';
import * as api from '../../api/ipGroupApi';
import toast from 'react-hot-toast';

interface IpGroupRowProps {
  envKey: EnvironmentKey;
  group: IpGroup;
}

export function IpGroupRow({ envKey, group }: IpGroupRowProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { setIpGroupState, setConflictMessage } = useIpGroupStore();

  async function handleUpdate(updated: IpGroup) {
    try {
      const newState = await api.updateIpGroup(envKey, group.name, updated.addresses);
      setIpGroupState(newState);
      setEditOpen(false);
      toast.success('IP group updated');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Please refresh.');
      } else {
        toast.error('Failed to update IP group');
      }
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const newState = await api.deleteIpGroup(envKey, group.name);
      setIpGroupState(newState);
      setDeleteOpen(false);
      toast.success('IP group deleted');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Please refresh.');
      } else {
        toast.error('Failed to delete IP group');
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 flex items-center gap-4 hover:border-gray-600 transition-colors">
        {/* Name */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-mono font-medium text-white truncate">{group.name}</p>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {group.addresses.map((addr) => (
              <span
                key={addr}
                className="text-xs font-mono bg-emerald-900/30 border border-emerald-800/50 text-emerald-300 rounded px-1.5 py-0.5"
              >
                {addr}
              </span>
            ))}
          </div>
        </div>

        {/* Address count badge */}
        <span className="text-xs text-gray-500 shrink-0">
          {group.addresses.length} address{group.addresses.length !== 1 ? 'es' : ''}
        </span>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <Button size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} onClick={() => setDeleteOpen(true)}
            className="text-red-400 hover:text-red-300 hover:bg-red-900/20">
            Delete
          </Button>
        </div>
      </div>

      <IpGroupModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        existingGroups={[]}
        onSave={handleUpdate}
        mode="edit"
        initialGroup={group}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete IP Group"
        message={`Are you sure you want to delete "${group.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
      />
    </>
  );
}
