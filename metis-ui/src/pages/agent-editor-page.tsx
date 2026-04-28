import { useEffect, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  Bot,
  Cable,
  ChevronDown,
  Copy,
  Plus,
  Save,
  Send,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  useAgentQuery,
  useAgentToolsQuery,
  useAgentUsageQuery,
  useKnowledgeBasesQuery,
  useLlmProvidersQuery,
  useMetisApi,
  useToolsQuery,
  useTriggersQuery,
} from "@/lib/api"
import {
  formatCompactNumber,
  formatCurrency,
  formatDateTime,
} from "@/lib/presenters"
import { cn } from "@/lib/utils"

const fieldTypes = ["string", "number", "boolean"] as const
const providerTypeLabel = {
  openai: "OpenAI",
  openrouter: "OpenRouter",
  gemini: "Gemini",
} as const
const primaryModelOptions = [
  { value: "anthropic/claude-sonnet-4-6", label: "Claude Sonnet 4.6", hint: "Strong general reasoning and tool use" },
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5", hint: "Fast responses for lighter tasks" },
  { value: "gpt-5.4", label: "GPT-5.4", hint: "Balanced quality for complex agent workflows" },
  { value: "gpt-5.4-mini", label: "GPT-5.4 Mini", hint: "Lower-cost option for faster responses" },
  { value: "gpt-5.2", label: "GPT-5.2", hint: "Reliable general-purpose fallback" },
  { value: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", hint: "Long-context reasoning and multimodal tasks" },
] as const
const summaryModelOptions = [
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5", hint: "Recommended for memory summaries" },
  { value: "gpt-5.4-mini", label: "GPT-5.4 Mini", hint: "Fast summary model with lower cost" },
  { value: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", hint: "Use when you want a stronger summary pass" },
] as const

type SimpleField = {
  id: string
  name: string
  type: (typeof fieldTypes)[number]
  required: boolean
}

type TriggerDraft = {
  id?: string
  type: "schedule" | "webhook"
  name: string
  cron: string
  callback_url: string
  message_template: string
  enabled: boolean
  webhook_token?: string | null
}

type TranscriptMessage = {
  role: "user" | "assistant"
  content: string
}

type CopyState = "native-url" | "native-example" | "openai-url" | "openai-example" | null

function uuid() {
  return crypto.randomUUID()
}

function schemaToFields(schema: Record<string, unknown>) {
  const properties = (schema.properties as Record<string, { type?: string }> | undefined) ?? {}
  const required = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : [])
  return Object.entries(properties).map(([name, meta]) => ({
    id: uuid(),
    name,
    type: (fieldTypes.includes((meta.type ?? "string") as (typeof fieldTypes)[number]) ? meta.type : "string") as SimpleField["type"],
    required: required.has(name),
  }))
}

function fieldsToSchema(fields: SimpleField[]) {
  return {
    type: "object",
    properties: Object.fromEntries(
      fields
        .filter((field) => field.name.trim())
        .map((field) => [field.name.trim(), { type: field.type }]),
    ),
    required: fields.filter((field) => field.required && field.name.trim()).map((field) => field.name.trim()),
  }
}

function withCurrentModel(
  options: ReadonlyArray<{ value: string; label: string; hint: string }>,
  currentValue: string,
  currentLabel = "Current saved model",
) {
  if (!currentValue.trim()) return [...options]
  if (options.some((option) => option.value === currentValue)) {
    return [...options]
  }
  return [{ value: currentValue, label: currentValue, hint: currentLabel }, ...options]
}

function toTriggerDrafts(
  rows: Array<{
    id: string
    type: "schedule" | "webhook"
    name: string
    enabled: boolean
    config: Record<string, unknown>
    callback_url?: string | null
    message_template?: string | null
    webhook_token?: string | null
  }>,
) {
  return rows.map((trigger) => ({
    id: trigger.id,
    type: trigger.type,
    name: trigger.name,
    cron: String(trigger.config?.cron ?? "*/15 * * * *"),
    callback_url: trigger.callback_url ?? "",
    message_template: trigger.message_template ?? "",
    enabled: trigger.enabled,
    webhook_token: trigger.webhook_token ?? null,
  }))
}

export function AgentEditorPage() {
  const { agentId = "" } = useParams()
  const navigate = useNavigate()
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const agentQuery = useAgentQuery(agentId)
  const toolsQuery = useToolsQuery()
  const kbQuery = useKnowledgeBasesQuery()
  const llmProvidersQuery = useLlmProvidersQuery()
  const usageQuery = useAgentUsageQuery(agentId)
  const agentToolsQuery = useAgentToolsQuery(agentId)
  const triggersQuery = useTriggersQuery(agentId)

  const [draft, setDraft] = useState({
    name: "",
    instructions: "",
    provider_id: "",
    model: "gpt-5.4",
    temperature: "0.2",
    max_iterations: "8",
    action_behaviour: "always-ask",
    output_mode: "text",
    compaction_threshold: "12",
    recent_window: "18",
    summary_model: "anthropic/claude-haiku-4-5",
    kb_retrieval_enabled: true,
  })
  const [paramFields, setParamFields] = useState<SimpleField[]>([])
  const [outputFields, setOutputFields] = useState<SimpleField[]>([])
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([])
  const [testMessage, setTestMessage] = useState(
    "Summarize the latest customer issue and explain the next best action."
  )
  const [conversationId, setConversationId] = useState("")
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([])
  const [copied, setCopied] = useState<CopyState>(null)
  const [triggerDraft, setTriggerDraft] = useState<TriggerDraft>({
    type: "schedule",
    name: "",
    cron: "*/15 * * * *",
    callback_url: "",
    message_template:
      "Check the latest project activity and report back with the next step.",
    enabled: true,
  })
  const [triggerEdits, setTriggerEdits] = useState<Record<string, TriggerDraft>>({})

  const agent = agentQuery.data

  useEffect(() => {
    if (!agent) return
    setDraft({
      name: agent.name,
      instructions: agent.instructions,
      provider_id: agent.provider_id ?? "",
      model: agent.model,
      temperature: String(agent.temperature),
      max_iterations: String(agent.max_iterations),
      action_behaviour: agent.action_behaviour,
      output_mode: agent.output_mode,
      compaction_threshold: String(agent.memory_config.compaction_threshold),
      recent_window: String(agent.memory_config.recent_window),
      summary_model: agent.memory_config.summary_model,
      kb_retrieval_enabled: agent.memory_config.kb_retrieval_enabled,
    })
    setParamFields(schemaToFields(agent.params_schema ?? {}))
    setOutputFields(schemaToFields(agent.output_schema ?? {}))
    setSelectedKbIds(agent.memory_config.kb_ids ?? [])
  }, [agent])

  useEffect(() => {
    const providers = llmProvidersQuery.data ?? []
    if (draft.provider_id || providers.length === 0) return
    const fallbackProviderId =
      agent?.provider_id ??
      providers.find((provider) => provider.is_default)?.id ??
      (providers.length === 1 ? providers[0].id : "")
    if (!fallbackProviderId) return
    setDraft((current) => ({ ...current, provider_id: fallbackProviderId }))
  }, [agent?.provider_id, draft.provider_id, llmProvidersQuery.data])

  useEffect(() => {
    if (!triggersQuery.data) return
    setTriggerEdits(
      Object.fromEntries(
        toTriggerDrafts(triggersQuery.data).map((trigger) => [
          trigger.id ?? uuid(),
          trigger,
        ])
      )
    )
  }, [triggersQuery.data])

  const saveMutation = useMutation({
    mutationFn: () =>
      api.agents.update(agentId, {
        name: draft.name,
        instructions: draft.instructions,
        provider_id: resolvedProviderId || null,
        model: draft.model,
        temperature: Number(draft.temperature),
        max_iterations: Number(draft.max_iterations),
        action_behaviour: draft.action_behaviour as "always-ask" | "never-ask",
        output_mode: draft.output_mode as "text" | "json",
        params_schema: fieldsToSchema(paramFields),
        output_schema:
          draft.output_mode === "json" ? fieldsToSchema(outputFields) : null,
        memory_config: {
          ...(agent?.memory_config ?? {}),
          compaction_threshold: Number(draft.compaction_threshold),
          recent_window: Number(draft.recent_window),
          summary_model: draft.summary_model,
          kb_retrieval_enabled: draft.kb_retrieval_enabled,
          kb_ids: selectedKbIds,
        },
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["metis", "agent", agentId] }),
        queryClient.invalidateQueries({ queryKey: ["metis", "agents"] }),
      ])
    },
  })

  const publishMutation = useMutation({
    mutationFn: () =>
      agent?.published
        ? api.agents.unpublish(agentId)
        : api.agents.publish(agentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "agent", agentId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => api.agents.remove(agentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "agents"] })
      navigate("/agents")
    },
  })

  const exportMutation = useMutation({
    mutationFn: () => api.migration.exportAgent(agentId),
    onSuccess: (result) => {
      const payload = JSON.stringify(result, null, 2)
      const blob = new Blob([payload], { type: "application/json" })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `${agent?.name || "agent"}-export.json`
      link.click()
      window.URL.revokeObjectURL(url)
    },
  })

  const attachToolMutation = useMutation({
    mutationFn: (toolId: string) =>
      api.agents.tools.attach(agentId, {
        tool_id: toolId,
        auto_execute: false,
        execution_order: agentToolsQuery.data?.length ?? 0,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "agent-tools", agentId] })
    },
  })

  const updateAttachedToolMutation = useMutation({
    mutationFn: ({
      toolId,
      auto_execute,
      execution_order,
    }: {
      toolId: string
      auto_execute?: boolean
      execution_order?: number
    }) =>
      api.agents.tools.update(agentId, toolId, {
        auto_execute,
        execution_order,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "agent-tools", agentId] })
    },
  })

  const detachToolMutation = useMutation({
    mutationFn: (toolId: string) =>
      api.agents.tools.remove(agentId, toolId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "agent-tools", agentId] })
    },
  })

  const chatMutation = useMutation({
    mutationFn: () =>
      api.chat.complete({
        model: agentId,
        messages: [...transcript, { role: "user", content: testMessage }],
        conversation_id: conversationId || undefined,
      }),
    onSuccess: (result) => {
      const assistantMessage =
        result.choices[0]?.message?.content ?? "No response returned."
      setTranscript((current) => [
        ...current,
        { role: "user", content: testMessage },
        { role: "assistant", content: assistantMessage },
      ])
      setConversationId(result.conversation_id ?? conversationId)
      setTestMessage("")
    },
  })

  const createTriggerMutation = useMutation({
    mutationFn: () =>
      api.agents.triggers.create(agentId, {
        type: triggerDraft.type,
        name: triggerDraft.name || `New ${triggerDraft.type} trigger`,
        enabled: triggerDraft.enabled,
        config:
          triggerDraft.type === "schedule"
            ? { cron: triggerDraft.cron }
            : {},
        callback_url:
          triggerDraft.type === "webhook"
            ? triggerDraft.callback_url || undefined
            : undefined,
        message_template: triggerDraft.message_template || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "triggers", agentId] })
      setTriggerDraft({
        type: "schedule",
        name: "",
        cron: "*/15 * * * *",
        callback_url: "",
        message_template:
          "Check the latest project activity and report back with the next step.",
        enabled: true,
      })
    },
  })

  const updateTriggerMutation = useMutation({
    mutationFn: (current: TriggerDraft) =>
      api.agents.triggers.update(agentId, String(current.id), {
        name: current.name,
        enabled: current.enabled,
        config:
          current.type === "schedule" ? { cron: current.cron } : {},
        callback_url:
          current.type === "webhook"
            ? current.callback_url || undefined
            : undefined,
        message_template: current.message_template || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "triggers", agentId] })
    },
  })

  const deleteTriggerMutation = useMutation({
    mutationFn: (triggerId: string) =>
      api.agents.triggers.remove(agentId, triggerId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "triggers", agentId] })
    },
  })

  const attachedToolIds = new Set(
    (agentToolsQuery.data ?? []).map((entry) => entry.tool.id)
  )
  const availableTools = (toolsQuery.data ?? []).filter(
    (toolRow) => !attachedToolIds.has(toolRow.id)
  )
  const usage = usageQuery.data
  const llmProviders = llmProvidersQuery.data ?? []
  const resolvedProviderId =
    draft.provider_id ||
    agent?.provider_id ||
    llmProviders.find((provider) => provider.is_default)?.id ||
    (llmProviders.length === 1 ? llmProviders[0].id : "")
  const selectedProvider =
    llmProviders.find((provider) => provider.id === resolvedProviderId) ?? null
  const primaryModelChoices = useMemo(
    () => withCurrentModel(primaryModelOptions, draft.model),
    [draft.model]
  )
  const summaryModelChoices = useMemo(
    () =>
      withCurrentModel(
        summaryModelOptions,
        draft.summary_model,
        "Current memory summary model"
      ),
    [draft.summary_model]
  )
  const publicApiBaseUrl =
    import.meta.env.VITE_PUBLIC_API_BASE_URL?.trim() ?? ""
  const publishedBaseUrl = publicApiBaseUrl.replace(/\/$/, "")
  const nativeEndpoint = publishedBaseUrl
    ? `${publishedBaseUrl}/api/v1/agents/${agentId}/trigger`
    : ""
  const openAiEndpoint = publishedBaseUrl
    ? `${publishedBaseUrl}/api/v1/chat/completions`
    : ""
  const nativeExample = JSON.stringify(
    {
      message: {
        role: "user",
        content:
          "Summarize the latest customer issue and suggest the next best action.",
      },
      params: {},
    },
    null,
    2
  )
  const openAiExample = JSON.stringify(
    {
      model: agentId,
      messages: [
        {
          role: "user",
          content:
            "Summarize the latest customer issue and suggest the next best action.",
        },
      ],
    },
    null,
    2
  )

  const handleCopy = async (
    value: string,
    target: Exclude<CopyState, null>
  ) => {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopied(target)
    window.setTimeout(
      () => setCopied((current) => (current === target ? null : current)),
      1800
    )
  }

  if (!agent) {
    return (
      <div className="metis-panel p-6">
        <div className="text-sm text-muted-foreground">Loading agent…</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="metis-kicker">Agent Editor</div>
          <h1 className="metis-heading mt-1 text-2xl">{agent.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 rounded-md px-3">
            <Link to="/agents">Back</Link>
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            className="h-9 rounded-md bg-[#0066ff] px-3 text-white hover:bg-[#0066ff]/90"
          >
            <Save className="size-4 mr-1.5" />
            Save
          </Button>
          <Button
            onClick={() => publishMutation.mutate()}
            variant="outline"
            className={cn(
              "h-9 rounded-md px-3",
              agent.published
                ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            )}
          >
            <WandSparkles className="size-4 mr-1.5" />
            {agent.published ? "Unpublish" : "Publish"}
          </Button>
          <Button
            variant="outline"
            className="h-9 rounded-md px-3"
            onClick={() => exportMutation.mutate()}
          >
            Export
          </Button>
          <Button
            variant="ghost"
            className="h-9 rounded-md px-3 text-destructive hover:bg-destructive/5 hover:text-destructive"
            onClick={() => {
              if (window.confirm("Delete this agent permanently?")) {
                deleteMutation.mutate()
              }
            }}
          >
            <Trash2 className="size-4 mr-1.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* API access */}
      {agent.published ? (
        <details className="group metis-panel-soft overflow-hidden rounded-lg">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
            <div>
              <div className="text-sm font-medium">API access</div>
              <div className="text-xs text-muted-foreground">
                Call this published agent from your app.
              </div>
            </div>
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 border-t px-5 py-5">
            {publishedBaseUrl ? (
              <>
                <ApiEndpointCard
                  title="Native endpoint"
                  url={nativeEndpoint}
                  body={nativeExample}
                  copyUrlLabel={
                    copied === "native-url" ? "Copied" : "Copy URL"
                  }
                  copyBodyLabel={
                    copied === "native-example" ? "Copied" : "Copy example"
                  }
                  onCopyUrl={() => handleCopy(nativeEndpoint, "native-url")}
                  onCopyBody={() =>
                    handleCopy(nativeExample, "native-example")
                  }
                  bullets={[
                    "POST with Authorization: Bearer <project_id>:<api_key>",
                    "Use this route when you want Metis-native agent triggering",
                  ]}
                />
                <ApiEndpointCard
                  title="OpenAI-compatible endpoint"
                  url={openAiEndpoint}
                  body={openAiExample}
                  copyUrlLabel={
                    copied === "openai-url" ? "Copied" : "Copy URL"
                  }
                  copyBodyLabel={
                    copied === "openai-example" ? "Copied" : "Copy example"
                  }
                  onCopyUrl={() => handleCopy(openAiEndpoint, "openai-url")}
                  onCopyBody={() =>
                    handleCopy(openAiExample, "openai-example")
                  }
                  bullets={[
                    "POST with Authorization: Bearer <project_id>:<api_key>",
                    "Set model to this agent id when calling /chat/completions",
                  ]}
                />
              </>
            ) : (
              <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                Add <code>VITE_PUBLIC_API_BASE_URL</code> to the frontend env to
                show published endpoint URLs here.
              </div>
            )}
          </div>
        </details>
      ) : null}

      {/* Two-column layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        {/* Left: Tabs */}
        <Tabs defaultValue="configuration" className="flex flex-col gap-4">
          <TabsList className="h-auto w-fit rounded-md bg-muted p-1">
            <TabsTrigger
              value="configuration"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Configuration
            </TabsTrigger>
            <TabsTrigger
              value="tools"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Tools
            </TabsTrigger>
            <TabsTrigger
              value="triggers"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Triggers
            </TabsTrigger>
            <TabsTrigger
              value="usage"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Usage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="configuration" className="mt-0 flex flex-col gap-4">
            <div className="metis-panel-soft grid gap-4 p-5 md:grid-cols-2">
              <div className="grid gap-2">
                <div className="text-sm font-medium">Agent name</div>
                <Input
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Customer support copilot"
                  className="h-10 rounded-md"
                />
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">LLM provider</div>
                {llmProviders.length === 0 ? (
                  <div className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
                    No provider configured yet. Add one in project settings
                    before publishing this agent.
                  </div>
                ) : llmProviders.length === 1 ? (
                  <div className="rounded-md bg-muted px-4 py-3">
                    <div className="text-sm font-medium">
                      {llmProviders[0].name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {providerTypeLabel[llmProviders[0].provider_type]} provider
                      for this project
                    </div>
                  </div>
                ) : (
                  <Select
                    value={draft.provider_id}
                    onValueChange={(value) =>
                      setDraft((current) => ({
                        ...current,
                        provider_id: value,
                      }))
                    }
                  >
                    <SelectTrigger className="h-10 w-full rounded-md">
                      <SelectValue placeholder="Choose provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {llmProviders.map((provider) => (
                        <SelectItem key={provider.id} value={provider.id}>
                          {provider.name}{" "}
                          {provider.is_default ? "· Default" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {selectedProvider ? (
                  <div className="text-xs text-muted-foreground">
                    Requests run through {selectedProvider.name} via{" "}
                    {providerTypeLabel[selectedProvider.provider_type]}.
                  </div>
                ) : null}
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">Primary model</div>
                <Select
                  value={draft.model}
                  onValueChange={(value) =>
                    setDraft((current) => ({ ...current, model: value }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue placeholder="Choose model" />
                  </SelectTrigger>
                  <SelectContent>
                    {primaryModelChoices.map((model) => (
                      <SelectItem key={model.value} value={model.value}>
                        {model.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium">
                    Response temperature
                  </div>
                  <div className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">
                    {Number(draft.temperature).toFixed(1)}
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={draft.temperature}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      temperature: event.target.value,
                    }))
                  }
                  className="h-10 w-full accent-[#0066ff]"
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Precise</span>
                  <span>Creative</span>
                </div>
              </div>

              <div className="grid gap-2 md:col-span-2">
                <div className="text-sm font-medium">Instructions</div>
                <Textarea
                  value={draft.instructions}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      instructions: event.target.value,
                    }))
                  }
                  placeholder="Describe what the agent should do, when it should use tools, and how it should respond."
                  className="min-h-40 rounded-md"
                />
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">Maximum tool steps</div>
                <Input
                  value={draft.max_iterations}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      max_iterations: event.target.value,
                    }))
                  }
                  placeholder="10"
                  className="h-10 rounded-md"
                />
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">Tool approval</div>
                <Select
                  value={draft.action_behaviour}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      action_behaviour: value,
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="always-ask">
                      Ask before every tool call
                    </SelectItem>
                    <SelectItem value="never-ask">
                      Run tools automatically
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">Reply format</div>
                <Select
                  value={draft.output_mode}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      output_mode: value,
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">
                      Natural language reply
                    </SelectItem>
                    <SelectItem value="json">Structured output</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <FieldEditor
              title="Parameters accepted by this agent"
              fields={paramFields}
              onChange={setParamFields}
              addLabel="Add parameter"
            />

            {draft.output_mode === "json" ? (
              <FieldEditor
                title="Structured output fields"
                fields={outputFields}
                onChange={setOutputFields}
                addLabel="Add output field"
              />
            ) : null}

            <div className="metis-panel-soft grid gap-4 p-5 md:grid-cols-2">
              <div className="grid gap-1 md:col-span-2">
                <div className="text-sm font-medium">Agent memory</div>
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">
                  Compact older messages after
                </div>
                <Input
                  value={draft.compaction_threshold}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      compaction_threshold: event.target.value,
                    }))
                  }
                  placeholder="50"
                  className="h-10 rounded-md"
                />
              </div>

              <div className="grid gap-2">
                <div className="text-sm font-medium">
                  Keep this many recent messages verbatim
                </div>
                <Input
                  value={draft.recent_window}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      recent_window: event.target.value,
                    }))
                  }
                  placeholder="20"
                  className="h-10 rounded-md"
                />
              </div>

              <div className="grid gap-2 md:col-span-2">
                <div className="text-sm font-medium">Memory summary model</div>
                <Select
                  value={draft.summary_model}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      summary_model: value,
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue placeholder="Choose summary model" />
                  </SelectTrigger>
                  <SelectContent>
                    {summaryModelChoices.map((model) => (
                      <SelectItem key={model.value} value={model.value}>
                        {model.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <label className="flex items-center justify-between rounded-md bg-muted px-4 py-3 md:col-span-2">
                <div className="text-sm font-medium">
                  Use project knowledge in memory
                </div>
                <Switch
                  checked={draft.kb_retrieval_enabled}
                  onCheckedChange={(checked) =>
                    setDraft((current) => ({
                      ...current,
                      kb_retrieval_enabled: checked,
                    }))
                  }
                />
              </label>

              <div className="grid gap-3 md:col-span-2">
                <div className="text-sm font-medium">Attached knowledge bases</div>
                {(kbQuery.data ?? []).length > 0 ? (
                  (kbQuery.data ?? []).map((kb) => {
                    const isSelected = selectedKbIds.includes(kb.id)
                    return (
                      <div
                        key={kb.id}
                        className="flex items-center justify-between gap-3 rounded-md bg-muted px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-medium">{kb.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {kb.description || "No description yet."}
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant={isSelected ? "secondary" : "outline"}
                          size="sm"
                          className={cn(
                            "h-8 rounded-md text-xs",
                            isSelected
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : ""
                          )}
                          onClick={() =>
                            setSelectedKbIds((current) =>
                              isSelected
                                ? current.filter((id) => id !== kb.id)
                                : [...current, kb.id]
                            )
                          }
                        >
                          {isSelected ? (
                            <X className="size-3.5 mr-1" />
                          ) : (
                            <Plus className="size-3.5 mr-1" />
                          )}
                          {isSelected ? "Remove" : "Add"}
                        </Button>
                      </div>
                    )
                  })
                ) : (
                  <div className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
                    No knowledge bases available in this project yet.
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="tools" className="mt-0 flex flex-col gap-4">
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Cable className="size-4" />
                Attached tools
              </div>
              {(agentToolsQuery.data ?? []).map((entry, index) => (
                <div
                  key={entry.tool.id}
                  className="rounded-md border bg-background p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">
                        {entry.tool.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {entry.tool.description || "No description yet."}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 rounded-md text-xs text-destructive hover:bg-destructive/5"
                      onClick={() =>
                        detachToolMutation.mutate(entry.tool.id)
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Checkbox
                        checked={entry.auto_execute}
                        onCheckedChange={(checked) =>
                          updateAttachedToolMutation.mutate({
                            toolId: entry.tool.id,
                            auto_execute: Boolean(checked),
                          })
                        }
                      />
                      Auto execute
                    </label>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      Order
                      <Input
                        value={String(entry.execution_order)}
                        onChange={(event) =>
                          updateAttachedToolMutation.mutate({
                            toolId: entry.tool.id,
                            execution_order:
                              Number(event.target.value) || index,
                          })
                        }
                        className="h-8 w-20 rounded-md"
                      />
                    </label>
                  </div>
                </div>
              ))}
              {(agentToolsQuery.data ?? []).length === 0 && (
                <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
                  No tools attached yet.
                </div>
              )}
            </div>

            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Plus className="size-4" />
                Attach existing tool
              </div>
              {availableTools.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {availableTools.map((toolRow) => (
                    <button
                      key={toolRow.id}
                      type="button"
                      onClick={() => attachToolMutation.mutate(toolRow.id)}
                      className="rounded-md border bg-background p-4 text-left transition-all hover:border-[#0066ff]/30 hover:shadow-sm"
                    >
                      <div className="text-sm font-medium">{toolRow.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {toolRow.description || "No description yet."}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
                  No available tools to attach.
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="triggers" className="mt-0 flex flex-col gap-4">
            <div className="metis-panel-soft flex flex-col gap-4 p-5">
              <div className="text-sm font-medium">New trigger</div>
              <div className="text-xs text-muted-foreground">
                Add schedules or webhook entry points that can start this agent
                automatically.
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Select
                  value={triggerDraft.type}
                  onValueChange={(value) =>
                    setTriggerDraft((current) => ({
                      ...current,
                      type: value as TriggerDraft["type"],
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="schedule">Schedule</SelectItem>
                    <SelectItem value="webhook">Webhook</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={triggerDraft.name}
                  onChange={(event) =>
                    setTriggerDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Trigger name"
                  className="h-10 rounded-md"
                />
                {triggerDraft.type === "schedule" ? (
                  <Input
                    value={triggerDraft.cron}
                    onChange={(event) =>
                      setTriggerDraft((current) => ({
                        ...current,
                        cron: event.target.value,
                      }))
                    }
                    placeholder="Schedule pattern"
                    className="h-10 rounded-md md:col-span-2"
                  />
                ) : (
                  <Input
                    value={triggerDraft.callback_url}
                    onChange={(event) =>
                      setTriggerDraft((current) => ({
                        ...current,
                        callback_url: event.target.value,
                      }))
                    }
                    placeholder="Send results to this URL"
                    className="h-10 rounded-md md:col-span-2"
                  />
                )}
                <Textarea
                  value={triggerDraft.message_template}
                  onChange={(event) =>
                    setTriggerDraft((current) => ({
                      ...current,
                      message_template: event.target.value,
                    }))
                  }
                  placeholder="Describe what this trigger should ask the agent to do"
                  className="min-h-24 rounded-md md:col-span-2"
                />
              </div>
              <Button
                onClick={() => createTriggerMutation.mutate()}
                className="h-9 w-fit rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
              >
                <Plus className="size-4 mr-1.5" />
                Create trigger
              </Button>
            </div>

            {Object.values(triggerEdits).map((trigger) => (
              <div
                key={trigger.id}
                className="metis-panel-soft flex flex-col gap-3 p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <Input
                    value={trigger.name}
                    onChange={(event) =>
                      setTriggerEdits((current) => ({
                        ...current,
                        [String(trigger.id)]: {
                          ...trigger,
                          name: event.target.value,
                        },
                      }))
                    }
                    className="h-10 rounded-md"
                  />
                  <Switch
                    checked={trigger.enabled}
                    onCheckedChange={(checked) =>
                      setTriggerEdits((current) => ({
                        ...current,
                        [String(trigger.id)]: {
                          ...trigger,
                          enabled: checked,
                        },
                      }))
                    }
                  />
                </div>
                <div className="text-xs text-muted-foreground capitalize">
                  {trigger.type}
                </div>
                {trigger.type === "schedule" ? (
                  <Input
                    value={trigger.cron}
                    onChange={(event) =>
                      setTriggerEdits((current) => ({
                        ...current,
                        [String(trigger.id)]: {
                          ...trigger,
                          cron: event.target.value,
                        },
                      }))
                    }
                    className="h-10 rounded-md"
                  />
                ) : (
                  <Input
                    value={trigger.callback_url}
                    onChange={(event) =>
                      setTriggerEdits((current) => ({
                        ...current,
                        [String(trigger.id)]: {
                          ...trigger,
                          callback_url: event.target.value,
                        },
                      }))
                    }
                    className="h-10 rounded-md"
                  />
                )}
                <Textarea
                  value={trigger.message_template}
                  onChange={(event) =>
                    setTriggerEdits((current) => ({
                      ...current,
                      [String(trigger.id)]: {
                        ...trigger,
                        message_template: event.target.value,
                      },
                    }))
                  }
                  className="min-h-24 rounded-md"
                />
                {trigger.webhook_token ? (
                  <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                    Incoming webhook path: /api/v1/webhooks/
                    {trigger.webhook_token}
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-md"
                    onClick={() => updateTriggerMutation.mutate(trigger)}
                  >
                    Save trigger
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-md text-destructive hover:bg-destructive/5"
                    onClick={() =>
                      deleteTriggerMutation.mutate(String(trigger.id))
                    }
                  >
                    <Trash2 className="size-3.5 mr-1" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="usage" className="mt-0 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <MetricCard
                label="Total runs"
                value={formatCompactNumber(usage?.total_runs)}
              />
              <MetricCard
                label="Completed"
                value={formatCompactNumber(usage?.completed_runs)}
              />
              <MetricCard
                label="Failed"
                value={formatCompactNumber(usage?.failed_runs)}
              />
              <MetricCard
                label="Spend"
                value={formatCurrency(usage?.total_cost_usd)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <MetricCard
                label="Input tokens"
                value={formatCompactNumber(usage?.total_input_tokens)}
              />
              <MetricCard
                label="Output tokens"
                value={formatCompactNumber(usage?.total_output_tokens)}
              />
              <MetricCard
                label="Cached input"
                value={formatCompactNumber(usage?.total_cached_input_tokens)}
              />
            </div>
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <div className="text-sm font-medium">Daily breakdown</div>
              {(usage?.by_day ?? []).length > 0 ? (
                usage?.by_day?.map((entry) => (
                  <div
                    key={entry.day}
                    className="flex items-center justify-between gap-3 rounded-md border bg-background px-4 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium">{entry.day}</div>
                      <div className="text-xs text-muted-foreground">
                        {entry.runs} runs ·{" "}
                        {formatCompactNumber(entry.input_tokens)} input ·{" "}
                        {formatCompactNumber(entry.output_tokens)} output
                      </div>
                    </div>
                    <div className="text-sm font-medium">
                      {formatCurrency(entry.cost_usd)}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
                  Usage detail will appear after this agent has completed runs.
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Right: Live chat */}
        <div className="flex flex-col gap-4">
          <div className="metis-panel flex flex-col gap-4 p-5 xl:sticky xl:top-24">
            <div>
              <div className="metis-kicker">Chat test</div>
              <h2 className="metis-heading mt-1 text-lg">Live chat</h2>
            </div>

            <div className="flex items-center gap-3 rounded-md bg-muted p-3">
              <div className="flex size-9 items-center justify-center rounded-md border bg-background">
                <Bot className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">
                  {agent.name}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {
                    (
                      primaryModelChoices.find(
                        (model) => model.value === draft.model
                      ) ?? { label: draft.model }
                    ).label
                  }
                  {selectedProvider ? ` · ${selectedProvider.name}` : ""}
                </div>
              </div>
              <Badge
                variant="secondary"
                className={cn(
                  "ml-auto shrink-0 rounded-sm border-0 px-2 py-0.5 text-[10px] font-medium",
                  agent.published
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                )}
              >
                {agent.published ? "Published" : "Draft"}
              </Badge>
            </div>

            <div className="flex flex-col gap-3 rounded-md border bg-background p-3">
              <div className="text-xs font-medium">Conversation</div>
              <div className="grid max-h-80 gap-2 overflow-y-auto">
                {transcript.length > 0 ? (
                  transcript.map((message, index) => (
                    <div
                      key={`${message.role}-${index}`}
                      className={cn(
                        "rounded-md p-3 text-xs leading-relaxed",
                        message.role === "assistant"
                          ? "bg-muted"
                          : "bg-[#0066ff]/5"
                      )}
                    >
                      <div className="metis-kicker mb-1">
                        {message.role}
                      </div>
                      <div className="whitespace-pre-wrap text-muted-foreground">
                        {message.content}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md bg-muted py-6 text-center text-xs text-muted-foreground">
                    No messages yet.
                  </div>
                )}
              </div>
              <div className="rounded-md border bg-background p-2">
                <Textarea
                  value={testMessage}
                  onChange={(event) => setTestMessage(event.target.value)}
                  placeholder="Send a test prompt..."
                  className="min-h-20 resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  {conversationId ? (
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="h-8 rounded-md text-xs"
                    >
                      <Link
                        to={`/conversations/${encodeURIComponent(conversationId)}`}
                      >
                        Open conversation
                      </Link>
                    </Button>
                  ) : (
                    <div />
                  )}
                  <Button
                    onClick={() => chatMutation.mutate()}
                    size="sm"
                    className="h-8 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                    disabled={
                      !testMessage.trim() || chatMutation.isPending
                    }
                  >
                    <Send className="size-3.5 mr-1" />
                    {chatMutation.isPending ? "Sending..." : "Send"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="text-xs text-muted-foreground">
              Updated {formatDateTime(agent.updated_at)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ApiEndpointCard({
  title,
  url,
  body,
  bullets,
  onCopyUrl,
  onCopyBody,
  copyUrlLabel,
  copyBodyLabel,
}: {
  title: string
  url: string
  body: string
  bullets: string[]
  onCopyUrl: () => void
  onCopyBody: () => void
  copyUrlLabel: string
  copyBodyLabel: string
}) {
  return (
    <div className="grid gap-3 rounded-md border bg-background p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium">{title}</div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-md text-xs"
          onClick={onCopyUrl}
        >
          <Copy className="size-3.5 mr-1" />
          {copyUrlLabel}
        </Button>
      </div>
      <div className="rounded-md bg-muted px-3 py-2 font-mono text-[11px] text-muted-foreground">
        {url}
      </div>
      <div className="grid gap-1 text-xs text-muted-foreground">
        {bullets.map((bullet) => (
          <div key={bullet}>{bullet}</div>
        ))}
      </div>
      <Textarea
        value={body}
        readOnly
        className="min-h-32 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
      />
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-md text-xs"
          onClick={onCopyBody}
        >
          <Copy className="size-3.5 mr-1" />
          {copyBodyLabel}
        </Button>
      </div>
    </div>
  )
}

function FieldEditor({
  title,
  fields,
  onChange,
  addLabel,
}: {
  title: string
  fields: SimpleField[]
  onChange: (next: SimpleField[]) => void
  addLabel: string
}) {
  return (
    <div className="metis-panel-soft flex flex-col gap-3 p-5">
      <div className="text-sm font-medium">{title}</div>
      {fields.map((field) => (
        <div
          key={field.id}
          className="grid grid-cols-1 gap-2 rounded-md border bg-background p-3 md:grid-cols-[1fr_auto_auto_auto]"
        >
          <Input
            value={field.name}
            onChange={(event) =>
              onChange(
                fields.map((item) =>
                  item.id === field.id
                    ? { ...item, name: event.target.value }
                    : item
                )
              )
            }
            placeholder="Field name"
            className="h-9 rounded-md"
          />
          <Select
            value={field.type}
            onValueChange={(value) =>
              onChange(
                fields.map((item) =>
                  item.id === field.id
                    ? { ...item, type: value as SimpleField["type"] }
                    : item
                )
              )
            }
          >
            <SelectTrigger className="h-9 w-full rounded-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="string">Text</SelectItem>
              <SelectItem value="number">Number</SelectItem>
              <SelectItem value="boolean">True / false</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-md text-xs"
            onClick={() =>
              onChange(
                fields.map((item) =>
                  item.id === field.id
                    ? { ...item, required: !item.required }
                    : item
                )
              )
            }
          >
            {field.required ? "Required" : "Optional"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-9 rounded-md text-destructive hover:bg-destructive/5"
            onClick={() =>
              onChange(fields.filter((item) => item.id !== field.id))
            }
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="h-9 w-fit rounded-md"
        onClick={() =>
          onChange([
            ...fields,
            { id: uuid(), name: "", type: "string", required: false },
          ])
        }
      >
        <Plus className="size-3.5 mr-1" />
        {addLabel}
      </Button>
    </div>
  )
}

function MetricCard({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="metis-panel-soft p-4">
      <div className="metis-kicker">{label}</div>
      <div className="mt-1 text-xl font-semibold tracking-tight">{value}</div>
    </div>
  )
}
