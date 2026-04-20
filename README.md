# Viral News Bot — Vercel

Bot que recopila los videos virales de Argentina y el mundo en las últimas 24 horas y te los manda por email 3 veces por día. Corre 100% en Vercel (no depende de tu PC).

## Arquitectura

```
cron-job.org  →  POST /api/viral-bot (Vercel)
                     ↓
                  Claude API (Anthropic)
                  con web_search tool
                     ↓
                  Genera HTML completo
                     ↓
                  Sube a Vercel Blob
                     ↓
                  Envía email via Gmail SMTP (nodemailer)
                     ↓
                  vaninap@gmail.com 📧
```

## Setup (una sola vez, ~10 minutos)

### 1. Anthropic API Key

1. Ir a https://console.anthropic.com/settings/keys
2. "Create Key" → copiarla (empieza con `sk-ant-...`)
3. En "Plans & Billing" cargar USD 5-10 iniciales para testear.

### 2. Deploy a Vercel

```bash
cd vercel-bot
npm install
npx vercel login
npx vercel link        # creás proyecto nuevo
npx vercel --prod      # deploy inicial
```

El deploy falla la primera vez porque faltan env vars. Seguí al paso 3.

### 3. Configurar Environment Variables en Vercel

Dashboard del proyecto → Settings → Environment Variables. Agregar (para Production, Preview y Development):

| Variable | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | Tu API key de Anthropic (`sk-ant-...`) |
| `GMAIL_USER` | `jroisman@gmail.com` |
| `GMAIL_APP_PASSWORD` | `ddgbusqujqyybvch` (sin espacios) |
| `RECIPIENT_EMAIL` | `vaninap@gmail.com` |
| `BOT_SECRET` | Un string largo aleatorio. Generá con `openssl rand -hex 32` |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-6` (opcional) |

### 4. Activar Vercel Blob (para hostear los HTML)

Dashboard → Storage → Create Database → Blob. Se crea un store y Vercel inyecta `BLOB_READ_WRITE_TOKEN` solo.

### 5. Activar Fluid Compute

Dashboard → Settings → Functions → Fluid Compute → ON. Esto te da timeouts hasta 800s (la función de Claude con búsqueda tarda 60-180s).

### 6. Redeploy

```bash
npx vercel --prod
```

### 7. Test manual

```bash
# Reemplazar $BOT_SECRET con el valor que pusiste en Vercel
curl -X POST https://TU-PROYECTO.vercel.app/api/viral-bot \
  -H "x-bot-secret: $BOT_SECRET"
```

Debería tardar 60-180 segundos y devolver JSON con `ok: true`. El mail llega a vaninap@gmail.com.

### 8. Configurar Cron

**Opción A: cron-job.org (gratis)**

1. Cuenta nueva en https://cron-job.org
2. Create cronjob:
   - Title: `Viral Bot 9am AR`
   - URL: `https://TU-PROYECTO.vercel.app/api/viral-bot`
   - Schedule: daily at `12:00 UTC` (= 9:00 AR)
   - Request method: POST
   - Headers: `x-bot-secret: TU_BOT_SECRET`
3. Crear otros 2 jobs para `16:00 UTC` (= 13:00 AR) y `22:00 UTC` (= 19:00 AR).

**Opción B: Vercel Cron Pro**

En Vercel Pro podés usar `vercel.json` para cron nativo. Agregar:

```json
{
  "crons": [
    { "path": "/api/viral-bot", "schedule": "0 12 * * *" },
    { "path": "/api/viral-bot", "schedule": "0 16 * * *" },
    { "path": "/api/viral-bot", "schedule": "0 22 * * *" }
  ]
}
```

(Los tiempos son en UTC; 12/16/22 UTC = 9/13/19 AR. Revisar si Argentina tiene horario de verano.)

El Vercel cron manda automáticamente un header `x-vercel-cron` — en ese caso podés loosen la auth, o mejor: seguí usando `x-bot-secret` y lo configurás en el header del cron.

## Costos estimados

| Item | Costo mensual |
|---|---|
| Anthropic API (3 llamadas/día, ~30k tokens c/u) | USD 15-25 |
| Vercel Hobby | USD 0 |
| Vercel Blob (free 1 GB) | USD 0 |
| cron-job.org | USD 0 |
| **TOTAL** | **~USD 15-25/mes** |

## Troubleshooting

**"maxDuration exceeded"**: Fluid Compute no está activo. Actívalo en Settings → Functions.

**"Authentication failed" del SMTP**: Verificar la app password (sin espacios, 16 caracteres). Tiene que ser de la misma cuenta que `GMAIL_USER`.

**Mail no llega**: revisar spam. Agregar `jroisman@gmail.com` a contactos de vaninap@gmail.com.

**"No se encontraron marcadores [HTML_START]/[HTML_END]"**: Claude no respetó el formato. Revisar logs en Vercel, reintentar. Si pasa seguido, hay que ajustar el prompt.

**Respuesta tarda mucho (>3 min)**: bajar `max_uses` de web_search a 15 en `lib/anthropic.ts`.

## Estructura del proyecto

```
vercel-bot/
├── api/
│   ├── index.ts          # Home (/)
│   └── viral-bot.ts      # Endpoint principal (/api/viral-bot)
├── lib/
│   ├── anthropic.ts      # Llama a Claude API
│   ├── blob.ts           # Sube HTML a Vercel Blob
│   ├── email.ts          # Envía email via Gmail SMTP
│   └── prompt.ts         # Prompt del bot
├── package.json
├── tsconfig.json
├── vercel.json
├── .env.example
└── README.md
```
