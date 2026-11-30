import { useAuth } from "../context/useAuth";

export default function Footer() {
  const { usuario } = useAuth();
  const anio = new Date().getFullYear();

  return (
    <footer className="app-footer">
      <span className="app-footer-marca">
        <strong>Pesito</strong> — Sistema de Gestión de Finanzas · TUP {anio}
      </span>
      <span className="app-footer-sesion">
        {usuario ? `Sesión iniciada como ${usuario.nombre}` : "Tu billetera ordenada, tu cabeza tranquila"}
      </span>
    </footer>
  );
}
