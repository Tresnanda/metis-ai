import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "react-router-dom"
import { FileUp, Search, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  useKnowledgeBaseDocumentsQuery,
  useKnowledgeBaseQuery,
  useMetisApi,
} from "@/lib/api"
import { formatDateTime, summarizeValue } from "@/lib/presenters"
import { cn } from "@/lib/utils"

export function KnowledgeBaseDetailPage() {
  const { kbId = "" } = useParams()
  const navigate = useNavigate()
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const kbQuery = useKnowledgeBaseQuery(kbId)
  const docsQuery = useKnowledgeBaseDocumentsQuery(kbId)
  const [selectedDocId, setSelectedDocId] = useState("")
  const [textDraft, setTextDraft] = useState({ title: "", content: "" })
  const [urlDraft, setUrlDraft] = useState({ title: "", url: "" })
  const [searchQuery, setSearchQuery] = useState("refund escalation policy")
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; content: string; similarity: number }>
  >([])
  const [searchError, setSearchError] = useState("")
  const [file, setFile] = useState<File | null>(null)

  const documentDetailQuery = useQuery({
    queryKey: ["metis", "kb-document", kbId, selectedDocId, api.session],
    enabled: Boolean(selectedDocId),
    queryFn: () => api.kb.documents.get(kbId, selectedDocId),
  })

  const ingestTextMutation = useMutation({
    mutationFn: () =>
      api.kb.ingest(kbId, {
        type: "text",
        title: textDraft.title,
        content: textDraft.content,
      }),
    onSuccess: async () => {
      setTextDraft({ title: "", content: "" })
      await queryClient.invalidateQueries({
        queryKey: ["metis", "kb-documents", kbId],
      })
    },
  })

  const ingestUrlMutation = useMutation({
    mutationFn: () =>
      api.kb.ingest(kbId, {
        type: "url",
        title: urlDraft.title,
        url: urlDraft.url,
      }),
    onSuccess: async () => {
      setUrlDraft({ title: "", url: "" })
      await queryClient.invalidateQueries({
        queryKey: ["metis", "kb-documents", kbId],
      })
    },
  })

  const ingestFileMutation = useMutation({
    mutationFn: async () => {
      const form = new FormData()
      if (file) form.append("file", file)
      if (file?.name) form.append("title", file.name)
      return api.kb.ingestFile(kbId, form)
    },
    onSuccess: async () => {
      setFile(null)
      await queryClient.invalidateQueries({
        queryKey: ["metis", "kb-documents", kbId],
      })
    },
  })

  const searchMutation = useMutation({
    mutationFn: () => api.kb.search(kbId, { query: searchQuery, top_k: 5 }),
    onSuccess: (results) => {
      setSearchError("")
      setSearchResults(results)
    },
    onError: (error: Error) => {
      setSearchResults([])
      setSearchError(error.message)
    },
  })

  const deleteDocumentMutation = useMutation({
    mutationFn: (docId: string) => api.kb.documents.remove(kbId, docId),
    onSuccess: async () => {
      setSelectedDocId("")
      await queryClient.invalidateQueries({
        queryKey: ["metis", "kb-documents", kbId],
      })
    },
  })

  const deleteKbMutation = useMutation({
    mutationFn: () => api.kb.remove(kbId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "kb"] })
      navigate("/knowledge-bases")
    },
  })

  const kb = kbQuery.data
  if (!kb) {
    return (
      <div className="metis-panel p-6">
        <div className="text-sm text-muted-foreground">
          Loading knowledge base…
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="metis-kicker">Knowledge Base</div>
          <h1 className="metis-heading mt-1 text-2xl">{kb.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 rounded-md px-3">
            <Link to="/knowledge-bases">Back</Link>
          </Button>
          <Button
            variant="ghost"
            className="h-9 rounded-md px-3 text-destructive hover:bg-destructive/5"
            onClick={() => {
              if (
                window.confirm(
                  "Delete this knowledge base and all ingested documents?"
                )
              ) {
                deleteKbMutation.mutate()
              }
            }}
          >
            <Trash2 className="size-4 mr-1.5" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Tabs defaultValue="text" className="flex flex-col gap-4">
          <TabsList className="h-auto w-fit rounded-md bg-muted p-1">
            <TabsTrigger
              value="text"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Text
            </TabsTrigger>
            <TabsTrigger
              value="url"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              URL
            </TabsTrigger>
            <TabsTrigger
              value="file"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              File
            </TabsTrigger>
            <TabsTrigger
              value="search"
              className="rounded-sm text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Search
            </TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="mt-0">
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <Input
                value={textDraft.title}
                onChange={(event) =>
                  setTextDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Name this document"
                className="h-10 rounded-md"
              />
              <Textarea
                value={textDraft.content}
                onChange={(event) =>
                  setTextDraft((current) => ({
                    ...current,
                    content: event.target.value,
                  }))
                }
                placeholder="Paste the text you want agents to reference"
                className="min-h-56 rounded-md"
              />
              <Button
                onClick={() => ingestTextMutation.mutate()}
                className="h-9 w-fit rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
              >
                Save text
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="url" className="mt-0">
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <Input
                value={urlDraft.title}
                onChange={(event) =>
                  setUrlDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Optional document name"
                className="h-10 rounded-md"
              />
              <Input
                value={urlDraft.url}
                onChange={(event) =>
                  setUrlDraft((current) => ({
                    ...current,
                    url: event.target.value,
                  }))
                }
                placeholder="Paste the page URL"
                className="h-10 rounded-md"
              />
              <Button
                onClick={() => ingestUrlMutation.mutate()}
                variant="outline"
                className="h-9 w-fit rounded-md"
              >
                Import page
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="file" className="mt-0">
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <Input
                type="file"
                onChange={(event) =>
                  setFile(event.target.files?.[0] ?? null)
                }
                className="h-10 rounded-md"
              />
              <Button
                onClick={() => ingestFileMutation.mutate()}
                className="h-9 w-fit rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                disabled={!file}
              >
                <FileUp className="size-4 mr-1.5" />
                Upload file
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="search" className="mt-0">
            <div className="metis-panel-soft flex flex-col gap-3 p-5">
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-10 rounded-md"
              />
              <Button
                onClick={() => searchMutation.mutate()}
                variant="outline"
                className="h-9 w-fit rounded-md"
              >
                <Search className="size-4 mr-1.5" />
                Search knowledge base
              </Button>
              {searchError ? (
                <div className="rounded-md bg-destructive/5 p-4 text-sm text-destructive">
                  {searchError}
                </div>
              ) : null}
              <div className="flex flex-col gap-2">
                {searchResults.map((result) => (
                  <div
                    key={result.id}
                    className="rounded-md border bg-background p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-medium">
                        Similarity {result.similarity.toFixed(3)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {result.id.slice(0, 8)}
                      </div>
                    </div>
                    <div className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {result.content}
                    </div>
                  </div>
                ))}
                {searchResults.length === 0 && !searchError ? (
                  <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                    Results will appear here after you run a search.
                  </div>
                ) : null}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex flex-col gap-4">
          <div className="metis-panel flex flex-col gap-3 p-5">
            <div>
              <div className="metis-kicker">Documents</div>
              <h2 className="metis-heading mt-1 text-lg">
                {docsQuery.data?.length ?? 0} ingested
              </h2>
            </div>
            {docsQuery.data?.map((doc) => (
              <div
                key={doc.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border p-3",
                  selectedDocId === doc.id
                    ? "border-[#0066ff]/30 bg-[#0066ff]/[0.02]"
                    : "bg-background"
                )}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setSelectedDocId(doc.id)}
                >
                  <div className="truncate text-sm font-medium">
                    {doc.title || "Untitled document"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {doc.source_type} · {formatDateTime(doc.created_at)}
                  </div>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-md text-destructive hover:bg-destructive/5"
                  onClick={() => deleteDocumentMutation.mutate(doc.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            {(docsQuery.data ?? []).length === 0 && (
              <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                No documents yet.
              </div>
            )}
          </div>

          <div className="metis-panel flex flex-col gap-3 p-5">
            <div>
              <div className="metis-kicker">Document detail</div>
              <h2 className="metis-heading mt-1 text-lg">
                {documentDetailQuery.data?.title || "Select a document"}
              </h2>
            </div>
            {documentDetailQuery.data ? (
              <>
                <div className="rounded-md bg-muted p-4 text-xs text-muted-foreground">
                  {summarizeValue(documentDetailQuery.data.metadata)}
                </div>
                <div className="max-h-80 overflow-auto rounded-md bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
                  {documentDetailQuery.data.raw_text?.slice(0, 4000) ||
                    "No preview text available."}
                </div>
              </>
            ) : (
              <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
                Choose a document to inspect its extracted text.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
