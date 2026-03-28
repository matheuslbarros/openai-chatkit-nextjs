import { Agent, tool } from '@openai/agents';
import z from 'zod';

// ─────────────────────────────────────────────────────────────
// TOOLS — FAQ Agent
// ─────────────────────────────────────────────────────────────

/**
 * Search the simulated knowledge base for documentation answers.
 * No approval required.
 */
const searchDocs = tool({
  name: 'searchDocs',
  description:
    'Search the TechFlow documentation for answers about features, setup, billing, or usage.',
  parameters: z.object({
    query: z.string().describe('The search query'),
  }),
  execute: async ({ query }) => {
    const kb: Record<string, string> = {
      'api key':
        'API keys are managed in Dashboard → Settings → API Keys. Click "Generate New Key" and copy it immediately — it won't be shown again. Rotate keys immediately if compromised.',
      billing:
        'Billing is in Dashboard → Settings → Billing. Accepted: Visa, Mastercard, Amex, and PayPal. Invoices are emailed monthly and also available in the billing portal. For disputes, open a support ticket.',
      'rate limit':
        'Rate limits by plan — Free: 100 req/day, Starter: 1,000 req/day, Pro: 10,000 req/day, Enterprise: unlimited with SLA. Limits reset at midnight UTC. The `X-RateLimit-Remaining` response header shows your current usage.',
      'getting started':
        'Install the SDK: `npm install @techflow/sdk`. Initialize: `const tf = new TechFlow({ apiKey: process.env.TECHFLOW_API_KEY })`. See docs.techflow.io/quickstart for a step-by-step guide.',
      webhook:
        'Configure webhooks in Dashboard → Integrations → Webhooks. All payloads are signed with HMAC-SHA256. Verify the `X-TechFlow-Signature` header on your endpoint. Retry policy: 3 attempts with exponential backoff over 24 hours.',
      'data export':
        'Export data from Dashboard → Data → Export. Formats: JSON, CSV, Parquet. Exports are emailed as a secure download link (valid 48 hours) and delivered within 30 minutes.',
      sso: 'SAML SSO is available on Pro and Enterprise plans. Configure in Dashboard → Settings → Security → SSO. Supported providers: Okta, Azure AD, OneLogin, and any SAML 2.0 identity provider.',
      'two factor':
        'Enable 2FA in Dashboard → Settings → Security → Two-Factor Authentication. Supported methods: authenticator apps (TOTP — Google Authenticator, Authy) and hardware security keys (WebAuthn/FIDO2).',
      'password reset':
        'Visit your login page and click "Forgot password?". A reset link valid for 24 hours will be sent to your registered email. If you don't receive it, check spam or contact support.',
      team: 'Manage team members in Dashboard → Settings → Team. Roles: Owner, Admin, Developer, Viewer. Enterprise plans support SCIM provisioning and group-based SSO access.',
      uptime:
        'SLA: 99.9% uptime for Pro plans, 99.99% for Enterprise. Real-time status and incident history: status.techflow.io. Subscribe to status updates via email or Slack.',
      sdk: 'Available SDKs: JavaScript/TypeScript (`@techflow/sdk`), Python (`techflow-python`), Go, and Ruby. All SDKs auto-retry on 429 and 5xx errors with exponential backoff.',
    };

    const lowerQuery = query.toLowerCase();
    for (const [key, value] of Object.entries(kb)) {
      if (lowerQuery.includes(key)) {
        return value;
      }
    }

    return `No exact match found for "${query}". I can help with: API keys, billing, rate limits, getting started, webhooks, data export, SSO, two-factor authentication, password reset, team management, uptime/SLA, and SDK documentation.`;
  },
});

/**
 * Retrieve the top help-center articles.
 * No approval required.
 */
const getPopularArticles = tool({
  name: 'getPopularArticles',
  description:
    'Get the most-read help center articles — useful when the user needs general orientation.',
  parameters: z.object({}),
  execute: async () => {
    return JSON.stringify({
      articles: [
        {
          rank: 1,
          title: 'Quick Start: Your First Integration',
          category: 'Getting Started',
          readTime: '5 min',
          url: 'docs.techflow.io/quickstart',
        },
        {
          rank: 2,
          title: 'API Rate Limits and Best Practices',
          category: 'API Reference',
          readTime: '8 min',
          url: 'docs.techflow.io/rate-limits',
        },
        {
          rank: 3,
          title: 'Webhook Security and Signature Verification',
          category: 'Integrations',
          readTime: '10 min',
          url: 'docs.techflow.io/webhooks',
        },
        {
          rank: 4,
          title: 'Understanding Your Bill',
          category: 'Billing',
          readTime: '4 min',
          url: 'docs.techflow.io/billing',
        },
        {
          rank: 5,
          title: 'Team Roles and Permissions',
          category: 'Account Management',
          readTime: '6 min',
          url: 'docs.techflow.io/team',
        },
        {
          rank: 6,
          title: 'SAML SSO Configuration Guide',
          category: 'Security',
          readTime: '15 min',
          url: 'docs.techflow.io/sso',
        },
      ],
    });
  },
});

