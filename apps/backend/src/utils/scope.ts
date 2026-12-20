import type { Request } from "express";

/**
 * Devuelve el id del usuario del token, o undefined si es admin
 * (los admins ven y administran todo el sistema).
 */
export function scopeUsuario(req: Request): number | undefined {
  return req.usuario!.rol === "admin" ? undefined : req.usuario!.id;
}
