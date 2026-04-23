import type {
  AgentDetail,
  ConversationDetail,
  KnowledgeBaseDetail,
  RunDetail,
  ToolDetail,
} from './types'

export interface OverviewMetric {
  label: string
  value: string
  delta: string
  helper: string
}

export interface ActivityItem {
  id: string
  title: string
  status: string
  detail: string
  route: string
  updatedAt: string
}

export interface QuickAction {
  label: string
  description: string
  to: string
  tone?: 'primary' | 'secondary'
}

export interface AgentRecord extends AgentDetail {
  team: string
  owner: string
  usageCount: number
  successRate: string
  lastPublishedAt?: string
}

export interface RunRecord extends RunDetail {
  owner: string
  source: string
  duration: string
  startedLabel: string
  completedLabel?: string
  summary: string
  steps: Array<{
    name: string
    status: string
    time: string
    detail: string
  }>
  output: {
    records: number
    status: string
  }
}

export interface ConversationRecord extends ConversationDetail {
  channel: string
  owner: string
  participantCount: number
  lastMessage: string
  route: string
  summary: string
}

export const OVERVIEW_METRICS: OverviewMetric[] = [
  {
    label: 'Healthy services',
    value: '18',
    delta: '+2',
    helper: 'All core workers reported healthy in the last 15 minutes.',
  },
  {
    label: 'Queued runs',
    value: '7',
    delta: '-3',
    helper: 'Most backlog is in low-priority batch jobs.',
  },
  {
    label: 'Open conversations',
    value: '24',
    delta: '+5',
    helper: 'Support and onboarding are carrying the current volume.',
  },
  {
    label: 'Agents publishing',
    value: '4',
    delta: '+1',
    helper: 'Drafts ready for publish after final review.',
  },
]

export const RECENT_ACTIVITY: ActivityItem[] = [
  {
    id: 'run-402',
    title: 'Customer intake sync',
    status: 'running',
    detail: 'Triggered by the nightly ingest workflow.',
    route: '/runs/run-402',
    updatedAt: '2026-04-23T09:10:00Z',
  },
  {
    id: 'conv-501',
    title: 'Acme support follow-up',
    status: 'open',
    detail: 'Waiting on a human response before the next turn.',
    route: '/conversations/conv-501',
    updatedAt: '2026-04-23T08:58:00Z',
  },
  {
    id: 'agent-support',
    title: 'Support Router',
    status: 'ready',
    detail: 'Published after the tool mapping update.',
    route: '/agents/agent-support',
    updatedAt: '2026-04-23T08:34:00Z',
  },
]

export const QUICK_ACTIONS: QuickAction[] = [
  {
    label: 'Create agent',
    description: 'Open a fresh agent draft with the standard configuration.',
    to: '/agents/agent-support',
    tone: 'primary',
  },
  {
    label: 'Inspect run backlog',
    description: 'Jump to the runs queue and filter by status.',
    to: '/runs',
    tone: 'secondary',
  },
  {
    label: 'Review open conversations',
    description: 'Inspect the most recent unresolved threads.',
    to: '/conversations',
    tone: 'secondary',
  },
]

export const AGENTS: AgentRecord[] = [
  {
    id: 'agent-support',
    name: 'Support Router',
    status: 'ready',
    description: 'Routes customer support questions to the right workflow.',
    updatedAt: '2026-04-23T08:34:00Z',
    instructions: 'Answer with concise, action-oriented guidance.',
    toolIds: ['tool-inbox', 'tool-lookup', 'tool-kb'],
    team: 'Support',
    owner: 'Ayla',
    usageCount: 1248,
    successRate: '98.4%',
    lastPublishedAt: '2026-04-22T16:10:00Z',
  },
  {
    id: 'agent-ops',
    name: 'Ops Watchtower',
    status: 'draft',
    description: 'Monitors operational anomalies and escalates incidents.',
    updatedAt: '2026-04-22T18:12:00Z',
    instructions: 'Prefer precise detection and concise incident notes.',
    toolIds: ['tool-alerts', 'tool-kb'],
    team: 'Operations',
    owner: 'Mina',
    usageCount: 412,
    successRate: '94.1%',
  },
  {
    id: 'agent-rag',
    name: 'Knowledge Concierge',
    status: 'ready',
    description: 'Finds the best source and summarizes with citations.',
    updatedAt: '2026-04-22T10:05:00Z',
    instructions: 'Always ground answers in the current knowledge base.',
    toolIds: ['tool-search', 'tool-cite', 'tool-kb'],
    team: 'Enablement',
    owner: 'Iris',
    usageCount: 860,
    successRate: '99.0%',
    lastPublishedAt: '2026-04-21T14:44:00Z',
  },
  {
    id: 'agent-billing',
    name: 'Billing Triage',
    status: 'error',
    description: 'Paused after the latest schema mismatch during rollout.',
    updatedAt: '2026-04-21T21:48:00Z',
    instructions: 'Do not respond until the billing lookup succeeds.',
    toolIds: ['tool-ledger'],
    team: 'Finance',
    owner: 'Jules',
    usageCount: 92,
    successRate: '71.3%',
  },
]

