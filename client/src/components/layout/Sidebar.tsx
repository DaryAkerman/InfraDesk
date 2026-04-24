import { clsx } from 'clsx';
import { Shield, ChevronRight } from 'lucide-react';
import type { Environment, EnvironmentKey } from '../../types/firewall';

interface SidebarProps {
  environments: Environment[];
  activeKey: EnvironmentKey | null;
  onSelect: (key: EnvironmentKey) => void;
}

const envColors: Record<EnvironmentKey, string> = {
  'dev': 'text-green-400',
  'pp-prd': 'text-yellow-400',
  'pp-prd-safe': 'text-red-400',
};

export function Sidebar({ environments, activeKey, onSelect }: SidebarProps) {
  return (
    <aside className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">
      <div className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-widest">
        Environments
      </div>
      <nav className="flex-1 px-2 pb-4 space-y-0.5">
        {environments.map((env) => (
          <button
            key={env.key}
            onClick={() => onSelect(env.key)}
            className={clsx(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
              activeKey === env.key
                ? 'bg-brand-600/20 text-white border border-brand-500/30'
                : 'text-gray-400 hover:text-white hover:bg-gray-800'
            )}
          >
            <Shield size={14} className={envColors[env.key]} />
            <span className="flex-1 text-left font-medium">{env.label}</span>
            {activeKey === env.key && <ChevronRight size={12} className="text-brand-400" />}
          </button>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-gray-800">
        <p className="text-xs text-gray-600 leading-relaxed">
          Changes are saved to Terraform tfvars in Azure Blob Storage.
        </p>
      </div>
    </aside>
  );
}
