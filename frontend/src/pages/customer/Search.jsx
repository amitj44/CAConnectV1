import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MagnifyingGlass, SlidersHorizontal, Sparkle, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Stars, Loading, Empty } from "@/components/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

const EXPERTISE = ["Income Tax", "GST Registration", "GST Compliance", "ITR Filing", "Tax Notices",
  "TDS", "Company Incorporation", "ROC/MCA", "Accounting", "Bookkeeping", "International Tax",
  "Foreign Assets", "Tax Planning", "Advisory", "Audit"];
const LANGS = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Marathi", "Gujarati", "Bengali"];

export default function Search() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [expertise, setExpertise] = useState(params.get("expertise") || "any");
  const [language, setLanguage] = useState("any");
  const [sort, setSort] = useState("rating");
  const [items, setItems] = useState(null);
  const [aiQuery, setAiQuery] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    setItems(null);
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (expertise !== "any") p.set("expertise", expertise);
    if (language !== "any") p.set("language", language);
    p.set("sort", sort);
    try {
      const { data } = await api.get(`/professionals?${p.toString()}`);
      setItems(data);
    } catch { setItems([]); }
  }, [q, expertise, language, sort]);

  useEffect(() => { load(); }, [expertise, language, sort]); // eslint-disable-line

  const runAi = async () => {
    if (!aiQuery.trim()) return;
    try {
      const { data } = await api.post("/ai/match", { query: aiQuery });
      setAiResult(data);
      toast.success(`Matched to ${data.category}`);
    } catch (e) { toast.error(apiErr(e)); }
  };

  const list = aiResult ? aiResult.matches : items;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Find a Chartered Accountant</h1>
        <p className="text-muted-foreground mt-1">Browse verified professionals by expertise, language & price.</p>
      </div>

      {/* AI match */}
      <div className="card-flat p-4 sm:p-5 bg-accent/5 border-accent/30">
        <p className="text-sm font-medium flex items-center gap-1.5 mb-2"><Sparkle weight="fill" className="text-accent" size={16} /> Not sure who to pick? Describe your problem</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input data-testid="ai-match-input" value={aiQuery} onChange={(e) => setAiQuery(e.target.value)}
            placeholder="e.g. I got an income tax notice about foreign shares" className="bg-background" />
          <Button onClick={runAi} data-testid="ai-match-btn" className="shrink-0">Match me</Button>
          {aiResult && <Button variant="ghost" onClick={() => setAiResult(null)} data-testid="ai-clear"><X size={16} className="mr-1" />Clear</Button>}
        </div>
        {aiResult && (
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            <span className="text-muted-foreground">Recommended expertise:</span>
            {aiResult.recommended_expertise.map((e) => <Badge key={e} variant="secondary">{e}</Badge>)}
          </div>
        )}
      </div>

      {/* Search + filters */}
      {!aiResult && (
        <div className="flex flex-col sm:flex-row gap-2">
          <form onSubmit={(e) => { e.preventDefault(); load(); }} className="relative flex-1">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <Input data-testid="search-input" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" placeholder="Search by name, city or expertise" />
          </form>
          <Button variant="outline" className="sm:hidden" onClick={() => setShowFilters((v) => !v)} data-testid="toggle-filters"><SlidersHorizontal size={16} className="mr-1.5" />Filters</Button>
          <div className={`${showFilters ? "grid" : "hidden"} sm:flex grid-cols-1 gap-2`}>
            <Select value={expertise} onValueChange={setExpertise}>
              <SelectTrigger className="w-full sm:w-44" data-testid="filter-expertise"><SelectValue placeholder="Expertise" /></SelectTrigger>
              <SelectContent><SelectItem value="any">All expertise</SelectItem>{EXPERTISE.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="w-full sm:w-36" data-testid="filter-language"><SelectValue placeholder="Language" /></SelectTrigger>
              <SelectContent><SelectItem value="any">Any language</SelectItem>{LANGS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-full sm:w-40" data-testid="filter-sort"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="rating">Top rated</SelectItem>
                <SelectItem value="price_low">Price: low to high</SelectItem>
                <SelectItem value="price_high">Price: high to low</SelectItem>
                <SelectItem value="experience">Most experienced</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {list === null ? <Loading label="Finding professionals" /> :
        list.length === 0 ? <Empty icon={MagnifyingGlass} title="No professionals found" hint="Try adjusting your filters or search terms." /> :
          <>
            <p className="text-sm text-muted-foreground">{list.length} professional{list.length !== 1 ? "s" : ""}</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {list.map((p) => (
                <button key={p.id} onClick={() => nav(`/ca/${p.id}`)} data-testid={`search-pro-${p.id}`} className="card-flat overflow-hidden text-left flex">
                  <img src={p.avatar} alt={p.name} className="w-28 h-full object-cover" />
                  <div className="p-3.5 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display font-bold truncate">{p.name}</p>
                      {p.online && <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{p.city} · {p.experience_years} yrs</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {p.expertise.slice(0, 2).map((e) => <span key={e} className="text-[10px] bg-secondary px-1.5 py-0.5 rounded">{e}</span>)}
                    </div>
                    <div className="flex items-center justify-between mt-2.5">
                      <Stars value={p.rating} size={12} showValue count={p.review_count} />
                      <span className="text-sm font-semibold">{money(p.consult_price)}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>}
    </div>
  );
}
