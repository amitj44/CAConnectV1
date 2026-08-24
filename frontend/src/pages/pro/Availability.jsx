import { useEffect, useState } from "react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { Loading } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const DAYS = [["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 7]];

export default function ProAvailability() {
  const [av, setAv] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get("/professional/availability").then((r) => setAv({ ...r.data, blocked_dates: r.data.blocked_dates || [] })).catch(() => {}); }, []);

  const toggleDay = (n) => {
    const set = new Set(av.working_days);
    set.has(n) ? set.delete(n) : set.add(n);
    setAv({ ...av, working_days: [...set].sort() });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/professional/availability", { working_days: av.working_days, working_hours: av.working_hours, blocked_dates: av.blocked_dates });
      toast.success("Availability saved");
    } catch (e) { toast.error(apiErr(e)); } finally { setSaving(false); }
  };

  if (!av) return <Loading />;

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-bold">Availability</h1>

      <div className="card-flat p-6">
        <Label className="mb-3 block">Working days</Label>
        <div className="flex flex-wrap gap-2">
          {DAYS.map(([label, n]) => (
            <button key={n} onClick={() => toggleDay(n)} data-testid={`day-${n}`}
              className={cn("h-11 w-14 rounded-md border text-sm font-medium transition-colors",
                av.working_days.includes(n) ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="card-flat p-6">
        <Label className="mb-3 block">Working hours</Label>
        <div className="grid grid-cols-2 gap-4 max-w-sm">
          <div><Label className="text-xs text-muted-foreground mb-1.5 block">Start</Label>
            <Input type="time" data-testid="hours-start" value={av.working_hours.start} onChange={(e) => setAv({ ...av, working_hours: { ...av.working_hours, start: e.target.value } })} /></div>
          <div><Label className="text-xs text-muted-foreground mb-1.5 block">End</Label>
            <Input type="time" data-testid="hours-end" value={av.working_hours.end} onChange={(e) => setAv({ ...av, working_hours: { ...av.working_hours, end: e.target.value } })} /></div>
        </div>
      </div>

      <Button onClick={save} disabled={saving} className="h-11 px-8" data-testid="save-availability">{saving ? "Saving…" : "Save availability"}</Button>
    </div>
  );
}
