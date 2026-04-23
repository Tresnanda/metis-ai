import type { AgentDetail, ConversationDetail, RunDetail } from './types'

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
