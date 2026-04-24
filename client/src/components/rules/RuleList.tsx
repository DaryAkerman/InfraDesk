import { useState } from 'react';
import { Plus, Pencil, Trash2, Copy, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { RuleModal } from './RuleModal';
import { CopyRuleModal } from './CopyRuleModal';
import type { RuleCollection, AnyRule, EnvironmentKey } from '../../types/firewall';
import * as api from '../../api/firewallApi';
import { useFirewallStore } from '../../store/firewallStore';
import toast from 'react-hot-toast';

interface RuleListProps {
  envKey: string;
  rcgId: string;
  rc: RuleCollection;
}

export function RuleList({ envKey, rcgId, rc }: RuleListProps) {
  const { setPolicyState, activeEnvKey } = useFirewallStore();
  const [addOpen, setAddOpen] = useState(false);
  const [editRule, setEditRule] = useState<AnyRule | null>(null);
  const [deleteRule, setDeleteRule] = useState<AnyRule | null>(null);
  const [copyRule, setCopyRule] = useState<AnyRule | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleAdd(rule: AnyRule) {
    const state = await api.createRule(envKey as never, rcgId, rc.id, rule);
    setPolicyState(state);
    toast.success('Rule added');
  }

  async function handleEdit(rule: AnyRule) {
    if (!editRule) return;
    const state = await api.updateRule(envKey as never, rcgId, rc.id, editRule.name, rule);
    setPolicyState(state);
    toast.success('Rule updated');
  }

  async function handleDelete() {
    if (!deleteRule) return;
    setDeleting(true);
    try {
      const state = await api.deleteRule(envKey as never, rcgId, rc.id, deleteRule.name);
      setPolicyState(state);
      toast.success('Rule deleted');
      setDeleteRule(null);
    } finally {
      setDeleting(false);
    }
  }

  if (rc.rules.length === 0 && !addOpen) {
    return (
      <div className="px-4 py-3 flex items-center justify-between">
        <span className="text-xs text-gray-600 italic">No rules</span>
        <Button size="sm" variant="ghost" icon={<Plus size={12} />} onClick={() => setAddOpen(true)}>
          Add Rule
        </Button>
      </div>
    );
  }

  return (
    <div>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-700/50">
            <th className="px-4 py-2 text-left text-gray-500 font-medium">Name</th>
            <th className="px-4 py-2 text-left text-gray-500 font-medium hidden md:table-cell">Source</th>
            <th className="px-4 py-2 text-left text-gray-500 font-medium hidden lg:table-cell">Destination</th>
            <th className="px-4 py-2 text-left text-gray-500 font-medium hidden sm:table-cell">Ports/Protocols</th>
            <th className="px-4 py-2 text-right text-gray-500 font-medium">
              <Button size="sm" variant="ghost" icon={<Plus size={12} />} onClick={() => setAddOpen(true)}>
                Add
              </Button>
            </th>
          </tr>
        </thead>
        <tbody>
          {rc.rules.map((rule) => {
            const networkRule = rule as never as Record<string, string[]>;
            const src = [
              ...(networkRule.source_addresses ?? []),
              ...(networkRule.source_ip_groups ?? []),
            ].slice(0, 2);
            const dst = [
              ...(networkRule.destination_addresses ?? []),
              ...(networkRule.destination_fqdns ?? []),
              ...(networkRule.destination_urls ?? []),
              ...(networkRule.destination_ip_groups ?? []),
            ].slice(0, 2);
            const ports = networkRule.destination_ports ?? [];
            const protos = Array.isArray(networkRule.protocols)
              ? (networkRule.protocols as Array<string | { type: string; port: number }>)
                  .map(p => typeof p === 'string' ? p : `${p.type}:${p.port}`)
                  .slice(0, 3)
              : [];

            return (
              <tr key={rule.name} className="border-b border-gray-800/50 hover:bg-gray-800/30 group">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <ChevronRight size={10} className="text-gray-600" />
                    <span className="font-medium text-gray-200">{rule.name}</span>
                  </div>
                  {rule.description && (
                    <p className="text-gray-600 text-xs ml-4">{rule.description}</p>
                  )}
                </td>
                <td className="px-4 py-2.5 hidden md:table-cell">
                  <div className="flex flex-wrap gap-1">
                    {src.map((s) => (
                      <Badge key={s} variant="default">{s}</Badge>
                    ))}
                    {(networkRule.source_addresses?.length + (networkRule.source_ip_groups?.length ?? 0)) > 2 && (
                      <Badge variant="default">+{(networkRule.source_addresses?.length ?? 0) + (networkRule.source_ip_groups?.length ?? 0) - 2}</Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2.5 hidden lg:table-cell">
                  <div className="flex flex-wrap gap-1">
                    {dst.map((d) => (
                      <Badge key={d} variant="info">{d}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-2.5 hidden sm:table-cell">
                  <div className="flex flex-wrap gap-1">
                    {ports.slice(0, 3).map((p) => <Badge key={p} variant="purple">{p}</Badge>)}
                    {protos.map((p) => <Badge key={p} variant="success">{p}</Badge>)}
                  </div>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100">
                    <button
                      onClick={() => setCopyRule(rule)}
                      className="p-1 text-gray-500 hover:text-blue-400 rounded"
                      title="Copy rule to another collection"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      onClick={() => setEditRule(rule)}
                      className="p-1 text-gray-500 hover:text-brand-400 rounded"
                      title="Edit rule"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => setDeleteRule(rule)}
                      className="p-1 text-gray-500 hover:text-red-400 rounded"
                      title="Delete rule"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <RuleModal open={addOpen} onClose={() => setAddOpen(false)} collectionType={rc.type} existingRuleNames={rc.rules.map((r) => r.name)} onSave={handleAdd} />
      {editRule && (
        <RuleModal open={!!editRule} onClose={() => setEditRule(null)} collectionType={rc.type} existingRule={editRule} existingRuleNames={rc.rules.map((r) => r.name)} onSave={handleEdit} />
      )}
      {copyRule && activeEnvKey && (
        <CopyRuleModal
          open={!!copyRule}
          onClose={() => setCopyRule(null)}
          rule={copyRule}
          sourceRcType={rc.type}
          envKey={activeEnvKey}
        />
      )}
      <ConfirmDialog
        open={!!deleteRule}
        onClose={() => setDeleteRule(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Delete rule "${deleteRule?.name}"? This cannot be undone.`}
      />
    </div>
  );
}
