import { useEffect, useState } from "react";
import { Terminal, DeviceMobile, EnvelopeSimple, BellSimple } from "@phosphor-icons/react";
import api from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const CHANNELS = [
  { id: "all", label: "All", icon: Terminal },
  { id: "sms", label: "SMS", icon: DeviceMobile },
  { id: "email", label: "Email", icon: EnvelopeSimple },
  { id: "push", label: "Push", icon: BellSimple },
];

export default function AdminConsole() {
  const [items, setItems] = useState(null);
  const [channel, setChannel] = useState("all");

  const load = () => api.get(`/admin/mock-console${channel !== "all" ? `?channel=${channel}` : ""}`).then((r) => setItems(r.data.messages)).catch(() => setItems([]));
  useEffect(() => { load(); }, [channel]); // eslint-disable-line

  if (items === null) return <Loading />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Mock Integration Console</h1>
        <p className="text-muted-foreground mt-1">Dev-only view of outgoing mock SMS, email & push notifications.</p>
      </div>
      <Tabs value={channel} onValueChange={setChannel}>
        <TabsList>{CHANNELS.map((c) => <TabsTrigger key={c.id} value={c.id}>{c.label}</TabsTrigger>)}</TabsList>
      </Tabs>

      {items.length === 0 ? <Empty icon={Terminal} title="No messages logged" hint="Trigger a booking, OTP or notification to see mock messages here." /> : (
        <div className="space-y-2">
          {items.map((m) => (
            <div key={m.id} className="card-flat p-4" data-testid={`mock-msg-${m.id}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-widest bg-secondary px-2 py-0.5 rounded">{m.channel}</span>
                  <span className="mono text-xs text-muted-foreground">→ {m.to}</span>
                </div>
                <StatusPill status={m.status} />
              </div>
              {m.subject && <p className="font-medium text-sm mt-2">{m.subject}</p>}
              <p className="text-sm text-muted-foreground mt-1">{m.body}</p>
              <p className="text-xs text-muted-foreground/60 mt-1">{new Date(m.created_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
