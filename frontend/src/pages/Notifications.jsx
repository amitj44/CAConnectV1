import { useEffect, useState } from "react";
import { BellSimple, CheckCircle, CreditCard, ShieldCheck, ChatCircle, Briefcase, Star } from "@phosphor-icons/react";
import api from "@/lib/api";
import { Loading, Empty } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ICON = { payment: CreditCard, verification: ShieldCheck, consultation: ChatCircle, case: Briefcase, review: Star };

export default function Notifications() {
  const [items, setItems] = useState(null);
  const load = () => api.get("/notifications").then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const readAll = async () => { await api.post("/notifications/read-all"); load(); };
  const read = async (n) => { if (!n.read) { await api.post(`/notifications/${n.id}/read`); load(); } };

  if (items === null) return <Loading />;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Notifications</h1>
        {items.some((n) => !n.read) && <Button variant="outline" size="sm" onClick={readAll} data-testid="mark-all-read">Mark all read</Button>}
      </div>
      {items.length === 0 ? (
        <Empty icon={BellSimple} title="No notifications" hint="Updates about your consultations, cases and payments show up here." />
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const Icon = ICON[n.kind] || BellSimple;
            return (
              <button key={n.id} onClick={() => read(n)} data-testid={`notification-${n.id}`}
                className={cn("card-flat p-4 w-full text-left flex gap-3", !n.read && "border-accent/40 bg-accent/5")}>
                <span className="grid h-9 w-9 place-items-center rounded-md bg-secondary text-primary shrink-0"><Icon size={18} /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
                {!n.read && <span className="h-2 w-2 rounded-full bg-accent shrink-0 mt-1.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
