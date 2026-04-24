import { ShieldCheck, Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../components/ui/Button';

export function LoginPage() {
  const { login } = useAuth();

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo & title */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center mb-4">
            <ShieldCheck size={28} className="text-brand-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">InfraDesk</h1>
          <p className="text-gray-400 text-sm mt-1">Firewall Rule Manager</p>
        </div>

        {/* Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-2 mb-6">
            <Lock size={14} className="text-gray-500" />
            <span className="text-xs text-gray-500 uppercase tracking-widest">Secure Sign-in Required</span>
          </div>
          <p className="text-sm text-gray-300 mb-6 leading-relaxed">
            This tool manages critical infrastructure. Access is restricted to authorized users via Microsoft Entra ID.
          </p>
          <Button
            variant="primary"
            className="w-full justify-center h-10"
            onClick={login}
          >
            Sign in with Microsoft
          </Button>
        </div>

        <p className="text-center text-xs text-gray-700 mt-6">
          Authorized personnel only — all actions are logged
        </p>
      </div>
    </div>
  );
}
