import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  VideoCamera, Phone, ChatCircleText, MapPin, Briefcase, Translate,
  CheckCircle, ArrowLeft, CalendarBlank, Lightning,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Stars, Loading } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import MockPaymentDialog from "@/components/MockPaymentDialog";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "video", label: "Video", icon: VideoCamera },
  { id: "audio", label: "Audio", icon: Phone },
  { id: "chat", label: "Chat", icon: ChatCircleText },
];

export default function ProfileCA() {
  const { id } = useParams();
  const nav = useNavigate();
  const [p, setP] = useState(null);
  const [slots, setSlots] = useState([]);
  const [mode, setMode] = useState("video");
  const [when, setWhen] = useState("instant"); // instant | schedule
  const [dayIdx, setDayIdx] = useState(0);
  const [slot, setSlot] = useState(null);
  const [booking, setBooking] = useState(false);
  const [order, setOrder] = useState(null);
  const [payOpen, setPayOpen] = useState(false);

  useEffect(() => {
    api.get(`/professionals/${id}`).then((r) => setP(r.data)).catch(() => toast.error("Could not load profile"));
    api.get(`/professionals/${id}/slots`).then((r) => setSlots(r.data.days)).catch(() => {});
  }, [id]);

  const book = async () => {
    if (when === "schedule" && !slot) return toast.error("Please pick a time slot");
    setBooking(true);
    try {
      const { data } = await api.post("/consultations", {
        professional_id: id, mode, scheduled_at: when === "schedule" ? slot : null,
      });
      setOrder(data.order);
      setPayOpen(true);
    } catch (e) { toast.error(apiErr(e)); } finally { setBooking(false); }
  };

  const message = async () => {
    try {
      const { data } = await api.post("/conversations", { professional_id: id });
      nav(`/messages/${data.id}`);
    } catch (e) { toast.error(apiErr(e)); }
  };

  if (!p) return <Loading label="Loading profile" />;

  return (
    <div className="space-y-6">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground" data-testid="ca-back"><ArrowLeft size={16} /> Back</button>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: profile */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card-flat p-6">
            <div className="flex gap-4 sm:gap-6">
              <Avatar className="h-24 w-24 sm:h-28 sm:w-28 rounded-lg">
                <AvatarImage src={p.avatar} className="rounded-lg" />
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl font-bold">{p.name}</h1>
                  {p.verification_status === "VERIFIED" && <Badge className="bg-primary/10 text-primary gap-1"><CheckCircle weight="fill" size={13} /> Verified</Badge>}
                </div>
                <p className="text-muted-foreground text-sm mt-0.5">{p.headline}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Stars value={p.rating} size={14} showValue count={p.review_count} /></span>
                  <span className="inline-flex items-center gap-1"><Briefcase size={15} /> {p.experience_years} yrs</span>
                  <span className="inline-flex items-center gap-1"><MapPin size={15} /> {p.city}</span>
                  <span className="inline-flex items-center gap-1"><Translate size={15} /> {p.languages?.join(", ")}</span>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {p.expertise?.map((e) => <Badge key={e} variant="secondary">{e}</Badge>)}
            </div>
          </div>

          <div className="card-flat p-6">
            <h2 className="font-display text-lg font-bold mb-2">About</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{p.bio || "No bio provided."}</p>
          </div>

          <div className="card-flat p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Reviews ({p.review_count})</h2>
              <Stars value={p.rating} size={15} />
            </div>
            <div className="space-y-4">
              {(p.reviews || []).slice(0, 6).map((r) => (
                <div key={r.id} className="border-b border-border pb-4 last:border-0 last:pb-0" data-testid={`review-${r.id}`}>
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm">{r.customer_name}</p>
                    <Stars value={r.rating} size={12} />
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{r.comment}</p>
                </div>
              ))}
              {(!p.reviews || p.reviews.length === 0) && <p className="text-sm text-muted-foreground">No reviews yet.</p>}
            </div>
          </div>
        </div>

        {/* Right: booking */}
        <div className="lg:sticky lg:top-20 h-fit space-y-4">
          <div className="card-flat p-5">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-3xl font-black">{money(p.consult_price)}</span>
              <span className="text-sm text-muted-foreground">per session</span>
            </div>

            <p className="text-xs font-medium text-muted-foreground mt-5 mb-2">CONSULTATION MODE</p>
            <div className="grid grid-cols-3 gap-2">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => setMode(m.id)} data-testid={`mode-${m.id}`}
                  className={cn("flex flex-col items-center gap-1 py-2.5 rounded-md border text-xs font-medium transition-colors",
                    mode === m.id ? "border-primary bg-primary/5 text-primary" : "border-border")}>
                  <m.icon size={18} /> {m.label}
                </button>
              ))}
            </div>

            <p className="text-xs font-medium text-muted-foreground mt-4 mb-2">WHEN</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setWhen("instant")} data-testid="when-instant"
                className={cn("flex items-center justify-center gap-1.5 py-2.5 rounded-md border text-sm font-medium",
                  when === "instant" ? "border-primary bg-primary/5 text-primary" : "border-border")}>
                <Lightning size={16} weight="fill" /> Instant
              </button>
              <button onClick={() => setWhen("schedule")} data-testid="when-schedule"
                className={cn("flex items-center justify-center gap-1.5 py-2.5 rounded-md border text-sm font-medium",
                  when === "schedule" ? "border-primary bg-primary/5 text-primary" : "border-border")}>
                <CalendarBlank size={16} /> Schedule
              </button>
            </div>

            {when === "schedule" && (
              <div className="mt-3">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {slots.map((d, i) => (
                    <button key={d.date} onClick={() => { setDayIdx(i); setSlot(null); }} data-testid={`slot-day-${i}`}
                      className={cn("shrink-0 px-3 py-1.5 rounded-md text-xs font-medium border",
                        dayIdx === i ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                      {d.weekday} {d.date.slice(8)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1.5 mt-2 max-h-32 overflow-y-auto">
                  {slots[dayIdx]?.slots.map((s) => (
                    <button key={s.iso} disabled={!s.available} onClick={() => setSlot(s.iso)} data-testid={`slot-${s.iso}`}
                      className={cn("py-1.5 rounded text-xs border transition-colors disabled:opacity-30 disabled:line-through",
                        slot === s.iso ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                      {s.time}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button className="w-full mt-5 h-11 rounded-full" onClick={book} disabled={booking} data-testid="book-consultation-btn">
              {booking ? "Booking…" : `Book & pay ${money(p.consult_price)}`}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={message} data-testid="message-ca-btn"><ChatCircleText size={16} className="mr-1.5" /> Message</Button>
            <Button variant="outline" onClick={() => nav(`/cases/new/${id}`)} data-testid="create-case-btn"><Briefcase size={16} className="mr-1.5" /> New case</Button>
          </div>
        </div>
      </div>

      <MockPaymentDialog open={payOpen} onOpenChange={setPayOpen} order={order}
        title={`${p.name} · ${mode} consultation`}
        onResult={(status) => { if (status === "PAID") nav("/consultations"); }} />
    </div>
  );
}
