import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'

// Stripe no acepta custom schemes (ultracita://) como success/cancel URL.
// Este endpoint actúa de puente: Stripe redirige aquí (HTTPS) y nosotros
// hacemos un 302 hacia el scheme de la app para que iOS lo intercepte.

serve(async (req) => {
  const url    = new URL(req.url)
  const status = url.searchParams.get('status') ?? 'cancel'

  const appUrl = `ultracita://subscription/result?status=${status}`

  // Página HTML con auto-redirect + botón manual (por si el deep link no abre)
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Volviendo a Ultra Cita...</title>
  <style>
    body { background: #111; color: #fff; font-family: -apple-system, sans-serif;
           display: flex; flex-direction: column; align-items: center;
           justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    h2  { font-size: 22px; margin-bottom: 8px; }
    p   { color: #888; font-size: 15px; margin-bottom: 32px; text-align: center; }
    a   { background: #C5A880; color: #111; font-weight: 800; padding: 16px 32px;
           border-radius: 16px; text-decoration: none; font-size: 16px; }
  </style>
  <script>window.location.href = "${appUrl}";</script>
</head>
<body>
  <h2>${status === 'success' ? '¡Pago completado! 🎉' : 'Pago cancelado'}</h2>
  <p>Volviendo a Ultra Cita…<br>Si no se abre automáticamente, pulsa el botón.</p>
  <a href="${appUrl}">Abrir Ultra Cita</a>
</body>
</html>`

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
})