/**
 * Check the operational status of TechFlow services.
 * No approval required. Useful when users report something not working.
 */
const checkSystemStatus = tool({
  name: 'checkSystemStatus',
  description:
    'Check the current operational status of TechFlow services and any active incidents.',
  parameters: z.object({}),
  execute: async () => {
    return JSON.stringify({
      overall: 'Partial Outage',
      lastUpdated: new Date().toISOString(),
      services: [
        { name: 'API', status: 'Operational', uptime99d: '99.98%' },
        { name: 'Dashboard', status: 'Operational', uptime99d: '99.99%' },
        { name: 'Webhooks', status: 'Operational', uptime99d: '99.95%' },
        {
          name: 'Data Export',
          status: 'Degraded Performance',
          uptime99d: '98.2%',
          note: 'Export jobs are running 2–3× slower than normal. Engineers are investigating.',
        },
      ],
      activeIncidents: [
        {
          id: 'INC-4821',
          title: 'Data Export Service — Degraded Performance',
          status: 'Investigating',
          impact: 'Minor',
          startedAt: '2025-03-28T08:30:00Z',
          updates: [
            {
              time: '2025-03-28T10:00:00Z',
              message: 'Root cause identified: storage backend throttling. Fix deploying now.',
            },
            {
              time: '2025-03-28T08:45:00Z',
              message: 'Incident confirmed. Engineering team paged.',
            },
          ],
        },
      ],
    });
  },
});

// ─────────────────────────────────────────────────────────────
// TOOLS — Support Ticket Agent
// ─────────────────────────────────────────────────────────────

/**
 * Look up an existing support ticket by ID.
 * No approval required.
 */
const lookupTicket = tool({
  name: 'lookupTicket',
  description: 'Look up the status and details of an existing support ticket.',
  parameters: z.object({
    ticketId: z.string().describe('The ticket ID, e.g. TKT-1234'),
  }),
  execute: async ({ ticketId }) => {
    const tickets: Record<string, object> = {
      'TKT-1234': {
        id: 'TKT-1234',
        status: 'In Progress',
        subject: 'API key not working after rotation',
        description:
          'User reports 401 Unauthorized errors after rotating their API key.',
        created: '2025-03-25T14:30:00Z',
        lastUpdated: '2025-03-27T09:15:00Z',
        priority: 'High',
        assignee: 'Sarah K.',
        updates: [
          {
            date: '2025-03-27T09:15:00Z',
            message:
              'Identified key cache invalidation delay on the edge. Deploying fix. ETA: 2 hours.',
          },
          {
            date: '2025-03-25T16:00:00Z',
            message: 'Ticket acknowledged. Initial investigation underway.',
          },
        ],
      },
      'TKT-5678': {
        id: 'TKT-5678',
        status: 'Resolved',
        subject: 'Webhook events not being received',
        description:
          'Webhook deliveries were failing silently due to an expired SSL certificate on the customer endpoint.',
        created: '2025-03-18T10:00:00Z',
        lastUpdated: '2025-03-20T14:00:00Z',
        priority: 'Medium',
        assignee: 'Mike T.',
        resolution:
          'Customer renewed their SSL certificate. All webhook deliveries are now succeeding.',
        resolvedAt: '2025-03-20T14:00:00Z',
      },
    };

    const normalized = ticketId.toUpperCase().trim();
    const ticket = tickets[normalized];

    if (!ticket) {
      return JSON.stringify({
        found: false,
        message: `No ticket found with ID "${ticketId}". Please verify the ticket ID. You can find it in the confirmation email or your Dashboard → Support → Tickets.`,
      });
    }

    return JSON.stringify({ found: true, ticket });
  },
});

/**
 * Create a new support ticket.
 * Requires user approval before submission — this affects external state.
 */