export const RUNS: RunRecord[] = [
  {
    id: 'run-402',
    name: 'Customer intake sync',
    status: 'running',
    startedAt: '2026-04-23T09:10:00Z',
    completedAt: undefined,
    owner: 'Ops',
    source: 'Scheduled',
    duration: '2m 14s',
    startedLabel: 'Today 09:10',
    summary: 'Pulls intake records, enriches them, and distributes follow-up tasks.',
    trigger: 'Nightly ingest workflow',
    logs: ['Connected to source bucket', 'Enrichment step started', 'Waiting on downstream publish'],
    steps: [
      { name: 'Fetch new records', status: 'succeeded', time: '09:10', detail: '12 records retrieved from the queue.' },
      { name: 'Normalize fields', status: 'succeeded', time: '09:11', detail: 'All required fields were mapped.' },
      { name: 'Enrich account data', status: 'running', time: '09:12', detail: 'Looking up org metadata and routing tags.' },
    ],
    output: { records: 12, status: 'in-progress' },
  },
  {
    id: 'run-401',
    name: 'Invoice cleanup',
    status: 'succeeded',
    startedAt: '2026-04-23T07:55:00Z',
    completedAt: '2026-04-23T08:02:00Z',
    owner: 'Finance',
    source: 'Manual',
    duration: '7m 02s',
    startedLabel: 'Today 07:55',
    completedLabel: 'Today 08:02',
    summary: 'Fixed malformed invoice metadata and reconciled duplicates.',
    trigger: 'Finance review queue',
    logs: ['Loaded 18 invoices', 'Resolved duplicate refs', 'Published clean dataset'],
    steps: [
      { name: 'Load invoice set', status: 'succeeded', time: '07:55', detail: '18 rows loaded from the ledger export.' },
      { name: 'Detect duplicates', status: 'succeeded', time: '07:57', detail: '3 duplicates merged with audit trail.' },
      { name: 'Publish result', status: 'succeeded', time: '08:02', detail: 'Output written to the finance archive.' },
    ],
    output: { records: 18, status: 'complete' },
  },
  {
    id: 'run-400',
    name: 'Weekly backup',
    status: 'queued',
    startedAt: '2026-04-23T10:30:00Z',
    completedAt: undefined,
    owner: 'Platform',
    source: 'Schedule',
    duration: 'Pending',
    startedLabel: 'Today 10:30',
    summary: 'Copies working data into the snapshot bucket.',
    trigger: 'Cron schedule',
    logs: ['Queued for execution'],
    steps: [{ name: 'Initialize snapshot', status: 'queued', time: '10:30', detail: 'Awaiting worker availability.' }],
    output: { records: 0, status: 'queued' },
  },
  {
    id: 'run-399',
    name: 'Sandbox regression',
    status: 'failed',
    startedAt: '2026-04-22T22:11:00Z',
    completedAt: '2026-04-22T22:14:00Z',
    owner: 'QA',
    source: 'Manual',
    duration: '3m 11s',
    startedLabel: 'Apr 22 22:11',
    completedLabel: 'Apr 22 22:14',
    summary: 'Regression test failed after a schema contract break.',
    trigger: 'Release validation',
    logs: ['Started regression run', 'Schema mismatch found', 'Run stopped after failure'],
    steps: [
      { name: 'Open sandbox', status: 'succeeded', time: '22:11', detail: 'Environment booted successfully.' },
      { name: 'Execute checks', status: 'failed', time: '22:13', detail: 'Response shape no longer matches the contract.' },
    ],
    output: { records: 0, status: 'failed' },
  },
]

