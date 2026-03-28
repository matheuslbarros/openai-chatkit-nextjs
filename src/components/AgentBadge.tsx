import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

const AGENT_COLORS: Record<string, string> = {
  'Triage Agent': 'bg-violet-100 text-violet-800 border-violet-200',
  'FAQ Agent': 'bg-blue-100 text-blue-800 border-blue-200',
  'Support Ticket Agent': 'bg-amber-100 text-amber-800 border-amber-200',
};

interface AgentBadgeProps {
  agentName: string;
  className?: string;
}

export function AgentBadge({ agentName, className }: AgentBadgeProps) {
  const colorClass =
    AGENT_COLORS[agentName] ?? 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        colorClass,
        className,
      )}
    >
      <Bot className="size-3" />
      {agentName}
    </span>
  );
}
