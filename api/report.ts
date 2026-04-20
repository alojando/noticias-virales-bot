import type { VercelRequest, VercelResponse } from "@vercel/node";
import { list } from "@vercel/blob";

/**
 * Sirve un reporte HTML desde Vercel Blob con los headers correctos
 * para que el navegador lo renderice en lugar de descargarlo.
 *
 * Uso: /api/report?file=viral_YYYYMMDD_HHMM.html
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const file = String(req.query.file || "");

  // Sanity check: solo archivos con el formato esperado
  if (!/^viral_\d{8}_\d{4}\.html$/.test(file)) {
    return res.status(400).send("Invalid filename");
  }

  try {
    // Buscar el blob exacto por prefijo
    const { blobs } = await list({ prefix: file });
    const match = blobs.find((b) => b.pathname === file);
    if (!match) {
      return res.status(404).send(`Report not found: ${file}`);
    }

    // Traer el contenido y servirlo inline
    const response = await fetch(match.url);
    if (!response.ok) {
      return res.status(502).send(`Blob fetch failed: ${response.status}`);
    }
    const html = await response.text();

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(html);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[report] error:", message);
    res.status(500).send(`Error: ${message}`);
  }
}
