import { useState } from "react";
import { CreditCard, DeviceMobile, Bank, CheckCircle, XCircle, Clock } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const METHODS = [
  { id: "card", label: "Card", icon: CreditCard },
  { id: "upi", label: "UPI", icon: DeviceMobile },
  { id: "netbanking", label: "Net Banking", icon: Bank },
];

/**
 * Mock payment gateway UI. Drives the backend mock webhook (server-side
 * verification). This screen exists only in the MVP/demo build.
 */
export default function MockPaymentDialog({ open, onOpenChange, order, title, onResult }) {
  const [method, setMethod] = useState("upi");
  const [busy, setBusy] = useState(false);

  const simulate = async (outcome) => {
    if (!order) return;
    setBusy(true);
    try {
      const { data } = await api.post("/mock/payments/webhook", { order_id: order.order_id, outcome });
      const status = data.payment.status;
      if (status === "PAID") toast.success("Payment successful");
      else if (status === "PENDING") toast.info("Payment pending");
      else toast.error(`Payment ${status.toLowerCase()}`);
      onOpenChange(false);
      onResult?.(status);
    } catch (e) {
      toast.error(apiErr(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="mock-payment-dialog">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="font-display">Secure Checkout</DialogTitle>
            <span className="text-[10px] uppercase tracking-widest bg-secondary px-2 py-1 rounded">Demo Gateway</span>
          </div>
          <DialogDescription>Mock payment — no real money is charged.</DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-border p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{title || "CA Consultation"}</span>
            <span className="font-display text-2xl font-bold" data-testid="payment-amount">{money(order?.amount)}</span>
          </div>
          <p className="mono text-xs text-muted-foreground mt-2">Order: {order?.order_id}</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <button key={m.id} onClick={() => setMethod(m.id)} data-testid={`pay-method-${m.id}`}
              className={cn("flex flex-col items-center gap-1.5 py-3 rounded-md border text-xs font-medium transition-colors",
                method === m.id ? "border-primary bg-primary/5 text-primary" : "border-border")}>
              <m.icon size={20} /> {m.label}
            </button>
          ))}
        </div>

        <div className="grid gap-2 pt-1">
          <Button onClick={() => simulate("success")} disabled={busy} className="h-11" data-testid="pay-simulate-success">
            <CheckCircle weight="fill" className="mr-1.5" size={18} /> Simulate Success
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => simulate("pending")} disabled={busy} data-testid="pay-simulate-pending">
              <Clock className="mr-1.5" size={16} /> Pending
            </Button>
            <Button variant="outline" onClick={() => simulate("failed")} disabled={busy} className="text-destructive" data-testid="pay-simulate-failed">
              <XCircle className="mr-1.5" size={16} /> Failure
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
