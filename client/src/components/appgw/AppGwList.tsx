import { useState } from 'react';
import { Plus, RefreshCw, AlertTriangle, X, Play } from 'lucide-react';
import { AppGwCard } from './AppGwCard';
import { AppGwEntryModal } from './AppGwEntryModal';
import { Button } from '../ui/Button';
import type { AppGwState, AppGwEntry, EnvironmentKey } from '../../types/appgw';
import * as api from '../../api/appGwApi';
import { runPipeline } from '../../api/firewallApi';
import { useAppGwStore } from '../../store/appGwStore';
import toast from 'react-hot-toast';

const SHOW_PIPELINE = import.meta.env.VITE_USE_LOCAL_STORAGE !== 'true';

interface AppGwListProps {
  envKey: EnvironmentKey;
  state: AppGwState;
  onRefresh: () => void;
  loading: boolean;
}

export function AppGwList({ envKey, state, onRefresh, loading }: AppGwListProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const { setAppGwState, conflictMessage, setConflictMessage } = useAppGwStore();

  async function handleRunPipeline() {
    setPipelineRunning(true);
    try {
      const result = await runPipeline(envKey as import('../../types/firewall').EnvironmentKey);
      toast.success(
        <span>
          Pipeline triggered!{' '}
          <a href={result.buildUrl} target="_blank" rel="noopener noreferrer" className="underline">
            View build #{result.buildId}
          </a>
        </span>
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string; buildUrl?: string; buildId?: number } } };
      if (apiErr.response?.status === 409) {
        const { buildUrl, buildId } = apiErr.response.data ?? {};
        toast.error(
          <span>
            Pipeline already running.{' '}
            {buildUrl && (
              <a href={buildUrl} target="_blank" rel="noopener noreferrer" className="underline">
                View build #{buildId}
              </a>
            )}
          </span>
        );
      } else {
        toast.error('Failed to trigger pipeline');
      }
    } finally {
      setPipelineRunning(false);
    }
  }

  const sortedEntries = [...state.entries].sort((a, b) => {
    const aPriority = Math.min(...a.request_routing_rules.map((r) => r.priority), Infinity);
    const bPriority = Math.min(...b.request_routing_rules.map((r) => r.priority), Infinity);
    return aPriority - bPriority;
  });

  async function handleCreate(entry: AppGwEntry) {
    try {
      const newState = await api.createEntry(envKey, entry);
      setAppGwState(newState);
      toast.success('Application Gateway entry created');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Another user made changes. Please refresh.');
      } else {
        toast.error('Failed to create entry');
      }
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Application Gateway</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {state.entries.length} entr{state.entries.length !== 1 ? 'ies' : 'y'}
            {state.lastModifiedBy && ` · Last updated by ${state.lastModifiedBy}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {SHOW_PIPELINE && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Play size={13} />}
              loading={pipelineRunning}
              onClick={handleRunPipeline}
            >
              Run Pipeline
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} loading={loading} onClick={onRefresh}>
            Refresh
          </Button>
          <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => setCreateOpen(true)}>
            New Entry
          </Button>
        </div>
      </div>

      {conflictMessage && (
        <div className="bg-yellow-900/40 border border-yellow-700 rounded-lg px-4 py-3 flex items-start gap-3">
          <AlertTriangle size={16} className="text-yellow-400 mt-0.5 shrink-0" />
          <div className="flex-1 text-sm text-yellow-300">
            <span className="font-semibold">Save conflict:</span> {conflictMessage}
          </div>
          <button onClick={() => setConflictMessage(null)} className="text-yellow-500 hover:text-yellow-300">
            <X size={14} />
          </button>
        </div>
      )}

      {state.entries.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 mb-4">No Application Gateway entries yet.</p>
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Create your first entry
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedEntries.map((entry) => (
            <AppGwCard
              key={entry.key}
              envKey={envKey}
              entry={entry}
              allEntries={state.entries}
            />
          ))}
        </div>
      )}

      <AppGwEntryModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        existingEntries={state.entries}
        onSave={handleCreate}
        mode="create"
      />
    </div>
  );
}
