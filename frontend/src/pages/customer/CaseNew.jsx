import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Sparkle } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { Loading } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage } from "@/components/ui/avatar";

const CATEGORIES = ["Income Tax", "GST", "Company Incorporation", "ROC / MCA Compliance", "TDS / TCS",
  "Accounting & Bookkeeping", "NRI Taxation", "Tax Planning", "Business Advisory", "Audit & Assurance"];

export default function CaseNew() {
  const { proId } = useParams();
  const nav = useNavigate();
  const [pro, setPro] = useState(null);
  const [category, setCategory] = useState("Income Tax");
  const [serviceType, setServiceType] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(null);

  useEffect(() => { api.get(`/professionals/${proId}`).then((r) => setPro(r.data)).catch(() => {}); }, [proId]);

  const classify = async () => {
    if (!description.trim()) return toast.error("Add a description first");
    try {
      const { data } = await api.post("/ai/match", { query: description });
      setAi(data);
      setCategory(CATEGORIES.find((c) => c.startsWith(data.category)) || category);
      toast.success(`Suggested: ${data.category}`);
    } catch (e) { toast.error(apiErr(e)); }
  };

  const submit = async () => {
    if (!title.trim()) return toast.error("Add a title");
    setBusy(true);
    try {
      const { data } = await api.post("/cases", {
        professional_id: proId, category, service_type: serviceType || title, title, description,
      });
      toast.success("Case created");
      nav(`/cases/${data.id}`);
    } catch (e) { toast.error(apiErr(e)); } finally { setBusy(false); }
  };

  if (!pro) return <Loading />;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> Back</button>
      <h1 className="font-display text-3xl font-bold">Create a service case</h1>

      <div className="card-flat p-4 flex items-center gap-3">
        <Avatar className="h-11 w-11 rounded-md"><AvatarImage src={pro.avatar} className="rounded-md" /></Avatar>
        <div><p className="font-display font-bold">{pro.name}</p><p className="text-sm text-muted-foreground">{pro.headline}</p></div>
      </div>

      <div className="card-flat p-6 space-y-4">
        <div>
          <Label className="mb-2 block">Service category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger data-testid="case-category"><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="title" className="mb-2 block">Case title</Label>
          <Input id="title" data-testid="case-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. ITR filing for FY 2024-25" />
        </div>
        <div>
          <Label htmlFor="desc" className="mb-2 block">Describe your requirement</Label>
          <Textarea id="desc" data-testid="case-description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Give details so your CA can help faster…" />
          <Button variant="outline" size="sm" className="mt-2" onClick={classify} data-testid="case-ai-classify"><Sparkle size={14} className="mr-1.5 text-accent" weight="fill" /> Auto-classify with AI</Button>
          {ai && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs items-center">
              <span className="text-muted-foreground">Suggested expertise:</span>
              {ai.recommended_expertise.map((e) => <Badge key={e} variant="secondary">{e}</Badge>)}
            </div>
          )}
        </div>
        <Button className="w-full h-11" onClick={submit} disabled={busy} data-testid="case-submit">{busy ? "Creating…" : "Create case"}</Button>
      </div>
    </div>
  );
}
