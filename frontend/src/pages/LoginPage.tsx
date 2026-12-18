import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "../app/AuthProvider";
import api from "../services/api";
import {
  IconArrowRight,
  IconBell,
  IconCalendar,
  IconChart,
  IconChat,
  IconCheck,
  IconGrid,
  IconLock,
  IconShieldCheck,
  IconSparkles,
  IconUsers,
  IconVault,
  IconWallet,
} from "../components/ui/Icons";

const loginSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(1, "Password required"),
});

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Valid email required"),
  password: z
    .string()
    .min(8, "Min 8 characters")
    .regex(/[A-Z]/, "Must contain uppercase letter")
    .regex(/\d/, "Must contain a number"),
});

const forgotSchema = z.object({
  email: z.string().email("Valid email required"),
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;
type ForgotForm = z.infer<typeof forgotSchema>;

const DOMAINS = [
  "Software & Systems Engineering",
  "Product Management",
  "AI & Data Science",
  "Finance & Consulting",
  "MS / MBA & SOP Reviews",
  "Startup Fundraising",
];

const FEATURES = [
  {
    icon: IconGrid,
    title: "Curated Service Catalog",
    desc: "Browse verified alumni mentorship, mock interviews, portfolio audits, and career advisory across structured tracks.",
    accent: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  {
    icon: IconCalendar,
    title: "Conflict-Free Slot Booking",
    desc: "Row-level database locking and idempotent checkout guarantee zero double-bookings even under concurrent demand.",
    accent: "bg-sky-50 text-sky-600 border-sky-100",
  },
  {
    icon: IconWallet,
    title: "Escrow-Protected Ledger",
    desc: "Funds stay safely held in escrow when you book and settle to the mentor's wallet only after session completion.",
    accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    icon: IconUsers,
    title: "Verified Alumni & Referral Tree",
    desc: "Multi-step credential verification with graduation batch, department tags, and transparent sponsor hierarchies.",
    accent: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    icon: IconChat,
    title: "Live WebSocket Chat & Alerts",
    desc: "Real-time conversation rooms backed by PostgreSQL persistence, Redis Pub/Sub fan-out, and FCM push alerts.",
    accent: "bg-violet-50 text-violet-600 border-violet-100",
  },
  {
    icon: IconVault,
    title: "Private Media Vault & SLA Reports",
    desc: "Magic-byte validated document uploads with short-lived signed download URLs and streaming CSV analytics exports.",
    accent: "bg-rose-50 text-rose-600 border-rose-100",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Create & Verify Profile",
    desc: "Sign up as a student or alumni mentor, complete your department & batch details, and submit verification.",
  },
  {
    num: "02",
    title: "Discover & Book with Escrow",
    desc: "Filter mentorship offerings by domain or budget and lock an open time slot backed by your wallet escrow.",
  },
  {
    num: "03",
    title: "Collaborate in Real Time",
    desc: "Share resumes or project decks via Media Vault and discuss goals directly inside WebSocket-powered chat.",
  },
  {
    num: "04",
    title: "Complete & Settle Transparently",
    desc: "Once the session finishes, escrow settles atomically with an immutable ledger trail and SLA audit record.",
  },
];

const MENTOR_SHOWCASE = [
  {
    initials: "AM",
    name: "Arjun Mehta",
    batch: "Class of 2018 · CSE",
    role: "Staff Backend Architect",
    topic: "System Design & Distributed FastAPI Architecture",
    price: "Rs. 1,499",
    duration: "60 min",
    color: "from-indigo-600 to-blue-600",
  },
  {
    initials: "NK",
    name: "Neha Kulkarni",
    batch: "Class of 2019 · ECE",
    role: "Senior Product Manager",
    topic: "APM Transition, Product Teardowns & Case Prep",
    price: "Rs. 1,199",
    duration: "45 min",
    color: "from-emerald-600 to-teal-600",
  },
  {
    initials: "RS",
    name: "Rohan Sharma",
    batch: "Class of 2016 · IT",
    role: "Applied ML Lead",
    topic: "AI Research Portfolio, MS SOP & Lab Shortlisting",
    price: "Rs. 999",
    duration: "45 min",
    color: "from-amber-500 to-orange-600",
  },
];

const TESTIMONIALS = [
  {
    quote: "Two system-design mocks with an alumnus from the 2018 batch helped me spot every scaling gap before my final round.",
    author: "Aarav Verma",
    meta: "Final Year B.Tech · Placed at FinTech Unicorn",
  },
  {
    quote: "Having escrow, live chat, and resume sharing in one verified portal saves me hours of back-and-forth every week.",
    author: "Arjun Mehta",
    meta: "Alumni Mentor · Class of 2018",
  },
  {
    quote: "Our moderation team can audit verification queues, booking SLAs, and CSV reports without juggling spreadsheets.",
    author: "Priya Nair",
    meta: "Alumni Relations Coordinator",
  },
];

const FAQS = [
  {
    q: "How does escrow protection work for mentorship bookings?",
    a: "When you book a slot, the fee moves from your Available Balance to Held in Escrow. It is only released to the alumni provider when the booking is marked Completed—or refunded immediately if cancelled.",
  },
  {
    q: "Who can publish services in the Alumni Catalog?",
    a: "Verified alumni providers and authorized administrators can publish and manage catalog listings, pricing, and availability.",
  },
  {
    q: "Are my uploaded resumes and documents private?",
    a: "Yes. Files uploaded to the Media Vault undergo MIME and magic-byte validation, are stored privately, and can only be accessed via short-lived signed URLs by the owner or admins.",
  },
  {
    q: "Can I try the platform right away?",
    a: "Yes! Use the Quick Demo Access buttons on the Sign In card to explore Student, Mentor, or Admin views immediately, or register a brand-new account.",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const loginForm = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const registerForm = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });
  const forgotForm = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema) });

  const switchMode = (nextMode: "login" | "register" | "forgot") => {
    setMode(nextMode);
    setServerError("");
    setSuccess("");
  };

  const jumpToAuth = (nextMode: "login" | "register") => {
    switchMode(nextMode);
    document.getElementById("auth-portal")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const fillDemoCredentials = (email: string) => {
    switchMode("login");
    loginForm.setValue("email", email, { shouldValidate: true });
    loginForm.setValue("password", "Demo1234", { shouldValidate: true });
  };

  const onLogin = async (data: LoginForm) => {
    setServerError("");
    try {
      await login(data.email, data.password);
      navigate("/dashboard");
    } catch (err: any) {
      setServerError(err?.response?.data?.detail || "Invalid email or password");
    }
  };

  const onRegister = async (data: RegisterForm) => {
    setServerError("");
    setSuccess("");
    try {
      await api.post("/auth/register", data);
      setSuccess("Account created! Sign in with your new credentials.");
      setMode("login");
      loginForm.setValue("email", data.email);
      registerForm.reset();
    } catch (err: any) {
      setServerError(err?.response?.data?.detail || "Registration failed");
    }
  };

  const onForgot = async (data: ForgotForm) => {
    setServerError("");
    setSuccess("");
    try {
      const res = await api.post("/auth/forgot-password", data);
      setSuccess(res.data?.message || "If that email exists, a reset link has been sent.");
      forgotForm.reset();
    } catch (err: any) {
      setServerError(err?.response?.data?.detail || "Unable to send reset request");
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-slate-900 flex flex-col">
      {/* ── Top Website Navigation ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B1220] via-indigo-700 to-indigo-500 flex items-center justify-center shadow-sm">
              <span className="text-white font-display font-extrabold text-base">D</span>
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-slate-900">DANMP</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                Alumni Network
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition-colors">Platform</a>
            <a href="#how-it-works" className="hover:text-indigo-600 transition-colors">How It Works</a>
            <a href="#mentors" className="hover:text-indigo-600 transition-colors">Mentors</a>
            <a href="#trust" className="hover:text-indigo-600 transition-colors">Trust &amp; Escrow</a>
            <a href="#faq" className="hover:text-indigo-600 transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => jumpToAuth("login")}
              className="text-sm font-semibold text-slate-700 hover:text-slate-950 px-3.5 py-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => jumpToAuth("register")}
              className="text-sm font-semibold bg-[#0B1220] hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm transition-colors inline-flex items-center gap-1.5"
            >
              Join Network
              <IconArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero Split: Editorial Website Content + Auth Portal ────────────── */}
      <section className="relative bg-hero-grid border-b border-slate-200/80 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Pitch */}
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-indigo-100 shadow-xs text-xs font-semibold text-indigo-700">
              <IconSparkles className="w-3.5 h-3.5 text-indigo-600" />
              Verified University Alumni &amp; Mentorship Ecosystem
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-slate-950 leading-[1.08]">
              Connect with verified alumni.{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 bg-clip-text text-transparent">
                Mentorship built on trust.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              DANMP brings students, alumni mentors, and platform moderators into one unified workspace—combining curated service discovery, conflict-free slot booking, escrow-protected wallets, real-time chat, and secure document sharing.
            </p>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => jumpToAuth("register")}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-xl shadow-md shadow-indigo-600/20 transition-all inline-flex items-center gap-2 text-sm"
              >
                Create Free Account
                <IconArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#how-it-works"
                className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-semibold px-5 py-3 rounded-xl transition-colors text-sm"
              >
                See How It Works
              </a>
            </div>

            {/* Proof Metrics */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-xl">
              <div>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 font-mono-num">2,400+</p>
                <p className="text-xs text-slate-500 mt-0.5">Verified Alumni</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 font-mono-num">18.4k</p>
                <p className="text-xs text-slate-500 mt-0.5">Mentorship Hours</p>
              </div>
              <div>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono-num">100%</p>
                <p className="text-xs text-slate-500 mt-0.5">Escrow Backed</p>
              </div>
            </div>

            {/* Role Highlights */}
            <div className="flex flex-wrap gap-2.5 text-xs text-slate-600">
              {["Students & End Users", "Alumni Mentors & Providers", "Moderators & Super Admins"].map((label) => (
                <span key={label} className="inline-flex items-center gap-1.5 bg-white/90 border border-slate-200 px-3 py-1.5 rounded-lg font-medium">
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Right Auth Portal */}
          <div id="auth-portal" className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-900/8 p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950">
                    {mode === "login"
                      ? "Welcome back"
                      : mode === "register"
                      ? "Join the DANMP Network"
                      : "Reset your password"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {mode === "login"
                      ? "Sign in to access your dashboard, bookings & chat"
                      : mode === "register"
                      ? "Create your student or alumni account in seconds"
                      : "We will prepare a secure recovery token for your email"}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <IconLock className="w-5 h-5" />
                </div>
              </div>

              {/* Mode Switcher */}
              {mode !== "forgot" && (
                <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-5">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                      mode === "login" ? "bg-white text-slate-950 shadow-xs" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("register")}
                    className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                      mode === "register" ? "bg-white text-slate-950 shadow-xs" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Register
                  </button>
                </div>
              )}

              {serverError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium">
                  {serverError}
                </div>
              )}
              {success && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs font-medium">
                  {success}
                </div>
              )}

              {/* LOGIN FORM */}
              {mode === "login" && (
                <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                    <input
                      {...loginForm.register("email")}
                      type="email"
                      placeholder="you@danmp.com"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow"
                    />
                    {loginForm.formState.errors.email && (
                      <p className="text-rose-600 text-xs mt-1">{loginForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        {...loginForm.register("password")}
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-16 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-700"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-rose-600 text-xs mt-1">{loginForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loginForm.formState.isSubmitting}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl shadow-sm shadow-indigo-600/20 transition-all disabled:opacity-50"
                  >
                    {loginForm.formState.isSubmitting ? "Signing in..." : "Sign In to Workspace"}
                  </button>

                  {/* Quick Demo Access */}
                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Quick Demo Fill (Password: Demo1234)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "Student", email: "aarav@danmp.com" },
                        { label: "Mentor", email: "arjun@danmp.com" },
                        { label: "Admin", email: "admin@danmp.com" },
                      ].map((d) => (
                        <button
                          key={d.email}
                          type="button"
                          onClick={() => fillDemoCredentials(d.email)}
                          className="text-xs font-semibold py-1.5 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-slate-700 transition-colors"
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              )}

              {/* REGISTER FORM */}
              {mode === "register" && (
                <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                    <input
                      {...registerForm.register("name")}
                      placeholder="e.g. Ananya Sharma"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {registerForm.formState.errors.name && (
                      <p className="text-rose-600 text-xs mt-1">{registerForm.formState.errors.name.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                    <input
                      {...registerForm.register("email")}
                      type="email"
                      placeholder="you@university.edu"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {registerForm.formState.errors.email && (
                      <p className="text-rose-600 text-xs mt-1">{registerForm.formState.errors.email.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                    <input
                      {...registerForm.register("password")}
                      type={showPassword ? "text" : "password"}
                      placeholder="Min 8 chars, 1 uppercase, 1 number"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {registerForm.formState.errors.password && (
                      <p className="text-rose-600 text-xs mt-1">{registerForm.formState.errors.password.message}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={registerForm.formState.isSubmitting}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl shadow-sm shadow-indigo-600/20 transition-all disabled:opacity-50"
                  >
                    {registerForm.formState.isSubmitting ? "Creating account..." : "Create Account"}
                  </button>
                  <p className="text-[11px] text-slate-400 text-center">
                    Passwords are hashed with Argon2id. Sessions use rotated HttpOnly cookies.
                  </p>
                </form>
              )}

              {/* FORGOT PASSWORD FORM */}
              {mode === "forgot" && (
                <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Registered Email</label>
                    <input
                      {...forgotForm.register("email")}
                      type="email"
                      placeholder="you@danmp.com"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {forgotForm.formState.errors.email && (
                      <p className="text-rose-600 text-xs mt-1">{forgotForm.formState.errors.email.message}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={forgotForm.formState.isSubmitting}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition-all disabled:opacity-50"
                  >
                    {forgotForm.formState.isSubmitting ? "Sending..." : "Send Reset Link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="w-full text-xs font-semibold text-slate-600 hover:text-slate-900 py-1.5"
                  >
                    &larr; Back to Sign In
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Mentorship Tracks Strip ────────────────────────────────────────── */}
      <div className="bg-[#0B1220] text-slate-300 py-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-medium">
          <span className="text-slate-500 uppercase tracking-widest font-semibold">Popular Tracks:</span>
          {DOMAINS.map((d) => (
            <span key={d} className="inline-flex items-center gap-2 text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              {d}
            </span>
          ))}
        </div>
      </div>

      {/* ── Platform Capabilities ──────────────────────────────────────────── */}
      <section id="features" className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">Platform Architecture</p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950">
            Everything needed for high-trust alumni mentorship.
          </h2>
          <p className="text-slate-600 mt-3 text-base">
            Built as a modular, role-aware platform connecting students, alumni providers, and governance teams without friction.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="surface-card surface-card-hover rounded-2xl p-6">
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-5 ${f.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── How DANMP Works ────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-16 lg:py-20 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">End-to-End Journey</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950">
              From discovery to settled mentorship in 4 clear steps
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((s) => (
              <div key={s.num} className="relative rounded-2xl border border-slate-200 bg-[#F9FAFD] p-6">
                <span className="font-mono-num text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
                  STEP {s.num}
                </span>
                <h3 className="font-display text-base font-bold text-slate-900 mt-4 mb-2">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Featured Mentors Showcase ──────────────────────────────────────── */}
      <section id="mentors" className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">Featured Alumni Mentors</p>
            <h2 className="font-display text-3xl font-extrabold text-slate-950">
              Learn directly from graduates in top engineering &amp; product teams
            </h2>
          </div>
          <button
            type="button"
            onClick={() => jumpToAuth("login")}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1.5 shrink-0"
          >
            Sign in to explore full catalog
            <IconArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MENTOR_SHOWCASE.map((m) => (
            <div key={m.name} className="surface-card surface-card-hover rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3.5 mb-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${m.color} text-white font-display font-bold flex items-center justify-center shadow-sm`}>
                    {m.initials}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display font-bold text-slate-900">{m.name}</h3>
                      <IconShieldCheck className="w-4 h-4 text-emerald-600" />
                    </div>
                    <p className="text-xs text-slate-500">{m.role}</p>
                  </div>
                </div>
                <span className="inline-block text-[11px] font-semibold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full mb-3">
                  {m.batch}
                </span>
                <p className="text-sm font-medium text-slate-800 leading-snug">{m.topic}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="font-mono-num text-lg font-bold text-slate-950">{m.price}</span>
                  <span className="text-xs text-slate-400 ml-1">/ {m.duration}</span>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToAuth("login")}
                  className="text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white px-3.5 py-2 rounded-lg transition-colors"
                >
                  Book Session
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Security & Trust Banner ────────────────────────────────────────── */}
      <section id="trust" className="py-16 bg-[#0B1220] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <IconShieldCheck className="w-4 h-4" />
              Enterprise-Grade Trust &amp; Security
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold">
              Built with atomic ledger integrity &amp; zero-trust security defaults.
            </h2>
            <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
              Every financial transaction, file upload, and WebSocket room enforces strict backend authorization, database-level constraints, and immutable audit records.
            </p>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: IconLock, title: "Argon2id + Rotated JWT", text: "SHA-256 hashed HttpOnly refresh cookies with automatic replay detection." },
              { icon: IconWallet, title: "Non-Negative Escrow", text: "PostgreSQL CHECK constraints + atomic rollback on any settlement error." },
              { icon: IconBell, title: "Database-First Alerts", text: "In-app notifications persist before FCM background push delivery." },
              { icon: IconChart, title: "SLA & CSV Streaming", text: "Allowlisted filters and memory-safe streaming CSV exports for audits." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
                  <Icon className="w-5 h-5 text-indigo-400 mb-3" />
                  <h3 className="font-display text-sm font-bold text-white mb-1">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Testimonials + FAQ ─────────────────────────────────────────────── */}
      <section className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-20">
        <div>
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">Community Voices</p>
            <h2 className="font-display text-3xl font-extrabold text-slate-950">Trusted across students, mentors &amp; admins</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.author} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-sm font-bold text-slate-900">{t.author}</p>
                  <p className="text-xs text-slate-500">{t.meta}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div id="faq" className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">FAQ</p>
            <h2 className="font-display text-3xl font-extrabold text-slate-950">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((f, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={f.q} className="surface-card rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-900 hover:bg-slate-50/70 transition-colors"
                  >
                    <span>{f.q}</span>
                    <span className="text-indigo-600 font-bold text-lg leading-none">{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {f.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="bg-[#0B1220] text-slate-400 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5 text-white font-display font-extrabold text-lg">
              <span className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-sm">D</span>
              DANMP
            </div>
            <p className="text-xs text-slate-400 mt-2 max-w-md">
              Digital Alumni Networking &amp; Mentorship Platform — connecting students and verified alumni with escrow-backed bookings, live chat, and transparent analytics.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-medium">
            <a href="#features" className="hover:text-white transition-colors">Platform</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">Workflow</a>
            <a href="#mentors" className="hover:text-white transition-colors">Mentors</a>
            <a href="#trust" className="hover:text-white transition-colors">Security</a>
            <button type="button" onClick={() => jumpToAuth("login")} className="text-indigo-400 hover:text-indigo-300">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
