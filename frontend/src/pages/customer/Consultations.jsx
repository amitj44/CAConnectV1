import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { VideoCamera, Phone, ChatCircleText, Star, Receipt, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, Empty, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const MODE_ICON = { video: VideoCamera, audio: Phone, chat: ChatCircleText };
const ACTIVE = ["REQUESTED", "PAYMENT_PENDING", "CONFIRMED", "ACCEPTED", "WAITING", "IN_PROGRESS"];

function ReviewDialog({ open, onOpenChange, consultation, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const submit = async () => {
    try {
      await api.post("/reviews", { professional_id: consultation.professional_id, consultation_id: consultation.id, rating, comment });
      toast.success("Thanks for your review!");
      onOpenChange(false); onDone?.();
    } catch (e) { toast.error(apiErr(e)); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="review-dialog">
        <DialogHeader><DialogTitle className="font-display">Review {consultation?.professional_name}</DialogTitle></DialogHeader>
        <div className="flex gap-1 justify-center py-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} data-testid={`review-star-${n}`}>
              <Star weight={n <= rating ? "fill" : "regular"} size={32} className="text-accent" />
            </button>
          ))}
        </div>
        <Textarea data-testid="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share your experience…" />
        <Button onClick={submit} data-testid="review-submit">Submit review</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function CustomerConsultations() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("active");
  const [reviewOf, setReviewOf] = useState(null);
  const [summaryOf, setSummaryOf] = useState(null);

  const load = () => api.get("/consultations").then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const join = async (c) => {
    try {
      await api.post(`/consultations/${c.id}/start`);
      nav(`/room/${c.id}`);
    } catch (e) { toast.error(apiErr(e)); }
  };
  const cancel = async (c) => {
    try { await api.post(`/consultations/${c.id}/cancel`); toast.success("Consultation cancelled"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };

  if (items === null) return <Loading label="Loading consultations" />;
  const filtered = items.filter((c) => tab === "active" ? ACTIVE.includes(c.status) : !ACTIVE.includes(c.status));

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Consultations</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="active" data-testid="tab-active">Active</TabsTrigger>
          <TabsTrigger value="past" data-testid="tab-past">Past</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <Empty icon={VideoCamera} title="No consultations here" hint="Book a consultation with a CA to get started."
          action={<Button onClick={() => nav("/search")} data-testid="empty-find-ca">Find a CA</Button>} />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const Icon = MODE_ICON[c.mode] || VideoCamera;
            return (
              <div key={c.id} className="card-flat p-4 flex flex-col sm:flex-row sm:items-center gap-4" data-testid={`consultation-${c.id}`}>
                <img src={c.professional_avatar} alt="" className="h-12 w-12 rounded-md object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-display font-bold">{c.professional_name}</p>
                    <StatusPill status={c.status} />
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5 capitalize inline-flex items-center gap-1.5">
                    <Icon size={14} /> {c.mode} · {money(c.price)} · {c.instant ? "Instant" : new Date(c.scheduled_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  {["CONFIRMED", "ACCEPTED", "WAITING"].includes(c.status) && (
                    <Button size="sm" onClick={() => join(c)} data-testid={`join-${c.id}`}>Join now</Button>
                  )}
                  {c.status === "IN_PROGRESS" && (
                    <Button size="sm" className="pulse-ring" onClick={() => nav(`/room/${c.id}`)} data-testid={`rejoin-${c.id}`}>Rejoin</Button>
                  )}
                  {c.status === "PAYMENT_PENDING" && (
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => cancel(c)} data-testid={`cancel-${c.id}`}>Cancel</Button>
                  )}
                  {c.status === "COMPLETED" && (
                    <>
                      {c.summary && <Button size="sm" variant="outline" onClick={() => setSummaryOf(c)} data-testid={`summary-${c.id}`}><Receipt size={15} className="mr-1" />Summary</Button>}
                      <Button size="sm" variant="outline" onClick={() => setReviewOf(c)} data-testid={`review-btn-${c.id}`}><Star size={15} className="mr-1" />Review</Button>
                    </>
                  )}
                  {["CONFIRMED", "ACCEPTED"].includes(c.status) && (
                    <Button size="sm" variant="ghost" onClick={() => cancel(c)} data-testid={`cancel2-${c.id}`}><X size={15} /></Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewOf && <ReviewDialog open={!!reviewOf} onOpenChange={(v) => !v && setReviewOf(null)} consultation={reviewOf} onDone={load} />}

      <Dialog open={!!summaryOf} onOpenChange={(v) => !v && setSummaryOf(null)}>
        <DialogContent data-testid="summary-dialog">
          <DialogHeader><DialogTitle className="font-display">Consultation summary</DialogTitle></DialogHeader>
          {summaryOf?.summary && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">{summaryOf.summary.summary}</p>
              <div>
                <p className="font-medium mb-1">Action items</p>
                <ul className="space-y-1">
                  {summaryOf.summary.action_items?.map((a, i) => (
                    <li key={i} className="flex gap-2"><span className="text-accent">•</span>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
