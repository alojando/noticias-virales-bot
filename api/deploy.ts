import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * POST /api/deploy → dispara un nuevo deploy llamando al Deploy Hook de Vercel.
 * Requiere que esté configurado DEPLOY_HOOK_URL (lo generás en el dashboard
 * del proyecto → Settings → Git → Deploy Hooks, pero necesita el proyecto
 * linkeado a un repo Git).
 *
 * Si no tenés Git conectado al proyecto Vercel, este endpoint no va a funcionar
 * y el admin UI muestra un aviso.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const expected = process.env.ADMIN_SECRET;
  if (!expected) {
    return res.status(500).json({ error: "ADMIN_SECRET no configurado" });
  }
  const provided = (req.headers["x-admin-secret"] as string) || (req.query.secret as string);
  if (provided !== expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const hookUrl = process.env.DEPLOY_HOOK_URL;
  if (!hookUrl) {
    return res.status(503).json({
      error: "DEPLOY_HOOK_URL no configurado. Creá un Deploy Hook en Vercel y seteá la env var.",
      instructions: "Settings → Git → Deploy Hooks → Create Hook → copiá la URL y guardala como DEPLOY_HOOK_URL",
    });
  }

  try {
    const response = await fetch(hookUrl, { method: "POST" });
    if (!response.ok) {
      return res.status(502).json({
        error: `Deploy hook devolvió ${response.status}`,
        detail: await response.text(),
      });
    }
    const body = await response.json().catch(() => ({}));
    return res.status(200).json({ ok: true, triggered: true, hookResponse: body });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
