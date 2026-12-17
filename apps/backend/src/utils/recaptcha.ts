import { HttpError } from "./httpError.js";

const SITEVERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

/**
 * Verifica el token de reCAPTCHA v2 (invisible) contra Google.
 * Si no hay RECAPTCHA_SECRET_KEY configurada, no exige verificación
 * (modo desarrollo / despliegues sin captcha).
 */
export async function verificarRecaptcha(token: unknown): Promise<void> {
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();

  if (!secret) return;

  if (typeof token !== "string" || token.length === 0) {
    throw new HttpError(
      400,
      "Falta la verificación de reCAPTCHA. Recargá la página e intentá de nuevo.",
    );
  }

  try {
    const respuesta = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    });

    const datos = (await respuesta.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (!datos.success) {
      console.error(
        "[recaptcha] verificación fallida:",
        datos["error-codes"] ?? "(sin detalle)",
      );
      throw new HttpError(
        400,
        "La verificación de reCAPTCHA falló. Intentá de nuevo.",
      );
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error("[recaptcha] error de red contra Google:", error);
    throw new HttpError(
      502,
      "No pudimos validar el reCAPTCHA en este momento. Intentá de nuevo.",
    );
  }
}
