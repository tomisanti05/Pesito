import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../../utils/httpError.js";
import { validarPassword } from "../../utils/password.js";
import CodigoVerificacion from "../models/codigoVerificacion.js";
import PasswordResetToken from "../models/passwordResetToken.js";
import User from "../models/user.js";
import {
  cambiarPassword,
  iniciarSesion,
  registrarUsuario,
  reenviarCodigoVerificacion,
  restablecerPassword,
  solicitarRecuperacion,
  verificarCuenta,
} from "./authService.js";

vi.mock("../models/user.js", () => ({
  default: {
    findOne: vi.fn(),
    findByPk: vi.fn(),
    create: vi.fn(),
    unscoped: vi.fn(),
  },
}));

vi.mock("../models/passwordResetToken.js", () => ({
  default: {
    findOne: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("../models/codigoVerificacion.js", () => ({
  default: {
    findOne: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

// Los tests de auth no prueban el captcha: se aísle como dependencia.
vi.mock("../../utils/recaptcha.js", () => ({
  verificarRecaptcha: vi.fn().mockResolvedValue(undefined),
}));

const PASSWORD = "Secreta123";

function usuarioBase(extra: Record<string, unknown> = {}) {
  return {
    id: 7,
    nombre: "Ana Perez",
    email: "ana@mail.com",
    telefono: null,
    rol: "usuario",
    activo: true,
    verificado: true,
    passwordHash: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    save: vi.fn().mockResolvedValue(undefined),
    ...extra,
  };
}

function mockUnscoped(
  usuario: unknown,
  metodo: "findOne" | "findByPk" = "findOne",
) {
  const findOne = vi.fn().mockResolvedValue(metodo === "findOne" ? usuario : null);
  const findByPk = vi
    .fn()
    .mockResolvedValue(metodo === "findByPk" ? usuario : null);
  vi.mocked(User.unscoped).mockReturnValue({ findOne, findByPk } as never);
  return { findOne, findByPk };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(PasswordResetToken.update).mockResolvedValue([0] as never);
  vi.mocked(PasswordResetToken.create).mockResolvedValue({} as never);
  vi.mocked(CodigoVerificacion.update).mockResolvedValue([0] as never);
  vi.mocked(CodigoVerificacion.create).mockResolvedValue({} as never);
});

describe("validarPassword", () => {
  it("rechaza contrase\u00f1as demasiado cortas", () => {
    expect(() => validarPassword("corta")).toThrow(HttpError);
  });

  it("acepta una contrase\u00f1a v\u00e1lida", () => {
    expect(validarPassword(PASSWORD)).toBe(PASSWORD);
  });
});

describe("iniciarSesion", () => {
  it("devuelve token y usuario sin el hash", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const { findOne } = mockUnscoped(usuarioBase({ passwordHash: hash }));

    const resultado = await iniciarSesion({
      email: "ANA@MAIL.COM",
      password: PASSWORD,
    });

    expect(findOne).toHaveBeenCalledWith({ where: { email: "ana@mail.com" } });
    expect(typeof resultado.token).toBe("string");
    expect(resultado.usuario).not.toHaveProperty("passwordHash");
    expect(resultado.usuario.id).toBe(7);
  });

  it("rechaza credenciales inv\u00e1lidas", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    mockUnscoped(usuarioBase({ passwordHash: hash }));

    await expect(
      iniciarSesion({ email: "ana@mail.com", password: "Incorrecta123" }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rechaza usuarios sin contrase\u00f1a configurada", async () => {
    mockUnscoped(usuarioBase());

    await expect(
      iniciarSesion({ email: "ana@mail.com", password: PASSWORD }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rechaza cuentas deshabilitadas con credenciales correctas", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    mockUnscoped(usuarioBase({ passwordHash: hash, activo: false }));

    await expect(
      iniciarSesion({ email: "ana@mail.com", password: PASSWORD }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("bloquea el login de cuentas no verificadas", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    mockUnscoped(usuarioBase({ passwordHash: hash, verificado: false }));

    await expect(
      iniciarSesion({ email: "ana@mail.com", password: PASSWORD }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("registrarUsuario", () => {
  it("crea el usuario sin verificar y devuelve mensaje de verificacion", async () => {
    const usuario = usuarioBase();
    vi.mocked(User.findOne).mockResolvedValue(null);
    vi.mocked(User.create).mockResolvedValue(usuario as never);

    const resultado = await registrarUsuario({
      nombre: "Ana Perez",
      email: "ana@mail.com",
      password: PASSWORD,
    });

    expect(usuario.save).toHaveBeenCalled();
    expect(usuario.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(usuario.verificado).toBe(false);
    expect(resultado.email).toBe("ana@mail.com");
    expect(resultado.mensaje).toContain("c\u00f3digo");
    expect(CodigoVerificacion.create).toHaveBeenCalledTimes(1);

    const creado = vi.mocked(CodigoVerificacion.create).mock.calls[0]?.[0];
    expect(creado).toBeDefined();
    if (!creado) throw new Error("No se cre\u00f3 el c\u00f3digo de verificaci\u00f3n.");
    expect(creado.codigoHash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("verificarCuenta", () => {
  it("rechaza c\u00f3digos con formato inv\u00e1lido", async () => {
    await expect(
      verificarCuenta({ email: "ana@mail.com", codigo: "12" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("verifica la cuenta con un c\u00f3digo v\u00e1lido", async () => {
    const codigo = "123456";
    const hashCodigo = createHash("sha256").update(codigo).digest("hex");
    const usuario = usuarioBase({ verificado: false });
    mockUnscoped(usuario);
    vi.mocked(CodigoVerificacion.findOne).mockResolvedValue({
      idUsuario: 7,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    const resultado = await verificarCuenta({
      email: "ana@mail.com",
      codigo,
    });

    expect(CodigoVerificacion.findOne).toHaveBeenCalledWith({
      where: { codigoHash: hashCodigo },
    });
    expect(usuario.verificado).toBe(true);
    expect(usuario.save).toHaveBeenCalled();
    expect(resultado.mensaje).toContain("verificada");
  });

  it("rechaza c\u00f3digo usado, vencido o de otro usuario", async () => {
    const usuario = usuarioBase({ verificado: false });
    mockUnscoped(usuario);
    vi.mocked(CodigoVerificacion.findOne).mockResolvedValue({
      idUsuario: 99,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    await expect(
      verificarCuenta({ email: "ana@mail.com", codigo: "654321" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("responde sin error si ya estaba verificada", async () => {
    const usuario = usuarioBase();
    mockUnscoped(usuario);

    const resultado = await verificarCuenta({
      email: "ana@mail.com",
      codigo: "111111",
    });

    expect(resultado.mensaje).toContain("ya estaba verificada");
    expect(CodigoVerificacion.findOne).not.toHaveBeenCalled();
  });
});

describe("reenviarCodigoVerificacion", () => {
  it("no revela si el email existe", async () => {
    mockUnscoped(null);

    const resultado = await reenviarCodigoVerificacion("nadie@mail.com");

    expect(CodigoVerificacion.create).not.toHaveBeenCalled();
    expect(resultado.mensaje).toContain("c\u00f3digo nuevo");
  });

  it("crea un c\u00f3digo nuevo para una cuenta pendiente", async () => {
    const usuario = usuarioBase({ verificado: false, passwordHash: "hash" });
    mockUnscoped(usuario);

    const resultado = await reenviarCodigoVerificacion("ana@mail.com");

    expect(CodigoVerificacion.update).toHaveBeenCalled();
    expect(CodigoVerificacion.create).toHaveBeenCalledTimes(1);
    expect(resultado.mensaje).toContain("c\u00f3digo nuevo");
  });
});

describe("solicitarRecuperacion", () => {
  it("responde gen\u00e9rico y no crea token si el email no existe", async () => {
    vi.mocked(User.findOne).mockResolvedValue(null);

    const resultado = await solicitarRecuperacion("nadie@mail.com");

    expect(resultado.resetUrl).toBeUndefined();
    expect(PasswordResetToken.create).not.toHaveBeenCalled();
  });

  it("crea un token hasheado y devuelve el link en desarrollo", async () => {
    vi.mocked(User.findOne).mockResolvedValue(usuarioBase() as never);

    const resultado = await solicitarRecuperacion(
      "ana@mail.com",
      "http://localhost:5173",
    );

    expect(PasswordResetToken.update).toHaveBeenCalled();
    expect(PasswordResetToken.create).toHaveBeenCalledTimes(1);
    expect(resultado.resetUrl).toContain("/reset-password?token=");

    const creado = vi.mocked(PasswordResetToken.create).mock.calls[0]?.[0];
    expect(creado).toBeDefined();
    if (!creado) throw new Error("No se cre\u00f3 el token de recuperaci\u00f3n.");
    expect(creado.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(creado.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe("restablecerPassword", () => {
  it("rechaza tokens usados o vencidos", async () => {
    vi.mocked(PasswordResetToken.findOne).mockResolvedValue({
      idUsuario: 7,
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    await expect(
      restablecerPassword({ token: "token-vencido", password: PASSWORD }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("actualiza la contrase\u00f1a y consume el token", async () => {
    const token = "token-valido";
    const hashToken = createHash("sha256").update(token).digest("hex");
    const usuario = usuarioBase();
    vi.mocked(PasswordResetToken.findOne).mockResolvedValue({
      idUsuario: 7,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    vi.mocked(User.findByPk).mockResolvedValue(usuario as never);

    const resultado = await restablecerPassword({
      token,
      password: "NuevaClave123",
    });

    expect(PasswordResetToken.findOne).toHaveBeenCalledWith({
      where: { tokenHash: hashToken },
    });
    expect(usuario.save).toHaveBeenCalled();
    expect(usuario.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(PasswordResetToken.update).toHaveBeenCalled();
    expect(resultado.mensaje).toContain("actualizada");
  });
});

describe("cambiarPassword", () => {
  it("rechaza si la contrase\u00f1a actual no coincide", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    mockUnscoped(usuarioBase({ passwordHash: hash }), "findByPk");

    await expect(
      cambiarPassword(7, {
        passwordActual: "OtraClave123",
        passwordNueva: "NuevaClave123",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("actualiza la contrase\u00f1a cuando la actual es correcta", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const usuario = usuarioBase({ passwordHash: hash });
    mockUnscoped(usuario, "findByPk");

    const resultado = await cambiarPassword(7, {
      passwordActual: PASSWORD,
      passwordNueva: "NuevaClave123",
    });

    expect(usuario.save).toHaveBeenCalled();
    expect(resultado.mensaje).toBe("Contrase\u00f1a actualizada.");
  });
});