export const CONVERSATIONS: ConversationRecord[] = [
  {
    id: 'conv-501',
    title: 'Acme support follow-up',
    status: 'open',
    updatedAt: '2026-04-23T08:58:00Z',
    channel: 'Support inbox',
    owner: 'Ayla',
    participantCount: 2,
    lastMessage: 'Waiting for the customer to confirm the replacement window.',
    route: '/conversations/conv-501',
    summary: 'An open support thread waiting on a final customer confirmation.',
    messages: [
      { id: 'msg-1', role: 'user', content: 'Can you replace the broken unit this week?', createdAt: '2026-04-23T08:39:00Z' },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'Yes. I can reserve a replacement slot for Friday and share the checklist.',
        createdAt: '2026-04-23T08:40:00Z',
      },
      {
        id: 'msg-3',
        role: 'user',
        content: 'Friday works. Please send the confirmation.',
        createdAt: '2026-04-23T08:57:00Z',
      },
    ],
  },
  {
    id: 'conv-500',
    title: 'Pricing negotiation',
    status: 'resolved',
    updatedAt: '2026-04-23T07:12:00Z',
    channel: 'Sales inbox',
    owner: 'Rhea',
    participantCount: 3,
    lastMessage: 'Resolved after the approved enterprise discount was applied.',
    route: '/conversations/conv-500',
    summary: 'A closed sales thread with pricing and contract follow-up.',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Can we move to the enterprise discount tier?',
        createdAt: '2026-04-23T07:01:00Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'Approved. I have applied the new pricing tier and attached the revision.',
        createdAt: '2026-04-23T07:12:00Z',
      },
    ],
  },
  {
    id: 'conv-499',
    title: 'Docs migration',
    status: 'archived',
    updatedAt: '2026-04-22T18:45:00Z',
    channel: 'Knowledge base',
    owner: 'Iris',
    participantCount: 2,
    lastMessage: 'Archived after the migration checklist was completed.',
    route: '/conversations/conv-499',
    summary: 'Legacy documentation migration thread, now archived.',
    messages: [
      {
        id: 'msg-1',
        role: 'assistant',
        content: 'The migration checklist is complete and the content has been mirrored.',
        createdAt: '2026-04-22T18:41:00Z',
      },
      {
        id: 'msg-2',
        role: 'system',
        content: 'Conversation archived automatically after completion.',
        createdAt: '2026-04-22T18:45:00Z',
      },
    ],
  },
  {
    id: 'conv-498',
    title: 'Billing hold escalation',
    status: 'open',
    updatedAt: '2026-04-22T15:20:00Z',
    channel: 'Billing inbox',
    owner: 'Jules',
    participantCount: 2,
    lastMessage: 'Waiting on finance to unblock the hold.',
    route: '/conversations/conv-498',
    summary: 'A live billing question that still needs a finance response.',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Why is the account on hold?',
        createdAt: '2026-04-22T15:11:00Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'The billing review is still pending; finance needs to clear the hold.',
        createdAt: '2026-04-22T15:20:00Z',
      },
    ],
  },
]

export function findAgent(agentId: string) {
  return AGENTS.find((agent) => agent.id === agentId)
}

export function findRun(runId: string) {
  return RUNS.find((run) => run.id === runId)
}

export function findConversation(conversationId: string) {
  return CONVERSATIONS.find((conversation) => conversation.id === conversationId)
}

export interface ToolRecord extends ToolDetail {
  owner: string
  route: string
  nodeCount: number
  lastRunAt: string
  lastRunLabel: string
  notes: string
}

