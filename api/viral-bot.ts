import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateViralReport, formatSubject, formatFilename } from "../lib/anthropic.js";
import { sendReportEmail } from "../lib/email.js";
import { uploadReportHtml } from "../lib/blob.js";

export const config = {
  maxDuration: 300,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Auth: aceptamos el BOT_SECRET (usado por cron-job.org) o el ADMIN_SECRET (usado desde el admin UI)
  const botSecret = process.env.BOT_SECRET;
  const adminSecret = process.env.ADMIN_SECRET;
  if (!botSecret && !adminSecret) {
    return res.status(500).json({ error: "BOT_SECRET / ADMIN_SECRET no configurados" });
  }
  const provided =
    (req.headers["x-bot-secret"] as string) ||
    (req.headers["x-admin-secret"] as string) ||
    (req.query.secret as string);
  const authorized =
    (botSecret && provided === botSecret) || (adminSecret && provided === adminSecret);
  if (!authorized) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const started = Date.now();

  try {
    const filename = formatFilename();
    // Primera pasada: generamos sin URL de Blob todavía
    const subject = formatSubject();
    const tempReportUrl = "";
    const { html, itemCount, categoriesCount, usage } = await generateViralReport(tempReportUrl);

    // Subir a Vercel Blob (si está habilitado)
    const blobUrl = await uploadReportHtml(html, filename);

    // Construir URL del proxy /api/report para que el navegador lo renderice inline
    // en lugar de descargarlo (el blob directo tiene Content-Disposition: attachment por default)
    const proto = (req.headers["x-forwarded-proto"] as string) || "https";
    const host = req.headers["host"] || "noticias-virales-bot.vercel.app";
    const reportUrl = blobUrl ? `${proto}://${host}/api/report?file=${encodeURIComponent(filename)}` : "";

    // Enviar email
    const emailInfo = await sendReportEmail({ subject, html, itemCount, reportUrl });

    const elapsed = Math.round((Date.now() - started) / 1000);

    return res.status(200).json({
      ok: true,
      itemCount,
      categoriesCount,
      reportUrl,
      blobUrl,
      filename,
      elapsed_seconds: elapsed,
      tokens: usage,
      email: emailInfo,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    console.error("[viral-bot] error:", message, stack);
    return res.status(500).json({ ok: false, error: message });
  }
}
