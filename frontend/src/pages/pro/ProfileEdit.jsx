import { useEffect, useState } from "react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Loading } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const EXPERTISE = ["Income Tax", "GST Registration", "GST Compliance", "ITR Filing", "Tax Notices",
  "TDS", "Company Incorporation", "ROC/MCA", "Accounting", "Bookkeeping", "International Tax",
  "Foreign Assets", "Tax Planning", "Advisory", "Audit"];
const LANGS = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Marathi", "Gujarati", "Bengali"];

export default function ProProfileEdit() {
  const { refresh } = useAuth();
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get("/auth/me").then((r) => setF(r.data.professional)).catch(() => {}); }, []);

  const toggle = (key, val) => {
    const set = new Set(f[key] || []);
    set.has(val) ? set.delete(val) : set.add(val);
    setF({ ...f, [key]: [...set] });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/professional/profile", {
        headline: f.headline, bio: f.bio, expertise: f.expertise, experience_years: Number(f.experience_years),
        languages: f.languages, city: f.city, consult_price: Number(f.consult_price), avatar: f.avatar,
      });
      await refresh();
      toast.success("Profile updated");
    } catch (e) { toast.error(apiErr(e)); } finally { setSaving(false); }
  };

  if (!f) return <Loading />;

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-bold">Edit profile</h1>

      <div className="card-flat p-6 space-y-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 rounded-md"><AvatarImage src={f.avatar} className="rounded-md" /></Avatar>
          <div className="flex-1"><Label className="mb-1.5 block">Avatar URL</Label><Input data-testid="edit-avatar" value={f.avatar || ""} onChange={(e) => setF({ ...f, avatar: e.target.value })} /></div>
        </div>
        <div><Label className="mb-1.5 block">Headline</Label><Input data-testid="edit-headline" value={f.headline || ""} onChange={(e) => setF({ ...f, headline: e.target.value })} /></div>
        <div><Label className="mb-1.5 block">About</Label><Textarea rows={4} data-testid="edit-bio" value={f.bio || ""} onChange={(e) => setF({ ...f, bio: e.target.value })} /></div>
        <div className="grid grid-cols-3 gap-3">
          <div><Label className="mb-1.5 block">City</Label><Input data-testid="edit-city" value={f.city || ""} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
          <div><Label className="mb-1.5 block">Experience (yrs)</Label><Input type="number" data-testid="edit-experience" value={f.experience_years || 0} onChange={(e) => setF({ ...f, experience_years: e.target.value })} /></div>
          <div><Label className="mb-1.5 block">Price (₹)</Label><Input type="number" data-testid="edit-price" value={f.consult_price || 0} onChange={(e) => setF({ ...f, consult_price: e.target.value })} /></div>
        </div>
      </div>

      <div className="card-flat p-6">
        <Label className="mb-3 block">Expertise</Label>
        <div className="flex flex-wrap gap-2">
          {EXPERTISE.map((e) => (
            <button key={e} onClick={() => toggle("expertise", e)} data-testid={`exp-${e}`}
              className={cn("px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
                f.expertise?.includes(e) ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{e}</button>
          ))}
        </div>
      </div>

      <div className="card-flat p-6">
        <Label className="mb-3 block">Languages</Label>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l} onClick={() => toggle("languages", l)} data-testid={`lang-${l}`}
              className={cn("px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
                f.languages?.includes(l) ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{l}</button>
          ))}
        </div>
      </div>

      <Button onClick={save} disabled={saving} className="h-11 px-8" data-testid="save-profile">{saving ? "Saving…" : "Save profile"}</Button>
    </div>
  );
}
