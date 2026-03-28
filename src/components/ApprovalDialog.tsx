'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ShieldAlert, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ApprovalItem } from '@/lib/types';

// ─── Single tool approval entry ───────────────────────────────

function ToolApprovalEntry({
  approval,
  decision,
  onApprove,
  onReject,
}: {
  approval: ApprovalItem;
  decision: 'approved' | 'rejected' | undefined;
  onApprove: () => void;
  onReject: () => void;
}) {
  if (approval.rawItem?.type !== 'function_call') return null;

  const { name, arguments: args } = approval.rawItem;

  let parsedArgs: unknown;
  try {
    parsedArgs = JSON.parse(args ?? '{}');
  } catch {
    parsedArgs = args;
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="flex items-center gap-2">
        <code className="rounded bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-800">
          {name}
        </code>
        <span className="text-xs text-gray-500">requested by {approval.agent?.name}</span>
      </div>

      <pre className="overflow-x-auto rounded-lg bg-gray-900 px-3 py-2.5 text-xs text-gray-200">
        {JSON.stringify(parsedArgs, null, 2)}
      </pre>

      {decision === undefined ? (
        <div className="flex gap-2">
          <button
            onClick={onApprove}
            className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 transition-colors"
          >
            <Check className="size-3.5" />
            Approve
          </button>
          <button
            onClick={onReject}
            className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-red-600 ring-1 ring-red-200 hover:bg-red-50 transition-colors"
          >
            <X className="size-3.5" />
            Reject
          </button>
        </div>
      ) : decision === 'approved' ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-green-700">
          <Check className="size-3.5" /> Approved
        </p>
      ) : (
        <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
          <X className="size-3.5" /> Rejected
        </p>
      )}
    </div>
  );
}

// ─── Main approval dialog ─────────────────────────────────────

interface ApprovalDialogProps {
  approvals: ApprovalItem[];
  onDone: (decisions: Map<string, 'approved' | 'rejected'>) => void;
}

export function ApprovalDialog({ approvals, onDone }: ApprovalDialogProps) {
  const [decisions, setDecisions] = useState<Map<string, 'approved' | 'rejected'>>(new Map());
  const [open, setOpen] = useState(false);

  // Open automatically when new approvals arrive; reset decisions
  useEffect(() => {
    if (approvals.length > 0) {
      setDecisions(new Map());
      setOpen(true);
    }
  }, [approvals]);

  if (approvals.length === 0) return null;

  const functionCallApprovals = approvals.filter(
    (a) => a.rawItem?.type === 'function_call',
  );

  const allDecided = decisions.size === functionCallApprovals.length;

  function handleApprove(approval: ApprovalItem) {
    if (approval.rawItem?.type !== 'function_call') return;
    setDecisions((prev) => {
      const next = new Map(prev);
      next.set(approval.rawItem!.callId ?? '', 'approved');
      return next;
    });
  }

  function handleReject(approval: ApprovalItem) {
    if (approval.rawItem?.type !== 'function_call') return;
    setDecisions((prev) => {
      const next = new Map(prev);
      next.set(approval.rawItem!.callId ?? '', 'rejected');
      return next;
    });
  }

  function handleDone() {
    setOpen(false);
    onDone(decisions);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
          <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <ShieldAlert className="size-5 text-amber-500" />
            Action requires approval
          </Dialog.Title>
          <Dialog.Description className="mt-1.5 text-sm text-gray-500">
            The agent wants to perform the following action
            {functionCallApprovals.length > 1 ? 's' : ''}. Review and decide
            before the agent continues.
          </Dialog.Description>

          <div
            className={cn(
              'mt-4 flex flex-col gap-4',
              functionCallApprovals.length > 2 && 'max-h-[50vh] overflow-y-auto pr-1',
            )}
          >
            {functionCallApprovals.map((approval) => {
              const callId =
                approval.rawItem?.type === 'function_call'
                  ? (approval.rawItem.callId ?? '')
                  : '';
              return (
                <ToolApprovalEntry
                  key={callId}
                  approval={approval}
                  decision={decisions.get(callId)}
                  onApprove={() => handleApprove(approval)}
                  onReject={() => handleReject(approval)}
                />
              );
            })}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={handleDone}
              disabled={!allDecided}
              className={cn(
                'rounded-xl px-5 py-2 text-sm font-medium text-white transition-colors',
                allDecided
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'cursor-not-allowed bg-gray-300 text-gray-500',
              )}
            >
              Confirm decisions
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
