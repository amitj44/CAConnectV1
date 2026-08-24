import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, DeviceMobile, ShieldCheck, Info } from "@phosphor-icons/react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";

export default function Login() {
  const nav = useNavigate();
  const { loginWithToken } = useAuth();
  const [step, setStep] = useState("phone"); // phone | otp
  const [mode, setMode] = useState("login"); // login | register
  const [role, setRole] = useState("customer");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    if (phone.trim().length < 8) return toast.error("Enter a valid phone number");
    if (mode === "register" && !name.trim()) return toast.error("Enter your name");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/send-otp", { phone: phone.trim() });
      setDevOtp(data.dev_otp);
      setStep("otp");
      toast.success("OTP sent to your phone");
    } catch (e) {
      toast.error(apiErr(e));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (code.length !== 6) return toast.error("Enter the 6-digit OTP");
    setLoading(true);
    try {
      const payload = { phone: phone.trim(), code };
      if (mode === "register") { payload.name = name.trim(); payload.role = role; }
      const { data } = await api.post("/auth/verify-otp", payload);
      loginWithToken(data.token, data.user);
      toast.success(`Welcome, ${data.user.name.split(" ")[0]}`);
      nav(data.user.role === "admin" ? "/admin" : data.user.role === "professional" ? "/pro" : "/app");
    } catch (e) {
      toast.error(apiErr(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel */}
      <div className="hidden lg:flex relative bg-primary text-primary-foreground p-12 flex-col justify-between overflow-hidden">
        <div className="absolute inset-0 grid-lines opacity-10" />
        <Logo className="relative text-primary-foreground [&_.text-accent]:text-accent" />
        <div className="relative">
          <h1 className="font-display text-4xl font-black leading-tight">Your financial<br />peace of mind,<br /><span className="text-accent">one call away.</span></h1>
          <p className="mt-4 text-primary-foreground/70 max-w-sm">Verified Chartered Accountants for tax, GST, compliance and advisory — whenever you need them.</p>
        </div>
        <div className="relative flex items-center gap-2 text-sm text-primary-foreground/70">
          <ShieldCheck weight="fill" size={18} /> Bank-grade security · Verified professionals
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8"><Logo /></div>

          <button onClick={() => (step === "otp" ? setStep("phone") : nav("/"))} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground" data-testid="login-back">
            <ArrowLeft size={16} /> Back
          </button>

          <AnimatePresence mode="wait">
            {step === "phone" ? (
              <motion.div key="phone" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                <h2 className="font-display text-3xl font-bold">{mode === "login" ? "Welcome back" : "Create account"}</h2>
                <p className="text-muted-foreground mt-1.5">Sign in with your phone number & a one-time password.</p>

                <div className="mt-6 grid grid-cols-2 gap-2 p-1 bg-secondary rounded-lg">
                  {["login", "register"].map((m) => (
                    <button key={m} onClick={() => setMode(m)} data-testid={`login-mode-${m}`}
                      className={cn("py-2 rounded-md text-sm font-medium capitalize transition-colors", mode === m ? "bg-background shadow-sm" : "text-muted-foreground")}>
                      {m === "login" ? "Log in" : "Sign up"}
                    </button>
                  ))}
                </div>

                {mode === "register" && (
                  <>
                    <div className="mt-5">
                      <Label className="mb-2 block">I am a</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {[["customer", "Customer"], ["professional", "Chartered Accountant"]].map(([v, l]) => (
                          <button key={v} onClick={() => setRole(v)} data-testid={`login-role-${v}`}
                            className={cn("py-3 px-4 rounded-md border text-sm font-medium text-left transition-colors",
                              role === v ? "border-primary bg-primary/5 text-primary" : "border-border")}>
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4">
                      <Label htmlFor="name" className="mb-2 block">Full name</Label>
                      <Input id="name" data-testid="login-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahul Sharma" />
                    </div>
                  </>
                )}

                <div className="mt-4">
                  <Label htmlFor="phone" className="mb-2 block">Phone number</Label>
                  <div className="relative">
                    <DeviceMobile className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <Input id="phone" data-testid="login-phone" className="pl-10" inputMode="numeric" value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))} placeholder="9000000001" />
                  </div>
                </div>

                <Button className="w-full mt-6 h-11 rounded-full" onClick={sendOtp} disabled={loading} data-testid="login-send-otp">
                  {loading ? "Sending…" : "Send OTP"} <ArrowRight className="ml-1" size={16} />
                </Button>

                <div className="mt-5 rounded-md bg-muted p-3 text-xs text-muted-foreground flex gap-2">
                  <Info size={16} className="shrink-0 mt-0.5" />
                  <span>Demo accounts — Customer <b>9000000001</b>, CA <b>9000000002</b>, Admin <b>9999999999</b>. Any OTP works with <b>123456</b>.</span>
                </div>
              </motion.div>
            ) : (
              <motion.div key="otp" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}>
                <h2 className="font-display text-3xl font-bold">Enter OTP</h2>
                <p className="text-muted-foreground mt-1.5">Sent to <b>{phone}</b>. Enter the 6-digit code.</p>

                <div className="mt-8 flex justify-center">
                  <InputOTP maxLength={6} value={code} onChange={setCode} data-testid="login-otp-input">
                    <InputOTPGroup>
                      {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="h-12 w-12 text-lg" />)}
                    </InputOTPGroup>
                  </InputOTP>
                </div>

                {devOtp && (
                  <button onClick={() => setCode(devOtp)} data-testid="login-autofill-otp"
                    className="mt-5 mx-auto flex items-center gap-2 rounded-md bg-accent/10 text-accent px-3 py-2 text-sm font-medium">
                    Demo OTP: <span className="mono font-bold">{devOtp}</span> · tap to autofill
                  </button>
                )}

                <Button className="w-full mt-8 h-11 rounded-full" onClick={verify} disabled={loading} data-testid="login-verify-otp">
                  {loading ? "Verifying…" : "Verify & continue"}
                </Button>
                <button onClick={sendOtp} className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground" data-testid="login-resend">
                  Didn't get it? Resend OTP
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
