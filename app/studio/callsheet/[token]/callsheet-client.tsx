"use client"

import { useEffect, useState } from "react"
import { productionScriptApi, VideoProductionDetail, PRODUCTION_STATUS_LABELS, VIDEO_TYPE_LABELS, ProductionStatus, VideoType, CHECKLIST_PHASE_LABELS, ChecklistPhase, SHOT_TYPE_LABELS } from "@/lib/production-script-api"
import { Clapperboard, MapPin, Users, Film, Camera, Clock, Calendar, Printer, CheckCircle2, Circle, FileText } from "lucide-react"

interface Props {
  token: string
}

export default function CallsheetClient({ token }: Props) {
  const [production, setProduction] = useState<VideoProductionDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeScene, setActiveScene] = useState<number | "all">("all")
  const [shotDone, setShotDone] = useState<Record<number, boolean>>({})
  const [taskDone, setTaskDone] = useState<Record<number, boolean>>({})
  const [propDone, setPropDone] = useState<Record<number, boolean>>({})
  const [sceneNotes, setSceneNotes] = useState<Record<number, string>>({})

  useEffect(() => {
    const cacheKey = `callsheet_cache_${token}`

    // Hydrate from cache first for instant popup rendering.
    try {
      const cached = localStorage.getItem(cacheKey)
      if (cached) {
        const parsed = JSON.parse(cached) as VideoProductionDetail
        if (parsed?.title) {
          setProduction(parsed)
          setLoading(false)
        }
      }
    } catch {
      // Ignore invalid cache and continue with API fetch.
    }

    productionScriptApi.getCallsheet(token)
      .then((res) => {
        setProduction(res)
        setError(null)
        try {
          localStorage.setItem(cacheKey, JSON.stringify(res))
        } catch {
          // Ignore storage errors.
        }
      })
      .catch(() => {
        // Only show hard error if there is no cached production to render.
        setProduction((prev) => {
          if (!prev) {
            setError("Call sheet not found or has been removed.")
          }
          return prev
        })
      })
      .finally(() => setLoading(false))
  }, [token])

  useEffect(() => {
    if (!production) return

    const nextShotDone: Record<number, boolean> = {}
    production.scenes.forEach((scene) => {
      ;(scene.shots ?? []).forEach((shot) => {
        nextShotDone[shot.id] = false
      })
    })

    const nextTaskDone: Record<number, boolean> = {}
    production.checklist.forEach((item) => {
      nextTaskDone[item.id] = !!item.is_done
    })

    const nextPropDone: Record<number, boolean> = {}
    ;(production.props ?? []).forEach((prop) => {
      nextPropDone[prop.id] = !!prop.is_acquired
    })

    const nextSceneNotes: Record<number, string> = {}
    production.scenes.forEach((scene) => {
      nextSceneNotes[scene.id] = ""
    })

    setShotDone(nextShotDone)
    setTaskDone(nextTaskDone)
    setPropDone(nextPropDone)
    setSceneNotes(nextSceneNotes)
    setActiveScene("all")
  }, [production])

  if (loading) return null

  if (error || !production) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-8">
        <div className="text-center text-gray-500">
          <Clapperboard className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">{error ?? "Call sheet unavailable"}</p>
        </div>
      </div>
    )
  }

  const shootDateStr = production.shoot_date
    ? new Date(production.shoot_date).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    : null

  const totalShots = production.scenes.reduce((sum, scene) => sum + (scene.shots?.length ?? 0), 0)
  const completedShots = Object.values(shotDone).filter(Boolean).length
  const progressPct = totalShots > 0 ? Math.round((completedShots / totalShots) * 100) : 0

  const leadCast = production.cast[0]?.name ?? "—"
  const leadLocation = production.locations[0]?.name ?? production.scenes[0]?.location_name ?? "—"
  const leadOutfit = production.cast.find((c) => c.costume_notes)?.costume_notes ?? "Not specified"

  const toggleShot = (shotId: number) => {
    setShotDone((prev) => ({ ...prev, [shotId]: !prev[shotId] }))
  }

  const toggleTask = (taskId: number) => {
    setTaskDone((prev) => ({ ...prev, [taskId]: !prev[taskId] }))
  }

  const toggleProp = (propId: number) => {
    setPropDone((prev) => ({ ...prev, [propId]: !prev[propId] }))
  }

  const getSceneCast = (sceneId: number) => {
    return production.cast.filter((member) => (member.scene_ids ?? []).includes(sceneId))
  }

  const normalizeSpeakerKey = (value: string) => value.trim().toUpperCase()

  const getActorScriptMap = (scene: VideoProductionDetail["scenes"][number]) => {
    const members = getSceneCast(scene.id)
    const speakerToActor = new Map<string, string>()

    members.forEach((member) => {
      const label = member.character_name || member.name
      speakerToActor.set(normalizeSpeakerKey(member.name), label)
      if (member.character_name) {
        speakerToActor.set(normalizeSpeakerKey(member.character_name), label)
      }
    })

    const map: Record<string, string[]> = {}
    members.forEach((member) => {
      const label = member.character_name || member.name
      map[label] = []
    })

    const scriptLines = (scene.script_text ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    scriptLines.forEach((line) => {
      const match = line.match(/^([^:]{2,50}):\s*(.+)$/)
      if (!match) return

      const speaker = normalizeSpeakerKey(match[1])
      const text = match[2].trim()
      const actorLabel = speakerToActor.get(speaker)
      if (!actorLabel) return

      map[actorLabel] = [...(map[actorLabel] ?? []), text]
    })

    return map
  }

  const exportAsText = () => {
    const lines: string[] = []
    const push = (text = "") => lines.push(text)
    const statusLabel = PRODUCTION_STATUS_LABELS[production.status as ProductionStatus] ?? production.status
    const videoTypeLabel = production.video_type
      ? (VIDEO_TYPE_LABELS[production.video_type as VideoType] ?? production.video_type)
      : "—"

    push("PRODUCTION CALL SHEET")
    push("=====================")
    push(`Title: ${production.title}`)
    push(`Status: ${statusLabel}`)
    push(`Video Type: ${videoTypeLabel}`)
    push(`Format: ${production.format ?? "—"}`)
    push(`Duration: ${production.duration_min ? `${production.duration_min} min` : "—"}`)
    push(`Director: ${production.director ?? "—"}`)
    push(`Shoot Date: ${production.shoot_date ?? "—"}`)
    push(`Wrap Date: ${production.wrap_date ?? "—"}`)
    push("")

    if (production.brief) {
      push("PROJECT BRIEF")
      push("------------")
      push(production.brief)
      push("")
    }

    push("CAST")
    push("----")
    if (production.cast.length === 0) {
      push("(none)")
    } else {
      production.cast.forEach((c, idx) => {
        push(`${idx + 1}. ${c.name}`)
        push(`   Character: ${c.character_name ?? "—"}`)
        push(`   Role: ${c.role ?? "—"}`)
        push(`   Call Time: ${c.call_time ?? "—"}`)
        push(`   Contact: ${c.email ?? c.phone ?? "—"}`)
      })
    }
    push("")

    push("LOCATIONS")
    push("---------")
    if (production.locations.length === 0) {
      push("(none)")
    } else {
      production.locations.forEach((loc, idx) => {
        push(`${idx + 1}. ${loc.name}`)
        push(`   Address: ${loc.address ?? "—"}`)
        push(`   Shoot Date: ${loc.shoot_date ?? "—"}`)
        push(`   Call Time: ${loc.call_time ?? "—"}`)
        if (loc.notes) push(`   Notes: ${loc.notes}`)
      })
    }
    push("")

    push("TASK CHECKLIST")
    push("--------------")
    if (production.checklist.length === 0) {
      push("(none)")
    } else {
      production.checklist.forEach((item) => {
        const done = !!taskDone[item.id]
        const phase = CHECKLIST_PHASE_LABELS[item.phase as ChecklistPhase] ?? item.phase
        push(`[${done ? "x" : " "}] ${item.title} (${phase})${item.due_date ? ` - due ${item.due_date}` : ""}`)
      })
    }
    push("")

    push("PROPS")
    push("-----")
    if ((production.props ?? []).length === 0) {
      push("(none)")
    } else {
      ;(production.props ?? []).forEach((prop) => {
        const ready = !!propDone[prop.id]
        push(`[${ready ? "x" : " "}] ${prop.name} (qty ${prop.quantity})${prop.scene_number ? ` - scene ${prop.scene_number}` : ""}`)
      })
    }
    push("")

    push("SCENES & SHOTS")
    push("--------------")
    if (production.scenes.length === 0) {
      push("(none)")
    } else {
      production.scenes.forEach((scene) => {
        const sceneCastNames = getSceneCast(scene.id).map((member) => member.character_name || member.name)
        const actorScriptMap = getActorScriptMap(scene)
        push(`Scene ${scene.scene_number}: ${scene.name ?? "Untitled"}`)
        push(`  Location: ${scene.location_name ?? "—"}`)
        push(`  Time: ${scene.time_of_day ?? "—"}`)
        push(`  INT/EXT: ${scene.interior_exterior ?? "—"}`)
        push(`  Cast: ${sceneCastNames.length ? sceneCastNames.join(", ") : "—"}`)
        if (scene.description) push(`  Description: ${scene.description}`)
        if (scene.script_text) {
          push("  Script:")
          scene.script_text.split(/\r?\n/).forEach((ln) => push(`    ${ln}`))
        }
        const note = sceneNotes[scene.id]?.trim()
        if (note) push(`  Director Note: ${note}`)

        const actorLabels = Object.keys(actorScriptMap)
        if (actorLabels.length > 0) {
          push("  Actor Script Lines:")
          actorLabels.forEach((actorLabel) => {
            const linesForActor = actorScriptMap[actorLabel] ?? []
            if (linesForActor.length === 0) return
            push(`    ${actorLabel}:`)
            linesForActor.forEach((line) => push(`      - ${line}`))
          })
        }

        const shots = scene.shots ?? []
        if (shots.length === 0) {
          push("  Shots: (none)")
        } else {
          shots.forEach((shot) => {
            const done = !!shotDone[shot.id]
            const shotType = shot.shot_type ? (SHOT_TYPE_LABELS[shot.shot_type] ?? shot.shot_type) : "General"
            push(`  [${done ? "x" : " "}] Shot ${scene.scene_number}.${shot.shot_number} - ${shotType}`)
            push(`      Angle: ${shot.camera_angle?.replace("_", " ") ?? "—"}, Move: ${shot.camera_movement ?? "—"}, Duration: ${shot.duration_sec ? `${shot.duration_sec}s` : "—"}`)
            push(`      Actors: ${sceneCastNames.length ? sceneCastNames.join(", ") : "—"}`)
            if (shot.description) push(`      Action: ${shot.description}`)
            if (shot.notes) push(`      Note: ${shot.notes}`)
          })
        }
        push("")
      })
    }

    push(`Generated: ${new Date().toLocaleString()}`)

    const safeTitle = production.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "callsheet"

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${safeTitle}-callsheet.txt`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const sceneList = production.scenes

  const renderShotCard = (
    sceneIdx: number,
    sceneId: number,
    sceneNumber: number,
    shot: VideoProductionDetail["scenes"][number]["shots"][number],
  ) => {
    const isDone = !!shotDone[shot.id]
    const sceneCast = getSceneCast(sceneId)

    return (
      <div
        key={shot.id}
        className={[
          "rounded-lg border bg-white shadow-sm overflow-hidden transition-all",
          isDone ? "border-emerald-300 bg-emerald-50/40" : "border-gray-200",
        ].join(" ")}
      >
        <div className="bg-gray-50 px-4 py-2 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="bg-gray-900 text-white text-xs font-bold px-2 py-1 rounded">
              Shot {sceneNumber}.{shot.shot_number}
            </span>
            <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
              {shot.shot_type ? SHOT_TYPE_LABELS[shot.shot_type] ?? shot.shot_type : "General"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleShot(shot.id)}
            className={[
              "print:hidden text-xs px-3 py-1 rounded-full border font-semibold flex items-center gap-1.5",
              isDone
                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                : "bg-white text-gray-600 border-gray-300 hover:bg-gray-100",
            ].join(" ")}
          >
            {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
            {isDone ? "Done" : "Pending"}
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4 p-4">
          <div className="space-y-1 md:col-span-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Action</p>
            <p className="text-sm text-gray-700 leading-relaxed">{shot.description || "No action details."}</p>
          </div>

          <div className="space-y-1 md:col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Dialogue / Direction</p>
            <div className="bg-amber-50/60 p-3 rounded border border-amber-100">
              <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">
                {shot.notes || sceneList[sceneIdx]?.script_text || "No dialogue notes."}
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 pb-3 text-xs text-gray-500 flex flex-wrap gap-3">
          <span>Angle: {shot.camera_angle?.replace("_", " ") || "—"}</span>
          <span>Move: {shot.camera_movement || "—"}</span>
          <span>Duration: {shot.duration_sec ? `${shot.duration_sec}s` : "—"}</span>
          <span>
            Actors: {sceneCast.length ? sceneCast.map((member) => member.character_name || member.name).join(", ") : "—"}
          </span>
          {sceneList[sceneIdx]?.time_of_day && (
            <span>Time: {sceneList[sceneIdx].time_of_day}</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="print:hidden sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-amber-700 text-white font-bold px-3 py-1.5 rounded-md text-xs tracking-wide">LBC CALLSHEET</div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">Production</p>
              <p className="font-semibold truncate">{production.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportAsText}
              className="flex items-center gap-2 bg-white text-gray-800 border border-gray-300 px-4 py-2 rounded text-sm hover:bg-gray-50 transition-colors"
            >
              <FileText className="h-4 w-4" /> Export Text
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded text-sm hover:bg-gray-800 transition-colors"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8" id="print-header-stats">
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm flex items-center gap-3">
            <div className="bg-blue-50 text-blue-600 p-2.5 rounded-lg"><Users className="h-5 w-5" /></div>
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase">Lead Cast</p>
              <p className="font-bold text-gray-900">{leadCast}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm flex items-center gap-3">
            <div className="bg-purple-50 text-purple-600 p-2.5 rounded-lg"><MapPin className="h-5 w-5" /></div>
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase">Main Location</p>
              <p className="font-bold text-gray-900">{leadLocation}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm flex items-center gap-3">
            <div className="bg-amber-50 text-amber-700 p-2.5 rounded-lg"><Film className="h-5 w-5" /></div>
            <div>
              <p className="text-xs text-gray-500 font-medium uppercase">Costume / Note</p>
              <p className="font-bold text-gray-900 line-clamp-1">{leadOutfit}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden print:hidden">
              <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Progress</h2>
              </div>
              <div className="p-5">
                <div className="flex items-end justify-between mb-2">
                  <span className="text-sm text-gray-500">Shot Completion</span>
                  <span className="text-2xl font-black text-gray-900">{progressPct}%</span>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="text-sm text-gray-600 mt-3">
                  <strong>{completedShots}</strong> of <strong>{totalShots}</strong> shots done
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden print:hidden">
              <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Scenes</h2>
              </div>
              <div className="flex flex-col">
                {sceneList.map((scene, idx) => {
                  const sceneShots = scene.shots ?? []
                  const sceneDone = sceneShots.filter((shot) => !!shotDone[shot.id]).length
                  const isActive = activeScene === idx

                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => setActiveScene(idx)}
                      className={[
                        "w-full text-left px-4 py-3 border-b border-gray-100 flex items-center justify-between transition",
                        isActive ? "bg-amber-50 border-l-4 border-l-amber-700" : "hover:bg-gray-50",
                      ].join(" ")}
                    >
                      <span className="font-medium text-sm truncate pr-3">{scene.name || `Scene ${scene.scene_number}`}</span>
                      <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">
                        {sceneDone}/{sceneShots.length}
                      </span>
                    </button>
                  )
                })}

                <button
                  type="button"
                  onClick={() => setActiveScene("all")}
                  className={[
                    "w-full text-center px-4 py-3 font-bold text-sm transition",
                    activeScene === "all" ? "bg-amber-50 text-amber-800" : "text-blue-700 hover:bg-gray-50",
                  ].join(" ")}
                >
                  View All Scenes
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Tasks</h2>
              </div>
              <div className="p-3 space-y-1">
                {production.checklist.length === 0 && (
                  <p className="text-sm text-gray-500 px-2 py-2">No checklist items.</p>
                )}
                {production.checklist.map((item) => (
                  <label key={item.id} className="flex items-start gap-3 p-2.5 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!taskDone[item.id]}
                      onChange={() => toggleTask(item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300"
                    />
                    <span className={[
                      "text-sm",
                      taskDone[item.id] ? "line-through text-gray-400" : "text-gray-700",
                    ].join(" ")}
                    >
                      {item.title}
                      <span className="block text-xs text-gray-500 mt-0.5">
                        {CHECKLIST_PHASE_LABELS[item.phase as ChecklistPhase] ?? item.phase}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Props</h2>
              </div>
              <div className="p-3 space-y-1">
                {(production.props ?? []).length === 0 && (
                  <p className="text-sm text-gray-500 px-2 py-2">No props listed.</p>
                )}
                {(production.props ?? []).map((prop) => (
                  <label key={prop.id} className="flex items-start gap-3 p-2.5 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!propDone[prop.id]}
                      onChange={() => toggleProp(prop.id)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300"
                    />
                    <span className={[
                      "text-sm",
                      propDone[prop.id] ? "line-through text-gray-400" : "text-gray-700",
                    ].join(" ")}
                    >
                      {prop.name}
                      <span className="block text-xs text-gray-500 mt-0.5">
                        Qty {prop.quantity}{prop.scene_number ? ` · Scene ${prop.scene_number}` : ""}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </aside>

          <section className="lg:col-span-8">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden lg:sticky lg:top-20">
              <div className="bg-gray-50 px-6 py-5 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h1 className="text-2xl font-black leading-tight flex items-center gap-2">
                    <Clapperboard className="h-6 w-6 text-amber-700" />
                    {activeScene === "all" ? "Full Script View" : (sceneList[activeScene]?.name || `Scene ${sceneList[activeScene]?.scene_number}`)}
                  </h1>
                  <p className="text-sm text-gray-600 mt-1">
                    {production.video_type ? VIDEO_TYPE_LABELS[production.video_type as VideoType] : "Video Production"}
                    {production.format ? ` · ${production.format}` : ""}
                    {production.duration_min ? ` · ${production.duration_min} min` : ""}
                    {shootDateStr ? ` · ${shootDateStr}` : ""}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="inline-flex border-2 border-gray-900 px-3 py-1.5 text-xs font-bold uppercase tracking-wide bg-white">
                    {PRODUCTION_STATUS_LABELS[production.status as ProductionStatus]}
                  </div>
                  {production.director && (
                    <p className="text-sm text-gray-600 mt-2 flex items-center justify-end gap-1.5">
                      <Film className="h-4 w-4" /> {production.director}
                    </p>
                  )}
                </div>
              </div>

              {activeScene !== "all" && sceneList[activeScene] && (
                <div className="px-6 py-3 bg-amber-50 border-b border-amber-100 flex gap-3 items-start print:hidden">
                  <span className="text-base">✍️</span>
                  <textarea
                    value={sceneNotes[sceneList[activeScene].id] ?? ""}
                    onChange={(e) => setSceneNotes((prev) => ({ ...prev, [sceneList[activeScene].id]: e.target.value }))}
                    className="w-full bg-transparent border-none focus:ring-0 resize-none text-sm text-gray-700 placeholder-amber-700/60 outline-none"
                    rows={2}
                    placeholder="Director note for this scene..."
                  />
                </div>
              )}

              <div className="p-6 space-y-6 bg-gray-50/60 max-h-[700px] overflow-y-auto">
                {production.brief && activeScene === "all" && (
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Project Brief</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{production.brief}</p>
                  </div>
                )}

                {activeScene === "all" && sceneList.map((scene, sceneIdx) => (
                  <div key={scene.id} className="space-y-3">
                    <div className="border-b-2 border-amber-700 pb-2">
                      <h3 className="text-lg font-bold text-amber-800">Scene {scene.scene_number}: {scene.name || "Untitled"}</h3>
                      <p className="text-xs text-gray-600 mt-1">
                        {scene.interior_exterior || "—"} · {scene.location_name || "No location"}
                        {scene.time_of_day ? ` · ${scene.time_of_day}` : ""}
                        {scene.duration_min ? ` · ~${scene.duration_min} min` : ""}
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        Cast: {getSceneCast(scene.id).length
                          ? getSceneCast(scene.id).map((member) => member.character_name || member.name).join(", ")
                          : "—"}
                      </p>
                      {Object.entries(getActorScriptMap(scene)).some(([, lines]) => lines.length > 0) && (
                        <p className="text-xs text-gray-600 mt-1">
                          Actor Script: {Object.entries(getActorScriptMap(scene))
                            .filter(([, lines]) => lines.length > 0)
                            .map(([actorLabel, lines]) => `${actorLabel} (${lines.length})`)
                            .join(" · ")}
                        </p>
                      )}
                      {scene.description && <p className="text-sm text-gray-700 mt-2">{scene.description}</p>}
                    </div>

                    {(scene.shots ?? []).map((shot) => renderShotCard(sceneIdx, scene.id, scene.scene_number, shot))}
                  </div>
                ))}

                {typeof activeScene === "number" && sceneList[activeScene] && (
                  <>
                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Scene Cast</p>
                      <p className="text-sm text-gray-700">
                        {getSceneCast(sceneList[activeScene].id).length
                          ? getSceneCast(sceneList[activeScene].id).map((member) => member.character_name || member.name).join(", ")
                          : "No cast mapped to this scene yet."}
                      </p>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Actor Script Breakdown</p>
                      {Object.entries(getActorScriptMap(sceneList[activeScene])).filter(([, lines]) => lines.length > 0).length === 0 && (
                        <p className="text-sm text-gray-500">Use script lines in format Actor: dialogue to track who says each line.</p>
                      )}
                      <div className="space-y-3">
                        {Object.entries(getActorScriptMap(sceneList[activeScene]))
                          .filter(([, lines]) => lines.length > 0)
                          .map(([actorLabel, lines]) => (
                            <div key={actorLabel} className="border border-gray-200 rounded p-3">
                              <p className="text-sm font-semibold text-gray-900">{actorLabel}</p>
                              <ul className="mt-2 space-y-1 text-sm text-gray-700">
                                {lines.map((line, idx) => (
                                  <li key={`${actorLabel}-${idx}`}>• {line}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                      </div>
                    </div>

                    {sceneList[activeScene].script_text && (
                      <div className="bg-white border border-amber-100 rounded-lg p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">Scene Script</p>
                        <pre className="text-sm whitespace-pre-wrap leading-relaxed text-gray-900 font-mono">
                          {sceneList[activeScene].script_text}
                        </pre>
                      </div>
                    )}

                    {(sceneList[activeScene].shots ?? []).map((shot) => renderShotCard(activeScene, sceneList[activeScene].id, sceneList[activeScene].scene_number, shot))}
                  </>
                )}
              </div>
            </div>
          </section>
        </div>

        {production.cast.length > 0 && (
          <section className="mt-8 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden break-inside-avoid">
            <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
                <Users className="h-4 w-4" /> Cast Call Times
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left px-4 py-2.5 font-semibold">Name</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Character</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Role</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Call Time</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {production.cast.map((c) => (
                    <tr key={c.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-2.5 font-medium">{c.name}</td>
                      <td className="px-4 py-2.5 text-gray-600 italic">{c.character_name ?? "—"}</td>
                      <td className="px-4 py-2.5 text-gray-600">{c.role ?? "—"}</td>
                      <td className="px-4 py-2.5">
                        {c.call_time ? <span className="inline-flex items-center gap-1 font-mono font-bold"><Clock className="h-3.5 w-3.5" />{c.call_time}</span> : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">{c.email || c.phone || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {production.locations.length > 0 && (
          <section className="mt-8 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden break-inside-avoid">
            <div className="bg-gray-50 px-5 py-3 border-b border-gray-200">
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Locations
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {production.locations.map((loc) => (
                <div key={loc.id} className="border border-gray-200 rounded p-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold">{loc.name}</p>
                      {loc.address && <p className="text-sm text-gray-600 mt-0.5 whitespace-pre-wrap">{loc.address}</p>}
                      {loc.notes && <p className="text-xs text-gray-500 mt-1">{loc.notes}</p>}
                    </div>
                    <div className="text-right text-sm text-gray-600 shrink-0">
                      {loc.shoot_date && <p>{new Date(loc.shoot_date).toLocaleDateString()}</p>}
                      {loc.call_time && <p className="font-mono font-bold text-gray-900">{loc.call_time}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="text-xs text-gray-400 text-center mt-10 print:mt-6">
          <p>This call sheet is confidential. Do not share.</p>
          <p className="mt-1">Generated for <strong>{production.title}</strong> · {new Date().toLocaleDateString()}</p>
        </footer>
      </main>

      {/* Print styles */}
      <style jsx global>{`
        @media print {
          @page { margin: 1cm; }
          html, body { background: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print\:hidden { display: none !important; }
          #print-header-stats { display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem !important; }
          main { max-width: 100% !important; padding: 0 !important; }
          .lg\:col-span-8 { width: 100% !important; }
          .lg\:col-span-4 { display: flex !important; flex-wrap: wrap !important; gap: 0.5rem !important; }
        }
      `}</style>
    </div>
  )
}
