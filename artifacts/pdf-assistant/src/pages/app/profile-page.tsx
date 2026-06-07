import React, { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useGetMe, useChangePassword } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useTheme, COLOR_MAP, ThemeColor, ThemeMode } from "@/contexts/theme-context";
import { useLanguage, type Language } from "@/contexts/language-context";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserCircle, Shield, Key, CreditCard, Palette, FileText, Camera,
  Check, Star, Zap, Tag, Sun, Moon, ChevronRight, Download,
  RefreshCw, Crown, Gift, Lock, Bell,
} from "lucide-react";

type Tab = "profile" | "security" | "subscription" | "appearance" | "invoices";

const PEBBLE_COLORS: { key: string; label: string; hex: string }[] = [
  { key: "sage",  label: "Sage",  hex: "#6FA99E" },
  { key: "sky",   label: "Sky",   hex: "#6A96B8" },
  { key: "lilac", label: "Lilac", hex: "#9A88B4" },
  { key: "amber", label: "Amber", hex: "#E0A060" },
];

const CLARITY_FONTS: { key: string; label: string; description: string }[] = [
  { key: "default",      label: "Default",       description: "System font" },
  { key: "lexend",       label: "Lexend",         description: "Reduced visual stress" },
  { key: "atkinson",     label: "Atkinson",       description: "High legibility" },
  { key: "opendyslexic", label: "OpenDyslexic",   description: "Dyslexia-friendly" },
];

interface PlanInfo {
  plan: string;
  billingCycle: string | null;
  planExpiresAt: string | null;
  promoApplied: string | null;
}

