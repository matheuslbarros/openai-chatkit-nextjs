import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { Runner, RunState, RunToolApprovalItem } from '@openai/agents';
import type { AgentInputItem } from '@openai/agents';

import { triageAgent } from '@/agents';
import { db } from '@/lib/db';
import type { ChatRequest, ChatResponse } from '@/lib/types';

function generateConversationId(): string {
  return `conv_${randomUUID().replace(/-/g, '').slice(0, 24)}`;
}

export async function POST(req: NextRequest): Promise<NextResponse<ChatResponse>> {
  try {
    const data = (await req.json()) as ChatRequest;

    let { messages, conversationId, decisions } = data;

    if (!messages) messages = [];
    if (!conversationId) conversationId = generateConversationId();
    if (!decisions) decisions = {};

    // Group all runs for this conversation together for tracing
    const runner = new Runner({ groupId: conversationId });

    // ── Determine input: new message or approval continuation ──────────────
    let input: AgentInputItem[] | RunState<typeof triageAgent, unknown>;

    const hasDecisions = Object.keys(decisions).length > 0;
    const isResumingFromApproval = hasDecisions && !!data.conversationId;

    if (isResumingFromApproval) {
      // Resume a paused run by applying the user's approval decisions
      const stateString = await db().get(data.conversationId!);

      if (!stateString) {
        return NextResponse.json(
          {
            conversationId: data.conversationId!,
            response: null,
            history: [],
            currentAgent: 'Assistant',
            error: 'Conversation not found. Please start a new conversation.',
          },
          { status: 404 },
        );
      }

      // Deserialize the persisted RunState
      const state = await RunState.fromString(triageAgent, stateString);
      const interruptions = state.getInterruptions();

      // Apply each approval/rejection decision
      for (const item of interruptions as RunToolApprovalItem[]) {
        if (item.type === 'tool_approval_item' && 'callId' in item.rawItem) {
          const callId = item.rawItem.callId;
          if (decisions[callId] === 'approved') {
            state.approve(item);
          } else if (decisions[callId] === 'rejected') {
            state.reject(item);
          }
        }
      }

      input = state;
    } else {
      // New message — pass the full conversation history as input
      input = messages;
    }

    // ── Run the agent ───────────────────────────────────────────────────────
    const result = await runner.run(triageAgent, input);

    // Extract the name of whichever agent produced the final output
    const currentAgent =
      // @ts-expect-error — currentAgent may not be typed in all SDK versions
      (result.currentAgent?.name as string | undefined) ?? 'Assistant';

    // ── Interrupted: one or more tools need user approval ──────────────────
    if (result.interruptions.length > 0) {
      // Persist the run state so we can resume after the user decides
      await db().set(conversationId, JSON.stringify(result.state));

      const approvals = result.interruptions
        .filter((item) => item.type === 'tool_approval_item')
        .map((item) => item.toJSON());

      return NextResponse.json({
        conversationId,
        response: null,
        history: result.history as AgentInputItem[],
        currentAgent,
        approvals,
      });
    }

    // ── Complete: return the final response ────────────────────────────────
    return NextResponse.json({
      conversationId,
      response: result.finalOutput ?? '',
      history: result.history as AgentInputItem[],
      currentAgent,
    });
  } catch (error) {
    console.error('[/api/chat]', error);
    return NextResponse.json(
      {
        conversationId: '',
        response: null,
        history: [],
        currentAgent: 'Assistant',
        error: 'An unexpected error occurred. Please try again.',
      },
      { status: 500 },
    );
  }
}
