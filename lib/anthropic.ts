import Anthropic from "@anthropic-ai/sdk";
import { buildPrompt } from "./prompt.js";
import { formatSourcesForPrompt } from "./sources.js";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

export interface ReportResult {
  html: string;
  itemCount: number;
  categoriesCount: number;
  usage: { input_tokens: number; output_tokens: number };
}

/**
 * Llama a Claude con el prompt del bot y la web_search tool activada.
 * Devuelve el HTML completo del reporte.
 */
export async function generateViralReport(reportUrl: string): Promise<ReportResult> {
  const now = new Date();
  const nowAR = formatDateAR(now);
  const windowAR = formatDateAR(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  const sourcesBlock = await formatSourcesForPrompt();
  const systemPrompt = buildPrompt(nowAR, windowAR, reportUrl) + "\n\n" + sourcesBlock;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = await (client.messages.create as any)({
    model: MODEL,
    max_tokens: 16000,
    system: systemPrompt,
    tools: [
      {
        type: "web_search_20250305",
        name: "web_search",
        max_uses: 20,
      },
    ],
    messages: [
      {
        role: "user",
        content: "Ejecutá el bot. Buscá en web los virales reales de las últimas 24 horas y devolveme el HTML del reporte entre [HTML_START] y [HTML_END].",
      },
    ],
  });

  // Concatenar todos los bloques de texto de la respuesta
  const fullText = response.content
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((block: any) => block.type === "text")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((block: any) => block.text)
    .join("\n");

  const html = extractHtmlBetweenMarkers(fullText);
  const itemCount = (html.match(/class="item"/g) || []).length;
  const categoriesCount = (html.match(/class="category"/g) || []).length;

  return {
    html,
    itemCount,
    categoriesCount,
    usage: {
      input_tokens: response.usage?.input_tokens ?? 0,
      output_tokens: response.usage?.output_tokens ?? 0,
    },
  };
}

function extractHtmlBetweenMarkers(text: string): string {
  // 1) Marcadores explícitos
  const startIdx = text.indexOf("[HTML_START]");
  const endIdx = text.indexOf("[HTML_END]");
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return text.substring(startIdx + "[HTML_START]".length, endIdx).trim();
  }

  // 2) Bloque markdown ```html ... ```
  const mdMatch = text.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  if (mdMatch && /<html/i.test(mdMatch[1])) {
    return mdMatch[1].trim();
  }

  // 3) DOCTYPE
  const docStart = text.indexOf("<!DOCTYPE html>");
  const docEnd = text.lastIndexOf("</html>");
  if (docStart !== -1 && docEnd !== -1 && docEnd > docStart) {
    return text.substring(docStart, docEnd + "</html>".length).trim();
  }

  // 4) <html> sin DOCTYPE
  const htmlStart = text.search(/<html[\s>]/i);
  if (htmlStart !== -1 && docEnd !== -1 && docEnd > htmlStart) {
    return text.substring(htmlStart, docEnd + "</html>".length).trim();
  }

  // 5) Si al menos encontramos <div class="category"> o <div class="item">, wrapeamos en template mínimo.
  if (/<div class="(category|item)"/.test(text)) {
    const bodyStart = text.search(/<div class="container"|<div class="category"|<div class="item"/);
    if (bodyStart !== -1) {
      const fragment = text.substring(bodyStart);
      return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Noticias VIRALES</title></head><body>${fragment}</body></html>`;
    }
  }

  // Nada funcionó — loguear preview para diagnosticar y tirar error
  console.error("[anthropic] Respuesta sin HTML parseable. Primeros 500 chars:", text.substring(0, 500));
  console.error("[anthropic] Últimos 500 chars:", text.substring(Math.max(0, text.length - 500)));
  throw new Error("No se encontraron marcadores [HTML_START]/[HTML_END] ni <!DOCTYPE html> en la respuesta de Claude");
}

function formatDateAR(d: Date): string {
  // Convertir a hora Argentina (UTC-3) y formatear DD/MM/YYYY HH:MM
  const ar = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(ar.getUTCDate())}/${pad(ar.getUTCMonth() + 1)}/${ar.getUTCFullYear()} ${pad(ar.getUTCHours())}:${pad(ar.getUTCMinutes())}`;
}

export function formatSubject(): string {
  return `🔥 Noticias VIRALES — ${formatDateAR(new Date())}`;
}

export function formatFilename(): string {
  const d = new Date(new Date().getTime() - 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `viral_${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}_${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}.html`;
}
