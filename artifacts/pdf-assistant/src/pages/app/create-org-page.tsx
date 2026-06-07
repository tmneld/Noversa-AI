import React, { useState } from "react";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useCreateOrg } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react";

export default function CreateOrgPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createOrg = useCreateOrg();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slug || slug === name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) {
      setSlug(value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const org = await createOrg.mutateAsync({ data: { name, slug: slug || undefined, description: description || undefined } });
      queryClient.invalidateQueries({ queryKey: ["/api/orgs"] });
      toast({ title: "Organization created!", description: `Welcome to ${org.name}.` });
      navigate(`/org/${org.id}/settings`);
    } catch (err: any) {
      toast({ title: "Failed to create organization", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto p-6 md:p-10">
        <div className="max-w-lg mx-auto space-y-8 pt-10">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent mx-auto flex items-center justify-center shadow-xl shadow-primary/20">
              <Building2 className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-display font-bold text-white">Create Organization</h1>
            <p className="text-muted-foreground">Set up a shared workspace for your team.</p>
          </div>

          <form onSubmit={handleSubmit} className="glass p-8 rounded-2xl space-y-6">
            <div className="space-y-2">
              <Label className="text-muted-foreground">Organization Name <span className="text-destructive">*</span></Label>
              <Input
                required
                placeholder="Acme Corp"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="bg-white/5 border-white/10 focus:border-primary"
              />
              <p className="text-xs text-white/30">This will be visible to all members.</p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">URL Slug</Label>
              <div className="flex items-center rounded-md border border-white/10 bg-white/5 focus-within:border-primary overflow-hidden">
                <span className="px-3 text-xs text-white/30 select-none border-r border-white/10 h-9 flex items-center">noversa.app/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  placeholder="acme-corp"
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/20 outline-none"
                />
              </div>
              <p className="text-xs text-white/30">Lowercase letters, numbers, and hyphens only.</p>
            </div>

            <div className="space-y-2">
              <Label className="text-muted-foreground">Description</Label>
              <Input
                placeholder="What does your organization do?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-white/5 border-white/10 focus:border-primary"
              />
            </div>

            <Button
              type="submit"
              disabled={createOrg.isPending || !name.trim()}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {createOrg.isPending ? "Creating..." : "Create Organization"}
            </Button>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
