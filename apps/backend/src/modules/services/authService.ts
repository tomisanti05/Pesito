import { createHash, randomBytes, randomInt } from "node:crypto";
import { authConfig } from "../../config/auth.js";
import { HttpError } from "../../utils/httpError.js";
import {
  compararPassword,
  hashearPassword,
  validarPassword,
} from "../../utils/password.js";
import { firmarToken } from "../../utils/jwt.js";
import { verificarRecaptcha } from "../../utils/recaptcha.js";
import {
  enviarCodigoVerificacion,
  enviarEmailRecuperacion,
  enviarBienvenida,
} from "../../utils/emails.js";
import CodigoVerificacion from "../models/codigoVerificacion.js";
import PasswordResetToken from "../models/passwordResetToken.js";
import User, { type RolUsuario } from "../models/user.js";
import { crearUsuario, type CrearUsuarioInput } from "./userServices.js";

const MENSAJE_RECUPERACION =
  "Si el email está registrado, te enviamos un enlace para restablecer la contraseña.";

const MENSAJE_VERIFICACION =
  "Registro exitoso. Te enviamos un código de 6 dígitos a tu email para verificar tu cuenta.";

const MINUTOS_VIDA_CODIGO = 15;

export interface RegistroInput {
  nombre?: unknown;
  email?: unknown;
  telefono?: unknown;
  password?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface ResetPasswordInput {
  token?: unknown;
  password?: unknown;
}

export interface CambioPasswordInput {
  passwordActual?: unknown;
  passwordNueva?: unknown;
}

export interface UsuarioPublico {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  verificado: boolean;
  rol: RolUsuario;
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResponse {
  token: string;
  usuario: UsuarioPublico;
}

export function usuarioPublico(usuario: User): UsuarioPublico {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    telefono: usuario.telefono,
    verificado: usuario.verificado,
    rol: usuario.rol,
    activo: usuario.activo,
    createdAt: usuario.createdAt,
    updatedAt: usuario.updatedAt,
  };
}

function normalizarEmail(email: unknown): string {
  if (typeof email !== "string") {
    throw new HttpError(400, "El email es obligatorio.");
  }

  const limpio = email.trim().toLowerCase();

  if (limpio.length === 0) {
    throw new HttpError(400, "El email es obligatorio.");
  }

  return limpio;
}

function hashearToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generarCodigoVerificacion(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

async function crearCodigoVerificacion(usuario: User): Promise<string> {
  const codigo = generarCodigoVerificacion();

  // Los códigos anteriores quedan invalidados.
  await CodigoVerificacion.update(
    { usedAt: new Date() },
    { where: { idUsuario: usuario.id, usedAt: null } },
  );

  await CodigoVerificacion.create({
    idUsuario: usuario.id,
    codigoHash: hashearToken(codigo),
    expiresAt: new Date(Date.now() + MINUTOS_VIDA_CODIGO * 60_000),
  });

  await enviarCodigoVerificacion(
    usuario.email,
    usuario.nombre,
    codigo,
  );

  return codigo;
}

export async function registrarUsuario(
  input: RegistroInput & { recaptchaToken?: unknown },
): Promise<{ mensaje: string; email: string }> {
  await verificarRecaptcha(input?.recaptchaToken);
  const password = validarPassword(input?.password);

  const usuario = await crearUsuario({
    nombre: input?.nombre,
    email: input?.email,
    telefono: input?.telefono,
  } as CrearUsuarioInput);

  usuario.passwordHash = await hashearPassword(password);
  usuario.verificado = false;
  await usuario.save();

  await crearCodigoVerificacion(usuario);

  return { mensaje: MENSAJE_VERIFICACION, email: usuario.email };
}

export async function verificarCuenta(
  input: { email?: unknown; codigo?: unknown },
): Promise<{ mensaje: string }> {
  const email = normalizarEmail(input?.email);
  const codigo =
    typeof input?.codigo === "string" ? input.codigo.replace(/\D/g, "") : "";

  if (codigo.length !== 6) {
    throw new HttpError(400, "El código tiene que tener 6 dígitos.");
  }

  const usuario = await User.unscoped().findOne({ where: { email } });

  if (!usuario) {
    throw new HttpError(400, "Código inválido o expirado.");
  }
  if (usuario.verificado) {
    return { mensaje: "La cuenta ya estaba verificada. Ya podés iniciar sesión." };
  }

  const registro = await CodigoVerificacion.findOne({
    where: { codigoHash: hashearToken(codigo) },
  });

  if (
    !registro ||
    registro.idUsuario !== usuario.id ||
    registro.usedAt ||
    registro.expiresAt.getTime() <= Date.now()
  ) {
    throw new HttpError(
      400,
      "El código es inválido o expiró. Pedí uno nuevo.",
    );
  }

  usuario.verificado = true;
  await usuario.save();

  await CodigoVerificacion.update(
    { usedAt: new Date() },
    { where: { idUsuario: usuario.id, usedAt: null } },
  );

  await enviarBienvenida(usuario.email, usuario.nombre);

  return { mensaje: "Cuenta verificada. Ya podés iniciar sesión." };
}

export async function reenviarCodigoVerificacion(
  email: unknown,
): Promise<{ mensaje: string }> {
  const normalizado = normalizarEmail(email);

  const usuario = await User.unscoped().findOne({
    where: { email: normalizado, activo: true },
  });

  if (!usuario || usuario.verificado || !usuario.passwordHash) {
    // Respuesta genérica para no revelar qué emails existen.
    return {
      mensaje:
        "Si la cuenta existe y está pendiente de verificación, te enviamos un código nuevo.",
    };
  }

  await crearCodigoVerificacion(usuario);

  return {
    mensaje:
      "Si la cuenta existe y está pendiente de verificación, te enviamos un código nuevo.",
  };
}

export async function iniciarSesion(
  input: LoginInput & { recaptchaToken?: unknown },
): Promise<AuthResponse> {
  await verificarRecaptcha(input?.recaptchaToken);
  const email = normalizarEmail(input?.email);
  const password = typeof input?.password === "string" ? input.password : "";

  const usuario = await User.unscoped().findOne({ where: { email } });

  if (
    !usuario ||
    !usuario.passwordHash ||
    password.length === 0 ||
    !(await compararPassword(password, usuario.passwordHash))
  ) {
    throw new HttpError(401, "Email o contraseña incorrectos.");
  }

  if (!usuario.activo) {
    throw new HttpError(403, "La cuenta está deshabilitada.");
  }

  if (!usuario.verificado) {
    throw new HttpError(
      403,
      "Tu cuenta no está verificada. Revisá tu email o pedí un código nuevo.",
    );
  }

  return { token: firmarToken(usuario), usuario: usuarioPublico(usuario) };
}

export async function solicitarRecuperacion(
  email: unknown,
  origen?: string,
): Promise<{ mensaje: string; resetUrl?: string }> {
  const normalizado = normalizarEmail(email);

  const usuario = await User.findOne({
    where: { email: normalizado, activo: true },
  });

  if (!usuario) {
    return { mensaje: MENSAJE_RECUPERACION };
  }

  const token = randomBytes(authConfig.resetTokenBytes).toString("hex");
  const tokenHash = hashearToken(token);
  const expiresAt = new Date(
    Date.now() + authConfig.resetTokenTtlMinutes * 60_000,
  );

  await PasswordResetToken.update(
    { usedAt: new Date() },
    { where: { idUsuario: usuario.id, usedAt: null } },
  );

  await PasswordResetToken.create({
    idUsuario: usuario.id,
    tokenHash,
    expiresAt,
  });

  const base = authConfig.frontendUrl || origen || "http://localhost:5173";
  // El link apunta a la raiz con query string: las rutas internas de la SPA
  // no resuelven al abrirse directo (404 del service), la raiz siempre sirve.
  const resetUrl = `${base}/?reset=${token}`;

  const enviado = await enviarEmailRecuperacion(
    usuario.email,
    usuario.nombre,
    resetUrl,
  );

  if (process.env.NODE_ENV !== "production" && !enviado) {
    console.info(`[auth] Enlace de recuperación para ${normalizado}: ${resetUrl}`);
    return { mensaje: MENSAJE_RECUPERACION, resetUrl };
  }

  return { mensaje: MENSAJE_RECUPERACION };
}

export async function restablecerPassword(
  input: ResetPasswordInput,
): Promise<{ mensaje: string }> {
  const token = typeof input?.token === "string" ? input.token.trim() : "";
  const password = validarPassword(input?.password);

  if (token.length === 0) {
    throw new HttpError(400, "El enlace de recuperación no es válido.");
  }

  const registro = await PasswordResetToken.findOne({
    where: { tokenHash: hashearToken(token) },
  });

  if (
    !registro ||
    registro.usedAt ||
    registro.expiresAt.getTime() <= Date.now()
  ) {
    throw new HttpError(
      400,
      "El enlace de recuperación es inválido o expiró.",
    );
  }

  const usuario = await User.findByPk(registro.idUsuario);

  if (!usuario) {
    throw new HttpError(400, "El enlace de recuperación es inválido o expiró.");
  }
  if (!usuario.activo) {
    throw new HttpError(403, "La cuenta está deshabilitada.");
  }

  usuario.passwordHash = await hashearPassword(password);
  await usuario.save();

  await PasswordResetToken.update(
    { usedAt: new Date() },
    { where: { idUsuario: usuario.id, usedAt: null } },
  );

  return { mensaje: "Contraseña actualizada. Ya podés iniciar sesión." };
}

export async function cambiarPassword(
  idUsuario: number,
  input: CambioPasswordInput,
): Promise<{ mensaje: string }> {
  const usuario = await User.unscoped().findByPk(idUsuario);

  if (!usuario) {
    throw new HttpError(404, "Usuario no encontrado.");
  }
  if (!usuario.passwordHash) {
    throw new HttpError(
      400,
      "La cuenta no tiene una contraseña configurada.",
    );
  }

  const actual = typeof input?.passwordActual === "string" ? input.passwordActual : "";

  if (!(await compararPassword(actual, usuario.passwordHash))) {
    throw new HttpError(400, "La contraseña actual no es correcta.");
  }

  const nueva = validarPassword(input?.passwordNueva);

  if (actual === nueva) {
    throw new HttpError(
      400,
      "La nueva contraseña debe ser distinta de la actual.",
    );
  }

  usuario.passwordHash = await hashearPassword(nueva);
  await usuario.save();

  await PasswordResetToken.update(
    { usedAt: new Date() },
    { where: { idUsuario: usuario.id, usedAt: null } },
  );

  return { mensaje: "Contraseña actualizada." };
}

export async function obtenerPerfil(idUsuario: number): Promise<UsuarioPublico> {
  const usuario = await User.findByPk(idUsuario);

  if (!usuario) {
    throw new HttpError(404, "Usuario no encontrado.");
  }

  return usuarioPublico(usuario);
}
