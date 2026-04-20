import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Home simple del proyecto. Útil para verificar que el deploy está vivo.
 */
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Viral News Bot</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0b0d12;color:#e8ecf2;padding:40px 20px;margin:0}
.box{max-width:520px;margin:0 auto;background:#151923;border:1px solid #242a38;border-radius:16px;padding:30px;text-align:center}
h1{background:linear-gradient(135deg,#ff3d5a,#4ea8de);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin:0 0 10px}
p{color:#8892a6;margin:8px 0}
code{background:#242a38;padding:3px 8px;border-radius:4px;color:#4ea8de}
</style>
</head>
<body>
<div class="box">
  <h1>🔥 Viral News Bot</h1>
  <p>Servicio activo. Endpoint: <code>POST /api/viral-bot</code></p>
  <p>Requiere header <code>x-bot-secret</code>.</p>
  <p style="margin-top:20px;font-size:12px;opacity:0.7;">Deploy OK · ${new Date().toISOString()}</p>
</div>
</body>
</html>`);
}
