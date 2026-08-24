import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { VideoCamera, Phone, ChatCircleText } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MODE_ICON = { video: VideoCamera, audio: Phone, chat: ChatCircleText };
const ACTIVE = ["REQUESTED", "PAYMENT_PENDING", "CONFIRMED", "ACCEPTED", "WAITING", "IN_PROGRESS"];

export default function ProConsultations() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("active");

  const load = () => api.get("/consultations").then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const accept = async (c) => { try { await api.post(`/consultations/${c.id}/accept`); toast.success("Accepted"); load(); } catch (e) { toast.error(apiErr(e)); } };
  const start = async (c) => { try { await api.post(`/consultations/${c.id}/start`); nav(`/room/${c.id}`); } catch (e) { toast.error(apiErr(e)); } };

  if (items === null) return <Loading />;
  const filtered = items.filter((c) => tab === "active" ? ACTIVE.includes(c.status) : !ACTIVE.includes(c.status));

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Consultations</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="active">Active</TabsTrigger><TabsTrigger value="past">Past</TabsTrigger></TabsList>
      </Tabs>
      {filtered.length === 0 ? <Empty icon={VideoCamera} title="Nothing here yet" hint="New bookings from customers will appear here." /> : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const Icon = MODE_ICON[c.mode] || VideoCamera;
            return (
              <div key={c.id} className="card-flat p-4 flex items-center gap-4 flex-wrap" data-testid={`pro-consultation-${c.id}`}>
                <span className="grid h-11 w-11 place-items-center rounded-md bg-secondary text-primary"><Icon size={20} /></span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap"><p className="font-display font-bold">{c.customer_name}</p><StatusPill status={c.status} /></div>
                  <p className="text-sm text-muted-foreground capitalize">{c.mode} · {money(c.price)} · {c.instant ? "Instant" : new Date(c.scheduled_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  {c.status === "CONFIRMED" && <Button size="sm" onClick={() => accept(c)} data-testid={`pro-accept-${c.id}`}>Accept</Button>}
                  {["CONFIRMED", "ACCEPTED", "WAITING"].includes(c.status) && <Button size="sm" variant="outline" onClick={() => start(c)} data-testid={`pro-start-${c.id}`}>Start</Button>}
                  {c.status === "IN_PROGRESS" && <Button size="sm" className="pulse-ring" onClick={() => nav(`/room/${c.id}`)} data-testid={`pro-rejoin-${c.id}`}>Rejoin</Button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
