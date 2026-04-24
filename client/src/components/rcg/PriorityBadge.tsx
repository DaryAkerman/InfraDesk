import { clsx } from 'clsx';
import { AlertCircle } from 'lucide-react';

interface PriorityBadgeProps {
  priority: number;
  isDuplicate?: boolean;
}

export function PriorityBadge({ priority, isDuplicate }: PriorityBadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold border',
        isDuplicate
          ? 'bg-red-900/50 text-red-300 border-red-600'
          : 'bg-gray-700 text-gray-300 border-gray-600'
      )}
      title={isDuplicate ? 'Duplicate priority detected!' : undefined}
    >
      {isDuplicate && <AlertCircle size={10} />}
      {priority}
    </span>
  );
}
