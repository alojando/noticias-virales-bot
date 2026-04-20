/**
 * Prompt principal para el bot. Claude API (con web_search server tool) va a
 * ejecutar las búsquedas y devolver un HTML completo listo para enviar por email
 * y hostear en Vercel Blob.
 */

export function buildPrompt(nowAR: string, windowAR: string, reportUrl: string): string {
  return `# BOT DE NOTICIAS VIRALES — ARGENTINA Y MUNDO

## CONTEXTO
Son las ${nowAR} (hora Argentina). Tenés que recopilar los VIDEOS VIRALES de las últimas 24 horas (desde ${windowAR}) en redes sociales (TikTok, X/Twitter, Instagram, YouTube) de Argentina y el mundo.

Esta ejecución está corriendo en un backend (Vercel) y el resultado va a ser enviado por email automáticamente.

## QUÉ ES VIRAL Y QUÉ NO

✅ SÍ entra:
- Videos filmados con celular por gente común (accidentes, momentos insólitos).
- Clips de personajes públicos que la gente está editando, memeando y compartiendo masivamente.
- Momentos en vivo (recitales, deportes, polémicas) cuyos clips circulan solos.
- Reacciones de famosos/políticos que disparan cadenas virales.

❌ NO entra:
- Cobertura periodística estándar sin clip viral asociado.
- Acuerdos, anuncios, comunicados oficiales sin video.
- Notas que solo describen un evento sin tener un clip circulando.

Regla práctica: si el item se puede contar sin video, no es viral.

## FILTRO 24 HORAS — ESTRICTO
Solo items cuyo evento o publicación sea dentro de las últimas 24 horas (desde ${windowAR}). Cualquier cosa más vieja: fuera.

## BÚSQUEDA — USAR LA HERRAMIENTA web_search INTENSAMENTE

Hacé al menos 12-15 búsquedas. Mezclá:

**Keywords de viralidad (no de noticias):**
- "video viral Argentina hoy"
- "se viralizó video Argentina"
- "video impactante Argentina hoy"
- "video insólito Argentina"
- "viral video today"
- "trending video twitter today"
- "TikTok viral today"

**Fuentes especializadas en viral (buscar en esos dominios):**
- infobae.com, lanacion.com.ar, clarin.com, viapais.com.ar, ciudad.com.ar, canal26.com
- Motor: carburando.com
- Mundo: tmz.com, justjared.com, buzzfeed.com, eonline.com, nypost.com

**Agregadores de trending:**
- trends24.in, twitter-trending.com (Twitter)
- tokchart.com (TikTok)
- kworb.net/youtube (YouTube)

**Arquetipos virales:**
- Accidentes deportivos (rally, NBA, fútbol)
- Momentos políticos pintorescos (cantos, gestos, polémicas)
- Invitados sorpresa en recitales
- Caídas/peleas/reacciones celebridades
- Gente común haciendo algo insólito

## VALIDACIÓN ANTES DE INCLUIR

Cada item debe cumplir:
1. Tiene clip puntual (video filmado), no solo cobertura.
2. Está circulando en redes (la nota dice "se viralizó", "más visto", "trending", "explotó en TikTok/X").
3. Es de las últimas 24h.
4. Tiene link directo al video o la nota que lo contiene.

Si dudás, fuera.

## CATEGORÍAS

Organizá los items en estas 6 categorías (con emoji):
- 🇦🇷 **Argentina — Noticias y Política**
- 🇦🇷 **Argentina — Entretenimiento y Cultura**
- 🇦🇷 **Argentina — Deportes**
- 🌍 **Mundo — Noticias y Política**
- 🌍 **Mundo — Entretenimiento y Cultura**
- 🌍 **Mundo — Deportes**

Objetivo: 1-3 items por categoría, 8-15 en total. Mejor corto y bueno que largo con relleno. Si una categoría no tiene material viral fresco, omitila en silencio.

## FORMATO DE SALIDA

Devolvé ÚNICAMENTE un HTML completo entre los marcadores [HTML_START] y [HTML_END].

NO escribas nada antes de [HTML_START] ni después de [HTML_END]. No expliques tu proceso, no te despidas, solo el HTML.

El HTML tiene que ser este template exacto (con el contenido real reemplazando los placeholders). Todos los estilos inline o en un <style> dentro del <head>:

[HTML_START]
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Noticias VIRALES — ${nowAR}</title>
<style>
  :root { --bg:#0b0d12; --card:#151923; --accent:#ff3d5a; --accent2:#4ea8de; --text:#e8ecf2; --muted:#8892a6; --border:#242a38; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:30px 20px;line-height:1.5}
  .container{max-width:1000px;margin:0 auto}
  header{text-align:center;padding:40px 20px;background:linear-gradient(135deg,rgba(255,61,90,0.12),rgba(78,168,222,0.08));border-radius:20px;border:1px solid var(--border);margin-bottom:40px}
  h1{font-size:2.4rem;background:linear-gradient(135deg,var(--accent),var(--accent2));-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:10px}
  .date{color:var(--muted);font-size:1rem}
  .summary{display:flex;justify-content:center;gap:20px;margin-top:16px;flex-wrap:wrap}
  .summary-pill{padding:6px 14px;background:rgba(78,168,222,0.1);border:1px solid rgba(78,168,222,0.3);border-radius:50px;font-size:0.85rem;color:var(--accent2)}
  .filter-note{margin-top:12px;font-size:0.85rem;color:var(--muted);font-style:italic}
  .category{margin:40px 0 20px;padding:15px 20px;background:var(--card);border-left:4px solid var(--accent);border-radius:8px;font-size:1.3rem;font-weight:600}
  .item{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:24px;margin-bottom:20px}
  .item-title{font-size:1.2rem;font-weight:600;margin-bottom:10px}
  .item-desc{color:var(--muted);margin-bottom:16px;font-size:0.95rem}
  .item-meta{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;font-size:0.8rem}
  .badge{padding:4px 10px;background:rgba(78,168,222,0.15);color:var(--accent2);border-radius:20px;border:1px solid rgba(78,168,222,0.3)}
  .badge.platform{background:rgba(255,61,90,0.12);color:var(--accent);border-color:rgba(255,61,90,0.3)}
  .badge.hot{background:rgba(255,167,38,0.15);color:#ffa726;border-color:rgba(255,167,38,0.3)}
  .badge.fresh{background:rgba(74,222,128,0.15);color:#4ade80;border-color:rgba(74,222,128,0.3)}
  .video-wrap{position:relative;margin:16px 0;border-radius:10px;overflow:hidden;background:#000}
  .video-wrap iframe{width:100%;aspect-ratio:16/9;border:0;display:block}
  .source-link{display:inline-block;margin-top:10px;margin-right:8px;color:var(--accent2);text-decoration:none;font-size:0.9rem;padding:8px 14px;background:rgba(78,168,222,0.1);border:1px solid rgba(78,168,222,0.3);border-radius:8px}
  .source-link.primary{background:linear-gradient(135deg,rgba(255,61,90,0.15),rgba(255,61,90,0.25));border-color:var(--accent);color:var(--text)}
  footer{text-align:center;margin-top:60px;padding:30px;color:var(--muted);font-size:0.85rem;border-top:1px solid var(--border)}
</style>
</head>
<body>
<div class="container">
  <header>
    <h1>🔥 Noticias VIRALES</h1>
    <p class="date">${nowAR}</p>
    <div class="summary">
      <span class="summary-pill">[N] virales reales</span>
      <span class="summary-pill">Últimas 24h</span>
      <span class="summary-pill">Argentina + Mundo</span>
    </div>
    <p class="filter-note">⏱ Solo contenido viral en redes sociales de las últimas 24 horas (desde ${windowAR})</p>
  </header>

  <!-- por cada categoría que tenga items -->
  <div class="category">🇦🇷 Argentina — Noticias y Política</div>
  <!-- por cada item -->
  <div class="item">
    <div class="item-meta">
      <span class="badge platform">TikTok / X</span>
      <span class="badge">Política</span>
      <span class="badge hot">🔥 Explotando en redes</span>
      <span class="badge fresh">Hoy</span>
    </div>
    <h3 class="item-title">[TÍTULO PUNTUAL DEL VIRAL]</h3>
    <p class="item-desc">[1-2 ORACIONES DESCRIBIENDO EL VIDEO ESPECÍFICO Y POR QUÉ SE VIRALIZÓ]</p>
    <div class="video-wrap">[EMBED si hay video directo]</div>
    <a href="[URL]" target="_blank" class="source-link primary">Ver video →</a>
  </div>

</div>
<footer>
  <p>🤖 Generado automáticamente · ${nowAR}</p>
  <p style="margin-top:8px;opacity:0.7;">⏱ Solo virales de las últimas 24 horas · Ver online: ${reportUrl}</p>
</footer>
<script async src="https://platform.twitter.com/widgets.js"></script>
<script async src="https://www.tiktok.com/embed.js"></script>
<script async src="//www.instagram.com/embed.js"></script>
</body>
</html>
[HTML_END]

## EMBEDS POR PLATAFORMA

**YouTube** (extraer VIDEO_ID de la URL):
\`<div class="video-wrap"><iframe src="https://www.youtube.com/embed/VIDEO_ID" allowfullscreen></iframe></div>\`

**X / Twitter**:
\`<blockquote class="twitter-tweet" data-theme="dark"><a href="https://twitter.com/USUARIO/status/ID"></a></blockquote>\`

**TikTok**:
\`<blockquote class="tiktok-embed" cite="URL" data-video-id="VIDEO_ID" style="max-width:605px;min-width:325px;"><section></section></blockquote>\`

**Instagram/Reels**:
\`<blockquote class="instagram-media" data-instgrm-permalink="URL" data-instgrm-version="14"></blockquote>\`

Si no tenés embed confiable, omití \`<div class="video-wrap">\` y dejá solo el link \`source-link primary\`.

## BADGES SUGERIDOS

- \`badge platform\` (rojo) → la red donde explotó (TikTok, X, Instagram, YouTube, TV + Redes)
- \`badge fresh\` (verde) → "Hoy" o "Anoche" o "24h"
- \`badge hot\` (naranja) → "🔥 Explotando en redes", "🔥 Trending", "🔥 Imágenes sensibles", "🔥 Insólito", "🔥 Breaking"

## RESTRICCIONES

- Español rioplatense, natural.
- Prioridad de fuentes: TikTok > X > Instagram > YouTube > sitios viral > diarios.
- Si encontrás solo 5-6 items reales, está bien. No rellenes.
- No inventes URLs ni embeds.
- Solo devolvé el HTML entre los marcadores. NADA MÁS.`;
}
