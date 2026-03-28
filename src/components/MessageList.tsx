'use client';

import type { AgentInputItem } from '@openai/agents';
import { useEffect, useRef } from 'react';
import { ChevronDown, Wrench, Terminal } from 'lucide-react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { cn } from '@/lib/utils';

// ─── Individual message renderers ─────────────────────────────

function UserMessage({ content }: { content: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-2.5 text-sm text-white shadow-sm">
        {content}
      </div>
    </div>
  );
}

function AssistantMessage({
  content,
  inProgress,
}: {
  content: string;
  inProgress?: boolean;
}) {
  return (
    <div className="flex justify-start">
      <div
        className={cn(
          'max-w-[80%] rounded-2xl rounded-tl-sm bg-white px-4 py-2.5 text-sm text-gray-800 shadow-sm ring-1 ring-gray-200',
          inProgress && 'animate-pulse',
        )}
      >
        {inProgress && !content ? (
          <span className="text-gray-400">Thinking…</span>
        ) : (
          <span className="whitespace-pre-wrap">{content}</span>
        )}
      </div>
    </div>
  );
}

function ToolCallItem({
  name,
  args,
}: {
  name: string;
  args: string;
}) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(args);
  } catch {
    parsed = args;
  }

  return (
    <Collapsible.Root className="flex justify-start">
      <Collapsible.Trigger asChild>
        <button className="group flex items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-3 py-2 text-xs text-gray-600 hover:border-gray-400 hover:bg-gray-100 transition-colors">
          <Wrench className="size-3.5 text-gray-400" />
          <span className="font-mono font-medium">{name}</span>
          <ChevronDown className="size-3 text-gray-400 transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </Collapsible.Trigger>
      <Collapsible.Content className="mt-1 w-full overflow-hidden">
        <pre className="rounded-lg bg-gray-900 px-3 py-2 text-xs text-gray-200 overflow-x-auto">
          {JSON.stringify(parsed, null, 2)}
        </pre>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

function ToolResultItem({ output }: { output: string }) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    parsed = output;
  }

  const isError =
    typeof parsed === 'object' &&
    parsed !== null &&
    'error' in parsed;

  return (
    <Collapsible.Root className="flex justify-start">
      <Collapsible.Trigger asChild>
        <button
          className={cn(
            'group flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-xs transition-colors',
            isError
              ? 'border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100'
              : 'border-green-200 bg-green-50 text-green-700 hover:border-green-300 hover:bg-green-100',
          )}
        >
          <Terminal className="size-3.5" />
          <span className="font-mono font-medium">Result</span>
          <ChevronDown className="size-3 transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </Collapsible.Trigger>
      <Collapsible.Content className="mt-1 w-full overflow-hidden">
        <pre className="rounded-lg bg-gray-900 px-3 py-2 text-xs text-gray-200 overflow-x-auto">
          {JSON.stringify(parsed, null, 2)}
        </pre>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

// ─── Main MessageList ─────────────────────────────────────────

interface MessageListProps {
  history: AgentInputItem[];
}

export function MessageList({ history }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  if (history.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <div className="rounded-2xl bg-blue-50 p-4">
          <Bot className="size-8 text-blue-400" />
        </div>
        <div>
          <p className="font-medium text-gray-700">How can I help you today?</p>
          <p className="mt-1 text-sm text-gray-500">
            Ask about our docs, check a ticket, or report an issue.
          </p>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <span
              key={s}
              className="rounded-full bg-white px-3 py-1 text-xs text-gray-600 shadow-sm ring-1 ring-gray-200"
            >
              {s}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 py-4">
      {history.map((item, i) => {
        // User message
        if (item.type === 'message' && item.role === 'user') {
          const content =
            typeof item.content === 'string'
              ? item.content
              : item.content
                  .filter((p): p is { type: 'input_text'; text: string } => p.type === 'input_text')
                  .map((p) => p.text)
                  .join('');

          return <UserMessage key={i} content={content} />;
        }

        // Assistant message
        if (item.type === 'message' && item.role === 'assistant') {
          const inProgress =
            'status' in item && item.status === 'in_progress';

          const content =
            typeof item.content === 'string'
              ? item.content
              : Array.isArray(item.content)
              ? item.content
                  .filter(
                    (p): p is { type: 'output_text'; text: string } =>
                      typeof p === 'object' && p !== null && 'text' in p,
                  )
                  .map((p) => p.text)
                  .join('')
              : '';

          if (!content && !inProgress) return null;

          return (
            <AssistantMessage key={i} content={content} inProgress={inProgress} />
          );
        }

        // Tool call
        if (item.type === 'function_call') {
          return (
            <ToolCallItem
              key={i}
              name={(item as { name: string }).name}
              args={(item as { arguments: string }).arguments ?? '{}'}
            />
          );
        }

        // Tool result
        if (item.type === 'function_call_output') {
          return (
            <ToolResultItem
              key={i}
              output={(item as { output: string }).output ?? ''}
            />
          );
        }

        return null;
      })}
      <div ref={bottomRef} />
    </div>
  );
}

// Lazy import to avoid circular ref — just grab the icon here
function Bot(props: React.SVGProps<SVGSVGElement> & { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M15 13v2" />
      <path d="M9 13v2" />
    </svg>
  );
}

const SUGGESTIONS = [
  'How do I get an API key?',
  'Check ticket TKT-1234',
  'Is something down?',
  'Report a bug',
];
