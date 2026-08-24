import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MagnifyingGlass, ArrowRight, Sparkle } from "@phosphor-icons/react";
import api, { money } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Stars, SectionTitle, StatusPill } from "@/components/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function ProCard({ p, onClick }) {
  return (
    <motion.button initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
      onClick={onClick} data-testid={`pro-card-${p.id}`}
      className="card-flat overflow-hidden text-left">
      <div className="relative">
        <img src={p.avatar} alt={p.name} className="w-full h-36 object-cover" />
        {p.online && <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-medium"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online</span>}
      </div>
      <div className="p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display font-bold truncate">{p.name}</p>
          <Stars value={p.rating} size={12} />
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">{p.headline}</p>
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-muted-foreground">{p.experience_years} yrs exp</span>
          <span className="text-sm font-semibold">{money(p.consult_price)}</span>
        </div>
      </div>
    </motion.button>
  );
}

export default function CustomerHome() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [cats, setCats] = useState([]);
  const [pros, setPros] = useState([]);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    api.get("/categories").then((r) => setCats(r.data)).catch(() => {});
    api.get("/professionals?sort=rating").then((r) => setPros(r.data.slice(0, 8))).catch(() => {});
    api.get("/consultations").then((r) => setRecent(r.data.slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div className="space-y-10">
      {/* Hero search */}
      <section className="rounded-xl bg-primary text-primary-foreground p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute inset-0 grid-lines opacity-10" />
        <div className="relative">
          <p className="eyebrow text-primary-foreground/60 mb-2">Welcome back, {user?.name?.split(" ")[0]}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-black max-w-lg">What do you need help with today?</h1>
          <form onSubmit={(e) => { e.preventDefault(); nav(`/search?q=${encodeURIComponent(q)}`); }}
            className="mt-6 flex gap-2 max-w-xl">
            <div className="relative flex-1">
              <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <Input data-testid="home-search-input" value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Try ‘GST registration’ or ‘income tax notice’"
                className="pl-10 h-12 bg-background text-foreground" />
            </div>
            <Button type="submit" className="h-12 px-6 rounded-md" variant="secondary" data-testid="home-search-btn">Search</Button>
          </form>
        </div>
      </section>

      {/* Categories */}
      <section>
        <SectionTitle eyebrow="Browse by service" title="Popular categories"
          action={<Button variant="ghost" size="sm" onClick={() => nav("/search")} data-testid="see-all-cas">See all CAs <ArrowRight size={15} className="ml-1" /></Button>} />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {cats.map((c) => (
            <button key={c.id} onClick={() => nav(`/search?expertise=${encodeURIComponent(c.name)}`)} data-testid={`home-cat-${c.slug}`}
              className="card-flat p-4 text-left hover:border-accent">
              <p className="font-display font-semibold text-sm">{c.name}</p>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Recent */}
      {recent.length > 0 && (
        <section>
          <SectionTitle title="Your recent consultations"
            action={<Button variant="ghost" size="sm" onClick={() => nav("/consultations")}>View all</Button>} />
          <div className="grid sm:grid-cols-3 gap-3">
            {recent.map((c) => (
              <button key={c.id} onClick={() => nav("/consultations")} className="card-flat p-4 text-left" data-testid={`home-recent-${c.id}`}>
                <div className="flex items-center justify-between">
                  <p className="font-medium truncate">{c.professional_name}</p>
                  <StatusPill status={c.status} />
                </div>
                <p className="text-xs text-muted-foreground mt-1 capitalize">{c.mode} · {money(c.price)}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recommended */}
      <section>
        <SectionTitle eyebrow={<span className="inline-flex items-center gap-1"><Sparkle size={12} weight="fill" /> Recommended</span>} title="Top-rated Chartered Accountants" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {pros.map((p) => <ProCard key={p.id} p={p} onClick={() => nav(`/ca/${p.id}`)} />)}
        </div>
      </section>
    </div>
  );
}
