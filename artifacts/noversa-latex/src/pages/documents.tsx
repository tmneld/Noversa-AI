import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { api, type LatexDocument } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FileText,
  Plus,
  Trash2,
  LogOut,
  Clock,
  Sigma,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DocumentsPage() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [docs, setDocs] = useState<LatexDocument[]>([]);
  const [fetching, setFetching] = useState(true);
  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading]);

  useEffect(() => {
    if (user) {
      api.listDocuments().then(setDocs).finally(() => setFetching(false));
    }
  }, [user]);

  async function handleCreate() {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const doc = await api.createDocument({ title: newTitle.trim(), content: TEMPLATE });
      setDocs((prev) => [doc, ...prev]);
      setNewDocOpen(false);
      setNewTitle("");
      navigate(`/documents/${doc.id}`);
    } catch {
      toast({ title: "Failed to create document", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: number, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDeletingId(id);
    try {
      await api.deleteDocument(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      toast({ title: "Document deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    window.location.href = "/";
  }

  if (loading || fetching) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sigma className="h-6 w-6 text-indigo-400" />
            <span className="font-semibold text-lg tracking-tight">Noversa LaTeX</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">{user?.email}</span>
            <Button
              variant="ghost"
              size="sm"
              className="text-gray-400 hover:text-white"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">My Documents</h1>
            <p className="text-gray-400 mt-1">Write LaTeX with AI assistance and real-time collaboration</p>
          </div>
          <Button
            className="bg-indigo-600 hover:bg-indigo-700 gap-2"
            onClick={() => { setNewTitle(""); setNewDocOpen(true); }}
          >
            <Plus className="h-4 w-4" />
            New Document
          </Button>
        </div>

        {docs.length === 0 ? (
          <div className="text-center py-24 border border-dashed border-gray-700 rounded-xl">
            <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400 text-lg mb-2">No documents yet</p>
            <p className="text-gray-600 text-sm mb-6">Create your first LaTeX document to get started</p>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 gap-2"
              onClick={() => { setNewTitle(""); setNewDocOpen(true); }}
            >
              <Plus className="h-4 w-4" />
              New Document
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <Link key={doc.id} href={`/documents/${doc.id}`}>
                <Card className="bg-gray-900 border-gray-800 hover:border-indigo-500/50 cursor-pointer transition-all hover:shadow-lg hover:shadow-indigo-500/10 group">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium text-white flex items-start justify-between gap-2">
                      <span className="truncate">{doc.title}</span>
                      <button
                        className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-all shrink-0"
                        onClick={(e) => handleDelete(doc.id, e)}
                        disabled={deletingId === doc.id}
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-gray-600 font-mono line-clamp-3 mb-3">
                      {doc.content.slice(0, 120) || "Empty document"}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <Clock className="h-3 w-3" />
                      {new Date(doc.updatedAt).toLocaleDateString()}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* New Document Dialog */}
      <Dialog open={newDocOpen} onOpenChange={setNewDocOpen}>
        <DialogContent className="bg-gray-900 border-gray-700 text-white">
          <DialogHeader>
            <DialogTitle>New Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="doc-title" className="text-gray-300">Title</Label>
            <Input
              id="doc-title"
              placeholder="e.g. Research Paper"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" className="border-gray-600 text-gray-300" onClick={() => setNewDocOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={handleCreate} disabled={creating || !newTitle.trim()}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const TEMPLATE = `\\documentclass{article}
\\usepackage{amsmath}
\\usepackage{amssymb}

\\title{My Document}
\\author{Author}
\\date{\\today}

\\begin{document}

\\maketitle

\\section{Introduction}
Write your LaTeX content here.

\\end{document}`;
