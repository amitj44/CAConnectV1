import { useEffect, useState } from "react";
import { Users, Briefcase, VideoCamera, CurrencyInr, ShieldCheck, TrendUp } from "@phosphor-icons/react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from "recharts";
import api, { money } from "@/lib/api";
import { Loading } from "@/components/shared";

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="card-flat p-5">
      <div className="flex items-center justify-between"><span className="eyebrow">{label}</span><Icon size={18} className="text-accent" /></div>
      <p className="font-display text-2xl font-black mt-2">{value}</p>
    </div>
  );
}

export default function AdminOverview() {
  const [o, setO] = useState(null);
  const [a, setA] = useState(null);

  useEffect(() => {
    api.get("/admin/overview").then((r) => setO(r.data)).catch(() => {});
    api.get("/admin/analytics").then((r) => setA(r.data)).catch(() => {});
  }, []);

  if (!o || !a) return <Loading />;
  const funnel = [
    { step: "Searches", v: a.funnel.searches },
    { step: "Views", v: a.funnel.views },
    { step: "Bookings", v: a.funnel.bookings },
    { step: "Payments", v: a.funnel.payments },
    { step: "Completed", v: a.funnel.completed },
  ];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Platform overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Stat icon={Users} label="Users" value={o.users} />
        <Stat icon={ShieldCheck} label="Professionals" value={o.professionals} />
        <Stat icon={ShieldCheck} label="Pending verifications" value={o.pending_verifications} />
        <Stat icon={VideoCamera} label="Consultations" value={o.consultations} />
        <Stat icon={Briefcase} label="Cases" value={o.cases} />
        <Stat icon={CurrencyInr} label="Revenue" value={money(o.revenue)} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-flat p-6">
          <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><TrendUp size={18} className="text-accent" /> Revenue trend</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={a.revenue_by_day}>
              <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v) => money(v)} />
              <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="url(#rev)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card-flat p-6">
          <h2 className="font-display text-lg font-bold mb-4">Conversion funnel</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={funnel}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="step" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="v" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
