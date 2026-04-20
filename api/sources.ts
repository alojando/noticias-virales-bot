import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadSources, saveSources, type SourcesConfig } from "../lib/sources.js";

/**
 * GET  /api/sources → devuelve las fuentes actuales
 * POST /api/sources → reemplaza las fuentes (requiere x-admin-secret)
 *
 * Body esperado en POST (JSON):
 *   { "x": [...], "tiktok": [...], "instagram": [...], "youtube": [...] }
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Auth con el secreto del admin
  const expected = process.env.ADMIN_SECRET;
  if (!expected) {
    return res.status(500).json({ error: "ADMIN_SECRET no configurado en el server" });
  }
  const provided = (req.headers["x-admin-secret"] as string) || (req.query.secret as string);
  if (provided !== expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "GET") {
    try {
      const sources = await loadSources();
      return res.status(200).json(sources);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  }

  if (req.method === "POST" || req.method === "PUT") {
    try {
      const body = req.body as Partial<SourcesConfig>;
      if (!body || typeof body !== "object") {
        return res.status(400).json({ error: "Body inválido" });
      }
      const saved = await saveSources(body);
      return res.status(200).json({ ok: true, saved });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  }

  return res.status(405).json({ error: "Method Not Allowed" });
}
