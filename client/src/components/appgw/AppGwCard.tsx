import { useState } from 'react';
import { Edit2, Trash2, ChevronDown, ChevronRight, Globe, Server, Activity } from 'lucide-react';
import { AppGwEntryModal } from './AppGwEntryModal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import type { AppGwEntry, EnvironmentKey } from '../../types/appgw';
import * as api from '../../api/appGwApi';
import { useAppGwStore } from '../../store/appGwStore';
import toast from 'react-hot-toast';

interface AppGwCardProps {
  envKey: EnvironmentKey;
  entry: AppGwEntry;
  allEntries: AppGwEntry[];
}

export function AppGwCard({ envKey, entry, allEntries }: AppGwCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { setAppGwState, setConflictMessage } = useAppGwStore();

  const minPriority = Math.min(...entry.request_routing_rules.map((r) => r.priority), Infinity);
  const hostNames = entry.listeners.flatMap((l) => l.host_names);
  const backendTarget = entry.backend_address_pool.fqdns?.length
    ? entry.backend_address_pool.fqdns.join(', ')
    : entry.backend_address_pool.ip_addresses?.join(', ') ?? '—';

  async function handleUpdate(updated: AppGwEntry) {
    try {
      const { key: _key, ...body } = updated;
      const newState = await api.updateEntry(envKey, entry.key, body);
      setAppGwState(newState);
      toast.success('Entry updated');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Please refresh.');
      } else {
        toast.error('Failed to update entry');
      }
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const newState = await api.deleteEntry(envKey, entry.key);
      setAppGwState(newState);
      toast.success('Entry deleted');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Please refresh.');
      } else {
        toast.error('Failed to delete entry');
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
      {/* Card header */}
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="p-0.5 text-gray-500 hover:text-gray-300 transition-colors"
        >
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white text-sm">{entry.key}</span>
            {minPriority !== Infinity && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">
                priority {minPriority}
              </span>
            )}
            {entry.backend_http_settings.protocol && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-gray-700 text-gray-400">
                {entry.backend_http_settings.protocol}:{entry.backend_http_settings.port}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 mt-1">
            {hostNames.length > 0 && (
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Globe size={10} />
                {hostNames.slice(0, 2).join(', ')}{hostNames.length > 2 ? ` +${hostNames.length - 2}` : ''}
              </span>
            )}
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Server size={10} />
              {backendTarget.length > 50 ? backendTarget.slice(0, 50) + '…' : backendTarget}
            </span>
            {entry.probe && (
              <span className="text-xs text-gray-500 flex items-center gap-1">
                <Activity size={10} />
                probe
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button size="sm" variant="ghost" icon={<Edit2 size={12} />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 size={12} />} onClick={() => setDeleteOpen(true)}
            className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
          >
            Delete
          </Button>
        </div>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-gray-800 px-6 py-4 space-y-4 text-sm">
          {/* Backend Pool */}
          <section>
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Backend Pool</h4>
            <p className="text-gray-300"><span className="text-gray-500">Name:</span> {entry.backend_address_pool.name}</p>
            {entry.backend_address_pool.fqdns && entry.backend_address_pool.fqdns.length > 0 && (
              <p className="text-gray-300 mt-1"><span className="text-gray-500">FQDNs:</span> {entry.backend_address_pool.fqdns.join(', ')}</p>
            )}
            {entry.backend_address_pool.ip_addresses && entry.backend_address_pool.ip_addresses.length > 0 && (
              <p className="text-gray-300 mt-1"><span className="text-gray-500">IPs:</span> {entry.backend_address_pool.ip_addresses.join(', ')}</p>
            )}
          </section>

          {/* HTTP Settings */}
          <section>
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">HTTP Settings</h4>
            <div className="grid grid-cols-2 gap-2">
              <p className="text-gray-300"><span className="text-gray-500">Name:</span> {entry.backend_http_settings.name}</p>
              <p className="text-gray-300"><span className="text-gray-500">Protocol:</span> {entry.backend_http_settings.protocol}</p>
              <p className="text-gray-300"><span className="text-gray-500">Port:</span> {entry.backend_http_settings.port}</p>
              {entry.backend_http_settings.host_name && (
                <p className="text-gray-300"><span className="text-gray-500">Host:</span> {entry.backend_http_settings.host_name}</p>
              )}
            </div>
          </section>

          {/* Listeners */}
          <section>
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Listeners ({entry.listeners.length})</h4>
            <div className="space-y-1">
              {entry.listeners.map((l, i) => (
                <div key={i} className="flex items-center gap-3 text-gray-300">
                  <span className="font-mono text-xs bg-gray-800 px-2 py-0.5 rounded">{l.name}</span>
                  <span className="text-gray-500">{l.protocol}</span>
                  <span>{l.host_names.join(', ')}</span>
                  {l.frontend_type && <span className="text-xs text-gray-500">[{l.frontend_type}]</span>}
                  {l.waf && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      WAF {l.waf.mode ?? 'Prevention'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Routing Rules */}
          <section>
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Routing Rules ({entry.request_routing_rules.length})</h4>
            <div className="space-y-1">
              {entry.request_routing_rules.map((r, i) => (
                <div key={i} className="flex items-center gap-3 text-gray-300">
                  <span className="font-mono text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded">{r.priority}</span>
                  <span className="font-mono text-xs bg-gray-800 px-2 py-0.5 rounded">{r.name}</span>
                  <span className="text-gray-500">→ {r.http_listener_name}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Probe */}
          {entry.probe && (
            <section>
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Health Probe</h4>
              <div className="grid grid-cols-3 gap-2 text-gray-300">
                <p><span className="text-gray-500">Protocol:</span> {entry.probe.protocol}</p>
                <p><span className="text-gray-500">Path:</span> {entry.probe.path}</p>
                <p><span className="text-gray-500">Interval:</span> {entry.probe.interval}s</p>
                <p><span className="text-gray-500">Timeout:</span> {entry.probe.timeout}s</p>
                <p><span className="text-gray-500">Threshold:</span> {entry.probe.unhealthy_threshold}</p>
                {entry.probe.match && (
                  <p><span className="text-gray-500">Status:</span> {entry.probe.match.status_code.join(', ')}</p>
                )}
              </div>
            </section>
          )}

          {/* Rewrite Rule Set */}
          {entry.rewrite_rule_set && (
            <section>
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Rewrite Rule Set: {entry.rewrite_rule_set.name}
              </h4>
              <div className="space-y-2">
                {entry.rewrite_rule_set.rewrite_rules.map((r, i) => (
                  <div key={i} className="text-gray-300">
                    <span className="font-mono text-xs bg-gray-800 px-2 py-0.5 rounded mr-2">{r.rule_sequence}</span>
                    {r.name}
                    <div className="ml-6 mt-1 space-y-0.5">
                      {r.response_header_config.map((hc, j) => (
                        <div key={j} className="text-xs text-gray-400">
                          {hc.header_name}: <span className="text-gray-300">{hc.header_value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <AppGwEntryModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        existingEntries={allEntries}
        onSave={handleUpdate}
        initialEntry={entry}
        mode="edit"
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Entry"
        message={`Are you sure you want to delete "${entry.key}"? This action cannot be undone.`}
        confirmLabel="Delete"
        
      />
    </div>
  );
}
