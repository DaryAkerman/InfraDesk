import { useState } from 'react';
import { Plus, RefreshCw, AlertTriangle, X, Play } from 'lucide-react';
import { IpGroupRow } from './IpGroupRow';
import { IpGroupModal } from './IpGroupModal';
import { Button } from '../ui/Button';
import type { IpGroupState, IpGroup, EnvironmentKey } from '../../types/ipGroup';
import * as api from '../../api/ipGroupApi';
import { runPipeline } from '../../api/firewallApi';
import { useIpGroupStore } from '../../store/ipGroupStore';
import toast from 'react-hot-toast';

const SHOW_PIPELINE = import.meta.env.VITE_USE_LOCAL_STORAGE !== 'true';

interface IpGroupListProps {
  envKey: EnvironmentKey;
  state: IpGroupState;
  onRefresh: () => void;
  loading: boolean;
}

export function IpGroupList({ envKey, state, onRefresh, loading }: IpGroupListProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const { setIpGroupState, conflictMessage, setConflictMessage } = useIpGroupStore();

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

  const sortedGroups = [...state.groups].sort((a, b) => a.name.localeCompare(b.name));

  async function handleCreate(group: IpGroup) {
    try {
      const newState = await api.createIpGroup(envKey, group);
      setIpGroupState(newState);
      toast.success('IP group created');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(apiErr.response.data?.error ?? 'Save conflict. Another user made changes. Please refresh.');
      } else {
        toast.error('Failed to create IP group');
      }
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">IP Groups</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {state.groups.length} group{state.groups.length !== 1 ? 's' : ''}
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
            New Group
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

      {state.groups.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 mb-4">No IP groups yet.</p>
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Create your first IP group
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedGroups.map((group) => (
            <IpGroupRow
              key={group.name}
              envKey={envKey}
              group={group}
            />
          ))}
        </div>
      )}

      <IpGroupModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        existingGroups={state.groups}
        onSave={handleCreate}
        mode="create"
      />
    </div>
  );
}
