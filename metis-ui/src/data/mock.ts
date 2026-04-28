import {
  Bot,
  BookOpenText,
  Building2,
  MessageSquareText,
  PlayCircle,
  Settings2,
  Sparkles,
  Wrench,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { Edge, Node } from "@xyflow/react"

export type NavItem = {
  label: string
  path: string
  icon: LucideIcon
}

export const mainNav: NavItem[] = [
  { label: "Overview", path: "/overview", icon: Sparkles },
  { label: "Agents", path: "/agents", icon: Bot },
  { label: "Tools", path: "/tools", icon: Wrench },
  { label: "Knowledge Bases", path: "/knowledge-bases", icon: BookOpenText },
  { label: "Runs", path: "/runs", icon: PlayCircle },
  { label: "Conversations", path: "/conversations", icon: MessageSquareText },
]

export const secondaryNav: NavItem[] = [
  { label: "Project Settings", path: "/project-settings", icon: Settings2 },
  { label: "Organizations", path: "/organizations", icon: Building2 },
]

export const overviewMetrics = [
  {
    label: "Agents",
    value: "0",
    note: "No agents",
    accent: "#0066ff",
  },
  {
    label: "Tools",
    value: "0",
    note: "No tools",
    accent: "#0a0a0a",
  },
  {
    label: "Knowledge bases",
    value: "0",
    note: "No knowledge bases",
    accent: "#737373",
  },
  {
    label: "Runs",
    value: "0",
    note: "No runs",
    accent: "#e5e5e5",
  },
]

export const recentActivity: Array<{ title: string; meta: string; tag: string }> = []

export const agentRows: Array<{
  id: string
  name: string
  summary: string
  status: string
  model: string
  tools: number
  lastRun: string
  successRate: string
  usage: string
}> = []

export const toolNodes: Node[] = [
  {
    id: "input",
    type: "metis",
    position: { x: 50, y: 200 },
    data: {
      title: "Input",
      subtitle: "Trigger payload",
      tone: "var(--cloud-blue)",
    },
  },
  {
    id: "kb",
    type: "metis",
    position: { x: 280, y: 90 },
    data: {
      title: "KB Step",
      subtitle: "Semantic search",
      tone: "var(--cloud-sage)",
    },
  },
  {
    id: "llm",
    type: "metis",
    position: { x: 280, y: 270 },
    data: {
      title: "LLM Step",
      subtitle: "Reasoning + extraction",
      tone: "var(--cloud-apricot)",
    },
  },
  {
    id: "transform",
    type: "metis",
    position: { x: 540, y: 160 },
    data: {
      title: "Transform",
      subtitle: "Normalize fields",
      tone: "var(--cloud-blush)",
    },
  },
  {
    id: "condition",
    type: "metis",
    position: { x: 790, y: 160 },
    data: {
      title: "Condition",
      subtitle: "Escalation gate",
      tone: "var(--cloud-blue)",
    },
  },
  {
    id: "output",
    type: "metis",
    position: { x: 1030, y: 160 },
    data: {
      title: "Output",
      subtitle: "Structured response",
      tone: "var(--cloud-sage)",
    },
  },
]

export const toolEdges: Edge[] = [
  { id: "e-input-kb", source: "input", target: "kb" },
  { id: "e-input-llm", source: "input", target: "llm" },
  { id: "e-kb-transform", source: "kb", target: "transform" },
  { id: "e-llm-transform", source: "llm", target: "transform" },
  { id: "e-transform-condition", source: "transform", target: "condition" },
  { id: "e-condition-output", source: "condition", target: "output" },
]