export const TOOLS: ToolRecord[] = [
  {
    id: 'tool-inbox',
    name: 'Inbox Router',
    kind: 'workflow',
    status: 'active',
    updatedAt: '2026-04-23T09:02:00Z',
    description: 'Routes inbound requests into the correct pipeline and captures context.',
    schema: {
      type: 'object',
      properties: {
        source: { type: 'string' },
        urgency: { type: 'string' },
        payload: { type: 'object' },
      },
    },
    owner: 'Ayla',
    route: '/tools/tool-inbox',
    nodeCount: 4,
    lastRunAt: '2026-04-23T09:08:00Z',
    lastRunLabel: 'Today 09:08',
    notes: 'Used by the support intake flow.',
  },
  {
    id: 'tool-lookup',
    name: 'Account Lookup',
    kind: 'lookup',
    status: 'active',
    updatedAt: '2026-04-22T18:16:00Z',
    description: 'Pulls account metadata and returns normalized lookup results.',
    schema: {
      type: 'object',
      properties: {
        accountId: { type: 'string' },
        includeHistory: { type: 'boolean' },
      },
    },
    owner: 'Mina',
    route: '/tools/tool-lookup',
    nodeCount: 3,
    lastRunAt: '2026-04-23T07:44:00Z',
    lastRunLabel: 'Today 07:44',
    notes: 'Shared by support and operations tooling.',
  },
  {
    id: 'tool-kb',
    name: 'Knowledge Fetch',
    kind: 'retrieval',
    status: 'draft',
    updatedAt: '2026-04-22T11:03:00Z',
    description: 'Searches knowledge bases and consolidates top matches for agent use.',
    schema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        kbId: { type: 'string' },
        limit: { type: 'number' },
      },
    },
    owner: 'Iris',
    route: '/tools/tool-kb',
    nodeCount: 5,
    lastRunAt: '2026-04-22T11:22:00Z',
    lastRunLabel: 'Apr 22 11:22',
    notes: 'Still tuning retrieval ranking and citations.',
  },
  {
    id: 'tool-alerts',
    name: 'Alert Dispatcher',
    kind: 'notification',
    status: 'error',
    updatedAt: '2026-04-21T20:14:00Z',
    description: 'Builds alert payloads and fans them out to the incident channels.',
    schema: {
      type: 'object',
      properties: {
        severity: { type: 'string' },
        channel: { type: 'string' },
        message: { type: 'string' },
      },
    },
    owner: 'Jules',
    route: '/tools/tool-alerts',
    nodeCount: 4,
    lastRunAt: '2026-04-21T20:30:00Z',
    lastRunLabel: 'Apr 21 20:30',
    notes: 'Last run failed after a channel validation mismatch.',
  },
  {
    id: 'tool-search',
    name: 'Semantic Search',
    kind: 'retrieval',
    status: 'active',
    updatedAt: '2026-04-23T08:20:00Z',
    description: 'Creates dense queries and returns ranked semantic matches.',
    schema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        threshold: { type: 'number' },
      },
    },
    owner: 'Iris',
    route: '/tools/tool-search',
    nodeCount: 4,
    lastRunAt: '2026-04-23T08:25:00Z',
    lastRunLabel: 'Today 08:25',
    notes: 'Backs the knowledge base search panel.',
  },
]

export function findTool(toolId: string) {
  return TOOLS.find((tool) => tool.id === toolId)
}

export interface KnowledgeBaseRecord extends KnowledgeBaseDetail {
  route: string
  owner: string
  sourceLabel: string
  ingestLabel: string
  ingestProgress: number
  lastSyncedAt: string
  searchMatches: Array<{
    id: string
    title: string
    score: string
    excerpt: string
  }>
  documents: Array<{
    title: string
    status: string
    updatedAt: string
    summary: string
  }>
  events: Array<{
    label: string
    detail: string
    status: string
  }>
}

