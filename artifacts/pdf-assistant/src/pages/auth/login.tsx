import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/language-context";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { t, dir } = useLanguage();

  const params = new URLSearchParams(window.location.search);
  const redirectPath = params.get("redirect") || "/chat";
  const msg = params.get("msg") || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await loginMutation.mutateAsync({ data: { email, password } });
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      const dest = msg ? `${redirectPath}?msg=${encodeURIComponent(msg)}` : redirectPath;
      window.location.href = dest;
    } catch (err: any) {
      toast({
        title: t("login.errorTitle"),
        description: err?.message || t("login.errorDesc"),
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
            <h2 className="mt-8 text-3xl font-bold font-display tracking-tight text-white">{t("login.title")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("login.noAccount")}{' '}
              <Link
                href={msg ? `/register?redirect=${encodeURIComponent(redirectPath)}&msg=${encodeURIComponent(msg)}` : "/register"}
                className="font-medium text-primary hover:text-primary/80 transition-colors"
              >
                {t("login.signupLink")}
              </Link>
            </p>
          </div>

          <div className="mt-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="email" className="text-white/80">{t("login.emailLabel")}</Label>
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
                <Label htmlFor="password" className="text-white/80">{t("login.passwordLabel")}</Label>
                <div className="mt-2">
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/20 h-12 rounded-xl focus:border-primary focus:ring-primary/20"
                    placeholder="••••••••"
                    dir="ltr"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loginMutation.isPending}
                className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 shadow-lg shadow-primary/25 transition-all duration-300 group"
              >
                {loginMutation.isPending ? t("login.submitting") : (
                  <>
                    {t("login.submit")}
                    <ArrowIcon className={`${dir === "rtl" ? "mr-2" : "ml-2"} w-4 h-4 group-hover:translate-x-1 transition-transform`} />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>
      </div>
      <div className="hidden lg:block relative w-0 flex-1 bg-black overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-background to-accent/20 z-10 mix-blend-overlay" />
        <img
          className="absolute inset-0 h-full w-full object-cover opacity-60"
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`}
          alt=""
        />
        <div className="absolute bottom-12 left-12 right-12 z-20 glass p-8 rounded-3xl border-white/10">
          <blockquote className="text-xl font-medium text-white font-display leading-relaxed" dir="rtl">
            "أسرع طريقة لمعالجة المستندات. أطلب من الذكاء الاصطناعي دمج فواتيري وتنتهي خلال ثوانٍ. لا مزيد من برامج PDF المعقدة."
          </blockquote>
          <div className="mt-6 flex items-center gap-4" dir="rtl">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center font-bold text-lg text-white shadow-inner">
              س
            </div>
            <div>
              <div className="text-white font-semibold">سارة الجنكيز</div>
              <div className="text-white/60 text-sm">محللة مالية</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
