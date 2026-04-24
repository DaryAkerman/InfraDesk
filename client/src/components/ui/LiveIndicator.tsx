import { clsx } from 'clsx';

interface LiveIndicatorProps {
  connected: boolean;
}

export function LiveIndicator({ connected }: LiveIndicatorProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={clsx(
          'w-2 h-2 rounded-full',
          connected
            ? 'bg-green-400 shadow-[0_0_6px_2px_rgba(74,222,128,0.4)] animate-pulse'
            : 'bg-gray-600'
        )}
      />
      <span className="text-xs text-gray-400">{connected ? 'Live' : 'Offline'}</span>
    </div>
  );
}