interface Invoice {
  id: number;
  amount: number;
  currency: string;
  description: string;
  status: string;
  planType: string | null;
  createdAt: string;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "profile",      label: "Profile",      icon: <UserCircle className="w-4 h-4" /> },
  { id: "security",     label: "Security",      icon: <Shield className="w-4 h-4" /> },
  { id: "subscription", label: "Subscription",  icon: <CreditCard className="w-4 h-4" /> },
  { id: "appearance",   label: "Appearance",    icon: <Palette className="w-4 h-4" /> },
  { id: "invoices",     label: "Invoices",      icon: <FileText className="w-4 h-4" /> },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function formatAmount(cents: number, currency: string) {
  if (cents === 0) return "Free";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

export default function ProfilePage() {
  const { data: user, refetch: refetchUser } = useGetMe();
  const changePasswordMut = useChangePassword();
  const { toast } = useToast();
  const { mode, color, setMode, setColor } = useTheme();
  const { lang, setLang, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<Tab>("profile");

  const [name, setName]   = useState("");
  const [email, setEmail] = useState("");
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [savingDigest, setSavingDigest] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword]         = useState("");

  const [planInfo, setPlanInfo]       = useState<PlanInfo | null>(null);
  const [promoCode, setPromoCode]     = useState("");
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [subscribing, setSubscribing] = useState<"monthly" | "yearly" | null>(null);

  const [invoices, setInvoices]       = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  const [clarityPrefs, setClarityPrefs] = useState<{ pebble_color?: string; font_choice?: string } | null>(null);
  const [savingClarity, setSavingClarity] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setWeeklyDigest((user as any).weeklyDigestOptIn ?? false);
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === "appearance") {
      fetch("/api/preferences/clarity", { credentials: "include" })
        .then(r => r.ok ? r.json() : null)
        .then(data => { if (data) setClarityPrefs(data); })
        .catch(() => {});
    }
  }, [activeTab]);

  const updateClarityPref = async (patch: Record<string, unknown>) => {
    setSavingClarity(true);
    try {
      const r = await fetch("/api/preferences/clarity", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (r.ok) {
        const data = await r.json();
        setClarityPrefs(prev => ({ ...prev, ...data }));
        toast({ title: "Clarity preference saved" });
      }
    } catch {
      toast({ title: "Error", description: "Could not save preference", variant: "destructive" });
    }
    setSavingClarity(false);
  };

  const handleDigestToggle = async (next: boolean) => {
    setSavingDigest(true);
    try {
      const r = await fetch("/api/auth/digest-opt-in", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optIn: next }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "Failed");
      setWeeklyDigest(next);
      toast({ title: next ? "Weekly digest enabled" : "Weekly digest disabled" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setSavingDigest(false);
  };

  useEffect(() => {
    if (activeTab === "subscription") fetchPlan();
    if (activeTab === "invoices") fetchInvoices();
  }, [activeTab]);

  const fetchPlan = async () => {
    try {
      const r = await fetch("/api/billing/plan", { credentials: "include" });
      if (r.ok) setPlanInfo(await r.json());
    } catch {}
  };

  const fetchInvoices = async () => {
    setLoadingInvoices(true);
    try {
      const r = await fetch("/api/billing/invoices", { credentials: "include" });
      if (r.ok) setInvoices(await r.json());
    } catch {}
    setLoadingInvoices(false);
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const r = await fetch("/api/auth/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to save");
      await refetchUser();
      toast({ title: "Profile updated", description: "Your changes have been saved." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setSavingProfile(false);
  };

  const handleAvatarClick = () => avatarInputRef.current?.click();

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("avatar", file);
      const r = await fetch("/api/auth/avatar", { method: "POST", credentials: "include", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Upload failed");
      await refetchUser();
      toast({ title: "Avatar updated" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setUploadingAvatar(false);
    e.target.value = "";
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changePasswordMut.mutateAsync({ data: { currentPassword, newPassword } });
      toast({ title: "Password updated" });
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to update password", variant: "destructive" });
    }
  };

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setApplyingPromo(true);
    try {
      const r = await fetch("/api/billing/promo", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Invalid code");
      toast({ title: "Promo applied!", description: data.message });
      setPromoCode("");
      fetchPlan();
      fetchInvoices();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setApplyingPromo(false);
  };

  const handleSubscribe = async (cycle: "monthly" | "yearly") => {
    setSubscribing(cycle);
    try {
      const r = await fetch("/api/billing/subscribe", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycle }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to subscribe");
      toast({ title: "Subscription activated!", description: `You're now on Pro ${cycle}.` });
      fetchPlan();
      fetchInvoices();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setSubscribing(null);
  };

  const isPro = planInfo?.plan === "pro";

  const avatarSrc = (user as any)?.avatarUrl || null;
  const initials = user?.name?.charAt(0).toUpperCase() || "?";

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-8 pb-20 space-y-6">
          <div>
            <h1 className="text-3xl font-display font-bold text-white mb-1">Account Settings</h1>
            <p className="text-muted-foreground">Manage your profile, subscription, appearance, and billing.</p>
          </div>

          {/* Tab Nav */}
          <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/10 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
            >
              {/* ─── PROFILE TAB ─── */}
              {activeTab === "profile" && (
                <div className="space-y-6">
                  {/* Avatar */}
                  <div className="glass p-6 rounded-2xl flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="relative flex-shrink-0">
                      <button
                        onClick={handleAvatarClick}
                        disabled={uploadingAvatar}
                        className="group relative w-24 h-24 rounded-full overflow-hidden ring-4 ring-primary/20 hover:ring-primary/50 transition-all"
                      >
                        {avatarSrc ? (
                          <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-4xl font-bold text-white">
                            {initials}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          {uploadingAvatar ? (
                            <RefreshCw className="w-6 h-6 text-white animate-spin" />
                          ) : (
                            <Camera className="w-6 h-6 text-white" />
                          )}
                        </div>
                      </button>
                      <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                    </div>
                    <div className="text-center sm:text-left">
                      <h3 className="text-xl font-bold text-white">{user?.name}</h3>
                      <p className="text-muted-foreground text-sm mt-1">{user?.email}</p>
                      <div className="mt-3 flex flex-wrap gap-2 justify-center sm:justify-start">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider">
                          {(user as any)?.plan === "pro" ? <><Crown className="w-3 h-3 mr-1" />Pro</> : "Free Plan"}
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/5 text-muted-foreground text-xs">
                          {user?.role}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">Click the avatar to upload a new photo</p>
                    </div>
                  </div>

                  {/* Edit Name & Email */}
                  <div className="glass p-6 rounded-2xl space-y-5">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                      <UserCircle className="w-5 h-5 text-primary" /> Profile Details
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-muted-foreground text-sm">Full Name</Label>
                        <Input
                          value={name}
                          onChange={e => setName(e.target.value)}
                          placeholder="Your name"
                          className="bg-white/5 border-white/10 focus:border-primary"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-muted-foreground text-sm">Email Address</Label>
                        <Input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="bg-white/5 border-white/10 focus:border-primary"
                        />
                      </div>
                    </div>
                    <Button
                      onClick={handleSaveProfile}
                      disabled={savingProfile}
                      className="bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {savingProfile ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Saving…</> : <><Check className="w-4 h-4 mr-2" />Save Changes</>}
                    </Button>
                  </div>

                  {/* Notifications */}
                  <div className="glass p-6 rounded-2xl space-y-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                      <Bell className="w-5 h-5 text-primary" /> Notifications
                    </h3>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-white">Weekly digest email</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Receive a summary of your usage, top tools, and storage every Monday morning.
                        </p>
                      </div>
                      <button
                        onClick={() => handleDigestToggle(!weeklyDigest)}
                        disabled={savingDigest}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none disabled:opacity-50 flex-shrink-0 ${weeklyDigest ? "bg-primary" : "bg-white/10"}`}
                      >
                        {savingDigest ? (
                          <RefreshCw className="w-3.5 h-3.5 text-white absolute left-1/2 -translate-x-1/2 animate-spin" />
                        ) : (
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${weeklyDigest ? "translate-x-6" : "translate-x-1"}`} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ─── SECURITY TAB ─── */}
              {activeTab === "security" && (
                <div className="glass p-6 rounded-2xl space-y-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
                    <Shield className="w-5 h-5 text-primary" /> Change Password
                  </h3>
                  <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                    <div className="space-y-1.5">
                      <Label className="text-muted-foreground text-sm">Current Password</Label>
                      <Input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={e => setCurrentPassword(e.target.value)}
                        className="bg-white/5 border-white/10 focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-muted-foreground text-sm">New Password</Label>
                      <Input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        className="bg-white/5 border-white/10 focus:border-primary"
                      />
                      <p className="text-xs text-muted-foreground">Minimum 8 characters</p>
                    </div>
                    <Button type="submit" disabled={changePasswordMut.isPending} className="bg-primary text-primary-foreground hover:bg-primary/90">
                      <Key className="w-4 h-4 mr-2" />
                      {changePasswordMut.isPending ? "Updating…" : "Update Password"}
                    </Button>
                  </form>
                  <div className="mt-6 p-4 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
                    <Lock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-white">Password tips</p>
                      <p className="text-xs text-muted-foreground mt-1">Use a mix of uppercase, lowercase, numbers, and symbols. Never reuse passwords across sites.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ─── SUBSCRIPTION TAB ─── */}
              {activeTab === "subscription" && (
                <div className="space-y-6">
                  {/* Current status */}
                  {planInfo && (
                    <div className={`glass p-5 rounded-2xl flex items-center gap-4 border ${isPro ? "border-primary/30" : "border-white/10"}`}>
                      {isPro ? <Crown className="w-8 h-8 text-primary flex-shrink-0" /> : <Zap className="w-8 h-8 text-muted-foreground flex-shrink-0" />}
                      <div className="flex-1">
                        <p className="font-bold text-white text-lg">{isPro ? "Noversa Pro" : "Free Plan"}</p>
                        {isPro && planInfo.planExpiresAt && (
                          <p className="text-sm text-muted-foreground">
                            {planInfo.billingCycle ? `Renews` : `Expires`} {formatDate(planInfo.planExpiresAt)}
                            {planInfo.billingCycle && <span className="ml-2 text-primary capitalize">· {planInfo.billingCycle}</span>}
                          </p>
                        )}
                        {!isPro && <p className="text-sm text-muted-foreground">Upgrade to unlock unlimited processing and priority support.</p>}
                      </div>
                      {isPro && (
                        <span className="px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold uppercase tracking-wider">Active</span>
                      )}
                    </div>
                  )}

                  {/* Plan cards */}
                  {!isPro && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Monthly */}
                      <div className="glass p-6 rounded-2xl border border-white/10 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white text-lg">Monthly</h4>
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs text-muted-foreground">Flexible</span>
                        </div>
                        <div>
                          <span className="text-4xl font-display font-bold text-white">$9.99</span>
                          <span className="text-muted-foreground text-sm ml-1">/month</span>
                        </div>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          {["Unlimited PDF processing", "All conversion tools", "Priority AI responses", "Email support"].map(f => (
                            <li key={f} className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" />{f}</li>
                          ))}
                        </ul>
                        <Button
                          className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                          disabled={subscribing !== null}
                          onClick={() => handleSubscribe("monthly")}
                        >
                          {subscribing === "monthly" ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Processing…</> : "Get Monthly"}
                        </Button>
                      </div>

                      {/* Yearly */}
                      <div className="glass p-6 rounded-2xl border border-primary/40 space-y-4 relative overflow-hidden">
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold">Save 20%</div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-white text-lg">Yearly</h4>
                          <Star className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <span className="text-4xl font-display font-bold text-white">$7.99</span>
                          <span className="text-muted-foreground text-sm ml-1">/month</span>
                          <p className="text-xs text-muted-foreground mt-0.5">Billed $95.88/year</p>
                        </div>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          {["Everything in Monthly", "2 months free", "Priority support", "Early access to new tools"].map(f => (
                            <li key={f} className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" />{f}</li>
                          ))}
                        </ul>
                        <Button
                          className="w-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20"
                          disabled={subscribing !== null}
                          onClick={() => handleSubscribe("yearly")}
                        >
                          {subscribing === "yearly" ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Processing…</> : "Get Yearly – Best Value"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Promo code */}
                  <div className="glass p-6 rounded-2xl space-y-4">
                    <h4 className="font-bold text-white flex items-center gap-2">
                      <Gift className="w-5 h-5 text-primary" /> Promo Code
                    </h4>
                    {planInfo?.promoApplied ? (
                      <div className="flex items-center gap-2 text-sm text-emerald-400">
                        <Check className="w-4 h-4" />
                        Promo <code className="font-mono bg-white/10 px-1.5 py-0.5 rounded text-xs">{planInfo.promoApplied}</code> has been applied.
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="Enter promo code (e.g. noversa)"
                            value={promoCode}
                            onChange={e => setPromoCode(e.target.value.toUpperCase())}
                            onKeyDown={e => e.key === "Enter" && handleApplyPromo()}
                            className="pl-9 bg-white/5 border-white/10 focus:border-primary uppercase tracking-widest font-mono"
                          />
                        </div>
                        <Button
                          onClick={handleApplyPromo}
                          disabled={applyingPromo || !promoCode.trim()}
                          className="bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                          {applyingPromo ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Apply"}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ─── APPEARANCE TAB ─── */}
              {activeTab === "appearance" && (
                <div className="space-y-6">
                  {/* Dark / Light mode */}
                  <div className="glass p-6 rounded-2xl space-y-4">
                    <h4 className="font-bold text-white flex items-center gap-2">
                      <Palette className="w-5 h-5 text-primary" /> Theme Mode
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      {(["dark", "light"] as ThemeMode[]).map((m) => (
                        <button
                          key={m}
                          onClick={() => setMode(m)}
                          className={`flex flex-col items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                            mode === m
                              ? "border-primary bg-primary/10"
                              : "border-white/10 bg-white/5 hover:border-white/20"
                          }`}
                        >
                          {m === "dark"
                            ? <Moon className={`w-8 h-8 ${mode === "dark" ? "text-primary" : "text-muted-foreground"}`} />
                            : <Sun className={`w-8 h-8 ${mode === "light" ? "text-primary" : "text-muted-foreground"}`} />
                          }
                          <span className={`text-sm font-medium capitalize ${mode === m ? "text-primary" : "text-muted-foreground"}`}>{m} Mode</span>
                          {mode === m && <Check className="w-4 h-4 text-primary" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Primary color */}
                  <div className="glass p-6 rounded-2xl space-y-4">
                    <h4 className="font-bold text-white">Accent Color</h4>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {(Object.keys(COLOR_MAP) as ThemeColor[]).map((c) => {
                        const info = COLOR_MAP[c];
                        return (
                          <button
                            key={c}
                            onClick={() => setColor(c)}
                            className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                              color === c ? "border-current scale-105" : "border-white/10 hover:border-white/20"
                            }`}
                            style={{ borderColor: color === c ? info.hex : undefined }}
                          >
                            <div
                              className="w-10 h-10 rounded-full shadow-lg flex items-center justify-center"
                              style={{ backgroundColor: info.hex }}
                            >
                              {color === c && <Check className="w-5 h-5 text-white" />}
                            </div>
                            <span className="text-xs text-muted-foreground">{info.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Language */}
                  <div className="glass p-6 rounded-2xl space-y-4">
                    <h4 className="font-bold text-white flex items-center gap-2">
                      <span className="text-lg">🌐</span> {t("appearance.language")}
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(["ar", "en", "fr", "es"] as Language[]).map((l) => (
                        <button
                          key={l}
                          onClick={() => setLang(l)}
                          className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                            lang === l
                              ? "border-primary bg-primary/10"
                              : "border-white/10 bg-white/5 hover:border-white/20"
                          }`}
                        >
                          <span className="text-2xl">{l === "ar" ? "🇸🇦" : l === "en" ? "🇬🇧" : l === "fr" ? "🇫🇷" : "🇪🇸"}</span>
                          <span className={`text-sm font-medium ${lang === l ? "text-primary" : "text-muted-foreground"}`}>
                            {t(`lang.${l}` as Parameters<typeof t>[0])}
                          </span>
                          {lang === l && <Check className="w-4 h-4 text-primary" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Preview */}
                  <div className="glass p-6 rounded-2xl space-y-3">
                    <h4 className="font-bold text-white">{t("appearance.preview")}</h4>
                    <div className="flex flex-wrap gap-3 items-center">
                      <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">Primary Button</Button>
                      <Button size="sm" variant="outline" className="border-primary text-primary">Outline</Button>
                      <span className="text-primary font-medium text-sm">Accent text</span>
                      <div className="w-6 h-6 rounded-full bg-primary" />
                    </div>
                  </div>

                  {/* Clarity Mode preferences */}
                  <div className="glass p-6 rounded-2xl space-y-5">
                    <div className="border-b border-white/10 pb-4">
                      <h4 className="font-bold text-white flex items-center gap-2">
                        <span className="text-lg">🪨</span> Noversa CalmFlow
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your Pebble identity color and reading font, synced with Noversa CalmFlow.
                      </p>
                    </div>

                    {/* Pebble color */}
                    <div className="space-y-3">
                      <p className="text-sm font-medium text-white">Identity (Pebble) Color</p>
                      <div className="flex flex-wrap gap-3">
                        {PEBBLE_COLORS.map(pc => {
                          const active = (clarityPrefs?.pebble_color ?? "sage") === pc.key;
                          return (
                            <button
                              key={pc.key}
                              onClick={() => !savingClarity && updateClarityPref({ pebble_color: pc.key })}
                              disabled={savingClarity}
                              title={pc.label}
                              className="flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all disabled:opacity-60"
                              style={{
                                borderColor: active ? pc.hex : "rgba(255,255,255,0.1)",
                                background: active ? `${pc.hex}18` : "rgba(255,255,255,0.03)",
                              }}
                            >
                              <div
                                className="w-10 h-10 rounded-full shadow-lg flex items-center justify-center"
                                style={{ backgroundColor: pc.hex }}
                              >
                                {active && <Check className="w-5 h-5 text-white" />}
                              </div>
                              <span className="text-xs" style={{ color: active ? pc.hex : "var(--muted-foreground)" }}>
                                {pc.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Reading font */}
                    <div className="space-y-3">
                      <p className="text-sm font-medium text-white">Reading Font</p>
                      <div className="grid grid-cols-2 gap-2">
                        {CLARITY_FONTS.map(f => {
                          const active = (clarityPrefs?.font_choice ?? "default") === f.key;
                          return (
                            <button
                              key={f.key}
                              onClick={() => !savingClarity && updateClarityPref({ font_choice: f.key })}
                              disabled={savingClarity}
                              className={`flex flex-col gap-1 p-3 rounded-xl border-2 text-left transition-all disabled:opacity-60 ${
                                active
                                  ? "border-primary bg-primary/10"
                                  : "border-white/10 bg-white/5 hover:border-white/20"
                              }`}
                            >
                              <span className={`text-sm font-medium ${active ? "text-primary" : "text-white"}`}>{f.label}</span>
                              <span className="text-xs text-muted-foreground">{f.description}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ─── INVOICES TAB ─── */}
              {activeTab === "invoices" && (
                <div className="glass rounded-2xl overflow-hidden">
                  <div className="p-6 border-b border-white/10 flex items-center justify-between">
                    <h4 className="font-bold text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-primary" /> Billing History
                    </h4>
                    <Button size="sm" variant="ghost" onClick={fetchInvoices} className="text-muted-foreground hover:text-foreground">
                      <RefreshCw className={`w-4 h-4 mr-1.5 ${loadingInvoices ? "animate-spin" : ""}`} /> Refresh
                    </Button>
                  </div>
                  {loadingInvoices ? (
                    <div className="p-12 flex items-center justify-center">
                      <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                    </div>
                  ) : invoices.length === 0 ? (
                    <div className="p-12 text-center">
                      <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                      <p className="text-muted-foreground text-sm">No invoices yet. Subscribe to a plan to see your billing history.</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {invoices.map((inv) => (
                        <div key={inv.id} className="flex items-center gap-4 px-6 py-4 hover:bg-white/5 transition-colors">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <CreditCard className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{inv.description}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{formatDate(inv.createdAt)}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm font-bold text-white">{formatAmount(inv.amount, inv.currency)}</p>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              inv.status === "paid" ? "bg-emerald-400/10 text-emerald-400" : "bg-yellow-400/10 text-yellow-400"
                            }`}>
                              {inv.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </AppLayout>
  );
}
