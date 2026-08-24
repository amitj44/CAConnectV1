import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight, ShieldCheck, ChatCircleText, VideoCamera, FileText,
  Scales, Star, CheckCircle,
} from "@phosphor-icons/react";
import api, { money } from "@/lib/api";
import { Logo, Stars } from "@/components/shared";
import { Button } from "@/components/ui/button";

const STEPS = [
  { icon: ShieldCheck, t: "Find a verified CA", d: "Browse verified Chartered Accountants by expertise, language and price." },
  { icon: VideoCamera, t: "Consult instantly", d: "Book a chat, audio or video consultation and pay securely." },
  { icon: FileText, t: "Get it done", d: "Engage them for ITR, GST, incorporation & compliance cases end-to-end." },
];

export default function Landing() {
  const nav = useNavigate();
  const [cats, setCats] = useState([]);
  const [pros, setPros] = useState([]);

  useEffect(() => {
    api.get("/categories").then((r) => setCats(r.data)).catch(() => {});
    api.get("/professionals?sort=rating").then((r) => setPros(r.data.slice(0, 4))).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="glass sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => nav("/login")} data-testid="landing-login-btn">Log in</Button>
            <Button className="rounded-full" onClick={() => nav("/login")} data-testid="landing-getstarted-btn">
              Get started <ArrowRight className="ml-1" size={16} />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 grid-lines opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="eyebrow mb-4">
              Chartered Accountants · On demand
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-black leading-[0.95]"
            >
              Expert tax & compliance help,{" "}
              <span className="text-accent">without the wait.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}
              className="mt-5 text-base sm:text-lg text-muted-foreground max-w-xl"
            >
              CAConnect matches you with verified Chartered Accountants for instant consultations
              and full-service engagements — ITR, GST, incorporation, notices and more.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}
              className="mt-8 flex flex-wrap gap-3"
            >
              <Button size="lg" className="rounded-full h-12 px-7" onClick={() => nav("/login")} data-testid="hero-cta-consult">
                Consult a CA <ArrowRight className="ml-1.5" size={18} />
              </Button>
              <Button size="lg" variant="outline" className="rounded-full h-12 px-7" onClick={() => nav("/login")} data-testid="hero-cta-join">
                Join as a CA
              </Button>
            </motion.div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Verified professionals", "Secure payments", "Chat, audio & video"].map((f) => (
                <span key={f} className="inline-flex items-center gap-1.5"><CheckCircle weight="fill" className="text-primary" size={16} />{f}</span>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-xl border border-border overflow-hidden bg-card">
              <img
                src="https://images.unsplash.com/photo-1554224154-26032ffc0d07?crop=entropy&cs=srgb&fm=jpg&q=85&w=900"
                alt="Tax and accounting documents" className="w-full h-64 sm:h-80 object-cover"
              />
              <div className="p-5 border-t border-border">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-md bg-primary text-primary-foreground"><Scales weight="fill" size={20} /></span>
                  <div>
                    <p className="font-display font-bold">1,200+ consultations</p>
                    <p className="text-sm text-muted-foreground">delivered by verified CAs</p>
                  </div>
                  <div className="ml-auto"><Stars value={4.9} size={16} /></div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-border">
        <p className="eyebrow mb-2">Services</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold mb-8">Everything a CA can do for you</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {cats.map((c, i) => (
            <motion.button
              key={c.id}
              initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ delay: i * 0.03 }}
              onClick={() => nav("/login")}
              data-testid={`landing-category-${c.slug}`}
              className="card-flat p-4 text-left hover:border-accent"
            >
              <p className="font-display font-semibold">{c.name}</p>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.description}</p>
            </motion.button>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-border">
        <div className="grid md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => (
            <div key={s.t} className="card-flat p-7">
              <div className="flex items-center gap-3 mb-4">
                <span className="mono text-sm text-accent">0{i + 1}</span>
                <span className="grid h-10 w-10 place-items-center rounded-md bg-secondary text-primary"><s.icon size={20} /></span>
              </div>
              <p className="font-display text-lg font-bold">{s.t}</p>
              <p className="text-sm text-muted-foreground mt-1.5">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured CAs */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 border-t border-border">
        <h2 className="font-display text-2xl sm:text-3xl font-bold mb-8">Top-rated professionals</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pros.map((p) => (
            <div key={p.id} className="card-flat overflow-hidden">
              <img src={p.avatar} alt={p.name} className="w-full h-40 object-cover" />
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-display font-bold truncate">{p.name}</p>
                  <Stars value={p.rating} size={13} />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 truncate">{p.headline}</p>
                <p className="mt-3 text-sm font-semibold">{money(p.consult_price)} <span className="text-muted-foreground font-normal">/ session</span></p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-20">
        <div className="rounded-xl bg-primary text-primary-foreground p-10 sm:p-14 relative overflow-hidden">
          <div className="absolute inset-0 grid-lines opacity-10" />
          <div className="relative max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-black">Talk to a CA in minutes.</h2>
            <p className="mt-3 text-primary-foreground/80">Create your account and get matched with the right professional today.</p>
            <Button size="lg" variant="secondary" className="mt-6 rounded-full h-12 px-7" onClick={() => nav("/login")} data-testid="cta-bottom-btn">
              Get started free <ArrowRight className="ml-1.5" size={18} />
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-muted-foreground">
          <Logo />
          <p>© 2026 CAConnect · Demo build with mock integrations</p>
        </div>
      </footer>
    </div>
  );
}
