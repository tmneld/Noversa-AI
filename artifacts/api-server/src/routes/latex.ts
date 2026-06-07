import { Router } from "express";
import { db } from "@workspace/db";
import { latexDocumentsTable } from "@workspace/db";
import { eq, and, desc, or } from "drizzle-orm";
import { sql } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

router.get("/latex/documents", requireAuth, async (req: any, res: any) => {
  try {
    const docs = await db
      .select({
        id: latexDocumentsTable.id,
        userId: latexDocumentsTable.userId,
        title: latexDocumentsTable.title,
        content: latexDocumentsTable.content,
        shareToken: latexDocumentsTable.shareToken,
        createdAt: latexDocumentsTable.createdAt,
        updatedAt: latexDocumentsTable.updatedAt,
      })
      .from(latexDocumentsTable)
      .where(eq(latexDocumentsTable.userId, req.session.userId))
      .orderBy(desc(latexDocumentsTable.updatedAt));
    return res.json(docs);
  } catch (err) {
    req.log.error({ err }, "Failed to list latex documents");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/latex/documents", requireAuth, async (req: any, res: any) => {
  const { title, content } = req.body;
  if (!title || typeof title !== "string") {
    return res.status(400).json({ error: "title is required" });
  }
  try {
    const [doc] = await db
      .insert(latexDocumentsTable)
      .values({
        userId: req.session.userId,
        title: title.trim(),
        content: content ?? "",
      })
      .returning();
    return res.status(201).json(doc);
  } catch (err) {
    req.log.error({ err }, "Failed to create latex document");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/latex/documents/:id", requireAuth, async (req: any, res: any) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  // Allow access if user is the owner OR supplies a valid share token
  const tokenParam: string | null = typeof req.query.token === "string" ? req.query.token : null;
  try {
    let doc;
    if (tokenParam) {
      [doc] = await db
        .select()
        .from(latexDocumentsTable)
        .where(
          and(
            eq(latexDocumentsTable.id, id),
            or(
              eq(latexDocumentsTable.userId, req.session.userId),
              sql`${latexDocumentsTable.shareToken} = ${tokenParam}::uuid`
            )
          )
        );
    } else {
      [doc] = await db
        .select()
        .from(latexDocumentsTable)
        .where(and(eq(latexDocumentsTable.id, id), eq(latexDocumentsTable.userId, req.session.userId)));
    }
    if (!doc) return res.status(404).json({ error: "Not found" });
    return res.json(doc);
  } catch (err) {
    req.log.error({ err }, "Failed to get latex document");
    return res.status(500).json({ error: "Internal server error" });
  }
});

// Owner-only: returns the share token so the owner can copy a collaboration link
router.get("/latex/documents/:id/share-token", requireAuth, async (req: any, res: any) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  try {
    const [doc] = await db
      .select({ shareToken: latexDocumentsTable.shareToken })
      .from(latexDocumentsTable)
      .where(and(eq(latexDocumentsTable.id, id), eq(latexDocumentsTable.userId, req.session.userId)));
    if (!doc) return res.status(404).json({ error: "Not found" });
    return res.json({ shareToken: doc.shareToken });
  } catch (err) {
    req.log.error({ err }, "Failed to get share token");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/latex/documents/:id", requireAuth, async (req: any, res: any) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { title, content, yjsState } = req.body;
  try {
    const updateData: Record<string, any> = {};
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (yjsState !== undefined) updateData.yjsState = yjsState;
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }
    const [doc] = await db
      .update(latexDocumentsTable)
      .set(updateData)
      .where(and(eq(latexDocumentsTable.id, id), eq(latexDocumentsTable.userId, req.session.userId)))
      .returning();
    if (!doc) return res.status(404).json({ error: "Not found" });
    return res.json(doc);
  } catch (err) {
    req.log.error({ err }, "Failed to update latex document");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/latex/documents/:id", requireAuth, async (req: any, res: any) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  try {
    const [doc] = await db
      .delete(latexDocumentsTable)
      .where(and(eq(latexDocumentsTable.id, id), eq(latexDocumentsTable.userId, req.session.userId)))
      .returning();
    if (!doc) return res.status(404).json({ error: "Not found" });
    return res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete latex document");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/latex/ai", requireAuth, async (req: any, res: any) => {
  const { messages, context } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "messages array required" });
  }

  // Support both standard OpenAI-compatible and legacy Azure env vars
  const aiBaseURL =
    process.env.LATEX_AI_BASE_URL ||
    process.env.LATEX_AZURE_OPENAI_ENDPOINT ||
    process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ||
    "https://api.openai.com/v1";

  const aiApiKey =
    process.env.LATEX_AI_API_KEY ||
    process.env.LATEX_AZURE_OPENAI_API_KEY ||
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    "";

  const aiModel =
    process.env.LATEX_AI_MODEL ||
    process.env.LATEX_AZURE_OPENAI_DEPLOYMENT_NAME ||
    "gpt-4o";

  if (!aiApiKey) {
    return res.status(503).json({ error: "AI not configured" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    const systemMessage = `You are a LaTeX expert assistant helping users write, edit, and improve LaTeX documents. 
You provide concise, accurate LaTeX code and explanations. 
When providing LaTeX code, wrap it in \`\`\`latex code blocks.
${context ? `\n\nCurrent document content:\n\`\`\`latex\n${context}\n\`\`\`` : ""}`;

    // Normalize base URL and build chat/completions endpoint
    const baseURL = aiBaseURL
      .replace(/\/responses\/?$/, "")
      .replace(/\/chat\/completions\/?$/, "")
      .replace(/\/?$/, "/");
    const chatUrl = `${baseURL}chat/completions`;

    // Use Bearer token (standard OpenAI format); Azure also accepts this
    const fetchRes = await fetch(chatUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${aiApiKey}`,
        "api-key": aiApiKey,
      },
      body: JSON.stringify({
        model: aiModel,
        stream: true,
        messages: [
          { role: "system", content: systemMessage },
          ...messages,
        ],
      }),
    });

    if (!fetchRes.ok) {
      const errText = await fetchRes.text();
      req.log.error({ status: fetchRes.status, body: errText, url: chatUrl }, "LaTeX AI HTTP error");
      res.write(`data: ${JSON.stringify({ error: `AI error ${fetchRes.status}` })}\n\n`);
      res.end();
      return;
    }

    // Stream SSE chunks from Azure → client
    const reader = fetchRes.body!.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed.choices?.[0]?.delta?.content ?? "";
          if (delta) res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
        } catch {
          // skip malformed chunk
        }
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    req.log.error({ err }, "LaTeX AI stream error");
    res.write(`data: ${JSON.stringify({ error: "AI error" })}\n\n`);
    res.end();
  }
});

export default router;
