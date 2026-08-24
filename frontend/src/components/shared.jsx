import { Star, SpinnerGap, Scales } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export function Logo({ className, mark = true }) {
  return (
    <div className={cn("flex items-center gap-2 font-display font-extrabold tracking-tight", className)}>
      {mark && (
        <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
          <Scales weight="fill" size={18} />
        </span>
      )}
      <span>CA<span className="text-accent">Connect</span></span>
    </div>
  );
}

export function Stars({ value = 0, size = 14, showValue = false, count }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Star weight="fill" size={size} className="text-accent" />
      <span className="font-medium tabular-nums">{Number(value).toFixed(1)}</span>
      {showValue && count != null && <span className="text-muted-foreground text-sm">({count})</span>}
    </span>
  );
}

export function Loading({ label = "Loading" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
      <SpinnerGap size={22} className="animate-spin" />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function Empty({ icon: Icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border py-16 text-center">
      {Icon && <Icon size={34} className="text-muted-foreground" />}
      <div>
        <p className="font-display text-lg font-bold">{title}</p>
        {hint && <p className="text-sm text-muted-foreground mt-1 max-w-sm">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

const STATUS_STYLES = {
  COMPLETED: "bg-primary/10 text-primary",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  ACCEPTED: "bg-emerald-100 text-emerald-800",
  IN_PROGRESS: "bg-accent/15 text-accent",
  WAITING: "bg-amber-100 text-amber-800",
  PAYMENT_PENDING: "bg-amber-100 text-amber-800",
  REQUESTED: "bg-secondary text-secondary-foreground",
  OPEN: "bg-secondary text-secondary-foreground",
  ASSIGNED: "bg-secondary text-secondary-foreground",
  AWAITING_INFO: "bg-amber-100 text-amber-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  CANCELLED: "bg-rose-100 text-rose-700",
  REFUNDED: "bg-rose-100 text-rose-700",
  REFUND_PENDING: "bg-rose-100 text-rose-700",
  DISPUTED: "bg-rose-100 text-rose-700",
  VERIFIED: "bg-primary/10 text-primary",
  PENDING: "bg-amber-100 text-amber-800",
  REJECTED: "bg-rose-100 text-rose-700",
  REQUIRES_INFORMATION: "bg-blue-100 text-blue-800",
  PAID: "bg-primary/10 text-primary",
  SUCCESS: "bg-primary/10 text-primary",
  FAILED: "bg-rose-100 text-rose-700",
};

export function StatusPill({ status, className }) {
  const s = STATUS_STYLES[status] || "bg-secondary text-secondary-foreground";
  return (
    <span
      data-testid={`status-${status?.toLowerCase()}`}
      className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide", s, className)}
    >
      {String(status || "").replace(/_/g, " ")}
    </span>
  );
}

export function SectionTitle({ eyebrow, title, action }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="font-display text-2xl sm:text-3xl font-bold">{title}</h2>
      </div>
      {action}
    </div>
  );
}
