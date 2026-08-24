import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { PaperPlaneTilt, ChatCircleDots, ArrowLeft } from "@phosphor-icons/react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Loading, Empty } from "@/components/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function Messages() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [convs, setConvs] = useState(null);
  const [messages, setMessages] = useState([]);
  const [peerTyping, setPeerTyping] = useState(false);
  const [text, setText] = useState("");
  const [role, setRole] = useState(null);
  const endRef = useRef(null);
  const typingTimeout = useRef(null);

  const loadConvs = useCallback(() => api.get("/conversations").then((r) => setConvs(r.data)).catch(() => setConvs([])), []);
  useEffect(() => { loadConvs(); }, [loadConvs]);

  const loadMessages = useCallback(async () => {
    if (!id) return;
    try {
      const { data } = await api.get(`/conversations/${id}/messages`);
      setMessages(data.messages);
      setRole(data.role);
      setPeerTyping(!!data.peer_typing && (Date.now() - new Date(data.peer_typing).getTime() < 6000));
    } catch {}
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadMessages();
    api.post(`/conversations/${id}/read`).catch(() => {});
    const t = setInterval(loadMessages, 3000);
    return () => clearInterval(t);
  }, [id, loadMessages]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, peerTyping]);

  const send = async (e) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const body = text.trim();
    setText("");
    await api.post(`/conversations/${id}/messages`, { text: body });
    loadMessages();
    loadConvs();
  };

  const onType = (v) => {
    setText(v);
    api.post(`/conversations/${id}/typing`, { typing: true }).catch(() => {});
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => api.post(`/conversations/${id}/typing`, { typing: false }).catch(() => {}), 2000);
  };

  const active = convs?.find((c) => c.id === id);
  const peerName = (c) => (user?.role === "customer" ? c.professional_name : c.customer_name);

  if (convs === null) return <Loading />;

  return (
    <div className="h-[calc(100vh-11rem)] lg:h-[calc(100vh-8rem)]">
      <div className="grid lg:grid-cols-3 gap-4 h-full">
        {/* Conversation list */}
        <div className={cn("card-flat overflow-y-auto", id && "hidden lg:block")}>
          <div className="p-4 border-b border-border"><h1 className="font-display text-xl font-bold">Messages</h1></div>
          {convs.length === 0 ? (
            <div className="p-6"><Empty icon={ChatCircleDots} title="No conversations" hint="Message a CA from their profile to start chatting." /></div>
          ) : convs.map((c) => (
            <button key={c.id} onClick={() => nav(`/messages/${c.id}`)} data-testid={`conv-${c.id}`}
              className={cn("w-full text-left px-4 py-3 border-b border-border flex items-center gap-3 hover:bg-secondary/50", id === c.id && "bg-secondary")}>
              {c.professional_avatar ? <img src={c.professional_avatar} alt="" className="h-10 w-10 rounded-md object-cover" /> : <span className="h-10 w-10 rounded-md bg-primary text-primary-foreground grid place-items-center text-sm font-semibold">{peerName(c)?.[0]}</span>}
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{peerName(c)}</p>
                <p className="text-xs text-muted-foreground truncate">{c.last_message || "Say hello 👋"}</p>
              </div>
              {c.unread?.[user?.role] > 0 && <span className="h-5 min-w-5 px-1 grid place-items-center rounded-full bg-accent text-accent-foreground text-[10px] font-bold">{c.unread[user.role]}</span>}
            </button>
          ))}
        </div>

        {/* Thread */}
        <div className={cn("lg:col-span-2 card-flat flex flex-col", !id && "hidden lg:flex")}>
          {!id ? (
            <div className="flex-1 grid place-items-center"><Empty icon={ChatCircleDots} title="Select a conversation" hint="Pick a chat on the left to view messages." /></div>
          ) : (
            <>
              <div className="p-4 border-b border-border flex items-center gap-3">
                <button className="lg:hidden" onClick={() => nav("/messages")} data-testid="chat-back"><ArrowLeft size={20} /></button>
                {active?.professional_avatar && <img src={active.professional_avatar} alt="" className="h-9 w-9 rounded-md object-cover" />}
                <div><p className="font-display font-bold">{active && peerName(active)}</p>{peerTyping && <p className="text-xs text-accent">typing…</p>}</div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {messages.map((m) => {
                  const mine = m.sender_role === role;
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")} data-testid={`msg-${m.id}`}>
                      <div className={cn("max-w-[75%] rounded-lg px-3.5 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-secondary")}>
                        {m.text}
                        <span className={cn("block text-[10px] mt-1", mine ? "text-primary-foreground/60" : "text-muted-foreground")}>
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{mine && (m.read ? " · Read" : " · Sent")}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {peerTyping && <div className="text-xs text-muted-foreground pl-1">typing…</div>}
                <div ref={endRef} />
              </div>
              <form onSubmit={send} className="p-3 border-t border-border flex gap-2">
                <Input data-testid="chat-input" value={text} onChange={(e) => onType(e.target.value)} placeholder="Type a message…" />
                <Button type="submit" size="icon" data-testid="chat-send"><PaperPlaneTilt size={18} weight="fill" /></Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
