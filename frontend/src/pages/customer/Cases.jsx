import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, CaretRight } from "@phosphor-icons/react";
import api from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";

export default function CustomerCases() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  useEffect(() => { api.get("/cases").then((r) => setItems(r.data)).catch(() => setItems([])); }, []);

  if (items === null) return <Loading label="Loading cases" />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Service cases</h1>
          <p className="text-muted-foreground mt-1">Track your ITR, GST, incorporation & compliance engagements.</p>
        </div>
        <Button onClick={() => nav("/search")} data-testid="new-case-btn">New case</Button>
      </div>

      {items.length === 0 ? (
        <Empty icon={Briefcase} title="No cases yet" hint="Engage a CA for a full service like ITR filing or GST registration."
          action={<Button onClick={() => nav("/search")} data-testid="empty-new-case">Find a CA</Button>} />
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <button key={c.id} onClick={() => nav(`/cases/${c.id}`)} data-testid={`case-${c.id}`}
              className="card-flat p-4 w-full text-left flex items-center gap-4">
              <span className="grid h-11 w-11 place-items-center rounded-md bg-secondary text-primary shrink-0"><Briefcase size={20} /></span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-bold truncate">{c.title}</p>
                  <StatusPill status={c.status} />
                </div>
                <p className="text-sm text-muted-foreground truncate">{c.category} · with {c.professional_name}</p>
              </div>
              <CaretRight size={18} className="text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
