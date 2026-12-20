import type { Request, Response } from "express";
import { responderError } from "../../utils/manejarErrores.js";
import {
  cambiarPassword,
  iniciarSesion,
  obtenerPerfil,
  registrarUsuario,
  reenviarCodigoVerificacion,
  restablecerPassword,
  solicitarRecuperacion,
  verificarCuenta,
} from "../services/authService.js";


export async function register(req: Request, res: Response): Promise<void> {
  try {
    const resultado = await registrarUsuario(req.body ?? {});
    res.status(201).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function verify(req: Request, res: Response): Promise<void> {
  try {
    const resultado = await verificarCuenta(req.body ?? {});
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function resendVerification(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const resultado = await reenviarCodigoVerificacion(req.body?.email);
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const resultado = await iniciarSesion(req.body ?? {});
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  try {
    const usuario = await obtenerPerfil(req.usuario!.id);
    res.status(200).json(usuario);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const host = req.get("host");
    const origen =
      req.get("origin") ?? (host ? `${req.protocol}://${host}` : undefined);
    const resultado = await solicitarRecuperacion(req.body?.email, origen);
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const resultado = await restablecerPassword(req.body ?? {});
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}

export async function changePassword(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const resultado = await cambiarPassword(req.usuario!.id, req.body ?? {});
    res.status(200).json(resultado);
  } catch (error) {
    responderError(res, error, "auth");
  }
}