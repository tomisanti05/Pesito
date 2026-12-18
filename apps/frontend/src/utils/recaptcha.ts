/**
 * Widget de reCAPTCHA v2 (invisible) de Google.
 * Si no hay VITE_RECAPTCHA_SITE_KEY, no se usa captcha y las
 * llamadas siguen funcionando (el backend tampoco lo exige).
 */

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (
        siteKey: string,
        opciones: { action: string },
      ) => Promise<string>;
    };
  }
}

const SITE_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY ??
  "6Ld8XEouAAAAAKKLI1K9bJ5jbV5H5uk5BEobMSXU";
const SCRIPT_URL = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;

let scriptCargando: Promise<void> | null = null;

function cargarScript(): Promise<void> {
  if (window.grecaptcha) return Promise.resolve();
  if (scriptCargando) return scriptCargando;

  scriptCargando = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptCargando = null;
      reject(new Error("No se pudo cargar reCAPTCHA."));
    };
    document.head.appendChild(script);
  });

  return scriptCargando;
}

export function tieneRecaptcha(): boolean {
  return SITE_KEY.length > 0;
}

/** Devuelve el token para enviar al backend, o null si el captcha no está activo. */
export async function ejecutarRecaptcha(accion: string): Promise<string | null> {
  if (!SITE_KEY) return null;

  try {
    await cargarScript();
    return await new Promise<string>((resolve, reject) => {
      window.grecaptcha!.ready(() => {
        window
          .grecaptcha!.execute(SITE_KEY, { action: accion })
          .then(resolve)
          .catch(reject);
      });
    });
  } catch (error) {
    console.error("[recaptcha] no se pudo generar el token:", error);
    throw new Error(
      "No pudimos validar el reCAPTCHA. Recargá la página e intentá de nuevo.",
      { cause: error },
    );
  }
}