export const KNOWLEDGE_BASES: KnowledgeBaseRecord[] = [
  {
    id: 'kb-support',
    name: 'Support KB',
    status: 'ready',
    documentCount: 184,
    updatedAt: '2026-04-23T08:46:00Z',
    description: 'Product support articles, escalation playbooks, and customer response snippets.',
    sourceCount: 12,
    route: '/knowledge-bases/kb-support',
    owner: 'Ayla',
    sourceLabel: 'Docs site + tickets',
    ingestLabel: 'Completed',
    ingestProgress: 100,
    lastSyncedAt: '2026-04-23T08:46:00Z',
    searchMatches: [
      {
        id: 'match-1',
        title: 'Replacement procedure',
        score: '0.96',
        excerpt: 'Use the express replacement lane when the customer reports a hardware failure.',
      },
      {
        id: 'match-2',
        title: 'Weekend escalation policy',
        score: '0.92',
        excerpt: 'Escalations after hours should be routed to the support on-call queue.',
      },
    ],
    documents: [
      {
        title: 'Replacement procedure',
        status: 'ready',
        updatedAt: '2026-04-23T07:58:00Z',
        summary: 'Step-by-step guidance for replacing damaged hardware.',
      },
      {
        title: 'Escalation matrix',
        status: 'ready',
        updatedAt: '2026-04-22T18:04:00Z',
        summary: 'Who handles what when the support queue is overloaded.',
      },
    ],
    events: [
      { label: 'Chunking', detail: '184 documents indexed into 1,204 chunks.', status: 'ready' },
      { label: 'Embedding sync', detail: 'Latest vector batch finished successfully.', status: 'ready' },
    ],
  },
  {
    id: 'kb-billing',
    name: 'Billing KB',
    status: 'syncing',
    documentCount: 68,
    updatedAt: '2026-04-23T08:12:00Z',
    description: 'Billing rules, customer invoices, and account hold resolution notes.',
    sourceCount: 7,
    route: '/knowledge-bases/kb-billing',
    owner: 'Jules',
    sourceLabel: 'Ledger + billing docs',
    ingestLabel: 'Syncing',
    ingestProgress: 68,
    lastSyncedAt: '2026-04-23T08:12:00Z',
    searchMatches: [
      {
        id: 'match-1',
        title: 'Account hold reasons',
        score: '0.88',
        excerpt: 'The hold is usually caused by a missing invoice confirmation or a policy review.',
      },
      {
        id: 'match-2',
        title: 'Discount approval',
        score: '0.81',
        excerpt: 'Enterprise discounts require finance approval and a tracked revision ID.',
      },
    ],
    documents: [
      {
        title: 'Invoice reversal policy',
        status: 'ready',
        updatedAt: '2026-04-22T20:11:00Z',
        summary: 'How to reverse malformed invoices without breaking the audit trail.',
      },
      {
        title: 'Billing hold playbook',
        status: 'syncing',
        updatedAt: '2026-04-23T08:12:00Z',
        summary: 'Operational guidance for lifting and reapplying account holds.',
      },
    ],
    events: [
      { label: 'Source sync', detail: '5 sources finished, 2 are still in progress.', status: 'warning' },
      { label: 'Embedding queue', detail: 'Processing incremental updates now.', status: 'warning' },
    ],
  },
  {
    id: 'kb-ops',
    name: 'Operations KB',
    status: 'failed',
    documentCount: 42,
    updatedAt: '2026-04-21T22:26:00Z',
    description: 'Incident response notes, maintenance windows, and service ownership.',
    sourceCount: 5,
    route: '/knowledge-bases/kb-ops',
    owner: 'Mina',
    sourceLabel: 'Internal runbooks',
    ingestLabel: 'Failed',
    ingestProgress: 22,
    lastSyncedAt: '2026-04-21T22:26:00Z',
    searchMatches: [
      {
        id: 'match-1',
        title: 'Incident severity ladder',
        score: '0.79',
        excerpt: 'Severity escalations should be acknowledged within ten minutes.',
      },
      {
        id: 'match-2',
        title: 'Rollback checklist',
        score: '0.74',
        excerpt: 'Before rollback, verify the backup snapshot and the change window.',
      },
    ],
    documents: [
      {
        title: 'Incident severity ladder',
        status: 'ready',
        updatedAt: '2026-04-21T20:12:00Z',
        summary: 'Defines the operational escalation levels for platform incidents.',
      },
      {
        title: 'Rollback checklist',
        status: 'failed',
        updatedAt: '2026-04-21T22:26:00Z',
        summary: 'Ingest stopped while processing an archived runbook format.',
      },
    ],
    events: [
      { label: 'Source validation', detail: 'Archived HTML source failed schema checks.', status: 'danger' },
      { label: 'Retry queue', detail: 'Manual retry needed before indexing can resume.', status: 'danger' },
    ],
  },
]

export function findKnowledgeBase(kbId: string) {
  return KNOWLEDGE_BASES.find((kb) => kb.id === kbId)
}

export interface OrganizationRecord {
  id: string
  name: string
  plan: string
  members: number
  projects: number
  status: string
  region: string
  updatedAt: string
}

export const ORGANIZATIONS: OrganizationRecord[] = [
  {
    id: 'org-acme',
    name: 'Acme Corp',
    plan: 'Enterprise',
    members: 42,
    projects: 6,
    status: 'ready',
    region: 'US-East',
    updatedAt: '2026-04-23T08:30:00Z',
  },
  {
    id: 'org-nova',
    name: 'Nova Labs',
    plan: 'Growth',
    members: 18,
    projects: 3,
    status: 'ready',
    region: 'EU-West',
    updatedAt: '2026-04-22T19:10:00Z',
  },
  {
    id: 'org-luma',
    name: 'Luma Health',
    plan: 'Trial',
    members: 8,
    projects: 2,
    status: 'syncing',
    region: 'AP-Southeast',
    updatedAt: '2026-04-21T16:42:00Z',
  },
]

