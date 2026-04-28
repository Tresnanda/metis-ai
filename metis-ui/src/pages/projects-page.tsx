import { useEffect, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Copy,
  KeySquare,
  Link2,
  ServerCog,
  Star,
  Trash2,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  useLlmProvidersQuery,
  useMcpConnectionsQuery,
  useMetisApi,
  useSecretsQuery,
} from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"
import { cn } from "@/lib/utils"

type ProviderDraft = {
  id?: string
  name: string
  provider_type: "openrouter" | "gemini" | "openai"
  api_key_secret_name: string
  base_url: string
  is_default?: boolean
}

const emptyProvider: ProviderDraft = {
  name: "",
  provider_type: "openrouter",
  api_key_secret_name: "",
  base_url: "",
}

export function ProjectsPage() {
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const { session } = useMetisSession()
  const secretsQuery = useSecretsQuery()
  const mcpQuery = useMcpConnectionsQuery()
  const providersQuery = useLlmProvidersQuery()
  const [message, setMessage] = useState("")
  const [secretDraft, setSecretDraft] = useState({ name: "", value: "" })
  const [mcpName, setMcpName] = useState("")
  const [providerDraft, setProviderDraft] = useState<ProviderDraft>(emptyProvider)
  const [newApiKey, setNewApiKey] = useState("")
  const [revealedMcpKey, setRevealedMcpKey] = useState("")

  useEffect(() => {
    if (!providerDraft.id) return
    const current = providersQuery.data?.find(
      (provider) => provider.id === providerDraft.id
    )
    if (!current) {
      setProviderDraft(emptyProvider)
    }
  }, [providerDraft.id, providersQuery.data])

  const secretMutation = useMutation({
    mutationFn: () => api.secrets.upsert(secretDraft.name, secretDraft.value),
    onSuccess: async () => {
      setMessage(`Saved secret ${secretDraft.name}`)
      setSecretDraft({ name: "", value: "" })
      await queryClient.invalidateQueries({ queryKey: ["metis", "secrets"] })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  const deleteSecretMutation = useMutation({
    mutationFn: api.secrets.remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "secrets"] })
    },
  })

  const mcpMutation = useMutation({
    mutationFn: () => api.mcp.create(mcpName),
    onSuccess: async (connection) => {
      setRevealedMcpKey(connection.key ?? "")
      setMessage(`Created MCP connection ${connection.name}`)
      setMcpName("")
      await queryClient.invalidateQueries({
        queryKey: ["metis", "mcp-connections"],
      })
    },
  })

  const deleteMcpMutation = useMutation({
    mutationFn: api.mcp.remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["metis", "mcp-connections"],
      })
    },
  })

  const providerCreateMutation = useMutation({
    mutationFn: () =>
      api.llmProviders.create({
        ...providerDraft,
        is_default:
          providerDraft.is_default ?? providersQuery.data?.length === 0,
      }),
    onSuccess: async () => {
      setMessage(`Saved provider ${providerDraft.name}`)
      setProviderDraft(emptyProvider)
      await queryClient.invalidateQueries({
        queryKey: ["metis", "llm-providers"],
      })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  const providerUpdateMutation = useMutation({
    mutationFn: () =>
      api.llmProviders.update(String(providerDraft.id), providerDraft),
    onSuccess: async () => {
      setMessage(`Updated provider ${providerDraft.name}`)
      setProviderDraft(emptyProvider)
      await queryClient.invalidateQueries({
        queryKey: ["metis", "llm-providers"],
      })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  const deleteProviderMutation = useMutation({
    mutationFn: api.llmProviders.remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["metis", "llm-providers"],
      })
    },
  })

  const regenerateKeyMutation = useMutation({
    mutationFn: api.secrets.regenerateApiKey,
    onSuccess: (result) => {
      setNewApiKey(result.api_key)
      setMessage("Generated a new project API key.")
    },
  })

  const saveProvider = () => {
    if (providerDraft.id) {
      providerUpdateMutation.mutate()
      return
    }
    providerCreateMutation.mutate()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="metis-kicker">Project Settings</div>
        <h1 className="metis-heading text-3xl">Project configuration</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="metis-panel-soft p-4">
          <div className="metis-kicker">Project ID</div>
          <div className="mt-1 break-all text-xs text-muted-foreground">
            {session.projectId || "Choose a project from the header"}
          </div>
        </div>
        <div className="metis-panel-soft p-4">
          <div className="metis-kicker">Secrets</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {secretsQuery.data?.length ?? 0} saved names
          </div>
        </div>
        <div className="metis-panel-soft p-4">
          <div className="metis-kicker">Providers</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {providersQuery.data?.length ?? 0} configured providers
          </div>
        </div>
        <div className="metis-panel-soft p-4">
          <div className="metis-kicker">Latest status</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {message || "-"}
          </div>
        </div>
      </div>

      {!session.projectId ? (
        <div className="metis-panel p-6">
          <div className="text-sm text-muted-foreground">
            Choose a project to edit its configuration
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {/* Secrets */}
            <div className="metis-panel flex flex-col gap-3 p-5">
              <div>
                <div className="metis-kicker">Secrets</div>
                <h2 className="metis-heading mt-1 text-lg">Secure names only</h2>
              </div>
              <Input
                value={secretDraft.name}
                onChange={(event) =>
                  setSecretDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Secret name"
                className="h-10 rounded-md"
              />
              <Input
                value={secretDraft.value}
                onChange={(event) =>
                  setSecretDraft((current) => ({
                    ...current,
                    value: event.target.value,
                  }))
                }
                placeholder="Value to store securely"
                className="h-10 rounded-md"
              />
              <Button
                onClick={() => secretMutation.mutate()}
                className="h-9 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                disabled={
                  !secretDraft.name.trim() || !secretDraft.value.trim()
                }
              >
                Save secret
              </Button>
              {secretsQuery.data?.map((secret) => (
                <div
                  key={secret.id}
                  className="flex items-center justify-between gap-2 rounded-md border bg-background p-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{secret.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Stored securely; values are never returned.
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-md text-destructive hover:bg-destructive/5"
                    onClick={() => deleteSecretMutation.mutate(secret.name)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            {/* MCP */}
            <div className="metis-panel flex flex-col gap-3 p-5">
              <div>
                <div className="metis-kicker">MCP connections</div>
                <h2 className="metis-heading mt-1 text-lg">
                  External tool access
                </h2>
              </div>
              <Input
                value={mcpName}
                onChange={(event) => setMcpName(event.target.value)}
                placeholder="Name this connection"
                className="h-10 rounded-md"
              />
              <Button
                onClick={() => mcpMutation.mutate()}
                variant="outline"
                className="h-9 rounded-md"
                disabled={!mcpName.trim()}
              >
                <Link2 className="size-4 mr-1.5" />
                Create connection key
              </Button>
              {revealedMcpKey ? (
                <div className="flex items-center gap-3 rounded-md bg-muted p-3">
                  <code className="min-w-0 flex-1 truncate text-[11px]">
                    {revealedMcpKey}
                  </code>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-md"
                    onClick={() => navigator.clipboard.writeText(revealedMcpKey)}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              ) : null}
              {mcpQuery.data?.map((connection) => (
                <div
                  key={connection.id}
                  className="flex items-center justify-between gap-2 rounded-md border bg-background p-3"
                >
                  <div>
                    <div className="text-sm font-medium">
                      {connection.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Suffix ••••{connection.key_suffix}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-md text-destructive hover:bg-destructive/5"
                    onClick={() => deleteMcpMutation.mutate(connection.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            {/* API Key */}
            <div className="metis-panel flex flex-col gap-3 p-5">
              <div>
                <div className="metis-kicker">Project API key</div>
                <h2 className="metis-heading mt-1 text-lg">
                  External access for published agents
                </h2>
              </div>
              <Button
                onClick={() => regenerateKeyMutation.mutate()}
                className="h-9 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
              >
                <KeySquare className="size-4 mr-1.5" />
                Regenerate key
              </Button>
              {newApiKey ? (
                <div className="flex items-center gap-3 rounded-md bg-muted p-3">
                  <code className="min-w-0 flex-1 truncate text-[11px]">
                    {newApiKey}
                  </code>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-md"
                    onClick={() => navigator.clipboard.writeText(newApiKey)}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          </div>

          {/* LLM Providers */}
          <div className="metis-panel flex flex-col gap-5 p-5">
            <div>
              <div className="metis-kicker">LLM providers</div>
              <h2 className="metis-heading mt-1 text-lg">
                Providers available inside this project
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="metis-panel-soft flex flex-col gap-3 p-5">
                <Input
                  value={providerDraft.name}
                  onChange={(event) =>
                    setProviderDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Provider display name"
                  className="h-10 rounded-md"
                />
                <Select
                  value={providerDraft.provider_type}
                  onValueChange={(value) =>
                    setProviderDraft((current) => ({
                      ...current,
                      provider_type: value as ProviderDraft["provider_type"],
                    }))
                  }
                >
                  <SelectTrigger className="h-10 w-full rounded-md">
                    <SelectValue placeholder="Provider type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openrouter">OpenRouter</SelectItem>
                    <SelectItem value="openai">OpenAI</SelectItem>
                    <SelectItem value="gemini">Gemini</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={providerDraft.api_key_secret_name}
                  onChange={(event) =>
                    setProviderDraft((current) => ({
                      ...current,
                      api_key_secret_name: event.target.value,
                    }))
                  }
                  placeholder="Secret name that stores the provider key"
                  className="h-10 rounded-md"
                />
                <Input
                  value={providerDraft.base_url}
                  onChange={(event) =>
                    setProviderDraft((current) => ({
                      ...current,
                      base_url: event.target.value,
                    }))
                  }
                  placeholder="Custom endpoint URL (optional)"
                  className="h-10 rounded-md"
                />
                <label className="flex items-center justify-between rounded-md bg-muted px-4 py-3">
                  <span className="text-sm text-muted-foreground">
                    Make this the default provider
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "size-8 rounded-md",
                      providerDraft.is_default
                        ? "text-amber-500"
                        : "text-muted-foreground"
                    )}
                    onClick={() =>
                      setProviderDraft((current) => ({
                        ...current,
                        is_default: !current.is_default,
                      }))
                    }
                  >
                    <Star className="size-4" />
                  </Button>
                </label>
                <div className="flex gap-2">
                  <Button
                    onClick={saveProvider}
                    className="h-9 flex-1 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                    disabled={
                      !providerDraft.name.trim() ||
                      !providerDraft.api_key_secret_name.trim()
                    }
                  >
                    <ServerCog className="size-4 mr-1.5" />
                    {providerDraft.id ? "Update provider" : "Save provider"}
                  </Button>
                  {providerDraft.id ? (
                    <Button
                      variant="outline"
                      className="h-9 rounded-md"
                      onClick={() => setProviderDraft(emptyProvider)}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {providersQuery.data?.map((provider) => (
                  <div
                    key={provider.id}
                    className="flex items-center justify-between gap-4 rounded-md border bg-background p-4"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() =>
                        setProviderDraft({
                          id: provider.id,
                          name: provider.name,
                          provider_type: provider.provider_type,
                          api_key_secret_name: provider.api_key_secret_name,
                          base_url: provider.base_url ?? "",
                          is_default: provider.is_default,
                        })
                      }
                    >
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-medium">
                          {provider.name}
                        </div>
                        {provider.is_default ? (
                          <Badge
                            variant="secondary"
                            className="rounded-sm border-0 bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700"
                          >
                            Default
                          </Badge>
                        ) : null}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {provider.provider_type} · secret `
                        {provider.api_key_secret_name}`
                      </div>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-md text-destructive hover:bg-destructive/5"
                      onClick={() => deleteProviderMutation.mutate(provider.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
