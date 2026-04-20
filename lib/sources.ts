import { readFileSync } from "fs";
import { join } from "path";
import { list, put } from "@vercel/blob";

const SOURCES_BLOB_KEY = "config/sources.json";
const CACHE_TTL_MS = 10_000; // 10s cache para evitar re-fetch del Blob en cada corrida

export interface Source {
  handle: string;
  url?: string;
  description?: string;
}

export interface SourcesConfig {
  x: Source[];
  tiktok: Source[];
  instagram: Source[];
  youtube: Source[];
}

let cached: SourcesConfig | null = null;
let cacheExpiresAt = 0;

function emptyConfig(): SourcesConfig {
  return { x: [], tiktok: [], instagram: [], youtube: [] };
}

function normalize(s: Partial<SourcesConfig> | null | undefined): SourcesConfig {
  if (!s) return emptyConfig();
  return {
    x: Array.isArray(s.x) ? s.x : [],
    tiktok: Array.isArray(s.tiktok) ? s.tiktok : [],
    instagram: Array.isArray(s.instagram) ? s.instagram : [],
    youtube: Array.isArray(s.youtube) ? s.youtube : [],
  };
}

/**
 * Carga las fuentes. Intenta primero desde Vercel Blob (editadas desde el admin),
 * si no están cae al JSON bundleado con el deploy.
 */
export async function loadSources(): Promise<SourcesConfig> {
  const now = Date.now();
  if (cached && now < cacheExpiresAt) return cached;

  // 1) Blob
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { blobs } = await list({ prefix: SOURCES_BLOB_KEY });
      const match = blobs.find((b) => b.pathname === SOURCES_BLOB_KEY);
      if (match) {
        const res = await fetch(match.url + `?t=${Date.now()}`); // cache-bust
        if (res.ok) {
          const parsed = (await res.json()) as Partial<SourcesConfig>;
          cached = normalize(parsed);
          cacheExpiresAt = now + CACHE_TTL_MS;
          return cached;
        }
      }
    } catch (err) {
      console.warn("[sources] Error leyendo de Blob:", err);
    }
  }

  // 2) Fallback al JSON bundled
  try {
    const path = join(process.cwd(), "config", "sources.json");
    const raw = readFileSync(path, "utf-8");
    cached = normalize(JSON.parse(raw));
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cached;
  } catch (err) {
    console.warn("[sources] No se pudo cargar el JSON bundled:", err);
    cached = emptyConfig();
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cached;
  }
}

/**
 * Guarda las fuentes en Vercel Blob. Se sobrescribe la versión anterior.
 */
export async function saveSources(newSources: Partial<SourcesConfig>): Promise<SourcesConfig> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN no configurado — no se puede guardar en Blob");
  }
  const normalized = normalize(newSources);
  await put(SOURCES_BLOB_KEY, JSON.stringify(normalized, null, 2), {
    access: "public",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  cached = normalized;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return normalized;
}

/**
 * Formatea las fuentes para inyectar en el prompt del bot.
 */
export async function formatSourcesForPrompt(): Promise<string> {
  const sources = await loadSources();
  const platforms: Array<{ label: string; key: keyof SourcesConfig; prefix: string }> = [
    { label: "X / Twitter", key: "x", prefix: "https://x.com/" },
    { label: "TikTok", key: "tiktok", prefix: "https://www.tiktok.com/" },
    { label: "Instagram", key: "instagram", prefix: "https://www.instagram.com/" },
    { label: "YouTube", key: "youtube", prefix: "" },
  ];

  const lines: string[] = [];
  for (const p of platforms) {
    const list = sources[p.key] ?? [];
    if (list.length === 0) continue;
    lines.push(`### ${p.label}`);
    for (const s of list) {
      const url = s.url || `${p.prefix}${s.handle.replace(/^@/, "")}`;
      const desc = s.description ? ` — ${s.description}` : "";
      lines.push(`- ${s.handle} (${url})${desc}`);
    }
    lines.push("");
  }

  if (lines.length === 0) return "";

  return `
## FUENTES PRIORITARIAS (siempre revisar, además de búsquedas random)

Estas cuentas las sigue el usuario específicamente y las quiere ver en cada corrida. Hacé búsquedas puntuales sobre cada una ("site:x.com/USUARIO últimas 24h", "últimos posts de @USUARIO", etc.) para ver si postearon algo viral en las últimas 24h. Si hay material fresco que cumple los criterios de viralidad, incluilo con prioridad alta. Si una cuenta no tiene nada nuevo relevante, ignorala en silencio.

${lines.join("\n")}`;
}