export interface ProjectRecord {
  id: string
  name: string
  organization: string
  environment: string
  status: string
  region: string
  updatedAt: string
  owner: string
}

export const PROJECTS: ProjectRecord[] = [
  {
    id: 'proj-core',
    name: 'Core Workbench',
    organization: 'Acme Corp',
    environment: 'Production',
    status: 'ready',
    region: 'US-East',
    updatedAt: '2026-04-23T08:52:00Z',
    owner: 'Ayla',
  },
  {
    id: 'proj-staging',
    name: 'Staging Review',
    organization: 'Acme Corp',
    environment: 'Staging',
    status: 'syncing',
    region: 'US-East',
    updatedAt: '2026-04-23T08:05:00Z',
    owner: 'Mina',
  },
  {
    id: 'proj-labs',
    name: 'Experimental Agents',
    organization: 'Nova Labs',
    environment: 'Development',
    status: 'draft',
    region: 'EU-West',
    updatedAt: '2026-04-22T21:15:00Z',
    owner: 'Iris',
  },
]

export function filterAndSortAgents(
  agents: AgentRecord[],
  query: {
    search: string
    status: string
    team: string
    sort: string
  },
) {
  const search = query.search.trim().toLowerCase()

  return agents
    .filter((agent) => {
      const matchesSearch =
        !search ||
        [agent.name, agent.description, agent.owner, agent.team, agent.status].some((value) =>
          value?.toLowerCase().includes(search),
        )
      const matchesStatus = query.status === 'all' || agent.status === query.status
      const matchesTeam = query.team === 'all' || agent.team === query.team

      return matchesSearch && matchesStatus && matchesTeam
    })
    .sort((left, right) => {
      switch (query.sort) {
        case 'name-asc':
          return left.name.localeCompare(right.name)
        case 'usage-desc':
          return right.usageCount - left.usageCount
        case 'usage-asc':
          return left.usageCount - right.usageCount
        case 'updated-asc':
          return left.updatedAt.localeCompare(right.updatedAt)
        case 'updated-desc':
        default:
          return right.updatedAt.localeCompare(left.updatedAt)
      }
    })
}

export function filterAndSortRuns(
  runs: RunRecord[],
  query: { search: string; status: string; sort: string },
) {
  const search = query.search.trim().toLowerCase()

  return runs
    .filter((run) => {
      const matchesSearch =
        !search ||
        [run.name, run.owner, run.source, run.summary, run.status].some((value) =>
          value.toLowerCase().includes(search),
        )
      const matchesStatus = query.status === 'all' || run.status === query.status

      return matchesSearch && matchesStatus
    })
    .sort((left, right) => {
      switch (query.sort) {
        case 'name-asc':
          return left.name.localeCompare(right.name)
        case 'status-asc':
          return left.status.localeCompare(right.status)
        case 'updated-asc':
          return (left.startedAt ?? '').localeCompare(right.startedAt ?? '')
        case 'updated-desc':
        default:
          return (right.startedAt ?? '').localeCompare(left.startedAt ?? '')
      }
    })
}

export function filterAndSortConversations(
  conversations: ConversationRecord[],
  query: { search: string; status: string; sort: string },
) {
  const search = query.search.trim().toLowerCase()

  return conversations
    .filter((conversation) => {
      const matchesSearch =
        !search ||
        [conversation.title, conversation.owner, conversation.channel, conversation.summary, conversation.status].some(
          (value) => value.toLowerCase().includes(search),
        )
      const matchesStatus = query.status === 'all' || conversation.status === query.status

      return matchesSearch && matchesStatus
    })
    .sort((left, right) => {
      switch (query.sort) {
        case 'title-asc':
          return left.title.localeCompare(right.title)
        case 'status-asc':
          return left.status.localeCompare(right.status)
        case 'updated-asc':
          return left.updatedAt.localeCompare(right.updatedAt)
        case 'updated-desc':
        default:
          return right.updatedAt.localeCompare(left.updatedAt)
      }
    })
}
