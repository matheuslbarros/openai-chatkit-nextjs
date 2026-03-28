# openai-chatkit-nextjs

> Advanced multi-agent customer support demo built with the **OpenAI Agents SDK** and **Next.js 15**.

This is a TypeScript reference implementation that mirrors the patterns from the official [openai-chatkit-advanced-samples](https://github.com/openai/openai-chatkit-advanced-samples) (Python) — adapted for the JS/TS ecosystem using the [`@openai/agents`](https://github.com/openai/openai-agents-js) SDK.

---

## What this demonstrates

| Feature | Where |
|---|---|
| **Multi-agent handoffs** | Triage → FAQ Agent → Support Ticket Agent |
| **Tool execution** | `searchDocs`, `checkSystemStatus`, `lookupTicket`, … |
| **Human-in-the-loop approval** | `createTicket` and `sendNotification` pause for user confirmation |
| **Conversation state persistence** | `RunState` serialized to an in-memory store between requests |
| **Tool call visualization** | Collapsible tool call + result display in the chat |
| **Agent indicator** | Header badge showing which agent is currently active |

---

## Agent architecture

```
User
 │
 ▼
Triage Agent          ← entry point; routes requests
 ├─► FAQ Agent        ← docs search, system status, popular articles
 │    └─► Support Ticket Agent
 └─► Support Ticket Agent  ← ticket lookup / creation / notifications
```

**Agents:**

- **Triage Agent** — greets users and routes them without answering directly
- **FAQ Agent** — searches a simulated knowledge base, checks service status
- **Support Ticket Agent** — looks up tickets, creates new ones (requires approval), sends email notifications (requires approval)

**Tools with `needsApproval: true`:**
`createTicket` and `sendNotification` pause the agent run and display an approval dialog. The `RunState` is serialized to the in-memory store and resumed once the user decides.

---

## Getting started

### 1. Install dependencies

```bash
npm install
# or pnpm install / yarn install
```

### 2. Set your OpenAI API key

```bash
cp .env.example .env.local
# Edit .env.local and add your key
```

```env
OPENAI_API_KEY=sk-...
```

### 3. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Try it out

**FAQ flow:**
> "How do I set up a webhook?"
> "What are the rate limits for the Pro plan?"
> "Is anything down right now?"

**Support ticket flow:**
> "I'm getting 401 errors even after rotating my API key — this is blocking production"

The Support Ticket Agent will gather details, then call `createTicket` — which triggers the **approval dialog**. Approve to create the ticket, then the agent will offer to send a confirmation email (another approval).

**Ticket lookup:**
> "Can you check ticket TKT-1234 for me?"

---

## Project structure

```
src/
├── agents/
│   └── index.ts          # All agent + tool definitions
├── app/
│   ├── api/chat/
│   │   └── route.ts      # POST handler — runs agents, handles approvals
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── AgentBadge.tsx     # Current-agent indicator
│   ├── ApprovalDialog.tsx # Human-in-the-loop approval UI
│   ├── ChatInterface.tsx  # Main chat component with state
│   └── MessageList.tsx    # Renders AgentInputItem[] history
└── lib/
    ├── db.ts              # In-memory RunState store (swap for Redis in prod)
    ├── types.ts           # Shared TypeScript types
    └── utils.ts           # cn() helper
```

---

## Key SDK patterns

### Running the agent

```typescript
import { Runner } from '@openai/agents';

const runner = new Runner({ groupId: conversationId });
const result = await runner.run(triageAgent, messages);
```

### Handling interruptions (tool approval)

```typescript
if (result.interruptions.length > 0) {
  // Persist state, return approval requests to UI
  await db().set(conversationId, JSON.stringify(result.state));
  return { approvals: result.interruptions.map(i => i.toJSON()) };
}
```

### Resuming after user decision

```typescript
const state = await RunState.fromString(triageAgent, savedState);
for (const item of state.getInterruptions()) {
  decisions[item.rawItem.callId] === 'approved'
    ? state.approve(item)
    : state.reject(item);
}
const result = await runner.run(triageAgent, state);
```

### Defining a tool that needs approval

```typescript
const createTicket = tool({
  name: 'createTicket',
  description: 'Create a support ticket',
  parameters: z.object({ subject: z.string(), priority: z.enum([...]) }),
  needsApproval: true,   // ← pauses the run for user confirmation
  execute: async ({ subject }) => { /* ... */ },
});
```

---

## Production considerations

| Concern | Recommendation |
|---|---|
| State persistence | Replace `src/lib/db.ts` with Redis / DynamoDB |
| State TTL | Set a TTL on stored `RunState` (e.g. 30 min) |
| Authentication | Add session / JWT validation in the API route |
| Rate limiting | Add per-user rate limiting on `/api/chat` |
| Tracing | Set `OPENAI_API_KEY` and view traces in the OpenAI dashboard |

---

## References

- [OpenAI Agents JS — GitHub](https://github.com/openai/openai-agents-js)
- [OpenAI Agents JS — Docs](https://openai.github.io/openai-agents-js/)
- [openai-chatkit-advanced-samples (Python)](https://github.com/openai/openai-chatkit-advanced-samples)
