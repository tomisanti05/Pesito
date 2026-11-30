import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Phone, ShieldCheck, UserRound } from "lucide-react";
import { apiGet, apiPatch } from "../services/api";
import { useAuth } from "../context/useAuth";
import type { ListaPaginada, RolUsuario, Usuario } from "../types/finanzas";
import "./admin-usuarios.css";

const LIMITE = 10;

function mensajeDeError(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function obtenerIniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");
}

function etiquetaRol(rol: RolUsuario): string {
  return rol === "admin" ? "Administrador" : "Usuario";
}

function formatearFecha(fecha: string): string {
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "Sin fecha";
  return valor.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsuarios() {
  const { usuario } = useAuth();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [actualizandoId, setActualizandoId] = useState<number | null>(null);

  const maxPaginas = Math.max(1, Math.ceil(total / LIMITE));

  const cargarUsuarios = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(pagina),
        limit: String(LIMITE),
        sortBy: "id",
        order: "asc",
      });
      if (busquedaAplicada) params.set("search", busquedaAplicada);

      const lista = await apiGet<ListaPaginada<Usuario>>(
        `/api/users?${params.toString()}`,
      );
      setUsuarios(lista.data);
      setTotal(lista.total);
      setError(null);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  }, [pagina, busquedaAplicada]);

  // Debounce de 300ms para la búsqueda, como en suscripciones.
  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      setBusquedaAplicada(busqueda.trim());
      setPagina(1);
    }, 300);
    return () => window.clearTimeout(temporizador);
  }, [busqueda]);

  useEffect(() => {
    // El estado se actualiza después de los await, no de forma sincrónica.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarUsuarios();
  }, [cargarUsuarios]);

  async function actualizar(
    objetivo: Usuario,
    cambios: Partial<Pick<Usuario, "rol" | "activo">>,
    mensaje: string,
  ) {
    setActualizandoId(objetivo.id);
    setError(null);
    setExito(null);

    try {
      const actualizado = await apiPatch<Usuario>(
        `/api/users/${objetivo.id}`,
        cambios,
      );
      setUsuarios((actuales) =>
        actuales.map((u) => (u.id === actualizado.id ? actualizado : u)),
      );
      setExito(mensaje);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setActualizandoId(null);
    }
  }

  async function alternarRol(objetivo: Usuario) {
    const nuevoRol: RolUsuario = objetivo.rol === "admin" ? "usuario" : "admin";
    await actualizar(
      objetivo,
      { rol: nuevoRol },
      `${objetivo.nombre} ahora es ${etiquetaRol(nuevoRol).toLowerCase()}.`,
    );
  }

  async function alternarActivo(objetivo: Usuario) {
    if (!objetivo.activo) {
      await actualizar(
        objetivo,
        { activo: true },
        `${objetivo.nombre} reactivado.`,
      );
      return;
    }

    const confirmado = window.confirm(
      `¿Desactivar la cuenta de "${objetivo.nombre}"?\n\nNo va a poder iniciar sesión hasta que la reactives.`,
    );
    if (!confirmado) return;

    await actualizar(
      objetivo,
      { activo: false },
      `${objetivo.nombre} desactivado.`,
    );
  }

  const previo = () => setPagina((p) => Math.max(1, p - 1));
  const siguiente = () => setPagina((p) => Math.min(maxPaginas, p + 1));

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1>Administración de usuarios</h1>
          <p className="admin-subtitulo">
            {total} usuario{total === 1 ? "" : "s"} registrados · gestioná roles y
            estados de la cuenta
          </p>
        </div>
        <span className="admin-chip-admin">
          <ShieldCheck size={16} />
          Panel admin
        </span>
      </header>

      {error && (
        <div className="admin-banner admin-banner-error" role="alert">
          {error}
          <button type="button" onClick={() => void cargarUsuarios()}>
            Reintentar
          </button>
        </div>
      )}
      {exito && (
        <div className="admin-banner admin-banner-exito" role="status">
          {exito}
        </div>
      )}

      <label className="admin-buscador">
        <span>Buscar por nombre o email</span>
        <input
          type="search"
          placeholder="Ej: santiago"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
        />
      </label>

      {cargando ? (
        <p className="admin-estado">Cargando usuarios…</p>
      ) : usuarios.length === 0 ? (
        <p className="admin-estado">
          No hay usuarios que coincidan con la búsqueda.
        </p>
      ) : (
        <>
          <div className="admin-tabla" role="table" aria-label="Usuarios">
            {usuarios.map((u) => (
              <div
                key={u.id}
                className={`admin-fila${u.activo ? "" : " inactiva"}`}
                role="row"
              >
                <div className="admin-fila-usuario">
                  <span className="admin-avatar" aria-hidden="true">
                    {obtenerIniciales(u.nombre)}
                  </span>
                  <div className="admin-fila-datos">
                    <strong title={u.email}>
                      {u.nombre}
                      {u.id === usuario?.id && (
                        <span className="admin-tag-vos">vos</span>
                      )}
                    </strong>
                    <span className="admin-fila-contacto">
                      <Mail size={13} /> {u.email}
                      {u.telefono && (
                        <>
                          {" · "}
                          <Phone size={13} /> {u.telefono}
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="admin-fila-chips">
                  <span
                    className={`account-chip ${
                      u.rol === "admin" ? "activa" : "neutra"
                    }`}
                  >
                    {u.rol === "admin" ? (
                      <ShieldCheck size={13} />
                    ) : (
                      <UserRound size={13} />
                    )}
                    {etiquetaRol(u.rol)}
                  </span>
                  <span
                    className={`account-chip ${u.activo ? "activa" : "inactiva"}`}
                  >
                    {u.activo ? "Activa" : "Inactiva"}
                  </span>
                  <span className="admin-fila-fecha">
                    Alta: {formatearFecha(u.createdAt)}
                  </span>
                </div>

                <div className="admin-fila-acciones">
                  <button
                    type="button"
                    className="btn-secundario"
                    disabled={actualizandoId === u.id || u.id === usuario?.id}
                    title={
                      u.id === usuario?.id
                        ? "No podés cambiar tu propio rol"
                        : undefined
                    }
                    onClick={() => void alternarRol(u)}
                  >
                    {u.rol === "admin" ? "Quitar admin" : "Hacer admin"}
                  </button>
                  <button
                    type="button"
                    className={
                      u.activo ? "btn-peligro" : "btn-secundario"
                    }
                    disabled={actualizandoId === u.id}
                    onClick={() => void alternarActivo(u)}
                  >
                    {u.activo ? "Desactivar" : "Reactivar"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="admin-paginador">
            <button
              type="button"
              className="btn-secundario"
              disabled={pagina <= 1}
              onClick={previo}
            >
              ‹ Anterior
            </button>
            <span>
              Página {pagina} de {maxPaginas}
            </span>
            <button
              type="button"
              className="btn-secundario"
              disabled={pagina >= maxPaginas}
              onClick={siguiente}
            >
              Siguiente ›
            </button>
          </div>
        </>
      )}

      <p className="admin-nota">
        El acceso a este panel está protegido: solo los usuarios con rol{" "}
        <strong>Administrador</strong> pueden entrar (la API también valida el
        rol en cada request).{" "}
        <Link to="/miCuenta">Volver a Mi cuenta</Link>
      </p>
    </div>
  );
}
