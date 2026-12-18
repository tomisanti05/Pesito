import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./context/useAuth";
import Footer from "./components/Footer.tsx";
import AdminUsuarios from "./pages/admin-usuarios.tsx";
import Facturacion from "./pages/facturacion.tsx";
import Account from "./pages/account.tsx";
import Layout from "./pages/layout.tsx";
import Tarjetas from "./pages/tarjetas.tsx";
import Inicio from "./pages/inicio.tsx";
import MiDinero from "./pages/midinero.tsx";
import Transacciones from "./pages/transacciones.tsx";
import Calendario from "./pages/calendario.tsx";
import Subscripciones from "./pages/subscripciones.tsx";
import Login from "./pages/login.tsx";
import Register from "./pages/register.tsx";
import ForgotPassword from "./pages/forgot-password.tsx";
import ResetPassword from "./pages/reset-password.tsx";
import Verify from "./pages/verify.tsx";
import "./App.css";

const RUTAS_PUBLICAS = ["/login", "/register", "/forgot-password", "/reset-password", "/verify"];

function RutaProtegida({ children }: { children: React.ReactNode }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) {
    return <p className="estado-auth">Cargando tu sesión…</p>;
  }

  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: ubicacion.pathname }} />;
  }

  return <>{children}</>;
}

// Ruta que además exige rol admin: si no lo es, redirige a /inicio.
function RutaAdmin({ children }: { children: React.ReactNode }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) {
    return <p className="estado-auth">Cargando tu sesión…</p>;
  }

  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: ubicacion.pathname }} />;
  }

  if (usuario.rol !== "admin") {
    return <Navigate to="/inicio" replace />;
  }

  return <>{children}</>;
}

function App() {
  const ubicacion = useLocation();

  // El email de recuperacion llega como link a la raiz (?reset=token),
  // porque las rutas internas de la SPA no resuelven al abrirse directo.
  const tokenReset = new URLSearchParams(ubicacion.search).get("reset");

  if (tokenReset) {
    return (
      <div className="auth-viewport">
        <ResetPassword />
      </div>
    );
  }

  const esRutaPublica = RUTAS_PUBLICAS.some(
    (ruta) => ubicacion.pathname === ruta || ubicacion.pathname.startsWith(`${ruta}/`),
  );

  // Las rutas públicas (login/registro/reset) se renderizan fuera del layout
  // de la app para que queden centradas en su propio viewport.
  if (esRutaPublica) {
    return (
      <div className="auth-viewport">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify" element={<Verify />} />
        </Routes>
      </div>
    );
  }

  return (
    <div className="contenedor">
      <Layout />
      <div className="cuerpo">
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/inicio" replace />} />

            <Route path="/inicio" element={<RutaProtegida><Inicio /></RutaProtegida>} />
            <Route path="/midinero" element={<RutaProtegida><MiDinero /></RutaProtegida>} />
            <Route path="/transacciones" element={<RutaProtegida><Transacciones /></RutaProtegida>} />
            <Route path="/calendario" element={<RutaProtegida><Calendario /></RutaProtegida>} />
            <Route path="/facturacion" element={<RutaProtegida><Facturacion /></RutaProtegida>} />
            <Route path="/tarjetas" element={<RutaProtegida><Tarjetas /></RutaProtegida>} />
            <Route path="/subscripciones" element={<RutaProtegida><Subscripciones /></RutaProtegida>} />
            <Route path="/miCuenta" element={<RutaProtegida><Account /></RutaProtegida>} />
            <Route path="/admin" element={<RutaAdmin><AdminUsuarios /></RutaAdmin>} />

            <Route path="*" element={<h2>404 - Página no encontrada</h2>} />
          </Routes>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default App;
