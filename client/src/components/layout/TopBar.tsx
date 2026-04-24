import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ShieldCheck, User, Play, Loader2 } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { LiveIndicator } from '../ui/LiveIndicator';
import * as firewallApi from '../../api/firewallApi';
import type { EnvironmentKey } from '../../types/firewall';
import toast from 'react-hot-toast';

interface TopBarProps {
  socketConnected: boolean;
  feature?: 'firewall' | 'appgw' | 'ipgroups' | 'settings' | 'spokes';
  envKey?: EnvironmentKey | null;
}

const featureLabels: Record<string, string> = {
  firewall: '/ Firewall Rules',
  appgw: '/ Application Gateway',
  ipgroups: '/ IP Groups',
  settings: '/ General Settings',
  spokes: '/ Spoke Creation',
};

const SHOW_PIPELINE = import.meta.env.VITE_USE_LOCAL_STORAGE !== 'true';

export function TopBar({ socketConnected, feature, envKey }: TopBarProps) {
  const { account, logout } = useAuth();
  const [pipelineRunning, setPipelineRunning] = useState(false);

  async function handleRunPipeline() {
    if (!envKey) return;
    setPipelineRunning(true);
    try {
      const result = await firewallApi.runPipeline(envKey);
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
          </span>,
        );
      } else {
        toast.error('Failed to trigger pipeline');
      }
    } finally {
      setPipelineRunning(false);
    }
  }

  const showPipelineBtn = SHOW_PIPELINE && !!envKey && feature !== 'spokes';

  return (
    <header className="h-14 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-6 shrink-0">
      <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
        <ShieldCheck size={22} className="text-brand-400" />
        <span className="font-semibold text-white text-sm tracking-wide">InfraDesk</span>
        {feature && (
          <span className="text-gray-600 text-xs hidden sm:block">{featureLabels[feature]}</span>
        )}
      </Link>

      <div className="flex items-center gap-4">
        <LiveIndicator connected={socketConnected} />

        {showPipelineBtn && (
          <button
            onClick={handleRunPipeline}
            disabled={pipelineRunning}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-brand-500/10 text-brand-400 border border-brand-500/30 hover:bg-brand-500/20 hover:border-brand-500/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pipelineRunning ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Play size={12} />
            )}
            Run Pipeline
          </button>
        )}

        <div className="flex items-center gap-2 text-sm text-gray-400">
          <User size={14} />
          <span className="hidden sm:block">{account?.name ?? account?.username}</span>
        </div>

        <button
          onClick={logout}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-gray-700 transition-colors"
        >
          <LogOut size={13} />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
