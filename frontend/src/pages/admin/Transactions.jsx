import { useEffect, useState } from "react";
import { Receipt, ArrowCounterClockwise } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AdminTransactions() {
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("all");

  const load = () => api.get("/admin/transactions").then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const refund = async (t) => {
    if (!t.consultation_id) return toast.error("No consultation linked");
    try { await api.post("/admin/refunds", { consultation_id: t.consultation_id }); toast.success("Refund processed"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };

  if (items === null) return <Loading />;
  const filtered = tab === "all" ? items : items.filter((t) => t.type === tab);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Payments</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="payment">Payments</TabsTrigger>
          <TabsTrigger value="refund">Refunds</TabsTrigger>
          <TabsTrigger value="payout">Payouts</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? <Empty icon={Receipt} title="No transactions" /> : (
        <div className="card-flat divide-y divide-border">
          {filtered.map((t) => (
            <div key={t.id} className="p-4 flex items-center gap-3" data-testid={`admin-txn-${t.id}`}>
              <span className="grid h-9 w-9 place-items-center rounded-md bg-secondary text-primary"><Receipt size={16} /></span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm capitalize">{t.type}</p>
                <p className="text-xs text-muted-foreground mono truncate">{t.reference}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-semibold">{money(t.amount)}</p>
                <StatusPill status={t.status} />
              </div>
              {t.type === "payment" && t.status === "SUCCESS" && t.consultation_id && (
                <Button size="sm" variant="outline" onClick={() => refund(t)} data-testid={`refund-${t.id}`}><ArrowCounterClockwise size={14} className="mr-1" />Refund</Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
