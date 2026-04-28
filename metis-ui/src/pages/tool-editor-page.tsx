import { useEffect, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link, useParams } from "react-router-dom"
import type { Edge, Node } from "@xyflow/react"
import {
  Cable,
  Play,
  Plus,
  Save,
  Trash2,
  Wrench,
} from "lucide-react"

import { ToolCanvas } from "@/components/tool-canvas"
import { Button } from "@/components/ui/button"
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
  useKnowledgeBasesQuery,
  useMetisApi,
  useSecretsQuery,
  useToolQuery,
  useToolRunsQuery,
} from "@/lib/api"
import {
  formatDateTime,
  parseJsonObject,
  parseLineList,
  prettifyJson,
  summarizeValue,
} from "@/lib/presenters"
import { cn } from "@/lib/utils"

const stepTypes = [
  "LLM_STEP",
  "API_STEP",
  "CODE_STEP",
  "KB_STEP",
  "MCP_STEP",
  "TRANSFORM_STEP",
  "LOOP_STEP",
  "CONDITION_STEP",
] as const
const fieldTypes = ["string", "number", "boolean"] as const

type SimpleField = {
  id: string
  name: string
  type: (typeof fieldTypes)[number]
  required: boolean
}

type StepDraft = {
  id: string
  name: string
  type: (typeof stepTypes)[number]
  configNote: string
}

type RunInputDraft = Record<string, string>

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

function stepsToCanvas(steps: StepDraft[]): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = steps.map((step, index) => ({
    id: step.id,
    type: "metis",
    position: { x: 120 + index * 220, y: index % 2 === 0 ? 140 : 240 },
    data: {
      title: step.name || `Step ${index + 1}`,
      subtitle: step.type.replaceAll("_", " "),
      tone:
        index % 4 === 0
          ? "#e5e5e5"
          : index % 4 === 1
            ? "#d4d4d4"
            : index % 4 === 2
              ? "#c4c4c4"
              : "#b4b4b4",
    },
  }))

  const edges: Edge[] = steps.slice(1).map((step, index) => ({
    id: `e-${steps[index].id}-${step.id}`,
    source: steps[index].id,
    target: step.id,
  }))

  return { nodes, edges }
}

function safeJson(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function stringifyValue(value: unknown) {
  if (value === undefined || value === null) return ""
  if (typeof value === "string") return value
  return prettifyJson(value)
}

function parseFlexibleValue(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return ""
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return trimmed
  }
}

function buildRunInput(fields: SimpleField[], values: RunInputDraft) {
  return Object.fromEntries(
    fields
      .filter((field) => field.name.trim())
      .map((field) => {
        const raw = values[field.id] ?? ""
        if (field.type === "number") return [field.name.trim(), raw === "" ? 0 : Number(raw)]
        if (field.type === "boolean") return [field.name.trim(), raw === "true"]
        return [field.name.trim(), raw]
      }),
  )
}

function defaultRunInput(fields: SimpleField[]) {
  return Object.fromEntries(
    fields.map((field) => [
      field.id,
      field.type === "boolean" ? "false" : "",
    ]),
  )
}

