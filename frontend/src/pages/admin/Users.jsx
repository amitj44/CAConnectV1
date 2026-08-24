import { useEffect, useState } from "react";
import { Users } from "@phosphor-icons/react";
import api from "@/lib/api";
import { Loading, Empty } from "@/components/shared";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

export default function AdminUsers() {
  const [items, setItems] = useState(null);
  const [role, setRole] = useState("all");

  useEffect(() => { api.get(`/admin/users${role !== "all" ? `?role=${role}` : ""}`).then((r) => setItems(r.data)).catch(() => setItems([])); }, [role]);
  if (items === null) return <Loading />;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Users</h1>
      <Tabs value={role} onValueChange={setRole}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="customer">Customers</TabsTrigger>
          <TabsTrigger value="professional">Professionals</TabsTrigger>
          <TabsTrigger value="admin">Admins</TabsTrigger>
        </TabsList>
      </Tabs>
      {items.length === 0 ? <Empty icon={Users} title="No users" /> : (
        <div className="card-flat overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-2.5 bg-secondary/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <div className="col-span-5">Name</div><div className="col-span-4">Phone</div><div className="col-span-3">Role</div>
          </div>
          {items.map((u) => (
            <div key={u.id} className="grid grid-cols-12 px-4 py-3 border-t border-border items-center text-sm" data-testid={`user-${u.id}`}>
              <div className="col-span-5 font-medium truncate">{u.name}</div>
              <div className="col-span-4 mono text-muted-foreground">{u.phone}</div>
              <div className="col-span-3"><Badge variant="secondary" className="capitalize">{u.role}</Badge></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
