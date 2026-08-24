import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Microphone, MicrophoneSlash, VideoCamera, VideoCameraSlash,
  SpeakerHigh, PhoneX, WifiHigh, User,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Loading } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function ConsultationRoom() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [consult, setConsult] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [ending, setEnding] = useState(false);
  const [summary, setSummary] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const c = (await api.get(`/consultations/${id}`)).data;
        if (live) setConsult(c);
        const r = (await api.get(`/consultations/${id}/room`)).data;
        if (live) { setRoom(r); setElapsed(r.elapsed_sec || 0); }
      } catch (e) { toast.error(apiErr(e, "Could not join room")); nav(-1); }
    })();
    return () => { live = false; };
  }, [id, nav]);

  useEffect(() => {
    if (!room) return;
    timer.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer.current);
  }, [room]);

  const end = async () => {
    setEnding(true);
    try {
      const { data } = await api.post(`/consultations/${id}/end`);
      clearInterval(timer.current);
      setSummary(data.summary);
    } catch (e) { toast.error(apiErr(e)); setEnding(false); }
  };

  if (!room || !consult) return <Loading label="Connecting" />;

  const peerName = user?.role === "customer" ? consult.professional_name : consult.customer_name;

  return (
    <div className="fixed inset-0 z-[60] bg-[#0A0F1C] text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-white/10">
        <div>
          <p className="font-display font-bold">{peerName}</p>
          <p className="text-xs text-white/50 capitalize">{consult.mode} consultation · CAConnect</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <WifiHigh size={16} /> {room.connection}
        </div>
      </div>

      {/* Stage */}
      <div className="flex-1 relative overflow-hidden">
        <img src="https://images.unsplash.com/photo-1612831455359-970e23a1e4e9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
          alt="" className={cn("absolute inset-0 w-full h-full object-cover transition-opacity", camOff ? "opacity-20" : "opacity-60")} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1C] via-transparent to-[#0A0F1C]/40" />

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-24 w-24 rounded-full bg-primary grid place-items-center text-3xl font-display font-bold pulse-ring">
              {peerName?.split(" ").map((x) => x[0]).slice(0, 2).join("")}
            </div>
            <p className="mt-4 font-display text-xl">{peerName}</p>
            <p className="text-white/50 text-sm mono mt-1" data-testid="room-timer">{fmt(elapsed)}</p>
          </div>
        </div>

        {/* Self preview */}
        <div className="absolute bottom-4 right-4 w-28 h-36 sm:w-36 sm:h-44 rounded-lg border border-white/20 bg-white/5 backdrop-blur grid place-items-center overflow-hidden">
          {camOff ? <VideoCameraSlash size={28} className="text-white/40" /> : <User size={40} className="text-white/40" />}
          <span className="absolute bottom-1.5 left-2 text-[10px] text-white/70">You</span>
        </div>
      </div>

      {/* Controls */}
      <div className="py-5 flex items-center justify-center gap-3 sm:gap-4">
        <button onClick={() => setMuted((v) => !v)} data-testid="room-mute"
          className={cn("grid h-13 w-13 sm:h-14 sm:w-14 place-items-center rounded-full transition-colors", muted ? "bg-white text-[#0A0F1C]" : "bg-white/10 hover:bg-white/20")}>
          {muted ? <MicrophoneSlash size={22} /> : <Microphone size={22} />}
        </button>
        <button onClick={() => setCamOff((v) => !v)} data-testid="room-camera"
          className={cn("grid h-13 w-13 sm:h-14 sm:w-14 place-items-center rounded-full transition-colors", camOff ? "bg-white text-[#0A0F1C]" : "bg-white/10 hover:bg-white/20")}>
          {camOff ? <VideoCameraSlash size={22} /> : <VideoCamera size={22} />}
        </button>
        <button className="grid h-14 w-14 place-items-center rounded-full bg-white/10 hover:bg-white/20" data-testid="room-speaker">
          <SpeakerHigh size={22} />
        </button>
        <button onClick={end} disabled={ending} data-testid="room-end"
          className="grid h-14 w-20 place-items-center rounded-full bg-destructive hover:bg-destructive/90 transition-colors">
          <PhoneX size={24} weight="fill" />
        </button>
      </div>

      {/* Summary after end */}
      <Dialog open={!!summary} onOpenChange={() => { setSummary(null); nav(user?.role === "professional" ? "/pro/consultations" : "/consultations"); }}>
        <DialogContent data-testid="room-summary-dialog" className="text-foreground">
          <DialogHeader><DialogTitle className="font-display">Consultation complete</DialogTitle></DialogHeader>
          {summary && (
            <div className="space-y-3 text-sm">
              <p className="mono text-xs text-muted-foreground">Duration: {fmt(elapsed)}</p>
              <p className="text-muted-foreground">{summary.summary}</p>
              <div>
                <p className="font-medium mb-1">Action items</p>
                <ul className="space-y-1">{summary.action_items?.map((a, i) => <li key={i} className="flex gap-2"><span className="text-accent">•</span>{a}</li>)}</ul>
              </div>
              <Button className="w-full" onClick={() => nav(user?.role === "professional" ? "/pro/consultations" : "/consultations")} data-testid="room-summary-done">Done</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
