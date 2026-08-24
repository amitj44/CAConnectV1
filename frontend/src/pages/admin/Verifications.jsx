import { useEffect, useState } from "react";
import { CheckCircle, XCircle, Info, ShieldCheck } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { Loading, Empty, StatusPill, Stars } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarImage } from "@/components/ui/avatar";

export default function AdminVerifications() {
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("PENDING");

  const load = (status) => api.get(`/admin/professionals${status !== "ALL" ? `?status=${status}` : ""}`).then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(tab); }, [tab]);

  const act = async (p, action) => {
    try { await api.post(`/admin/professionals/${p.id}/verification`, { action }); toast.success(`Marked ${action}`); load(tab); }
    catch (e) { toast.error(apiErr(e)); }
  };

  if (items === null) return <Loading />;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">CA Verifications</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="VERIFIED">Verified</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="ALL">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {items.length === 0 ? <Empty icon={ShieldCheck} title="Nothing to review" hint="No professionals in this state." /> : (
        <div className="space-y-3">
          {items.map((p) => (
            <div key={p.id} className="card-flat p-4 flex items-center gap-4 flex-wrap" data-testid={`verify-${p.id}`}>
              <Avatar className="h-12 w-12 rounded-md"><AvatarImage src={p.avatar} className="rounded-md" /></Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap"><p className="font-display font-bold">{p.name}</p><StatusPill status={p.verification_status} /></div>
                <p className="text-sm text-muted-foreground truncate">{p.headline} · {p.city} · {p.experience_years} yrs</p>
                <div className="mt-1"><Stars value={p.rating} size={12} showValue count={p.review_count} /></div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => act(p, "approve")} data-testid={`approve-${p.id}`}><CheckCircle size={15} className="mr-1" />Approve</Button>
                <Button size="sm" variant="outline" onClick={() => act(p, "request_info")} data-testid={`reqinfo-${p.id}`}><Info size={15} className="mr-1" />Info</Button>
                <Button size="sm" variant="outline" className="text-destructive" onClick={() => act(p, "reject")} data-testid={`reject-${p.id}`}><XCircle size={15} className="mr-1" />Reject</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
