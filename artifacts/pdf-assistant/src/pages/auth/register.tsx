import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { useRegister } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/language-context";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [, setLocation] = useLocation();
  const registerMutation = useRegister();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { t, dir } = useLanguage();

  const params = new URLSearchParams(window.location.search);
  const redirectPath = params.get("redirect") || "/chat";
  const msg = params.get("msg") || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await registerMutation.mutateAsync({ data: { name, email, password } });
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      const dest = msg ? `${redirectPath}?msg=${encodeURIComponent(msg)}` : redirectPath;
      window.location.href = dest;
    } catch (err: any) {
      toast({
        title: t("register.errorTitle"),
        description: err?.message || t("register.errorDesc"),
        variant: "destructive"
      });
    }
  };

  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen w-full flex bg-background" dir={dir}>
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div>
            <div className="flex items-center gap-2 mb-8">
              <img src={`${import.meta.env.BASE_URL}images/noversa-logo.png`} alt="Noversa AI" className="h-10 w-auto" />
            </div>
            <h2 className="mt-8 text-3xl font-bold font-display tracking-tight text-white">{t("register.title")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("register.hasAccount")}{' '}
              <Link
                href={msg ? `/login?redirect=${encodeURIComponent(redirectPath)}&msg=${encodeURIComponent(msg)}` : "/login"}
                className="font-medium text-primary hover:text-primary/80 transition-colors"
              >
                {t("register.signinLink")}
              </Link>
            </p>
          </div>

          <div className="mt-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="name" className="text-white/80">{t("register.nameLabel")}</Label>
                <div className="mt-2">
                  <Input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/20 h-12 rounded-xl focus:border-primary focus:ring-primary/20"
                    placeholder={t("register.namePlaceholder")}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="email" className="text-white/80">{t("register.emailLabel")}</Label>
                <div className="mt-2">
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/20 h-12 rounded-xl focus:border-primary focus:ring-primary/20"
                    placeholder="example@email.com"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password" className="text-white/80">{t("register.passwordLabel")}</Label>
                <div className="mt-2">
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/20 h-12 rounded-xl focus:border-primary focus:ring-primary/20"
                    placeholder={t("register.passwordPlaceholder")}
                    dir="ltr"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={registerMutation.isPending}
                className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-lg shadow-primary/25 transition-all duration-300 group"
              >
                {registerMutation.isPending ? t("register.submitting") : (
                  <>
                    {t("register.submit")}
                    <ArrowIcon className={`${dir === "rtl" ? "mr-2" : "ml-2"} w-4 h-4 group-hover:translate-x-1 transition-transform`} />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>
      </div>
      <div className="hidden lg:block relative w-0 flex-1 bg-black overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-bl from-accent/20 via-background to-primary/20 z-10 mix-blend-overlay" />
        <img
          className="absolute inset-0 h-full w-full object-cover opacity-60"
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`}
          alt=""
        />
        <div className="absolute bottom-12 left-12 right-12 z-20 glass p-8 rounded-3xl border-white/10" dir="rtl">
          <div className="flex flex-col gap-6">
            <h3 className="text-2xl font-bold font-display text-white">اكتشف قوة معالجة المستندات بالذكاء الاصطناعي</h3>
            <ul className="space-y-3 text-white/80">
              <li className="flex items-center gap-3"><div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" /> ضغط ملفات PDF الكبيرة فوراً</li>
              <li className="flex items-center gap-3"><div className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" /> التحويل بين أكثر من ١٥ صيغة بشكل آمن</li>
              <li className="flex items-center gap-3"><div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" /> تعديل النصوص والتوقيع والحذف بالأوامر الطبيعية</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
