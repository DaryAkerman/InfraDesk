import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, Pencil, Trash2, Plus, Layers } from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';
import { RcCard } from '../rc/RcCard';
import { RcCreateModal } from '../rc/RcCreateModal';
import { RcgEditModal } from './RcgEditModal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import type { RuleCollectionGroup, EnvironmentKey, RuleCollectionType } from '../../types/firewall';
import * as api from '../../api/firewallApi';
import { useFirewallStore } from '../../store/firewallStore';
import toast from 'react-hot-toast';

const TYPE_PILL: Record<RuleCollectionType, { label: string; className: string }> = {
  NetworkRuleCollection:     { label: 'Network',     className: 'bg-blue-900/40 text-blue-300 border border-blue-700/40' },
  ApplicationRuleCollection: { label: 'Application', className: 'bg-green-900/40 text-green-300 border border-green-700/40' },
  NatRuleCollection:         { label: 'DNAT',        className: 'bg-amber-900/40 text-amber-300 border border-amber-700/40' },
};

interface RcgCardProps {
  envKey: EnvironmentKey;
  rcg: RuleCollectionGroup;
  existingPriorities: Set<number>;
  duplicatePriorities: Set<number>;
}

export function RcgCard({ envKey, rcg, existingPriorities, duplicatePriorities }: RcgCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addRcOpen, setAddRcOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { setPolicyState } = useFirewallStore();

  const isDuplicate = duplicatePriorities.has(rcg.priority);

  // Sibling data forwarded to RC create/edit modals for live uniqueness checks
  const rcNames      = rcg.rule_collections.map((c) => c.name);
  const rcPriorities = new Set(rcg.rule_collections.map((c) => c.rule_priority));

  // Derive unique rule-collection types present in this RCG (ordered)
  const presentTypes = useMemo(() => {
    const order: RuleCollectionType[] = ['NetworkRuleCollection', 'ApplicationRuleCollection', 'NatRuleCollection'];
    const seen = new Set(rcg.rule_collections.map((rc) => rc.type));
    return order.filter((t) => seen.has(t));
  }, [rcg.rule_collections]);

  async function handleDelete() {
    setDeleting(true);
    try {
      const state = await api.deleteRcg(envKey, rcg.id);
      setPolicyState(state);
      toast.success('Rule collection group deleted');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="border border-gray-700 rounded-xl overflow-hidden bg-gray-900">
      {/* RCG Header */}
      <div
        className="flex items-center gap-3 px-5 py-3.5 bg-gray-800/60 cursor-pointer hover:bg-gray-800 transition-colors group"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="text-gray-500">
          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </div>

        <Layers size={15} className="text-brand-400 shrink-0" />

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white text-sm truncate">{rcg.rule_collection_group_name}</h3>
          <p className="text-xs text-gray-500">
            {rcg.rule_collections.length} collection{rcg.rule_collections.length !== 1 ? 's' : ''}
            {' · '}
            {rcg.rule_collections.reduce((sum, rc) => sum + rc.rules.length, 0)} rules total
          </p>
        </div>

        {/* Type pills — visible without expanding */}
        <div className="flex items-center gap-1.5 shrink-0">
          {presentTypes.map((t) => {
            const pill = TYPE_PILL[t];
            return (
              <span key={t} className={`text-xs px-2 py-0.5 rounded-full font-medium ${pill.className}`}>
                {pill.label}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-2 mr-1">
          <PriorityBadge priority={rcg.priority} isDuplicate={isDuplicate} />
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setAddRcOpen(true)} className="p-1.5 text-gray-500 hover:text-brand-400 rounded-lg hover:bg-gray-700" title="Add rule collection">
            <Plus size={13} />
          </button>
          <button onClick={() => setEditOpen(true)} className="p-1.5 text-gray-500 hover:text-brand-400 rounded-lg hover:bg-gray-700" title="Edit">
            <Pencil size={13} />
          </button>
          <button onClick={() => setDeleteOpen(true)} className="p-1.5 text-gray-500 hover:text-red-400 rounded-lg hover:bg-gray-700" title="Delete">
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Rule Collections */}
      {expanded && (
        <div className="p-4 space-y-2.5">
          {rcg.rule_collections.length === 0 ? (
            <div className="text-center py-6 text-gray-600 text-sm">
              No rule collections.{' '}
              <button onClick={() => setAddRcOpen(true)} className="text-brand-400 hover:underline">
                Add one
              </button>
            </div>
          ) : (
            rcg.rule_collections.map((rc) => (
              <RcCard
                key={rc.id}
                envKey={envKey}
                rcgId={rcg.id}
                rc={rc}
                siblingNames={rcNames}
                siblingPriorities={rcPriorities}
              />
            ))
          )}
        </div>
      )}

      <RcgEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        rcg={rcg}
        existingPriorities={existingPriorities}
        onSave={async (values) => {
          const state = await api.updateRcg(envKey, rcg.id, values);
          setPolicyState(state);
          toast.success('Rule collection group updated');
        }}
      />
      <RcCreateModal
        open={addRcOpen}
        onClose={() => setAddRcOpen(false)}
        envKey={envKey}
        rcgId={rcg.id}
        existingNames={rcNames}
        existingPriorities={rcPriorities}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete rule collection group "${rcg.rule_collection_group_name}" and all its contents?`}
      />
    </div>
  );
}
