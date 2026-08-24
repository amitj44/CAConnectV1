import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, FileArrowUp, FileText, DownloadSimple, Check, ChatCircleText } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Loading, StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CASE_STATUSES = ["OPEN", "ASSIGNED", "IN_PROGRESS", "AWAITING_INFO", "UNDER_REVIEW", "COMPLETED", "CANCELLED"];
const SAMPLE_FILES = ["PAN_Card.pdf", "Form16.pdf", "Bank_Statement.pdf", "Invoice.pdf", "GST_Certificate.pdf"];

export default function CaseDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [c, setC] = useState(null);
  const [newStatus, setNewStatus] = useState("");

  const load = () => api.get(`/cases/${id}`).then((r) => { setC(r.data); setNewStatus(r.data.status); }).catch(() => toast.error("Not found"));
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  const upload = async (asDeliverable) => {
    const filename = SAMPLE_FILES[Math.floor(Math.random() * SAMPLE_FILES.length)];
    try {
      await api.post(`/cases/${id}/documents`, { filename, content_type: "application/pdf", size: 240000, as_deliverable: asDeliverable });
      toast.success(`${asDeliverable ? "Deliverable" : "Document"} uploaded`);
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const updateStatus = async () => {
    try { await api.post(`/cases/${id}/status`, { status: newStatus, note: "Status updated" }); toast.success("Status updated"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };

  const message = async () => {
    try { const { data } = await api.post("/conversations", { professional_id: c.professional_id, case_id: c.id }); nav(`/messages/${data.id}`); }
    catch (e) { toast.error(apiErr(e)); }
  };

  if (!c) return <Loading />;
  const isPro = user?.role === "professional";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> Back</button>

      <div className="card-flat p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold">{c.title}</h1>
              <StatusPill status={c.status} />
            </div>
            <p className="text-muted-foreground mt-1">{c.category} · {isPro ? `Client: ${c.customer_name}` : `CA: ${c.professional_name}`}</p>
          </div>
          {c.amount > 0 && <span className="font-display text-xl font-bold">{money(c.amount)}</span>}
        </div>
        {c.description && <p className="text-sm text-muted-foreground mt-4">{c.description}</p>}
        {!isPro && <Button variant="outline" size="sm" className="mt-4" onClick={message} data-testid="case-message"><ChatCircleText size={15} className="mr-1.5" />Message CA</Button>}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Timeline */}
        <div className="card-flat p-6">
          <h2 className="font-display text-lg font-bold mb-4">Progress</h2>
          {isPro && (
            <div className="flex gap-2 mb-5">
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger data-testid="case-status-select"><SelectValue /></SelectTrigger>
                <SelectContent>{CASE_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
              </Select>
              <Button onClick={updateStatus} data-testid="case-status-update"><Check size={16} className="mr-1" />Update</Button>
            </div>
          )}
          <div className="space-y-4">
            {c.timeline?.slice().reverse().map((t, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="h-2.5 w-2.5 rounded-full bg-accent mt-1" />
                  {i < c.timeline.length - 1 && <span className="w-px flex-1 bg-border" />}
                </div>
                <div className="pb-1">
                  <StatusPill status={t.status} />
                  {t.note && <p className="text-sm text-muted-foreground mt-1">{t.note}</p>}
                  <p className="text-xs text-muted-foreground/70 mt-0.5">{new Date(t.at).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Documents */}
        <div className="space-y-6">
          <div className="card-flat p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Documents</h2>
              <Button variant="outline" size="sm" onClick={() => upload(false)} data-testid="upload-document"><FileArrowUp size={15} className="mr-1.5" />Upload</Button>
            </div>
            {c.documents?.length ? c.documents.map((d) => (
              <div key={d.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0" data-testid={`doc-${d.id}`}>
                <FileText size={20} className="text-primary" />
                <div className="flex-1 min-w-0"><p className="text-sm truncate">{d.filename}</p><p className="text-xs text-muted-foreground capitalize">by {d.uploader_role}</p></div>
                <DownloadSimple size={18} className="text-muted-foreground" />
              </div>
            )) : <p className="text-sm text-muted-foreground">No documents uploaded.</p>}
          </div>

          <div className="card-flat p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Deliverables</h2>
              {isPro && <Button variant="outline" size="sm" onClick={() => upload(true)} data-testid="upload-deliverable"><FileArrowUp size={15} className="mr-1.5" />Add</Button>}
            </div>
            {c.deliverables?.length ? c.deliverables.map((d) => (
              <div key={d.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0" data-testid={`deliverable-${d.id}`}>
                <FileText size={20} className="text-accent" />
                <div className="flex-1 min-w-0"><p className="text-sm truncate">{d.filename}</p></div>
                <DownloadSimple size={18} className="text-muted-foreground" />
              </div>
            )) : <p className="text-sm text-muted-foreground">No deliverables yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
