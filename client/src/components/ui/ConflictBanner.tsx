import { AlertTriangle, X } from 'lucide-react';
import { useFirewallStore } from '../../store/firewallStore';

export function ConflictBanner() {
  const { conflictMessage, setConflictMessage } = useFirewallStore();
  if (!conflictMessage) return null;

  return (
    <div className="bg-yellow-900/40 border border-yellow-700 rounded-lg px-4 py-3 flex items-start gap-3 mb-4">
      <AlertTriangle size={16} className="text-yellow-400 mt-0.5 shrink-0" />
      <div className="flex-1 text-sm text-yellow-300">
        <span className="font-semibold">Save conflict:</span> {conflictMessage}
      </div>
      <button
        onClick={() => setConflictMessage(null)}
        className="text-yellow-500 hover:text-yellow-300"
      >
        <X size={14} />
      </button>
    </div>
  );
}
