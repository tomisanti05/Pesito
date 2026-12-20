import { mensajeDeError } from "../utils/errores";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { reenviarCodigo, verificarEmail } from "../services/auth";
import "./auth.css";


export default function Verify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const temporizador = useRef<number | null>(null);

  // Al verificar con exito se redirige al login despues de 1.5s;
  // el temporizador se limpia si el usuario navega antes.
  useEffect(() => {
    return () => {
      if (temporizador.current !== null) {
        window.clearTimeout(temporizador.current);
      }
    };
  }, []);

  const emailInicial = params.get("email") ?? "";
  const faltaEmail = emailInicial === "";

  const [email, setEmail] = useState(emailInicial);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [mensajeReenvio, setMensajeReenvio] = useState<string | null>(null);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);

    try {
      const resultado = await verificarEmail(email.trim(), codigo.trim());
      setExito(resultado.mensaje);
      temporizador.current = window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    if (!email.trim()) {
      setError("Ingresá tu email para pedir un código nuevo.");
      return;
    }

    setReenviando(true);
    setError(null);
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

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Verificar cuenta</h1>
        <p className="auth-subtitulo">
          Ingresá el código de 6 dígitos que te enviamos por email
        </p>

        {error && <div className="auth-error" role="alert">{error}</div>}
        {faltaEmail && (
          <div className="auth-error" role="alert">
            Falta el email. Volvé a registrarte o iniciá sesión.
          </div>
        )}
        {exito && <div className="auth-exito" role="status">{exito}</div>}
        {mensajeReenvio && (
          <div className="auth-exito" role="status">{mensajeReenvio}</div>
        )}

        <form onSubmit={(evento) => void enviar(evento)}>
          {!emailInicial && (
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
          )}

          <label className="auth-campo">
            <span>Código de verificación</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={codigo}
              onChange={(evento) =>
                setCodigo(evento.target.value.replace(/\D/g, ""))
              }
              placeholder="------"
              required
              autoFocus={Boolean(emailInicial)}
              autoComplete="one-time-code"
            />
          </label>

          <button type="submit" className="auth-boton" disabled={enviando || Boolean(exito)}>
            {enviando ? "Verificando…" : "Verificar cuenta"}
          </button>
        </form>

        <div className="auth-links">
          <button
            type="button"
            className="auth-link-boton"
            onClick={() => void reenviar()}
            disabled={reenviando}
          >
            {reenviando ? "Enviando…" : "No me llegó el código, reenviar"}
          </button>
          <span>
            <Link to="/login">Volver a iniciar sesión</Link>
          </span>
        </div>
      </div>
    </div>
  );
}
