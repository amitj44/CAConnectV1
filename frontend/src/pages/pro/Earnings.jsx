import { useEffect, useState } from "react";
import { Wallet, ArrowSquareOut, ArrowDown } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const TYPE_LABEL = { payment: "Consultation earning", refund: "Refund", payout: "Payout" };

export default function ProEarnings() {
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState("");
  const [open, setOpen] = useState(false);

  const load = () => api.get("/professional/earnings").then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const payout = async () => {
    const amt = Number(amount);
    if (!amt || amt > data.wallet_balance) return toast.error("Enter a valid amount within your balance");
    try {
      const { data: res } = await api.post("/professional/payouts", { amount: amt, account: "XXXX1234" });
      if (res.payout.status === "SUCCESS") toast.success(`Payout of ${money(amt)} processed`);
      else toast.error("Payout failed");
      setOpen(false); setAmount(""); load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  if (!data) return <Loading />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Earnings & Payouts</h1>

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="card-flat p-6 sm:col-span-1 bg-primary text-primary-foreground">
          <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-widest text-primary-foreground/60">Wallet balance</span><Wallet size={18} /></div>
          <p className="font-display text-3xl font-black mt-2" data-testid="wallet-balance">{money(data.wallet_balance)}</p>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button variant="secondary" size="sm" className="mt-4" data-testid="request-payout-btn"><ArrowSquareOut size={15} className="mr-1.5" />Request payout</Button></DialogTrigger>
            <DialogContent data-testid="payout-dialog">
              <DialogHeader><DialogTitle className="font-display">Request payout</DialogTitle></DialogHeader>
              <p className="text-sm text-muted-foreground">Available: <b>{money(data.wallet_balance)}</b> · to account XXXX1234</p>
              <Label className="mb-1 block">Amount (₹)</Label>
              <Input type="number" data-testid="payout-amount" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Enter amount" />
              <Button onClick={payout} data-testid="payout-confirm">Withdraw</Button>
            </DialogContent>
          </Dialog>
        </div>
        <div className="card-flat p-6"><span className="eyebrow">Consultations</span><p className="font-display text-2xl font-black mt-2">{data.total_consultations}</p></div>
        <div className="card-flat p-6"><span className="eyebrow">Payouts</span><p className="font-display text-2xl font-black mt-2">{data.payouts.length}</p></div>
      </div>

      <div>
        <h2 className="font-display text-xl font-bold mb-3">Transaction history</h2>
        {data.transactions.length === 0 ? <Empty icon={Wallet} title="No transactions yet" hint="Earnings from completed consultations appear here." /> : (
          <div className="card-flat divide-y divide-border">
            {data.transactions.map((t) => (
              <div key={t.id} className="p-4 flex items-center gap-3" data-testid={`txn-${t.id}`}>
                <span className="grid h-9 w-9 place-items-center rounded-md bg-secondary text-primary"><ArrowDown size={16} className={t.type === "payout" ? "rotate-180" : ""} /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{TYPE_LABEL[t.type] || t.type}</p>
                  <p className="text-xs text-muted-foreground mono truncate">{t.reference}</p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold ${t.type === "payout" ? "text-destructive" : "text-primary"}`}>{t.type === "payout" ? "-" : "+"}{money(t.amount)}</p>
                  <StatusPill status={t.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
