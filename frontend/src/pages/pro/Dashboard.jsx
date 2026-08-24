import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wallet, ChatCircleDots, Briefcase, Star, ShieldWarning, CheckCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, StatusPill, Stars } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="card-flat p-5">
      <div className="flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <Icon size={18} className="text-accent" />
      </div>
      <p className="font-display text-2xl font-black mt-2">{value}</p>
    </div>
  );
}

export default function ProDashboard() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [online, setOnline] = useState(false);

  const load = () => api.get("/professional/dashboard").then((r) => { setD(r.data); setOnline(r.data.profile.online); }).catch(() => {});
  useEffect(() => { load(); }, []);

  const toggleOnline = async (v) => {
    setOnline(v);
    try { await api.post("/professional/online", { online: v }); toast.success(v ? "You're online" : "You're offline"); }
    catch (e) { toast.error(apiErr(e)); setOnline(!v); }
  };

  const accept = async (c) => {
    try { await api.post(`/consultations/${c.id}/accept`); toast.success("Consultation accepted"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };
  const start = async (c) => {
    try { await api.post(`/consultations/${c.id}/start`); nav(`/room/${c.id}`); }
    catch (e) { toast.error(apiErr(e)); }
  };

  const submitVerification = async () => {
    try { await api.post("/professional/verification"); toast.success("Verification submitted for review"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };

  if (!d) return <Loading />;
  const s = d.stats;
  const verified = d.profile.verification_status === "VERIFIED";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-bold">Hi, {d.profile.name.replace(/^CA\s+/, "")}</h1>
          <p className="text-muted-foreground mt-1 inline-flex items-center gap-1.5"><Stars value={s.rating} size={14} /> · {s.total_consultations} consultations</p>
        </div>
        <div className="flex items-center gap-3 card-flat px-4 py-2.5">
          <span className="text-sm font-medium">{online ? "Online" : "Offline"}</span>
          <Switch checked={online} onCheckedChange={toggleOnline} data-testid="online-toggle" />
        </div>
      </div>

      {!verified && (
        <div className="card-flat p-5 border-amber-300 bg-amber-50 flex items-center gap-4 flex-wrap">
          <ShieldWarning size={26} className="text-amber-600 shrink-0" />
          <div className="flex-1 min-w-[200px]">
            <p className="font-medium">Verification {d.profile.verification_status.replace(/_/g, " ").toLowerCase()}</p>
            <p className="text-sm text-muted-foreground">Complete verification to appear in search & receive bookings.</p>
          </div>
          <Button size="sm" onClick={submitVerification} data-testid="submit-verification">Submit for review</Button>
        </div>
      )}
      {verified && (
        <div className="card-flat p-4 border-primary/30 bg-primary/5 flex items-center gap-3">
          <CheckCircle weight="fill" size={22} className="text-primary" />
          <p className="text-sm font-medium">Your profile is verified and visible to customers.</p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Wallet} label="Wallet" value={money(s.wallet_balance)} />
        <Stat icon={ChatCircleDots} label="Pending" value={s.pending_consultations} />
        <Stat icon={Briefcase} label="Active cases" value={s.active_cases} />
        <Stat icon={Star} label="Rating" value={s.rating?.toFixed(1)} />
      </div>

      {/* Incoming */}
      <div>
        <h2 className="font-display text-xl font-bold mb-3">Incoming consultations</h2>
        {d.incoming.length === 0 ? (
          <div className="card-flat p-6 text-sm text-muted-foreground">No pending consultations right now.</div>
        ) : (
          <div className="space-y-3">
            {d.incoming.map((c) => (
              <div key={c.id} className="card-flat p-4 flex items-center gap-4 flex-wrap" data-testid={`incoming-${c.id}`}>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{c.customer_name}</p>
                  <p className="text-sm text-muted-foreground capitalize">{c.mode} · {money(c.price)}</p>
                </div>
                <StatusPill status={c.status} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => accept(c)} data-testid={`accept-${c.id}`}>Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => start(c)} data-testid={`start-${c.id}`}>Start</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent cases */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold">Recent cases</h2>
          <Button variant="ghost" size="sm" onClick={() => nav("/pro/cases")}>View all</Button>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {d.cases.slice(0, 4).map((c) => (
            <button key={c.id} onClick={() => nav(`/cases/${c.id}`)} className="card-flat p-4 text-left" data-testid={`pro-case-${c.id}`}>
              <div className="flex items-center justify-between gap-2"><p className="font-medium truncate">{c.title}</p><StatusPill status={c.status} /></div>
              <p className="text-sm text-muted-foreground mt-0.5 truncate">{c.customer_name} · {c.category}</p>
            </button>
          ))}
          {d.cases.length === 0 && <div className="card-flat p-6 text-sm text-muted-foreground">No cases yet.</div>}
        </div>
      </div>
    </div>
  );
}
