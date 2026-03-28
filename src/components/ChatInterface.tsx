'use client';

import type { AgentInputItem } from '@openai/agents';
import { useState, useRef, useEffect } from 'react';
import { Send, RotateCcw, Loader2 } from 'lucide-react';

import { MessageList } from '@/components/MessageList';
import { ApprovalDialog } from '@/components/ApprovalDialog';
import { AgentBadge } from '@/components/AgentBadge';
import { cn } from '@/lib/utils';
import type { ApprovalItem, ChatStatus } from '@/lib/types';

export function ChatInterface() {
  const [history, setHistory] = useState<AgentInputItem[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [currentAgent, setCurrentAgent] = useState<string>('Triage Agent');
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [status, setStatus] = useState<ChatStatus>('idle');
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Focus input when not loading
  useEffect(() => {
    if (status === 'idle') {
      inputRef.current?.focus();
    }
  }, [status]);

  // Auto-grow textarea
  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  }

  async function sendMessage(message: string) {
    if (!message.trim()) return;

    const userMessage: AgentInputItem = {
      type: 'message',
      role: 'user',
      content: message.trim(),
    };

    const pendingMessages = [...history, userMessage];

    // Optimistically show user message + loading indicator
    setHistory([
      ...pendingMessages,
      {
        type: 'message',
        role: 'assistant',
        content: [],
        // @ts-expect-error — status is not in the official type but used for UI
        status: 'in_progress',
      },
    ]);
    setStatus('loading');
    setInput('');

    await callAPI({ messages: pendingMessages });
  }

  async function resumeAfterApproval(decisions: Map<string, 'approved' | 'rejected'>) {
    setStatus('loading');
    setApprovals([]);

    await callAPI({
      conversationId: conversationId!,
      decisions: Object.fromEntries(decisions),
    });
  }

  async function callAPI(payload: {
    messages?: AgentInputItem[];
    conversationId?: string;
    decisions?: Record<string, 'approved' | 'rejected'>;
  }) {
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payload.messages,
          conversationId: payload.conversationId ?? conversationId,
          decisions: payload.decisions ?? {},
        }),
      });

      const data = await res.json();

      if (data.conversationId) setConversationId(data.conversationId);
      if (data.currentAgent) setCurrentAgent(data.currentAgent);
      if (data.history) setHistory(data.history);

      if (data.approvals && data.approvals.length > 0) {
        setApprovals(data.approvals);
        setStatus('waiting_approval');
      } else if (data.error) {
        setStatus('error');
      } else {
        setApprovals([]);
        setStatus('idle');
      }
    } catch {
      setStatus('error');
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  function startNewConversation() {
    setHistory([]);
    setConversationId(null);
    setCurrentAgent('Triage Agent');
    setApprovals([]);
    setStatus('idle');
    setInput('');
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  const isLoading = status === 'loading';
  const isWaitingApproval = status === 'waiting_approval';
  const canSend = !isLoading && !isWaitingApproval && input.trim().length > 0;

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* ── Header ───────────────────────────────────────────── */}
      <header className="flex flex-none items-center justify-between border-b border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white text-sm font-bold">
            TF
          </div>
          <div>
            <h1 className="text-sm font-semibold text-gray-900">TechFlow Support</h1>
            <p className="text-xs text-gray-500">Powered by OpenAI Agents SDK</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {history.length > 0 && (
            <AgentBadge agentName={currentAgent} />
          )}
          {isWaitingApproval && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              Awaiting approval
            </span>
          )}
          <button
            onClick={startNewConversation}
            title="New conversation"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <RotateCcw className="size-3.5" />
            New chat
          </button>
        </div>
      </header>

      {/* ── Message area ─────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto px-4">
        <div className="mx-auto max-w-2xl">
          <MessageList history={history} />
        </div>
      </main>

      {/* ── Input area ───────────────────────────────────────── */}
      <footer className="flex-none border-t border-gray-200 bg-white px-4 py-3">
        <div className="mx-auto max-w-2xl">
          {isWaitingApproval && (
            <p className="mb-2 text-center text-xs text-amber-600">
              An action requires your approval before the agent can continue.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className={cn(
              'flex items-end gap-2 rounded-2xl border bg-white px-4 py-2 transition-colors',
              isWaitingApproval
                ? 'border-amber-200 bg-amber-50'
                : 'border-gray-300 focus-within:border-blue-400',
            )}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              disabled={isLoading || isWaitingApproval}
              rows={1}
              placeholder={
                isLoading
                  ? 'Agent is thinking…'
                  : isWaitingApproval
                  ? 'Approve the pending action to continue…'
                  : 'Ask anything… (Shift+Enter for new line)'
              }
              className={cn(
                'flex-1 resize-none bg-transparent py-1 text-sm text-gray-800 placeholder-gray-400 focus:outline-none',
                (isLoading || isWaitingApproval) && 'cursor-not-allowed opacity-60',
              )}
            />
            <button
              type="submit"
              disabled={!canSend}
              className={cn(
                'mb-0.5 flex size-8 flex-shrink-0 items-center justify-center rounded-xl transition-colors',
                canSend
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed',
              )}
            >
              {isLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </button>
          </form>
          <p className="mt-1.5 text-center text-xs text-gray-400">
            Multi-agent demo · Tools with{' '}
            <code className="rounded bg-gray-100 px-1 text-amber-600">needsApproval</code>{' '}
            will pause for your confirmation.
          </p>
        </div>
      </footer>

      {/* ── Approval dialog (portal, rendered at root) ────────── */}
      <ApprovalDialog approvals={approvals} onDone={resumeAfterApproval} />
    </div>
  );
}
