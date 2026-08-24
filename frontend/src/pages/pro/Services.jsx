import { useEffect, useState } from "react";
import { Plus, Trash, Gear } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr, money } from "@/lib/api";
import { Loading, Empty } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CATEGORIES = ["Income Tax", "GST", "Company Incorporation", "ROC / MCA Compliance", "TDS / TCS",
  "Accounting & Bookkeeping", "NRI Taxation", "Tax Planning", "Business Advisory", "Audit & Assurance"];

export default function ProServices() {
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ service_type: "", category: "Income Tax", price: "", delivery_days: 7 });

  const load = () => api.get("/professional/services").then((r) => setItems(r.data)).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!form.service_type || !form.price) return toast.error("Fill service name & price");
    try {
      await api.post("/professional/services", { ...form, price: Number(form.price), delivery_days: Number(form.delivery_days) });
      toast.success("Service added"); setOpen(false); setForm({ service_type: "", category: "Income Tax", price: "", delivery_days: 7 }); load();
    } catch (e) { toast.error(apiErr(e)); }
  };
  const del = async (id) => { try { await api.delete(`/professional/services/${id}`); load(); } catch (e) { toast.error(apiErr(e)); } };

  if (items === null) return <Loading />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Services</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button data-testid="add-service-btn"><Plus size={16} className="mr-1" />Add service</Button></DialogTrigger>
          <DialogContent data-testid="add-service-dialog">
            <DialogHeader><DialogTitle className="font-display">Add a service</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label className="mb-1.5 block">Service name</Label><Input data-testid="service-name" value={form.service_type} onChange={(e) => setForm({ ...form, service_type: e.target.value })} placeholder="e.g. ITR Filing – Salaried" /></div>
              <div><Label className="mb-1.5 block">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger data-testid="service-category"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="mb-1.5 block">Price (₹)</Label><Input data-testid="service-price" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
                <div><Label className="mb-1.5 block">Delivery (days)</Label><Input data-testid="service-days" type="number" value={form.delivery_days} onChange={(e) => setForm({ ...form, delivery_days: e.target.value })} /></div>
              </div>
              <Button className="w-full" onClick={add} data-testid="service-save">Add service</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? <Empty icon={Gear} title="No services yet" hint="Add the services you offer so customers can engage you for cases." /> : (
        <div className="grid sm:grid-cols-2 gap-3">
          {items.map((s) => (
            <div key={s.id} className="card-flat p-4 flex items-start justify-between gap-3" data-testid={`service-${s.id}`}>
              <div>
                <p className="font-display font-bold">{s.service_type}</p>
                <p className="text-sm text-muted-foreground">{s.category} · {s.delivery_days} days</p>
                <p className="font-semibold mt-1">{money(s.price)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => del(s.id)} data-testid={`delete-service-${s.id}`} className="text-destructive"><Trash size={18} /></Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
