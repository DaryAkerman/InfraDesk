import { useState } from 'react';
import { ChevronDown, ChevronRight, Pencil, Trash2, Plus } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { RuleList } from '../rules/RuleList';
import { RcEditModal } from './RcEditModal';
import type { RuleCollection, EnvironmentKey } from '../../types/firewall';
import * as api from '../../api/firewallApi';
import { useFirewallStore } from '../../store/firewallStore';
import toast from 'react-hot-toast';

interface RcCardProps {
  envKey: EnvironmentKey;
  rcgId: string;
  rc: RuleCollection;
  siblingNames: string[];
  siblingPriorities: Set<number>;
}

const typeLabels: Record<string, { label: string; variant: 'info' | 'success' | 'warning' }> = {
  NetworkRuleCollection: { label: 'Network', variant: 'info' },
  ApplicationRuleCollection: { label: 'Application', variant: 'success' },
  NatRuleCollection: { label: 'DNAT', variant: 'warning' },
};

export function RcCard({ envKey, rcgId, rc, siblingNames, siblingPriorities }: RcCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { setPolicyState } = useFirewallStore();

  const typeInfo = typeLabels[rc.type] ?? { label: rc.type, variant: 'default' as const };

  async function handleDelete() {
    setDeleting(true);
    try {
      const state = await api.deleteRc(envKey, rcgId, rc.id);
      setPolicyState(state);
      toast.success('Rule collection deleted');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="border border-gray-700/50 rounded-lg overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-2.5 bg-gray-800/50 cursor-pointer hover:bg-gray-800 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        {expanded ? <ChevronDown size={13} className="text-gray-500" /> : <ChevronRight size={13} className="text-gray-500" />}
        <span className="font-medium text-gray-200 text-sm flex-1">{rc.name}</span>
        <div className="flex items-center gap-2 mr-2">
          <Badge variant={typeInfo.variant}>{typeInfo.label}</Badge>
          <Badge variant={rc.action === 'Allow' ? 'success' : 'danger'}>{rc.action}</Badge>
          <span className="text-xs text-gray-500 font-mono">P:{rc.rule_priority}</span>
          <span className="text-xs text-gray-600">{rc.rules.length} rule{rc.rules.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setEditOpen(true)} className="p-1 text-gray-500 hover:text-brand-400 rounded">
            <Pencil size={12} />
          </button>
          <button onClick={() => setDeleteOpen(true)} className="p-1 text-gray-500 hover:text-red-400 rounded">
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Rules */}
      {expanded && (
        <div className="bg-gray-900">
          <RuleList envKey={envKey} rcgId={rcgId} rc={rc} />
        </div>
      )}

      <RcEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        rc={rc}
        envKey={envKey}
        rcgId={rcgId}
        siblingNames={siblingNames}
        siblingPriorities={siblingPriorities}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete rule collection "${rc.name}" and all its rules?`}
      />
    </div>
  );
}
