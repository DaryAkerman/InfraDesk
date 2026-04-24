import { useEffect, useState } from 'react';
import { TopBar } from '../components/layout/TopBar';
import { Sidebar } from '../components/layout/Sidebar';
import { useSocketConnected } from '../hooks/useSocketConnected';
import { useAuth } from '../auth/AuthProvider';
import { setTokenProvider } from '../api/client';
import * as firewallApi from '../api/firewallApi';
import * as spokeApi from '../api/spokeApi';
import type { SpokeRunPayload } from '../api/spokeApi';
import type { Environment, EnvironmentKey } from '../types/firewall';
// EnvironmentKey is now `string` — environments are fully driven by server config
import { Loader2, AlertTriangle, Play, ExternalLink } from 'lucide-react';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';

interface FormState {
  workspace: string;
  subscription_id: string;
  address_space: string;
  env: string;
}

function emptyForm(environment: Environment | null): FormState {
  const firstOption = environment?.spokeEnvOptions?.[0] ?? 'dev';
  return { workspace: '', subscription_id: '', address_space: '', env: firstOption };
}

export function SpokePage() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [activeEnvKey, setActiveEnvKey] = useState<EnvironmentKey | null>(null);
  const [form, setForm] = useState<FormState>({ workspace: '', subscription_id: '', address_space: '', env: 'dev' });

  const activeEnvironment = environments.find(e => e.key === activeEnvKey) ?? null;
  const [submitting, setSubmitting] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [runningBuild, setRunningBuild] = useState<{ buildId: number; buildUrl: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { getAccessToken } = useAuth();
  const socketConnected = useSocketConnected();

  useEffect(() => {
    setTokenProvider(getAccessToken);
  }, [getAccessToken]);

  useEffect(() => {
    firewallApi.fetchEnvironments()
      .then(setEnvironments)
      .catch(() => setError('Failed to load environments'));
  }, []);

  useEffect(() => {
    if (!activeEnvKey) return;
    setRunningBuild(null);
    setStatusLoading(true);
    spokeApi.getSpokeStatus(activeEnvKey)
      .then((s) => {
        if (s.isRunning && s.buildId && s.buildUrl) {
          setRunningBuild({ buildId: s.buildId, buildUrl: s.buildUrl });
        }
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, [activeEnvKey]);

  function handleField(field: keyof FormState, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleRun() {
    if (!activeEnvKey) return;

    const { workspace, subscription_id, address_space, env } = form;
    if (!workspace.trim() || !subscription_id.trim() || !address_space.trim() || !env) {
      toast.error('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      const payload: SpokeRunPayload = { workspace, subscription_id, address_space, fw_address: activeEnvironment?.fwAddress ?? '', env };
      const result = await spokeApi.runSpoke(activeEnvKey, payload);
      setRunningBuild({ buildId: result.buildId, buildUrl: result.buildUrl });
      toast.success(
        <span>
          Pipeline triggered!{' '}
          <a href={result.buildUrl} target="_blank" rel="noopener noreferrer" className="underline">
            View build #{result.buildId}
          </a>
        </span>,
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string; buildUrl?: string; buildId?: number } } };
      if (apiErr.response?.status === 409) {
        const { buildUrl, buildId } = apiErr.response.data ?? {};
        if (buildId && buildUrl) setRunningBuild({ buildId, buildUrl });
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
        toast.error((apiErr.response?.data?.error) ?? 'Failed to trigger pipeline');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const classification = activeEnvironment?.classification ?? null;

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      <TopBar socketConnected={socketConnected} feature="spokes" />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          environments={environments}
          activeKey={activeEnvKey}
          onSelect={(key) => { setActiveEnvKey(key); setForm(emptyForm(environments.find(e => e.key === key) ?? null)); }}
        />

        <main className="flex-1 overflow-hidden flex flex-col">
          {!activeEnvKey && (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-gray-500 text-sm">Select an environment from the sidebar to get started.</p>
            </div>
          )}

          {activeEnvKey && error && (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="bg-red-900/20 border border-red-700 rounded-xl p-6 max-w-md text-center">
                <AlertTriangle size={24} className="text-red-400 mx-auto mb-3" />
                <p className="text-red-300 text-sm">{error}</p>
              </div>
            </div>
          )}

          {activeEnvKey && !error && (
            <div className="flex-1 overflow-y-auto p-8">
              <div className="max-w-xl">
                <h2 className="text-lg font-semibold text-white mb-1">Create Spoke</h2>
                <p className="text-sm text-gray-400 mb-6">
                  Fill in the Terraform variables and run the pipeline to provision a new spoke in{' '}
                  <span className="text-white font-medium">{activeEnvKey}</span>.
                </p>

                {/* Running build banner */}
                {statusLoading && (
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-6">
                    <Loader2 size={14} className="animate-spin" />
                    Checking pipeline status…
                  </div>
                )}
                {!statusLoading && runningBuild && (
                  <div className="flex items-center gap-3 bg-yellow-900/20 border border-yellow-700/50 rounded-lg px-4 py-3 mb-6 text-sm">
                    <Loader2 size={14} className="text-yellow-400 animate-spin shrink-0" />
                    <span className="text-yellow-300">
                      A pipeline run is in progress.{' '}
                      <a
                        href={runningBuild.buildUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline inline-flex items-center gap-1"
                      >
                        View build #{runningBuild.buildId} <ExternalLink size={11} />
                      </a>
                    </span>
                  </div>
                )}

                {/* Form */}
                <div className="space-y-4">
                  <Field
                    label="Workspace"
                    value={form.workspace}
                    onChange={(v) => handleField('workspace', v)}
                    placeholder="e.g. focus, app"
                  />
                  <Field
                    label="Subscription ID"
                    value={form.subscription_id}
                    onChange={(v) => handleField('subscription_id', v)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                  <Field
                    label="Address Space"
                    value={form.address_space}
                    onChange={(v) => handleField('address_space', v)}
                    placeholder="10.x.x.x/xx"
                  />

                  {/* fw_address (read-only, fixed per environment) */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 font-medium">Firewall Address</label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono text-gray-300 bg-gray-800/60 border border-gray-700 rounded-lg px-3 py-2">
                        {activeEnvironment?.fwAddress ?? '—'}
                      </span>
                      <span className="text-xs text-gray-500">fixed for {activeEnvKey}</span>
                    </div>
                  </div>

                  {/* env dropdown */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 font-medium">Env</label>
                    <select
                      value={form.env}
                      onChange={(e) => handleField('env', e.target.value)}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500"
                    >
                      {(activeEnvironment?.spokeEnvOptions ?? []).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>

                  {/* classification (read-only) */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5 font-medium">Classification</label>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                        classification === 'safe'
                          ? 'bg-orange-400/10 text-orange-400 border-orange-400/30'
                          : 'bg-blue-400/10 text-blue-400 border-blue-400/30'
                      }`}>
                        {classification}
                      </span>
                      <span className="text-xs text-gray-500">auto-derived from environment</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8">
                  <Button
                    icon={<Play size={13} />}
                    loading={submitting}
                    onClick={handleRun}
                    disabled={submitting || !!runningBuild}
                  >
                    Run Pipeline
                  </Button>
                  {runningBuild && (
                    <p className="mt-2 text-xs text-gray-500">
                      Wait for the current run to finish before starting a new one.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-400 mb-1.5 font-medium">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-500"
      />
    </div>
  );
}
