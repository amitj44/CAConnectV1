import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  House, MagnifyingGlass, ChatCircleDots, Briefcase, CalendarCheck, Gauge,
  Wallet, ClockCounterClockwise, ShieldCheck, Users, Receipt, Terminal,
  Bell, SignOut, List, X, Gear,
} from "@phosphor-icons/react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/shared";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const NAV = {
  customer: [
    { to: "/app", label: "Home", icon: House, end: true },
    { to: "/search", label: "Find a CA", icon: MagnifyingGlass },
    { to: "/consultations", label: "Consultations", icon: CalendarCheck },
    { to: "/messages", label: "Messages", icon: ChatCircleDots },
    { to: "/cases", label: "Cases", icon: Briefcase },
  ],
  professional: [
    { to: "/pro", label: "Dashboard", icon: Gauge, end: true },
    { to: "/pro/consultations", label: "Consultations", icon: CalendarCheck },
    { to: "/pro/cases", label: "Cases", icon: Briefcase },
    { to: "/pro/services", label: "Services", icon: Gear },
    { to: "/pro/availability", label: "Availability", icon: ClockCounterClockwise },
    { to: "/pro/earnings", label: "Earnings", icon: Wallet },
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: Gauge, end: true },
    { to: "/admin/verifications", label: "Verifications", icon: ShieldCheck },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/transactions", label: "Payments", icon: Receipt },
    { to: "/admin/console", label: "Mock Console", icon: Terminal },
  ],
};

function Initials({ name }) {
  const i = (name || "?").split(" ").map((x) => x[0]).slice(0, 2).join("");
  return <span className="grid h-full w-full place-items-center bg-primary text-primary-foreground text-sm font-semibold">{i}</span>;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV[user?.role] || NAV.customer;

  useEffect(() => {
    let live = true;
    const poll = async () => {
      try {
        const { data } = await api.get("/notifications/unread-count");
        if (live) setUnread(data.count);
      } catch {}
    };
    poll();
    const t = setInterval(poll, 15000);
    return () => { live = false; clearInterval(t); };
  }, []);

  const doLogout = () => { logout(); nav("/login"); };

  return (
    <div className="min-h-screen">
      {/* Top nav */}
      <header className="glass sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link to={user?.role === "admin" ? "/admin" : user?.role === "professional" ? "/pro" : "/app"} data-testid="nav-logo">
              <Logo />
            </Link>
            <nav className="hidden lg:flex items-center gap-1">
              {items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  data-testid={`nav-${it.label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={({ isActive }) =>
                    cn("px-3 py-2 rounded-md text-sm font-medium transition-colors hover:bg-secondary",
                      isActive ? "bg-secondary text-primary" : "text-muted-foreground")}
                >
                  {it.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              data-testid="nav-notifications"
              onClick={() => nav("/notifications")}
              className="relative grid h-10 w-10 place-items-center rounded-md hover:bg-secondary transition-colors"
              aria-label="Notifications"
            >
              <Bell size={20} />
              {unread > 0 && (
                <span data-testid="unread-badge" className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 grid place-items-center rounded-full bg-accent text-accent-foreground text-[10px] font-bold">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button data-testid="user-menu-trigger" className="flex items-center gap-2 rounded-md p-1 pr-2 hover:bg-secondary transition-colors">
                  <Avatar className="h-8 w-8">
                    {user?.avatar ? <AvatarImage src={user.avatar} /> : <Initials name={user?.name} />}
                  </Avatar>
                  <span className="hidden sm:block text-sm font-medium max-w-[120px] truncate">{user?.name}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="font-semibold">{user?.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">{user?.role} · {user?.phone}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {user?.role === "professional" && (
                  <DropdownMenuItem data-testid="menu-edit-profile" onClick={() => nav("/pro/profile")}>
                    <Gear size={16} className="mr-2" /> Edit profile
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem data-testid="menu-logout" onClick={doLogout} className="text-destructive">
                  <SignOut size={16} className="mr-2" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <button className="lg:hidden grid h-10 w-10 place-items-center rounded-md hover:bg-secondary" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu" data-testid="mobile-menu-toggle">
              {menuOpen ? <X size={22} /> : <List size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-border bg-background px-4 py-2">
            {items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  cn("flex items-center gap-3 px-3 py-3 rounded-md text-sm font-medium",
                    isActive ? "bg-secondary text-primary" : "text-muted-foreground")}
              >
                <it.icon size={18} /> {it.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 pb-24 lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 glass border-t border-border">
        <div className="grid grid-cols-5">
          {items.slice(0, 5).map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              data-testid={`bottomnav-${it.label.toLowerCase().replace(/\s+/g, "-")}`}
              className={({ isActive }) =>
                cn("flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground")}
            >
              <it.icon size={20} weight="regular" />
              {it.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
