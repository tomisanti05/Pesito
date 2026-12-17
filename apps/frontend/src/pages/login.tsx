import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { login, reenviarCodigo } from "../services/auth";
import { ejecutarRecaptcha } from "../utils/recaptcha";
import "./auth.css";

const MENSAJE_NO_VERIFICADO = "no está verificada";

function mensajeDeError(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

export default function Login() {
  const { recargar } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [mensajeReenvio, setMensajeReenvio] = useState<string | null>(null);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    setMensajeReenvio(null);

    try {
      const recaptchaToken = await ejecutarRecaptcha("login");
      await login(email.trim(), password, recaptchaToken ?? undefined);
      await recargar();
      navigate("/inicio", { replace: true });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    if (!email.trim()) return;

    setReenviando(true);
    setMensajeReenvio(null);

    try {
      const resultado = await reenviarCodigo(email.trim());
      setMensajeReenvio(resultado.mensaje);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setReenviando(false);
    }
  }

  const cuentaNoVerificada = error?.toLowerCase().includes(MENSAJE_NO_VERIFICADO) ?? false;

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Iniciar sesión</h1>
        <p className="auth-subtitulo">Entrá a tu cuenta de Pesito</p>

        {error && <div className="auth-error" role="alert">{error}</div>}
        {mensajeReenvio && (
          <div className="auth-exito" role="status">{mensajeReenvio}</div>
        )}
        {cuentaNoVerificada && (
          <button
            type="button"
            className="auth-link-boton"
            onClick={() => void reenviar()}
            disabled={reenviando}
          >
            {reenviando ? "Enviando…" : "Reenviar código de verificación a mi email"}
          </button>
        )}

        <form onSubmit={(evento) => void enviar(evento)}>
          <label className="auth-campo">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              required
              autoFocus
              autoComplete="email"
            />
          </label>

          <label className="auth-campo">
            <span>Contraseña</span>
            <input
              type="password"
              value={password}
              onChange={(evento) => setPassword(evento.target.value)}
              required
              autoComplete="current-password"
            />
          </label>

          <button type="submit" className="auth-boton" disabled={enviando}>
            {enviando ? "Ingresando…" : "Ingresar"}
          </button>
        </form>

        <div className="auth-links">
          <Link to="/forgot-password">Olvidé mi contraseña</Link>
          <span>
            ¿No tenés cuenta? <Link to="/register">Registrate</Link>
          </span>
        </div>
      </div>
    </div>
  );
}
