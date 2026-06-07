import React, { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useGetInvite, useAcceptInvite, useGetMe } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Building2, Users, Check, AlertTriangle, Loader2 } from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function JoinPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: invite, isLoading, error } = useGetInvite(token);
  const { data: me } = useGetMe();
  const acceptInvite = useAcceptInvite();

  const handleAccept = async () => {
    try {
      const result = await acceptInvite.mutateAsync({ token });
      queryClient.invalidateQueries({ queryKey: ["/api/orgs"] });
      toast({ title: "Welcome!", description: `You've joined ${result.orgName}.` });
      navigate(`/org/${result.orgId}/settings`);
    } catch (err: any) {
      toast({ title: "Failed to join", description: err.message, variant: "destructive" });
    }
  };

  useEffect(() => {
    if (me && invite && !acceptInvite.isPending && !acceptInvite.isSuccess && !acceptInvite.isError) {
      handleAccept();
    }
  }, [me, invite]);

  const is410 = (error as any)?.status === 410;
  const is404 = (error as any)?.status === 404;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (is404 || is410 || !invite) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass max-w-md w-full p-10 rounded-3xl text-center space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-2xl font-display font-bold text-white">
            {is410 ? "Invite Expired or Already Used" : "Invite Not Found"}
          </h1>
          <p className="text-muted-foreground">
            {is410
              ? "This invite link has already been used or has expired. Ask the admin to send a new one."
              : "This invite link doesn't exist. It may have been revoked."}
          </p>
          <Button onClick={() => navigate("/")} className="w-full bg-primary hover:bg-primary/90">
            Back to Home
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass max-w-md w-full p-10 rounded-3xl space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent mx-auto flex items-center justify-center shadow-xl shadow-primary/20">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-display font-bold text-white">You're Invited!</h1>
          <p className="text-muted-foreground text-sm">
            Join <strong className="text-white">{invite.orgName}</strong> on Noversa
          </p>
        </div>

        <div className="glass-dark p-4 rounded-xl space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Building2 className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-white/60">Organization:</span>
            <span className="text-white font-medium">{invite.orgName}</span>
          </div>
          {invite.teamName && (
            <div className="flex items-center gap-2 text-sm">
              <Users className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="text-white/60">Team:</span>
              <span className="text-white font-medium">{invite.teamName}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <Check className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-white/60">Role:</span>
            <span className="text-white font-medium capitalize">{invite.role}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-white/60 ml-6">Invited:</span>
            <span className="text-white/60">{invite.email}</span>
          </div>
        </div>

        {!me ? (
          <div className="space-y-3">
            <p className="text-sm text-white/50 text-center">You need to sign in to accept this invite.</p>
            <Button
              className="w-full bg-primary hover:bg-primary/90"
              onClick={() => navigate(`/login?redirect=/join/${token}`)}
            >
              Sign In to Accept
            </Button>
            <Button
              variant="outline"
              className="w-full border-white/10 text-white hover:bg-white/5"
              onClick={() => navigate(`/register?redirect=/join/${token}`)}
            >
              Create Account
            </Button>
          </div>
        ) : (
          <Button
            className="w-full bg-primary hover:bg-primary/90"
            onClick={handleAccept}
            disabled={acceptInvite.isPending}
          >
            {acceptInvite.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Joining…</>
            ) : (
              `Accept & Join ${invite.orgName}`
            )}
          </Button>
        )}
      </motion.div>
    </div>
  );
}
