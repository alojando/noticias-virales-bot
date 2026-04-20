import { put } from "@vercel/blob";

/**
 * Sube el HTML del reporte a Vercel Blob y devuelve la URL pública.
 * Requiere que el store de Blob esté activado en el proyecto Vercel
 * (el token BLOB_READ_WRITE_TOKEN se inyecta automáticamente).
 */
export async function uploadReportHtml(html: string, filename: string): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    // Sin Blob habilitado, devolvemos string vacío — el email no tendrá link al reporte online.
    return "";
  }
  const blob = await put(filename, html, {
    access: "public",
    contentType: "text/html; charset=utf-8",
    contentDisposition: "inline",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  return blob.url;
}