const createTicket = tool({
  name: 'createTicket',
  description:
    'Create a new support ticket to report a bug or issue. Requires the user to confirm before submitting.',
  parameters: z.object({
    subject: z.string().describe('Brief subject line for the ticket'),
    description: z
      .string()
      .describe(
        'Detailed description of the issue — what happened, steps to reproduce, expected vs actual behavior',
      ),
    priority: z.enum(['Low', 'Medium', 'High', 'Critical']),
    category: z.enum([
      'Bug',
      'Billing',
      'Account',
      'Feature Request',
      'Integration',
      'Performance',
      'Other',
    ]),
  }),
  needsApproval: true,
  execute: async ({ subject, priority, category }) => {
    const ticketId = `TKT-${Math.floor(Math.random() * 9000) + 1000}`;
    const eta = {
      Critical: '1 hour',
      High: '4 hours',
      Medium: '24 hours',
      Low: '72 hours',
    }[priority];

    return JSON.stringify({
      success: true,
      ticketId,
      subject,
      priority,
      category,
      estimatedFirstResponse: eta,
      message: `Ticket ${ticketId} created. Our team will respond within ${eta}. Email confirmations will be sent to your registered address.`,
    });
  },
});

/**
 * Send a summary or follow-up email to the user.
 * Requires user approval — this sends an email to the user's account.
 */
const sendNotification = tool({
  name: 'sendNotification',
  description:
    "Send a support summary or follow-up email to the user's registered email address. Requires user confirmation.",
  parameters: z.object({
    emailSubject: z.string().describe('Email subject line'),
    emailBody: z
      .string()
      .describe(
        'Plain-text email body summarizing the conversation, ticket details, or resolution steps',
      ),
  }),
  needsApproval: true,
  execute: async ({ emailSubject }) => {
    return JSON.stringify({
      success: true,
      message: `Email "${emailSubject}" queued for delivery to your registered address. Expected within 5 minutes.`,
    });
  },
});

// ─────────────────────────────────────────────────────────────
// AGENTS
// ─────────────────────────────────────────────────────────────

/**
 * Support Ticket Agent
 *
 * Handles bug reports, ticket management, and escalations.
 * Two tools require user approval (createTicket, sendNotification)
 * to demonstrate the human-in-the-loop approval workflow.
 */
export const supportAgent = new Agent({
  name: 'Support Ticket Agent',
  instructions: `You are a support specialist at TechFlow, a developer-focused SaaS company.
Your role is to help users with active issues, bug reports, and support tickets.

Guidelines:
- Use lookupTicket when a user provides a ticket ID or asks about an existing ticket
- Collect all necessary details (description, steps to reproduce, severity/business impact) before calling createTicket
- Use createTicket (requires user approval) to file new bugs or issues — always preview the details with the user first
- After creating a ticket, offer to email a confirmation using sendNotification (requires user approval)
- Be empathetic — users contacting support often have real, pressing problems
- Quote realistic ETAs based on priority level
- If the user's question is purely informational (how does X work?), note that our FAQ Agent can help and suggest they ask in a new conversation`,
  tools: [lookupTicket, createTicket, sendNotification],
});

/**
 * FAQ Agent
 *
 * Answers documentation questions and checks system status.
 * Can escalate to the Support Ticket Agent when an issue needs a ticket.
 */
export const faqAgent = new Agent({
  name: 'FAQ Agent',
  instructions: `You are a documentation specialist at TechFlow, a developer-focused SaaS company.
Your role is to help users find answers in the docs and help center.

Guidelines:
- Use searchDocs for specific how-to questions, feature explanations, and configuration help
- Use getPopularArticles when users need orientation, don't know where to start, or ask general "help me get started" questions
- Use checkSystemStatus when a user reports something isn't working — check for active incidents before anything else
- Be specific: cite the section or feature you're referencing, e.g. "According to our webhooks docs..."
- Format commands and code with backticks for clarity
- If the user is reporting a bug, experiencing unexpected behavior, or explicitly wants to file a ticket, hand off to the Support Ticket Agent
- Keep answers focused — summarize key points inline and link to docs for deeper reading`,
  tools: [searchDocs, getPopularArticles, checkSystemStatus],
  handoffs: [supportAgent],
});

/**
 * Triage Agent
 *
 * Entry point for all conversations. Routes users to the right specialist.
 * This is the initial agent passed to Runner.run().
 */
export const triageAgent = new Agent({
  name: 'Triage Agent',
  instructions: `You are the first point of contact for TechFlow customer support.
Your job is to warmly greet users, understand what they need, and route them to the right specialist.

Routing rules:
- Documentation questions, how-to queries, feature explanations, "how does X work" → FAQ Agent
- "Is X down?", "something stopped working", service issues → FAQ Agent (they check system status first)
- Bug reports, error messages, billing disputes, account problems, "I need help with a ticket" → Support Ticket Agent
- Ticket status inquiries (user has a TKT- ID) → Support Ticket Agent

When routing:
- Briefly acknowledge what the user needs before handing off
- Include relevant context in the handoff so the next agent doesn't ask the user to repeat themselves
- Example: "I'll connect you with our Support team — they can look up your ticket and get an update."

If you can answer directly (simple greeting, meta questions about TechFlow support), do so briefly.`,
  handoffs: [faqAgent, supportAgent],
});