export function ToolEditorPage() {
  const { toolId = "" } = useParams()
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const toolQuery = useToolQuery(toolId)
  const kbQuery = useKnowledgeBasesQuery()
  const secretsQuery = useSecretsQuery()
  const toolRunsQuery = useToolRunsQuery({ toolId, limit: 5 })
  const tool = toolQuery.data

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [inputFields, setInputFields] = useState<SimpleField[]>([])
  const [outputFields, setOutputFields] = useState<SimpleField[]>([])
  const [steps, setSteps] = useState<StepDraft[]>([])
  const [selectedStepId, setSelectedStepId] = useState("")
  const [testInputs, setTestInputs] = useState<RunInputDraft>({})
  const [showAdvancedConfig, setShowAdvancedConfig] = useState(false)
  const [runOutput, setRunOutput] = useState("")

  useEffect(() => {
    if (!tool) return

    const nextInputFields = schemaToFields(tool.input_schema)
    const nextOutputFields = schemaToFields(tool.output_schema)
    const nextSteps: StepDraft[] =
      tool.steps.length > 0
        ? tool.steps.map((step) => ({
            id: uuid(),
            name: step.name,
            type: step.type,
            configNote: prettifyJson(step.config ?? {}),
          }))
        : [
            {
              id: uuid(),
              name: "prepare_output",
              type: "TRANSFORM_STEP",
              configNote: prettifyJson({ output: { result: "{{params.query}}" } }),
            },
          ]

    setName(tool.name)
    setDescription(tool.description || "")
    setInputFields(nextInputFields)
    setOutputFields(nextOutputFields)
    setSteps(nextSteps)
    setSelectedStepId(nextSteps[0]?.id ?? "")
    setTestInputs(defaultRunInput(nextInputFields))
  }, [tool])

  const selectedStep = steps.find((step) => step.id === selectedStepId) ?? null
  const selectedStepConfig = selectedStep ? safeJson(selectedStep.configNote) : {}
  const canvas = useMemo(() => stepsToCanvas(steps), [steps])

  const saveMutation = useMutation({
    mutationFn: () =>
      api.tools.update(toolId, {
        name,
        description,
        input_schema: fieldsToSchema(inputFields),
        output_schema: fieldsToSchema(outputFields),
        steps: steps.map((step) => ({
          name: step.name,
          type: step.type,
          config: safeJson(step.configNote),
        })),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["metis", "tool", toolId] }),
        queryClient.invalidateQueries({ queryKey: ["metis", "tools"] }),
      ])
    },
  })

  const runMutation = useMutation({
    mutationFn: () =>
      api.tools.run(toolId, { input: buildRunInput(inputFields, testInputs) }),
    onSuccess: (result) => {
      setRunOutput(prettifyJson(result))
      void queryClient.invalidateQueries({ queryKey: ["metis", "tool-runs"] })
    },
    onError: (error: Error) => setRunOutput(error.message),
  })

  const persistentRunMutation = useMutation({
    mutationFn: () =>
      api.toolRuns.create(toolId, {
        params: buildRunInput(inputFields, testInputs),
        triggered_by: "ui",
      }),
    onSuccess: async (result) => {
      setRunOutput(prettifyJson(result))
      await queryClient.invalidateQueries({ queryKey: ["metis", "tool-runs"] })
    },
    onError: (error: Error) => setRunOutput(error.message),
  })

  if (!tool) {
    return (
      <div className="metis-panel p-6">
        <div className="text-sm text-muted-foreground">Loading tool…</div>
      </div>
    )
  }

  const updateSelectedStep = (updater: (step: StepDraft) => StepDraft) => {
    if (!selectedStep) return
    setSteps((current) =>
      current.map((step) => (step.id === selectedStep.id ? updater(step) : step))
    )
  }

  const updateSelectedStepConfig = (nextConfig: Record<string, unknown>) => {
    updateSelectedStep((step) => ({
      ...step,
      configNote: prettifyJson(nextConfig),
    }))
  }

  const transformEntries = Object.entries(
    (selectedStepConfig.output as Record<string, unknown> | undefined) ?? {}
  )
  const secretOptions = secretsQuery.data?.map((secret) => secret.name) ?? []
  const recentRuns = toolRunsQuery.data ?? []

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="metis-kicker">Tool Editor</div>
          <h1 className="metis-heading mt-1 text-2xl">{tool.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 rounded-md px-3">
            <Link to="/tools">Back</Link>
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            className="h-9 rounded-md bg-[#0066ff] px-3 text-white hover:bg-[#0066ff]/90"
          >
            <Save className="size-4 mr-1.5" />
            Save
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        {/* Left: Tabs */}
        <Tabs defaultValue="builder" className="flex flex-col gap-4">
          <TabsList className="h-auto w-fit rounded-md bg-muted p-1">
            <TabsTrigger
              value="builder"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Builder
            </TabsTrigger>
            <TabsTrigger
              value="interface"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Interface
            </TabsTrigger>
            <TabsTrigger
              value="test"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Test
            </TabsTrigger>
          </TabsList>

          <TabsContent value="builder" className="mt-0 flex flex-col gap-4">
            <div className="metis-panel-soft grid gap-4 p-5 md:grid-cols-2">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tool name"
                className="h-10 rounded-md"
              />
              <div className="rounded-md bg-muted px-4 py-3 text-xs text-muted-foreground">
                Build each step with guided fields first, then open advanced
                settings only when the workflow needs deeper logic.
              </div>
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What should this tool do?"
                className="min-h-24 rounded-md md:col-span-2"
              />
            </div>

            <div className="metis-panel-soft flex items-center justify-between gap-3 p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Cable className="size-4" />
                Step graph
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-md"
                onClick={() =>
                  setSteps((current) => [
                    ...current,
                    {
                      id: uuid(),
                      name: `step_${current.length + 1}`,
                      type: "TRANSFORM_STEP",
                      configNote: prettifyJson({ output: { result: "" } }),
                    },
                  ])
                }
              >
                <Plus className="size-3.5 mr-1" />
                Add step
              </Button>
            </div>

            <ToolCanvas
              nodes={canvas.nodes}
              edges={canvas.edges}
              onNodeSelect={setSelectedStepId}
            />

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setSelectedStepId(step.id)}
                  className={cn(
                    "rounded-md border bg-background p-4 text-left transition-all",
                    selectedStepId === step.id
                      ? "border-[#0066ff]/30 shadow-sm"
                      : "hover:bg-muted"
                  )}
                >
                  <div className="text-sm font-medium">{step.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {step.type.replaceAll("_", " ")}
                  </div>
                </button>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="interface" className="mt-0 flex flex-col gap-4">
            <FieldEditor
              title="Input fields"
              fields={inputFields}
              onChange={setInputFields}
              addLabel="Add input field"
            />
            <FieldEditor
              title="Output fields"
              fields={outputFields}
              onChange={setOutputFields}
              addLabel="Add output field"
            />
          </TabsContent>

          <TabsContent value="test" className="mt-0 flex flex-col gap-4">
            <div className="metis-panel-soft flex flex-col gap-4 p-5">
              <div>
                <div className="text-sm font-medium">Test input</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  The form below follows your input fields, so teammates can
                  test the tool without editing raw configuration.
                </div>
              </div>

              {inputFields.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {inputFields.map((field) => (
                    <div
                      key={field.id}
                      className="rounded-md border bg-background p-4"
                    >
                      <div className="mb-2 text-sm font-medium">
                        {field.name || "Untitled field"}
                      </div>
                      {field.type === "boolean" ? (
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            Value
                          </span>
                          <Switch
                            checked={testInputs[field.id] === "true"}
                            onCheckedChange={(checked) =>
                              setTestInputs((current) => ({
                                ...current,
                                [field.id]: checked ? "true" : "false",
                              }))
                            }
                          />
                        </div>
                      ) : (
                        <Input
                          type={
                            field.type === "number" ? "number" : "text"
                          }
                          value={testInputs[field.id] ?? ""}
                          onChange={(event) =>
                            setTestInputs((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
                          className="h-10 rounded-md"
                        />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                  This tool has no declared input fields yet. Add them in the
                  Interface tab first.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => runMutation.mutate()}
                  className="h-9 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                >
                  <Play className="size-3.5 mr-1" />
                  Run tool
                </Button>
                <Button
                  onClick={() => persistentRunMutation.mutate()}
                  variant="outline"
                  className="h-9 rounded-md"
                >
                  <Wrench className="size-3.5 mr-1" />
                  Save persistent run
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="metis-panel-soft p-5">
                <div className="metis-kicker">Latest result</div>
                <pre className="mt-3 overflow-auto rounded-md bg-muted p-4 text-[11px] leading-relaxed text-muted-foreground">
                  {runOutput || "Your latest test result will appear here."}
                </pre>
              </div>
              <div className="metis-panel-soft flex flex-col gap-3 p-5">
                <div className="metis-kicker">Recent persistent runs</div>
                {recentRuns.length > 0 ? (
                  recentRuns.map((run) => (
                    <div
                      key={run.id}
                      className="rounded-md border bg-background p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-medium">{run.status}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatDateTime(run.started_at)}
                        </div>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {summarizeValue(run.output || run.error || run.input)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                    No persistent tool runs yet.
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Right: Selected step */}
        <div className="flex flex-col gap-4">
          <div className="metis-panel flex flex-col gap-4 p-5 xl:sticky xl:top-24">
            <div>
              <div className="metis-kicker">Selected step</div>
              <h2 className="metis-heading mt-1 text-lg">
                {selectedStep?.name || "Choose a step"}
              </h2>
            </div>

            {selectedStep ? (
              <>
                <Input
                  value={selectedStep.name}
                  onChange={(event) =>
                    updateSelectedStep((step) => ({
                      ...step,
                      name: event.target.value,
                    }))
                  }
                  className="h-10 rounded-md"
                />

                <Select
                  value={selectedStep.type}
                  onValueChange={(value) =>
                    updateSelectedStep((step) => ({
                      ...step,
                      type: value as StepDraft["type"],
                      configNote: prettifyJson(
                        defaultConfigForType(value as StepDraft["type"])
                      ),
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {stepTypes.map((stepType) => (
                      <SelectItem key={stepType} value={stepType}>
                        {stepType}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <label className="flex items-center justify-between rounded-md bg-muted px-4 py-3">
                  <span className="text-sm text-muted-foreground">
                    Advanced step configuration
                  </span>
                  <Switch
                    checked={showAdvancedConfig}
                    onCheckedChange={setShowAdvancedConfig}
                  />
                </label>

                {!showAdvancedConfig ? (
                  <StepConfigEditor
                    config={selectedStepConfig}
                    stepType={selectedStep.type}
                    kbOptions={
                      kbQuery.data?.map((kb) => ({
                        id: kb.id,
                        name: kb.name,
                      })) ?? []
                    }
                    secretOptions={secretOptions}
                    onChange={updateSelectedStepConfig}
                  />
                ) : (
                  <Textarea
                    value={selectedStep.configNote}
                    onChange={(event) =>
                      updateSelectedStep((step) => ({
                        ...step,
                        configNote: event.target.value,
                      }))
                    }
                    className="min-h-56 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
                  />
                )}

                {selectedStep.type === "TRANSFORM_STEP" &&
                !showAdvancedConfig &&
                transformEntries.length === 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-md"
                    onClick={() =>
                      updateSelectedStepConfig({
                        ...selectedStepConfig,
                        output: { result: "" },
                      })
                    }
                  >
                    <Plus className="size-3.5 mr-1" />
                    Add output mapping
                  </Button>
                ) : null}

                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-md text-destructive hover:bg-destructive/5"
                  onClick={() => {
                    setSteps((current) =>
                      current.filter((step) => step.id !== selectedStep.id)
                    )
                    setSelectedStepId("")
                  }}
                >
                  <Trash2 className="size-3.5 mr-1" />
                  Remove step
                </Button>
              </>
            ) : (
              <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
                Select a step from the graph or list to edit it.
              </div>
            )}
          </div>
        </div>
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

function StepConfigEditor({
  config,
  stepType,
  kbOptions,
  secretOptions,
  onChange,
}: {
  config: Record<string, unknown>
  stepType: StepDraft["type"]
  kbOptions: Array<{ id: string; name: string }>
  secretOptions: string[]
  onChange: (next: Record<string, unknown>) => void
}) {
  if (stepType === "LLM_STEP") {
    return (
      <>
        <Input
          value={String(config.model ?? "")}
          onChange={(event) =>
            onChange({ ...config, model: event.target.value })
          }
          placeholder="Use a specific model for this step (optional)"
          className="h-10 rounded-md"
        />
        <Textarea
          value={String(config.system_prompt ?? "")}
          onChange={(event) =>
            onChange({ ...config, system_prompt: event.target.value })
          }
          placeholder="Instructions for the model"
          className="min-h-24 rounded-md"
        />
        <Textarea
          value={String(config.prompt ?? "")}
          onChange={(event) =>
            onChange({ ...config, prompt: event.target.value })
          }
          placeholder="What this step should ask for"
          className="min-h-24 rounded-md"
        />
        <Input
          value={String(config.temperature ?? "")}
          onChange={(event) =>
            onChange({
              ...config,
              temperature: Number(event.target.value) || 0,
            })
          }
          placeholder="Creativity level"
          className="h-10 rounded-md"
        />
      </>
    )
  }

  if (stepType === "API_STEP") {
    return (
      <>
        <Input
          value={String(config.url ?? "")}
          onChange={(event) =>
            onChange({ ...config, url: event.target.value })
          }
          placeholder="API endpoint URL"
          className="h-10 rounded-md"
        />
        <Select
          value={String(config.method ?? "GET")}
          onValueChange={(value) => onChange({ ...config, method: value })}
        >
          <SelectTrigger className="h-10 w-full rounded-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => (
              <SelectItem key={method} value={method}>
                {method}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Textarea
          value={stringifyValue(config.headers)}
          onChange={(event) =>
            onChange({
              ...config,
              headers: parseJsonObject(event.target.value),
            })
          }
          placeholder="Request headers (advanced)"
          className="min-h-20 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
        />
        <Textarea
          value={stringifyValue(config.body)}
          onChange={(event) =>
            onChange({
              ...config,
              body: parseFlexibleValue(event.target.value),
            })
          }
          placeholder="Request body"
          className="min-h-20 resize-none rounded-md"
        />
      </>
    )
  }

  if (stepType === "CODE_STEP") {
    const selectedSecrets = Array.isArray(config.secrets)
      ? (config.secrets as string[])
      : []
    return (
      <>
        <Select
          value={String(config.language ?? "js")}
          onValueChange={(value) =>
            onChange({ ...config, language: value })
          }
        >
          <SelectTrigger className="h-10 w-full rounded-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="js">JavaScript</SelectItem>
            <SelectItem value="python">Python</SelectItem>
          </SelectContent>
        </Select>
        <Textarea
          value={String(config.code ?? "")}
          onChange={(event) =>
            onChange({ ...config, code: event.target.value })
          }
          placeholder="Write the code for this step"
          className="min-h-48 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
        />
        <Textarea
          value={selectedSecrets.join("\n")}
          onChange={(event) =>
            onChange({
              ...config,
              secrets: parseLineList(event.target.value),
            })
          }
          placeholder={`One secret name per line${secretOptions.length > 0 ? `\nSuggested: ${secretOptions.join(", ")}` : ""}`}
          className="min-h-20 resize-none rounded-md"
        />
      </>
    )
  }

  if (stepType === "KB_STEP") {
    return (
      <>
        <Select
          value={String(config.kb_id ?? "")}
          onValueChange={(value) =>
            onChange({ ...config, kb_id: value })
          }
        >
          <SelectTrigger className="h-10 w-full rounded-md">
            <SelectValue placeholder="Choose a knowledge base" />
          </SelectTrigger>
          <SelectContent>
            {kbOptions.map((kb) => (
              <SelectItem key={kb.id} value={kb.id}>
                {kb.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={String(config.query ?? "")}
          onChange={(event) =>
            onChange({ ...config, query: event.target.value })
          }
          placeholder="What should this lookup search for?"
          className="h-10 rounded-md"
        />
        <Input
          value={String(config.top_k ?? "5")}
          onChange={(event) =>
            onChange({
              ...config,
              top_k: Number(event.target.value) || 5,
            })
          }
          placeholder="How many results to return"
          className="h-10 rounded-md"
        />
      </>
    )
  }

  if (stepType === "MCP_STEP") {
    return (
      <>
        <Input
          value={String(config.server_url ?? "")}
          onChange={(event) =>
            onChange({ ...config, server_url: event.target.value })
          }
          placeholder="MCP connection URL"
          className="h-10 rounded-md"
        />
        <Input
          value={String(config.tool_name ?? "")}
          onChange={(event) =>
            onChange({ ...config, tool_name: event.target.value })
          }
          placeholder="Tool name on that server"
          className="h-10 rounded-md"
        />
        <Input
          value={String(config.auth ?? "")}
          onChange={(event) =>
            onChange({ ...config, auth: event.target.value })
          }
          placeholder="Access token (optional)"
          className="h-10 rounded-md"
        />
        <Textarea
          value={stringifyValue(config.params)}
          onChange={(event) =>
            onChange({
              ...config,
              params: parseJsonObject(event.target.value),
            })
          }
          placeholder="Tool parameters (advanced)"
          className="min-h-20 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
        />
      </>
    )
  }

  if (stepType === "TRANSFORM_STEP") {
    const entries = Object.entries(
      (config.output as Record<string, unknown> | undefined) ?? {}
    )
    return (
      <>
        {entries.map(([key, value]) => (
          <div key={key} className="grid gap-2 rounded-md border bg-background p-4">
            <Input
              value={key}
              onChange={(event) => {
                const next = {
                  ...((config.output as Record<string, unknown> | undefined) ??
                    {}),
                }
                delete next[key]
                next[event.target.value] = value
                onChange({ ...config, output: next })
              }}
              className="h-10 rounded-md"
            />
            <Textarea
              value={String(value ?? "")}
              onChange={(event) =>
                onChange({
                  ...config,
                  output: {
                    ...((config.output as Record<string, unknown> | undefined) ??
                      {}),
                    [key]: event.target.value,
                  },
                })
              }
              placeholder="Value or template"
              className="min-h-20 resize-none rounded-md"
            />
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-md text-destructive hover:bg-destructive/5"
              onClick={() => {
                const next = {
                  ...((config.output as Record<string, unknown> | undefined) ??
                    {}),
                }
                delete next[key]
                onChange({ ...config, output: next })
              }}
            >
              <Trash2 className="size-3.5 mr-1" />
              Remove mapping
            </Button>
          </div>
        ))}
      </>
    )
  }

  if (stepType === "LOOP_STEP") {
    return (
      <>
        <Input
          value={String(config.array ?? "")}
          onChange={(event) =>
            onChange({ ...config, array: event.target.value })
          }
          placeholder="List to loop over"
          className="h-10 rounded-md"
        />
        <div className="rounded-md bg-muted p-4 text-xs text-muted-foreground">
          Loop contents live inside this step. Open advanced mode only when you
          need to edit those nested steps directly.
        </div>
      </>
    )
  }

  return (
    <>
      <Select
        value={String(config.mode ?? "simple")}
        onValueChange={(value) => onChange({ ...config, mode: value })}
      >
        <SelectTrigger className="h-10 w-full rounded-md">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="simple">Simple condition</SelectItem>
          <SelectItem value="advanced">Custom logic condition</SelectItem>
        </SelectContent>
      </Select>
      {String(config.mode ?? "simple") === "advanced" ? (
        <Textarea
          value={String(config.js_expression ?? "")}
          onChange={(event) =>
            onChange({ ...config, js_expression: event.target.value })
          }
          placeholder="Condition logic"
          className="min-h-20 resize-none rounded-md border-0 bg-muted font-mono text-[11px] shadow-none"
        />
      ) : (
        <Input
          value={String(config.expression ?? "")}
          onChange={(event) =>
            onChange({ ...config, expression: event.target.value })
          }
          placeholder="Simple rule for continuing down a branch"
          className="h-10 rounded-md"
        />
      )}
      <div className="rounded-md bg-muted p-4 text-xs text-muted-foreground">
        Each branch can hold its own nested steps. Open advanced mode when you
        need to edit those branch flows directly.
      </div>
    </>
  )
}

function defaultConfigForType(type: StepDraft["type"]) {
  switch (type) {
    case "LLM_STEP":
      return { model: "", system_prompt: "", prompt: "", temperature: 0.2 }
    case "API_STEP":
      return { url: "", method: "GET", headers: {}, body: "" }
    case "CODE_STEP":
      return { language: "js", code: "", secrets: [] }
    case "KB_STEP":
      return { kb_id: "", query: "", top_k: 5 }
    case "MCP_STEP":
      return { server_url: "", auth: "", tool_name: "", params: {} }
    case "TRANSFORM_STEP":
      return { output: { result: "" } }
    case "LOOP_STEP":
      return { array: "", steps: [] }
    case "CONDITION_STEP":
      return { mode: "simple", expression: "", true_steps: [], false_steps: [] }
  }
}
