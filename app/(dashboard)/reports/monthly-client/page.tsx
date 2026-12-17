"use client";

import { useEffect, useState, useMemo } from "react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ExternalLink,
  RefreshCw,
  Building2,
  Calendar,
  Maximize2,
  Minimize2,
  Edit3,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  MessageSquare,
} from "lucide-react";

interface ClientOption {
  id: number;
  company_name: string;
}

// Generate months from 2025 to 2027 so users can seamlessly browse any previous month
const MONTHS_LIST: { ym: string; label: string }[] = [];
for (let y = 2025; y <= 2027; y++) {
  for (let m = 1; m <= 12; m++) {
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    const date = new Date(y, m - 1, 1);
    const label = date.toLocaleString("en-US", { month: "long", year: "numeric" });
    MONTHS_LIST.push({ ym, label });
  }
}

export default function MonthlyDigitalClientReportPage() {
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-10");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [iframeKey, setIframeKey] = useState<number>(0);

  // Key-in Dialog State
  const [isEditDialogOpen, setIsEditDialogOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>("");

  // Strategic Insights Lists
  const [highlights, setHighlights] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<string[]>([]);
  const [solutions, setSolutions] = useState<string[]>([]);
  const [focusNextMonth, setFocusNextMonth] = useState<string[]>([]);

  const [newHighlight, setNewHighlight] = useState<string>("");
  const [newChallenge, setNewChallenge] = useState<string>("");
  const [newSolution, setNewSolution] = useState<string>("");
  const [newFocus, setNewFocus] = useState<string>("");

  // Paid Ads & Marketing Metrics
  const [adSpend, setAdSpend] = useState<string>("");
  const [adConversations, setAdConversations] = useState<string>("");
  const [adCpr, setAdCpr] = useState<string>("");
  const [adReach, setAdReach] = useState<string>("");

  // Content & Sales Metrics
  const [totalViews, setTotalViews] = useState<string>("");
  const [totalInteractions, setTotalInteractions] = useState<string>("");
  const [inquiriesCount, setInquiriesCount] = useState<string>("");
  const [ordersCount, setOrdersCount] = useState<string>("");

  // Load clients list on mount
  useEffect(() => {
    let mounted = true;
    async function loadClients() {
      try {
        const res = await apiClient.request<{ success: boolean; data: ClientOption[] }>("/reports/monthly-client/clients");
        if (mounted && res && res.data) {
          setClients(res.data);
          const magicIron = res.data.find((c) => c.company_name.toLowerCase().includes("magic iron"));
          if (magicIron) {
            setSelectedClientId(magicIron.id);
          } else if (res.data.length > 0) {
            setSelectedClientId(res.data[0].id);
          }
        }
      } catch (err: any) {
        console.error("Failed to load clients:", err);
      }
    }
    loadClients();
    return () => {
      mounted = false;
    };
  }, []);

  // Listen for iframe month/client changes or edit requests
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "MCR_FILTER_CHANGE") {
        if (e.data.clientId && Number(e.data.clientId) !== selectedClientId) {
          setSelectedClientId(Number(e.data.clientId));
        }
        if (e.data.month && e.data.month !== selectedMonth) {
          setSelectedMonth(e.data.month);
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [selectedClientId, selectedMonth]);

  // Compute live report URL on same-origin (proxied to backend through port 5000)
  const reportUrl = useMemo(() => {
    if (!selectedClientId) return "";
    return `/api/reports/monthly-client/html?client_id=${selectedClientId}&month=${selectedMonth}`;
  }, [selectedClientId, selectedMonth]);

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  const openInNewTab = () => {
    if (reportUrl) {
      window.open(reportUrl, "_blank");
    }
  };

  // Open Key-in Dialog and load current stored values for the selected month & client
  const openEditDialog = async () => {
    if (!selectedClientId) return;
    try {
      const res = await apiClient.request<{
        success: boolean;
        data: {
          highlights?: Array<{ text?: string } | string>;
          challenges?: Array<{ text?: string } | string>;
          solutions?: Array<{ text?: string } | string>;
          focusNextMonth?: Array<{ text?: string } | string>;
          savedReport?: {
            ad_spend?: number | string;
            ad_conversations?: number;
            ad_cpr?: number | string;
            ad_reach?: number;
            total_views?: string;
            total_interactions?: string;
            inquiries_count?: number;
            orders_count?: number;
          } | null;
        };
      }>(`/reports/monthly-client/data?client_id=${selectedClientId}&month=${selectedMonth}`);

      if (res && res.data) {
        setHighlights((res.data.highlights || []).map((h) => (typeof h === "object" ? h.text || "" : h)));
        setChallenges((res.data.challenges || []).map((c) => (typeof c === "object" ? c.text || "" : c)));
        setSolutions((res.data.solutions || []).map((s) => (typeof s === "object" ? s.text || "" : s)));
        setFocusNextMonth((res.data.focusNextMonth || []).map((f) => (typeof f === "object" ? f.text || "" : f)));

        const sr = res.data.savedReport;
        if (sr) {
          setAdSpend(sr.ad_spend !== null && sr.ad_spend !== undefined ? String(sr.ad_spend) : "");
          setAdConversations(sr.ad_conversations !== null && sr.ad_conversations !== undefined ? String(sr.ad_conversations) : "");
          setAdCpr(sr.ad_cpr !== null && sr.ad_cpr !== undefined ? String(sr.ad_cpr) : "");
          setAdReach(sr.ad_reach !== null && sr.ad_reach !== undefined ? String(sr.ad_reach) : "");
          setTotalViews(sr.total_views || "");
          setTotalInteractions(sr.total_interactions || "");
          setInquiriesCount(sr.inquiries_count !== null && sr.inquiries_count !== undefined ? String(sr.inquiries_count) : "");
          setOrdersCount(sr.orders_count !== null && sr.orders_count !== undefined ? String(sr.orders_count) : "");
        } else {
          setAdSpend("");
          setAdConversations("");
          setAdCpr("");
          setAdReach("");
          setTotalViews("");
          setTotalInteractions("");
          setInquiriesCount("");
          setOrdersCount("");
        }
      }
    } catch (e) {
      console.error("Failed to load existing insights:", e);
    }
    setIsEditDialogOpen(true);
  };

  const handleSaveInsights = async () => {
    if (!selectedClientId) return;
    setIsSaving(true);
    setSaveSuccessMsg("");

    try {
      const res = await apiClient.request<{ success: boolean; message: string }>("/reports/monthly-client/save-insights", {
        method: "POST",
        body: JSON.stringify({
          client_id: selectedClientId,
          month: selectedMonth,
          highlights: highlights.map((txt) => ({ text: txt, role: "Agency Team" })),
          challenges: challenges.map((txt) => ({ text: txt, role: "Account Lead" })),
          solutions: solutions.map((txt) => ({ text: txt, role: "Operations Lead" })),
          focus_next_month: focusNextMonth.map((txt) => ({ text: txt, role: "Strategy Lead" })),
          ad_spend: adSpend ? parseFloat(adSpend) : null,
          ad_conversations: adConversations ? parseInt(adConversations) : null,
          ad_cpr: adCpr ? parseFloat(adCpr) : null,
          ad_reach: adReach ? parseInt(adReach) : null,
          total_views: totalViews.trim() || null,
          total_interactions: totalInteractions.trim() || null,
          inquiries_count: inquiriesCount ? parseInt(inquiriesCount) : null,
          orders_count: ordersCount ? parseInt(ordersCount) : null,
        }),
      });

      if (res && res.success) {
        setSaveSuccessMsg("Saved successfully to system database!");
        setIframeKey((k) => k + 1);
        setTimeout(() => {
          setIsEditDialogOpen(false);
          setSaveSuccessMsg("");
        }, 1200);
      }
    } catch (err: any) {
      console.error("Failed to save insights:", err);
      alert("Error saving insights: " + (err.message || "Please check connection"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={`flex flex-col bg-slate-100 ${isFullscreen ? "fixed inset-0 z-50 bg-white" : "min-h-[calc(100vh-6rem)]"}`}>
      {/* ── TOP CONTROL BAR ── */}
      <div className="bg-white border-b border-slate-200 px-4 md:px-6 py-2 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Client Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-2xs">
            <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-xs font-bold text-slate-500 uppercase">Client:</span>
            <select
              value={selectedClientId ?? ""}
              onChange={(e) => {
                setSelectedClientId(Number(e.target.value));
                setIframeKey((k) => k + 1);
              }}
              className="bg-transparent text-sm font-extrabold text-slate-900 outline-none cursor-pointer pr-1"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company_name}
                </option>
              ))}
            </select>
          </div>

          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-2xs">
            <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-xs font-bold text-slate-500 uppercase">Period:</span>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setIframeKey((k) => k + 1);
              }}
              className="bg-transparent text-sm font-bold text-slate-800 outline-none cursor-pointer pr-1"
            >
              {MONTHS_LIST.map((m) => (
                <option key={m.ym} value={m.ym}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Key In Data Button */}
          <Button
            variant="default"
            size="sm"
            onClick={openEditDialog}
            className="h-8 gap-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
            title="Edit and Key In Data (Strategic Roadmap, Paid Ads, Leads, Views)"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Key In Data</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIframeKey((k) => k + 1)}
            className="h-8 gap-1.5 text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50"
            title="Reload report"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Reload</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={openInNewTab}
            className="h-8 gap-1.5 text-xs font-semibold text-blue-600 border-blue-200 hover:bg-blue-50"
            title="Open in new window"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Standalone</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
            className="h-8 gap-1.5 text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
          </Button>
        </div>
      </div>

      {/* ── EMBEDDED REPORT IFRAME (100% Exact Replica of HTML Template) ── */}
      <div className="flex-1 w-full bg-slate-50 relative">
        {reportUrl ? (
          <iframe
            key={iframeKey}
            src={reportUrl}
            title="Monthly Digital Client Report"
            className="w-full h-full border-0"
            style={{ width: "100%", height: isFullscreen ? "calc(100vh - 48px)" : "calc(100vh - 110px)", minHeight: "750px" }}
          />
        ) : (
          <div className="flex items-center justify-center h-64 text-sm text-slate-500">
            Loading report parameters...
          </div>
        )}
      </div>

      {/* ── KEY-IN REPORT DATA DIALOG ── */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-blue-600" />
              Key In Report Data by Yourself
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Key in your real strategic roadmap, paid advertising metrics, and inquiries. Saved numbers are stored in the system database and reflected in the live report.
            </p>
          </DialogHeader>

          <Tabs defaultValue="roadmap" className="w-full mt-3">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="roadmap" className="text-xs font-bold">
                1. Strategic Roadmap
              </TabsTrigger>
              <TabsTrigger value="ads" className="text-xs font-bold">
                2. Paid Advertising
              </TabsTrigger>
              <TabsTrigger value="content" className="text-xs font-bold">
                3. Views & Inquiries
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: STRATEGIC ROADMAP */}
            <TabsContent value="roadmap" className="space-y-4 mt-4">
              <Tabs defaultValue="highlights" className="w-full">
                <TabsList className="grid grid-cols-4 w-full bg-slate-100">
                  <TabsTrigger value="highlights" className="text-xs">
                    Highlights ({highlights.length})
                  </TabsTrigger>
                  <TabsTrigger value="challenges" className="text-xs">
                    Challenges ({challenges.length})
                  </TabsTrigger>
                  <TabsTrigger value="solutions" className="text-xs">
                    Solutions ({solutions.length})
                  </TabsTrigger>
                  <TabsTrigger value="focus" className="text-xs">
                    Next Month ({focusNextMonth.length})
                  </TabsTrigger>
                </TabsList>

                {/* HIGHLIGHTS */}
                <TabsContent value="highlights" className="space-y-2 mt-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHighlight}
                      onChange={(e) => setNewHighlight(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newHighlight.trim()) {
                          setHighlights([...highlights, newHighlight.trim()]);
                          setNewHighlight("");
                        }
                      }}
                      placeholder="Type a key highlight and press Enter or Add..."
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (newHighlight.trim()) {
                          setHighlights([...highlights, newHighlight.trim()]);
                          setNewHighlight("");
                        }
                      }}
                      className="bg-blue-600 text-white font-bold text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  {highlights.length === 0 ? (
                    <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-400">
                      Empty. The report will display an empty state for Highlights.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {highlights.map((h, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 p-2 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs text-slate-800">
                          <span className="flex-1">{h}</span>
                          <button onClick={() => setHighlights(highlights.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* CHALLENGES */}
                <TabsContent value="challenges" className="space-y-2 mt-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newChallenge}
                      onChange={(e) => setNewChallenge(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newChallenge.trim()) {
                          setChallenges([...challenges, newChallenge.trim()]);
                          setNewChallenge("");
                        }
                      }}
                      placeholder="Type a main challenge and press Enter or Add..."
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-amber-600"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (newChallenge.trim()) {
                          setChallenges([...challenges, newChallenge.trim()]);
                          setNewChallenge("");
                        }
                      }}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  {challenges.length === 0 ? (
                    <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-400">
                      Empty. The report will display an empty state for Challenges.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {challenges.map((c, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 p-2 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-slate-800">
                          <span className="flex-1">{c}</span>
                          <button onClick={() => setChallenges(challenges.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* SOLUTIONS */}
                <TabsContent value="solutions" className="space-y-2 mt-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSolution}
                      onChange={(e) => setNewSolution(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newSolution.trim()) {
                          setSolutions([...solutions, newSolution.trim()]);
                          setNewSolution("");
                        }
                      }}
                      placeholder="Type an action solution and press Enter or Add..."
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (newSolution.trim()) {
                          setSolutions([...solutions, newSolution.trim()]);
                          setNewSolution("");
                        }
                      }}
                      className="bg-blue-600 text-white font-bold text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  {solutions.length === 0 ? (
                    <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-400">
                      Empty. The report will display an empty state for Solutions.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {solutions.map((s, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800">
                          <span className="flex-1">{s}</span>
                          <button onClick={() => setSolutions(solutions.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* FOCUS */}
                <TabsContent value="focus" className="space-y-2 mt-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFocus}
                      onChange={(e) => setNewFocus(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newFocus.trim()) {
                          setFocusNextMonth([...focusNextMonth, newFocus.trim()]);
                          setNewFocus("");
                        }
                      }}
                      placeholder="Type focus area for next month..."
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-purple-600"
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (newFocus.trim()) {
                          setFocusNextMonth([...focusNextMonth, newFocus.trim()]);
                          setNewFocus("");
                        }
                      }}
                      className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  {focusNextMonth.length === 0 ? (
                    <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-400">
                      Empty. The report will display an empty state for Next Month Focus.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {focusNextMonth.map((f, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 p-2 bg-purple-50/70 border border-purple-200 rounded-lg text-xs text-slate-800">
                          <span className="flex-1">{f}</span>
                          <button onClick={() => setFocusNextMonth(focusNextMonth.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600 p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* TAB 2: PAID ADVERTISING */}
            <TabsContent value="ads" className="space-y-3 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Total Ad Spend ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={adSpend}
                    onChange={(e) => setAdSpend(e.target.value)}
                    placeholder="e.g. 350.00"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Messaging Conversations / Leads</label>
                  <input
                    type="number"
                    value={adConversations}
                    onChange={(e) => setAdConversations(e.target.value)}
                    placeholder="e.g. 192"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Cost Per Result (CPR in $)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={adCpr}
                    onChange={(e) => setAdCpr(e.target.value)}
                    placeholder="e.g. 1.82"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Total Unique Reach</label>
                  <input
                    type="number"
                    value={adReach}
                    onChange={(e) => setAdReach(e.target.value)}
                    placeholder="e.g. 26450"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-400 italic">
                If left blank, Section 04 will show $0.00 spend with "No paid advertising campaigns deployed".
              </p>
            </TabsContent>

            {/* TAB 3: CONTENT & INQUIRIES */}
            <TabsContent value="content" className="space-y-3 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Total Content / Video Views</label>
                  <input
                    type="text"
                    value={totalViews}
                    onChange={(e) => setTotalViews(e.target.value)}
                    placeholder="e.g. 54,862"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Total Interactions (Likes, Shares)</label>
                  <input
                    type="text"
                    value={totalInteractions}
                    onChange={(e) => setTotalInteractions(e.target.value)}
                    placeholder="e.g. 1,400+"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Total Customer Inquiries</label>
                  <input
                    type="number"
                    value={inquiriesCount}
                    onChange={(e) => setInquiriesCount(e.target.value)}
                    placeholder="e.g. 382"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">Confirmed Customer Orders</label>
                  <input
                    type="number"
                    value={ordersCount}
                    onChange={(e) => setOrdersCount(e.target.value)}
                    placeholder="e.g. 147"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2">
              {saveSuccessMsg && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> {saveSuccessMsg}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveInsights}
                disabled={isSaving}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5"
              >
                <Save className="w-4 h-4" />
                {isSaving ? "Saving..." : "Save Data to Database"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
