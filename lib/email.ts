import nodemailer from "nodemailer";

interface SendParams {
  subject: string;
  html: string;
  itemCount: number;
  reportUrl?: string;
}

/**
 * Envía el reporte por email via Gmail SMTP.
 * El cuerpo del mail es una versión "email-friendly" del HTML (sin iframes,
 * solo resumen + link al reporte completo en Vercel Blob).
 */
export async function sendReportEmail({ subject, html, itemCount, reportUrl }: SendParams): Promise<{ messageId?: string; response?: string }> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const recipientsEnv = process.env.RECIPIENT_EMAIL;

  console.log("[email] env check:", {
    hasUser: !!user,
    userLength: user?.length,
    hasPass: !!pass,
    passLength: pass?.length,
    hasRecipients: !!recipientsEnv,
  });

  if (!user || !pass || !recipientsEnv) {
    throw new Error(`Env vars faltantes: GMAIL_USER=${!!user}, GMAIL_APP_PASSWORD=${!!pass}, RECIPIENT_EMAIL=${!!recipientsEnv}`);
  }

  const recipients = recipientsEnv.split(",").map((r) => r.trim()).filter(Boolean);

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  // Verificar credenciales contra el SMTP antes de mandar — esto tira error explícito si fallan
  try {
    await transporter.verify();
    console.log("[email] SMTP verify OK");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[email] SMTP verify FAILED:", msg);
    throw new Error(`SMTP verify failed: ${msg}`);
  }

  const emailHtml = buildEmailBody(html, itemCount, reportUrl);

  const info = await transporter.sendMail({
    from: `"Bot Noticias VIRALES" <${user}>`,
    to: recipients.join(", "),
    subject,
    html: emailHtml,
    text: stripHtml(emailHtml),
  });

  console.log("[email] sent:", {
    messageId: info.messageId,
    response: info.response,
    accepted: info.accepted,
    rejected: info.rejected,
  });

  return { messageId: info.messageId, response: info.response };
}

/**
 * El HTML completo del reporte incluye embeds (iframes, scripts) que los
 * clientes de email bloquean. Esta función extrae una versión email-safe:
 * header con título + lista de items con títulos/links + botón a reporte online.
 */
function buildEmailBody(fullHtml: string, itemCount: number, reportUrl?: string): string {
  // Extraer título de la fecha del header del reporte
  const dateMatch = fullHtml.match(/<p class="date">([^<]+)<\/p>/);
  const dateStr = dateMatch ? dateMatch[1] : "";

  // Extraer categorías e items
  const categoryBlocks = splitByCategory(fullHtml);

  let itemsHtml = "";
  for (const cat of categoryBlocks) {
    itemsHtml += `<h2 style="font-size:16px;color:#ff3d5a;margin:24px 0 12px;border-bottom:2px solid #f0f0f0;padding-bottom:6px;">${escapeHtml(cat.name)}</h2>`;
    for (const it of cat.items) {
      itemsHtml += `
        <div style="padding:12px 0;border-bottom:1px solid #f0f0f0;">
          <div style="font-weight:600;color:#222;font-size:15px;margin-bottom:4px;">${escapeHtml(it.title)}</div>
          <div style="color:#666;font-size:13px;margin-bottom:6px;">${escapeHtml(it.desc)}</div>
          ${it.url ? `<a href="${it.url}" style="color:#4ea8de;font-size:13px;text-decoration:none;">Ver video →</a>` : ""}
        </div>`;
    }
  }

  const openButton = reportUrl
    ? `
      <div style="padding:20px;background:#fafafa;text-align:center;border-top:1px solid #eee;">
        <p style="margin:0 0 10px;color:#666;font-size:13px;">Ver el reporte completo con videos embebidos:</p>
        <a href="${reportUrl}" style="display:inline-block;padding:12px 28px;background:#ff3d5a;color:#fff;text-decoration:none;border-radius:50px;font-weight:600;font-size:14px;">🎬 Abrir reporte online</a>
      </div>`
    : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5;padding:20px;margin:0;">
<div style="max-width:620px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.08);">
  <div style="background:linear-gradient(135deg,#ff3d5a,#4ea8de);padding:30px 20px;text-align:center;color:#fff;">
    <h1 style="margin:0;font-size:26px;">🔥 Noticias VIRALES</h1>
    <p style="margin:8px 0 0;font-size:14px;opacity:0.95;">${escapeHtml(dateStr)}</p>
    <p style="margin:6px 0 0;font-size:12px;opacity:0.85;">${itemCount} videos virales · últimas 24 horas</p>
  </div>
  <div style="padding:24px 20px;">
    ${itemsHtml || '<p style="color:#666;">No se encontraron virales nuevos en las últimas 24 horas.</p>'}
  </div>
  ${openButton}
  <div style="padding:14px 20px;text-align:center;color:#999;font-size:11px;">
    🤖 Bot Noticias VIRALES · ${escapeHtml(dateStr)}
  </div>
</div>
</body>
</html>`;
}

interface CategoryBlock {
  name: string;
  items: Array<{ title: string; desc: string; url: string }>;
}

function splitByCategory(html: string): CategoryBlock[] {
  const result: CategoryBlock[] = [];
  // Regex: agarrar <div class="category">...</div> seguido de items hasta el próximo category o </div></container>
  const categoryRegex = /<div class="category">([^<]+)<\/div>([\s\S]*?)(?=<div class="category">|<footer|<\/div>\s*<footer)/g;
  let match: RegExpExecArray | null;
  while ((match = categoryRegex.exec(html)) !== null) {
    const name = match[1].trim();
    const body = match[2];
    const items = extractItems(body);
    if (items.length > 0) {
      result.push({ name, items });
    }
  }
  return result;
}

function extractItems(block: string): Array<{ title: string; desc: string; url: string }> {
  const items: Array<{ title: string; desc: string; url: string }> = [];
  const itemRegex = /<div class="item">([\s\S]*?)<\/div>\s*(?=<div class="item"|<div class="category"|<footer|<\/div>\s*<footer|$)/g;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(block)) !== null) {
    const itemBody = match[1];
    const titleMatch = itemBody.match(/<h3 class="item-title">([\s\S]*?)<\/h3>/);
    const descMatch = itemBody.match(/<p class="item-desc">([\s\S]*?)<\/p>/);
    const urlMatch = itemBody.match(/<a[^>]+href="([^"]+)"[^>]*class="source-link primary"/);
    const fallbackUrlMatch = itemBody.match(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*target="_blank"/);

    items.push({
      title: stripTags((titleMatch?.[1] || "").trim()),
      desc: stripTags((descMatch?.[1] || "").trim()),
      url: urlMatch?.[1] || fallbackUrlMatch?.[1] || "",
    });
  }
  return items;
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function stripHtml(s: string): string {
  return s.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
