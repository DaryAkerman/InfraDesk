import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Network, Layers, Settings, GitBranch, LogOut, User } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

export function HomePage() {
  const navigate = useNavigate();
  const { account, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Top bar */}
      <header className="h-14 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-3">
          <ShieldCheck size={22} className="text-brand-400" />
          <span className="font-semibold text-white text-sm tracking-wide">InfraDesk</span>
        </div>
        <div className="flex items-center gap-4">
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

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-center gap-8 p-8">
        <div className="text-center mb-4">
          <h1 className="text-2xl font-bold text-white mb-2">InfraDesk</h1>
          <p className="text-gray-400 text-sm">Choose a resource to manage</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-6 w-full max-w-4xl">
          {/* Firewall Rules card */}
          <button
            onClick={() => navigate('/firewall')}
            className="flex-1 group flex flex-col items-center gap-5 p-8 bg-gray-900 border border-gray-700 rounded-2xl hover:border-brand-400/60 hover:bg-gray-800 transition-all duration-200 text-left"
          >
            <div className="w-16 h-16 rounded-2xl bg-brand-400/10 flex items-center justify-center group-hover:bg-brand-400/20 transition-colors">
              <ShieldCheck size={32} className="text-brand-400" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-white mb-1">Firewall Rules</h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Manage Azure Firewall Policy rule collection groups, rule collections, and rules.
              </p>
            </div>
          </button>

          {/* Application Gateway card */}
          <button
            onClick={() => navigate('/appgw')}
            className="flex-1 group flex flex-col items-center gap-5 p-8 bg-gray-900 border border-gray-700 rounded-2xl hover:border-blue-400/60 hover:bg-gray-800 transition-all duration-200 text-left"
          >
            <div className="w-16 h-16 rounded-2xl bg-blue-400/10 flex items-center justify-center group-hover:bg-blue-400/20 transition-colors">
              <Network size={32} className="text-blue-400" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-white mb-1">Application Gateway</h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Manage Application Gateway backend pools, listeners, routing rules, probes, and rewrite rules.
              </p>
            </div>
          </button>

          {/* IP Groups card */}
          <button
            onClick={() => navigate('/ipgroups')}
            className="flex-1 group flex flex-col items-center gap-5 p-8 bg-gray-900 border border-gray-700 rounded-2xl hover:border-emerald-400/60 hover:bg-gray-800 transition-all duration-200 text-left"
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-400/10 flex items-center justify-center group-hover:bg-emerald-400/20 transition-colors">
              <Layers size={32} className="text-emerald-400" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-white mb-1">IP Groups</h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Manage IP group definitions used as sources and destinations in firewall rules.
              </p>
            </div>
          </button>

          {/* General Settings card */}
          <button
            onClick={() => navigate('/settings')}
            className="flex-1 group flex flex-col items-center gap-5 p-8 bg-gray-900 border border-gray-700 rounded-2xl hover:border-purple-400/60 hover:bg-gray-800 transition-all duration-200 text-left"
          >
            <div className="w-16 h-16 rounded-2xl bg-purple-400/10 flex items-center justify-center group-hover:bg-purple-400/20 transition-colors">
              <Settings size={32} className="text-purple-400" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-white mb-1">General Settings</h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Manage private DNS zones and other infrastructure variables per environment.
              </p>
            </div>
          </button>
          {/* Spoke Creation card */}
          <button
            onClick={() => navigate('/spokes')}
            className="flex-1 group flex flex-col items-center gap-5 p-8 bg-gray-900 border border-gray-700 rounded-2xl hover:border-cyan-400/60 hover:bg-gray-800 transition-all duration-200 text-left"
          >
            <div className="w-16 h-16 rounded-2xl bg-cyan-400/10 flex items-center justify-center group-hover:bg-cyan-400/20 transition-colors">
              <GitBranch size={32} className="text-cyan-400" />
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-white mb-1">Spoke Creation</h2>
              <p className="text-sm text-gray-400 leading-relaxed">
                Provision new spoke VNets via Terraform pipelines per environment.
              </p>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}
