/**
 * Servicio de envío de emails vía Resend (API REST, sin SDK).
 * Si no hay RESEND_API_KEY configurada, los envíos se registran
 * en consola (modo desarrollo) y la aplicación sigue funcionando.
 */

interface EmailSaliente {
  to: string;
  asunto: string;
  html: string;
  texto: string;
}

const RESEND_URL = "https://api.resend.com/emails";
const REMITE_DESARROLLO = "Pesito <onboarding@resend.dev>";

function remite(): string {
  return process.env.RESEND_FROM?.trim() || REMITE_DESARROLLO;
}

export function tieneConfiguracionEmail(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

async function enviarEmail(email: EmailSaliente): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    console.info(
      `[emails] SIN RESEND_API_KEY - email no enviado\n  Para: ${email.to}\n  Asunto: ${email.asunto}\n---\n${email.texto}\n---`,
    );
    return false;
  }

  try {
    const respuesta = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: remite(),
        to: [email.to],
        subject: email.asunto,
        html: email.html,
        text: email.texto,
      }),
    });

    if (!respuesta.ok) {
      const cuerpo = await respuesta.text();
      console.error(`[emails] Resend respondió ${respuesta.status}: ${cuerpo}`);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[emails] error de red al enviar email:", error);
    return false;
  }
}

/** Página base con el estilo de Pesito. */
function plantillaBase(titulo: string, cuerpo: string): string {
  return `<!doctype html>
<html lang="es">
<body style="margin:0;padding:24px;background-color:#f6f7fb;font-family:system-ui,-apple-system,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
    <h1 style="margin:0 0 8px;font-size:20px;color:#111827;">Pesito</h1>
    <p style="margin:0 0 20px;color:#6b7280;font-size:14px;">${titulo}</p>
    ${cuerpo}
    <p style="margin:24px 0 0;color:#9ca3af;font-size:12px;">Si no solicitaste esto, ignorá el email.</p>
  </div>
</body>
</html>`;
}

export async function enviarEmailRecuperacion(
  email: string,
  nombre: string,
  resetUrl: string,
): Promise<boolean> {
  const cuerpo = `
    <p style="margin:0 0 16px;color:#374151;font-size:14px;">Hola ${nombre}, recibimos una solicitud para restablecer tu contraseña.</p>
    <p style="margin:0 0 24px;">
      <a href="${resetUrl}" style="display:inline-block;background:#5b3ce6;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px;">Restablecer contraseña</a>
    </p>
    <p style="margin:0;color:#6b7280;font-size:13px;">El enlace expira en 30 minutos. Si el botón no funciona, copiá y pegá esta URL en el navegador:<br>${resetUrl}</p>`;

  return enviarEmail({
    to: email,
    asunto: "Recuperá tu contraseña · Pesito",
    html: plantillaBase("Recuperación de contraseña", cuerpo),
    texto: `Hola ${nombre}, restablecé tu contraseña entrando a: ${resetUrl} (expira en 30 minutos).`,
  });
}

export async function enviarCodigoVerificacion(
  email: string,
  nombre: string,
  codigo: string,
): Promise<boolean> {
  const cuerpo = `
    <p style="margin:0 0 16px;color:#374151;font-size:14px;">Hola ${nombre}, tu código para verificar tu cuenta de Pesito es:</p>
    <p style="margin:0 0 16px;font-size:32px;letter-spacing:8px;font-weight:700;color:#5b3ce6;">${codigo}</p>
    <p style="margin:0;color:#6b7280;font-size:13px;">El código expira en 15 minutos. Ingresalo en la pantalla de verificación de la app.</p>`;

  return enviarEmail({
    to: email,
    asunto: `Tu código de verificación: ${codigo} · Pesito`,
    html: plantillaBase("Verificación de cuenta", cuerpo),
    texto: `Hola ${nombre}, tu código de verificación de Pesito es: ${codigo} (expira en 15 minutos).`,
  });
}

export async function enviarBienvenida(
  email: string,
  nombre: string,
): Promise<boolean> {
  const cuerpo = `
    <p style="margin:0 0 16px;color:#374151;font-size:14px;">¡Bienvenido ${nombre}! Tu cuenta quedó verificada y ya podés usar Pesito.</p>
    <p style="margin:0;color:#6b7280;font-size:13px;">Tu billetera ordenada, tu cabeza tranquila.</p>`;

  return enviarEmail({
    to: email,
    asunto: "¡Cuenta verificada! · Pesito",
    html: plantillaBase("Cuenta verificada", cuerpo),
    texto: `¡Bienvenido ${nombre}! Tu cuenta de Pesito quedó verificada.`,
  });
}
