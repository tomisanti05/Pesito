import type { Response } from "express";
import { HttpError } from "./httpError.js";

/**
 * Manejador central de errores de los controllers.
 * Responde { mensaje } unificado para toda la API.
 */
export function responderError(
  res: Response,
  error: unknown,
  contexto = "api",
): void {
  if (error instanceof HttpError) {
    res.status(error.statusCode).json({ mensaje: error.message });
    return;
  }

  // Transicion: algunos servicios lanzan objetos { status, message }.
  const status = (error as { status?: unknown }).status;
  if (typeof status === "number" && status >= 400 && status <= 499) {
    res.status(status).json({ mensaje: (error as Error).message });
    return;
  }

  console.error(`[${contexto}] error inesperado:`, error);
  res.status(500).json({ mensaje: "Error interno del servidor." });
}
