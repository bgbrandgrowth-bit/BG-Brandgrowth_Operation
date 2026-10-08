"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Sparkles,
  BookOpen,
  Loader2,
  ArrowLeft,
  Save,
  Wand2,
  Plus,
  Search,
  Trash2,
  Clapperboard,
  Users,
  MapPin,
  Settings2,
  ChevronDown,
  ChevronUp,
  Video,
} from "lucide-react"
import {
  productionScriptApi,
  AiProvider,
  ScriptKnowledgeItem,
  VIDEO_TYPE_LABELS,
  VideoType,
  VideoProductionSummary,
} from "@/lib/production-script-api"

const MODEL_DEFAULT = "__default__"
const MODEL_OPTIONS: Record<AiProvider, { value: string; label: string }[]> = {
  openai: [
    { value: MODEL_DEFAULT, label: "Default (gpt-4.1-mini)" },
    { value: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
    { value: "gpt-4.1", label: "GPT-4.1" },
    { value: "gpt-4o", label: "GPT-4o" },
    { value: "gpt-4o-mini", label: "GPT-4o Mini" },
    { value: "o1-mini", label: "o1 Mini" },
  ],
  gemini: [
    { value: MODEL_DEFAULT, label: "Default (gemini-2.5-flash)" },
    { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
    { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash-Lite" },
  ],
}

// --- Helper: build brief from simplified form ---------------------------
function buildBrief(f: ScriptForm): string {
  let brief = f.description.trim()
  if (f.cta) brief += `\nCTA: ${f.cta}`
  if (f.cast) brief += `\nCast: ${f.cast}`
  if (f.location) brief += `\nLocation: ${f.location}`
  return brief
}

interface ScriptForm {
  description: string
  video_type: VideoType
  duration_sec: string
  tone: string
  language: string
  // Advanced
  title: string
  cta: string
  cast: string
  location: string
  provider: AiProvider
  model: string
  api_key: string
  save_personal_key: boolean
}

export default function ScriptLabPage() {
  const [loadingDraft, setLoadingDraft] = useState(false)
  const [loadingCreate, setLoadingCreate] = useState(false)
  const [savingKnowledge, setSavingKnowledge] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadingKnowledge, setLoadingKnowledge] = useState(false)
  const [loadingProductions, setLoadingProductions] = useState(false)
  const [showAiSettings, setShowAiSettings] = useState(false)

  const [form, setForm] = useState<ScriptForm>({
    description: "",
    video_type: "promo" as VideoType,
    duration_sec: "60",
    tone: "Friendly",
    language: "km",
    title: "",
    cta: "",
    cast: "",
    location: "",
    provider: "openai" as AiProvider,
    model: MODEL_DEFAULT,
    api_key: "",
    save_personal_key: false,
  })

  const [draft, setDraft] = useState<Record<string, any> | null>(null)
  const [knowledge, setKnowledge] = useState<ScriptKnowledgeItem[]>([])
  const [search, setSearch] = useState("")
  const [productions, setProductions] = useState<VideoProductionSummary[]>([])
  const [importTarget, setImportTarget] = useState<string>("new")
  const [lastCreated, setLastCreated] = useState<{ id: number; title: string } | null>(null)
  const [draftView, setDraftView] = useState<"document" | "json">("document")

  const loadKnowledge = useCallback(async () => {
    setLoadingKnowledge(true)
    try {
      const list = await productionScriptApi.listScriptKnowledge({ search, language: "km" })
      setKnowledge(list)
    } finally {
      setLoadingKnowledge(false)
    }
  }, [search])

  const loadProductions = useCallback(async () => {
    setLoadingProductions(true)
    try {
      const res = await productionScriptApi.list({ page: 1, per_page: 100 })
      setProductions(res.items)
    } finally {
      setLoadingProductions(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      loadKnowledge().catch(() => {
        // Ignore transient load errors; user can still generate scripts.
      })
    }, 200)
    return () => clearTimeout(t)
  }, [loadKnowledge])

  useEffect(() => {
    loadProductions().catch(() => {
      // Ignore if loading list fails.
    })
  }, [loadProductions])

  const draftStats = useMemo(() => {
    if (!draft) return null
    const scenes = (draft.scenes ?? []).length
    const shots = (draft.scenes ?? []).reduce((sum: number, s: any) => sum + ((s.shots ?? []).length), 0)
    const cast = (draft.cast ?? []).length
    const props = (draft.props ?? []).length
    return { scenes, shots, cast, props }
  }, [draft])

  const generate = async (persist: boolean) => {
    const brief = buildBrief(form)
    if (!brief.trim()) {
      setError("Please describe your video to generate a script.")
      return
    }

    setError(null)
    if (persist) {
      setLoadingCreate(true)
    } else {
      setLoadingDraft(true)
    }

    try {
      const res = await productionScriptApi.generateScript({
        title: form.title || undefined,
        brief,
        tone: form.tone || undefined,
        language: form.language || undefined,
        duration_sec: form.duration_sec ? Number(form.duration_sec) : undefined,
        cta: form.cta || undefined,
        video_type: form.video_type,
        provider: form.provider,
        model: (form.model && form.model !== MODEL_DEFAULT) ? form.model : undefined,
        api_key: form.api_key || undefined,
        save_personal_key: form.save_personal_key,
        persist,
      } as any)

      if (persist) {
        setLastCreated({ id: res.data.id, title: res.data.title })
        setDraft(null)
        await loadProductions()
      } else {
        setDraft(res.data as unknown as Record<string, any>)
        setDraftView("document")
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate script")
    } finally {
      setLoadingDraft(false)
      setLoadingCreate(false)
    }
  }

  const saveDraftAsKnowledge = async () => {
    if (!draft) {
      setError("Generate a draft first before saving to knowledge.")
      return
    }

    setSavingKnowledge(true)
    setError(null)
    try {
      await productionScriptApi.saveScriptKnowledge({
        title: (draft.title as string) || form.title || "Khmer Script Template",
        language: form.language || "km",
        description: (draft.brief as string) || form.description.slice(0, 120) || "Saved from Script Lab",
        tags: ["khmer", "script-lab", form.video_type],
        payload: draft,
      })
      await loadKnowledge()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save knowledge")
    } finally {
      setSavingKnowledge(false)
    }
  }

  const importKnowledge = async (item: ScriptKnowledgeItem) => {
    setError(null)
    setLoadingCreate(true)
    try {
      const payload = importTarget === "new" ? {} : { production_id: Number(importTarget) }
      const res = await productionScriptApi.importScriptKnowledge(item.id, payload)
      setLastCreated({ id: res.data.id, title: res.data.title })
      await loadProductions()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed")
    } finally {
      setLoadingCreate(false)
    }
  }

  const deleteKnowledge = async (id: number) => {
    if (!confirm("Delete this knowledge template?")) return
    await productionScriptApi.deleteScriptKnowledge(id)
    await loadKnowledge()
  }

  return (
    <main className="main-content min-h-screen bg-background">
      <div className="p-6 flex flex-col gap-6">

        {/* â”€â”€ Header â”€â”€ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Link href="/studio/productions" className="hover:text-foreground inline-flex items-center gap-1">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Productions
              </Link>
            </div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary" /> Script Lab
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Generate production-ready Khmer commercial scripts. Fill the brief below, preview the script, then create a production.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" onClick={() => generate(false)} disabled={loadingDraft || loadingCreate}>
              {loadingDraft ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
              Preview Draft
            </Button>
            <Button onClick={() => generate(true)} disabled={loadingCreate || loadingDraft}>
              {loadingCreate ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Generate Production
            </Button>
          </div>
        </div>

        {/* â”€â”€ Alert banners â”€â”€ */}
        {error && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="pt-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}
        {lastCreated && (
          <Card className="border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/30 dark:border-emerald-800">
            <CardContent className="pt-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">Production created: {lastCreated.title}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">ID #{lastCreated.id} is ready in Productions.</p>
              </div>
              <Link href="/studio/productions">
                <Button variant="outline" size="sm">Open Productions</Button>
              </Link>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• LEFT COLUMN â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
                    <section className="xl:col-span-7 space-y-5">

            {/* Describe Your Video */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" /> Describe Your Video
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Tell us your brand, product, audience, pain point, and what you want viewers to do. The AI will handle the rest.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  rows={7}
                  className="resize-none"
                  placeholder="e.g. We are Leopard Consultancy, a legal firm in Cambodia. Our audience is Cambodian SME owners who struggle with patent registration. They fear costly mistakes. We offer fast, legal registration in 7 days. Trust: 10+ years experience, 500+ clients. CTA: message us on Telegram."
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Video Type</Label>
                    <Select value={form.video_type} onValueChange={(v) => setForm((f) => ({ ...f, video_type: v as VideoType }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(VIDEO_TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Duration</Label>
                    <Select value={form.duration_sec} onValueChange={(v) => setForm((f) => ({ ...f, duration_sec: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="45">45 sec</SelectItem>
                        <SelectItem value="60">60 sec</SelectItem>
                        <SelectItem value="90">90 sec</SelectItem>
                        <SelectItem value="120">2 min</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tone</Label>
                    <Select value={form.tone} onValueChange={(v) => setForm((f) => ({ ...f, tone: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Friendly">Friendly</SelectItem>
                        <SelectItem value="Trustworthy">Trustworthy</SelectItem>
                        <SelectItem value="Urgent">Urgent</SelectItem>
                        <SelectItem value="Professional">Professional</SelectItem>
                        <SelectItem value="Humorous">Humorous</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Language</Label>
                    <Select value={form.language} onValueChange={(v) => setForm((f) => ({ ...f, language: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="km">Khmer</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="km-en">Khmer + EN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Advanced collapsible */}
                <div className="border rounded-lg">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setShowAiSettings((v) => !v)}
                  >
                    <span className="flex items-center gap-2">
                      <Settings2 className="h-3.5 w-3.5" /> Advanced options
                    </span>
                    {showAiSettings ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                  {showAiSettings && (
                    <div className="px-4 pb-4 space-y-3 border-t">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Title (optional)</Label>
                          <Input
                            placeholder="Auto-generated if blank"
                            value={form.title}
                            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Call to Action</Label>
                          <Input
                            placeholder="e.g. Message us on Telegram"
                            value={form.cta}
                            onChange={(e) => setForm((f) => ({ ...f, cta: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Cast hint</Label>
                          <Input
                            placeholder="e.g. Male host, female client"
                            value={form.cast}
                            onChange={(e) => setForm((f) => ({ ...f, cast: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Location hint</Label>
                          <Input
                            placeholder="e.g. Modern office, Phnom Penh"
                            value={form.location}
                            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">AI Provider</Label>
                          <Select
                            value={form.provider}
                            onValueChange={(v) => setForm((f) => ({ ...f, provider: v as AiProvider, model: MODEL_DEFAULT }))}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="openai">OpenAI</SelectItem>
                              <SelectItem value="gemini">Gemini</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Model</Label>
                          <Select
                            value={form.model || MODEL_DEFAULT}
                            onValueChange={(v) => setForm((f) => ({ ...f, model: v }))}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {MODEL_OPTIONS[form.provider].map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="md:col-span-2 space-y-1">
                          <Label className="text-xs">API Key Override (optional)</Label>
                          <Input
                            type="password"
                            value={form.api_key}
                            onChange={(e) => setForm((f) => ({ ...f, api_key: e.target.value }))}
                          />
                          <p className="text-[11px] text-muted-foreground">Leave blank to use your saved or server default key.</p>
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.save_personal_key}
                          onChange={(e) => setForm((f) => ({ ...f, save_personal_key: e.target.checked }))}
                        />
                        Save provided key as personal default
                      </label>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            {/* Draft Preview â”€â”€ */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Video className="h-4 w-4" /> Script Preview
                    </CardTitle>
                    {draft && (
                      <div className="flex items-center gap-1 border rounded-md overflow-hidden">
                        <button
                          className={`px-2.5 py-1 text-xs ${draftView === "document" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                          onClick={() => setDraftView("document")}
                        >
                          Document
                        </button>
                        <button
                          className={`px-2.5 py-1 text-xs ${draftView === "json" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                          onClick={() => setDraftView("json")}
                        >
                          JSON
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {draft && (
                      <Button variant="outline" size="sm" onClick={() => setDraft(null)} disabled={loadingDraft || loadingCreate}>
                        Clear
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={saveDraftAsKnowledge} disabled={!draft || savingKnowledge}>
                      {savingKnowledge && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      <Save className="h-4 w-4 mr-2" /> Save to Library
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!draft ? (
                  <div className="py-8 text-center space-y-2">
                    <Wand2 className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                    <p className="text-sm text-muted-foreground">Fill the brief above and click <strong>Preview Draft</strong> to see your production-ready script here.</p>
                  </div>
                ) : draftView === "json" ? (
                  <pre className="text-xs bg-muted/50 p-3 rounded border overflow-auto max-h-[480px]">
{JSON.stringify(draft, null, 2)}
                  </pre>
                ) : (
                  <ScriptDocumentPreview draft={draft} />
                )}
              </CardContent>
            </Card>
          </section>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• RIGHT COLUMN â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <section className="xl:col-span-5">
            <Card className="sticky top-6">
              <CardHeader className="space-y-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="h-4 w-4" /> Knowledge Library
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Save your best scripts as reusable templates. Import as a new production or apply to an existing one.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-8"
                      placeholder="Search templates..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <Select value={importTarget} onValueChange={setImportTarget}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">Import as New Production</SelectItem>
                      {loadingProductions ? (
                        <SelectItem value="__loading" disabled>Loading productions...</SelectItem>
                      ) : (
                        productions.slice(0, 50).map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>Update: #{p.id} {p.title}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{loadingKnowledge ? "Loading templates..." : `${knowledge.length} template${knowledge.length === 1 ? "" : "s"}`}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clapperboard className="h-3.5 w-3.5" />
                    {importTarget === "new" ? "New production" : `Update #${importTarget}`}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[600px] overflow-y-auto">
                {loadingKnowledge ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading templates...
                  </div>
                ) : knowledge.length === 0 ? (
                  <div className="py-6 text-center space-y-1">
                    <BookOpen className="h-7 w-7 text-muted-foreground/30 mx-auto" />
                    <p className="text-sm text-muted-foreground">No saved templates yet.</p>
                    <p className="text-xs text-muted-foreground">Generate a draft, then click "Save to Library".</p>
                  </div>
                ) : (
                  knowledge.map((item) => (
                    <div key={item.id} className="border rounded-lg p-3 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.title}</p>
                          {item.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>
                          )}
                          {item.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {item.tags.map((tag) => (
                                <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0">{tag}</Badge>
                              ))}
                            </div>
                          )}
                          <p className="text-[11px] text-muted-foreground mt-1.5">{new Date(item.created_at).toLocaleString()}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                          onClick={() => deleteKnowledge(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          <Clapperboard className="h-2.5 w-2.5 mr-1" />
                          {item.language.toUpperCase()}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => importKnowledge(item)} disabled={loadingCreate}>
                          {loadingCreate ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                          Import
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </main>
  )
}

// â”€â”€â”€ Script Document Preview Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ScriptDocumentPreview({ draft }: { draft: Record<string, any> }) {
  const scenes: any[] = draft.scenes ?? []
  const cast: any[] = draft.cast ?? []
  const props: any[] = draft.props ?? []
  const locations: any[] = draft.locations ?? []

  const sceneLabel = (s: any, idx: number) => {
    const name = s.name ?? s.scene_name ?? ""
    const num = s.scene_number ?? idx + 1
    if (name) return `Scene ${num}: ${name}`
    return `Scene ${num}`
  }

  const isHook = (s: any, idx: number) =>
    (s.name ?? "").toLowerCase().includes("hook") || idx === 0

  const isCta = (s: any, idx: number) =>
    (s.name ?? "").toLowerCase().includes("cta") ||
    (s.name ?? "").toLowerCase().includes("closing") ||
    idx === scenes.length - 1

  return (
    <div className="space-y-5 font-sans text-sm">

      {/* â”€â”€ Title â”€â”€ */}
      {draft.title && (
        <div className="text-center border-b pb-4">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Production Script</p>
          <h2 className="text-lg font-bold">{draft.title}</h2>
          {draft.video_type && (
            <Badge variant="outline" className="mt-1 text-xs">{String(draft.video_type).toUpperCase()}</Badge>
          )}
        </div>
      )}

      {/* â”€â”€ Content Info Block â”€â”€ */}
      <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Content Info</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
          {cast.length > 0 && (
            <InfoRow label="Cast / Participants" value={cast.map((c: any) => c.name ?? c.character_name ?? JSON.stringify(c)).join(", ")} />
          )}
          {locations.length > 0 && (
            <InfoRow label="Location" value={locations.map((l: any) => l.name ?? l.location_name ?? JSON.stringify(l)).join(", ")} />
          )}
          {draft.wardrobe && <InfoRow label="Wardrobe" value={String(draft.wardrobe)} />}
          {props.length > 0 && (
            <InfoRow label="Props" value={props.map((p: any) => `${p.name}${p.quantity > 1 ? ` x ${p.quantity}` : ""}`).join(", ")} />
          )}
          {draft.objective && <InfoRow label="Objective" value={String(draft.objective)} span />}
          {draft.brief && !draft.objective && <InfoRow label="Objective" value={String(draft.brief)} span />}
          {draft.audience && <InfoRow label="Target Audience" value={String(draft.audience)} />}
          {draft.duration_sec && <InfoRow label="Duration" value={`${draft.duration_sec}s`} />}
          {draft.tone && <InfoRow label="Tone" value={String(draft.tone)} />}
          {draft.style && <InfoRow label="Style" value={String(draft.style)} />}
          {draft.language && <InfoRow label="Language" value={String(draft.language).toUpperCase()} />}
        </div>
      </div>

      {/* â”€â”€ Script Breakdown â”€â”€ */}
      {scenes.length > 0 && (
        <div className="space-y-4">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Script Breakdown</p>

          {scenes.map((scene: any, si: number) => {
            const shots: any[] = scene.shots ?? []
            const hook = isHook(scene, si)
            const cta = isCta(scene, si) && scenes.length > 1

            return (
              <div key={si} className="border rounded-lg overflow-hidden">
                {/* Scene header */}
                <div className={`px-4 py-2.5 flex items-center gap-2 ${
                  hook ? "bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800" :
                  cta  ? "bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800" :
                         "bg-muted/40 border-b"
                }`}>
                  <span className="text-xs font-bold uppercase tracking-wide">
                    {hook ? "Hook" : cta ? "Closing CTA" : sceneLabel(scene, si)}
                  </span>
                  {scene.location_name && (
                    <Badge variant="outline" className="text-[10px] ml-auto">
                      <MapPin className="h-2.5 w-2.5 mr-1" />{scene.location_name}
                    </Badge>
                  )}
                  {scene.interior_exterior && (
                    <Badge variant="outline" className="text-[10px]">{scene.interior_exterior}</Badge>
                  )}
                  {scene.time_of_day && (
                    <Badge variant="outline" className="text-[10px]">{scene.time_of_day}</Badge>
                  )}
                </div>

                {/* Scene description */}
                {(scene.description || scene.script_text) && (
                  <div className="px-4 pt-3 text-xs text-muted-foreground italic">
                    {scene.description ?? scene.script_text}
                  </div>
                )}

                {/* Shots */}
                {shots.length > 0 && (
                  <div className="divide-y">
                    {shots.map((shot: any, shi: number) => (
                      <div key={shi} className="px-4 py-3 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-semibold uppercase bg-muted px-1.5 py-0.5 rounded">
                            Shot {shot.shot_number ?? shi + 1}
                          </span>
                          {shot.shot_type && (
                            <Badge variant="secondary" className="text-[10px]">{shot.shot_type}</Badge>
                          )}
                          {shot.camera_angle && (
                            <Badge variant="outline" className="text-[10px]">{shot.camera_angle}</Badge>
                          )}
                          {shot.camera_movement && (
                            <Badge variant="outline" className="text-[10px]">{shot.camera_movement}</Badge>
                          )}
                          {shot.duration_sec && (
                            <span className="text-[10px] text-muted-foreground ml-auto">{shot.duration_sec}s</span>
                          )}
                        </div>

                        {shot.description && (
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Action</p>
                            <p className="text-xs">{shot.description}</p>
                          </div>
                        )}

                        {(shot.script ?? shot.dialogue ?? shot.script_text) && (
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Script / Dialogue</p>
                            <p className="text-xs font-medium leading-relaxed bg-background border rounded px-3 py-2">
                              {shot.script ?? shot.dialogue ?? shot.script_text}
                            </p>
                          </div>
                        )}

                        {(shot.text_overlay ?? shot.voice_over) && (
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                              {shot.voice_over ? "Voice Over" : "Text Overlay"}
                            </p>
                            <p className="text-xs text-primary italic">
                              {shot.text_overlay ?? shot.voice_over}
                            </p>
                          </div>
                        )}

                        {shot.notes && (
                          <p className="text-[10px] text-muted-foreground italic">{shot.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Fallback: scene script_text when no shots */}
                {shots.length === 0 && scene.script_text && (
                  <div className="px-4 py-3">
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{scene.script_text}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* â”€â”€ Props list if not in scenes â”€â”€ */}
      {props.length > 0 && (
        <div className="rounded-lg border p-4 space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Props List</p>
          <div className="flex flex-wrap gap-2">
            {props.map((p: any, i: number) => (
              <Badge key={i} variant="outline" className="text-xs">
                {p.name}{p.quantity > 1 ? ` x ${p.quantity}` : ""}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function InfoRow({ label, value, span }: { label: string; value: string; span?: boolean }) {
  return (
    <div className={span ? "sm:col-span-2" : ""}>
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}: </span>
      <span className="font-medium">{value}</span>
    </div>
  )
}
