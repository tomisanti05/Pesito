import { useState } from 'react';
import type { Columna, Formato } from '../utils/exportar';
import estilos from './botonesExportar.module.css';

interface Props<T> {
  nombre: string;
  columnas: Columna<T>[];
  filas?: T[];
  obtenerFilas?: () => Promise<T[]>;
}

function BotonesExportar<T>({ nombre, columnas, filas, obtenerFilas }: Props<T>) {
  const [exportando, setExportando] = useState<Formato | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function exportarComo(formato: Formato) {
    setExportando(formato);
    setError(null);
    try {
      const datos = obtenerFilas ? await obtenerFilas() : (filas ?? []);
      if (datos.length === 0) {
        setError('No hay datos para exportar');
        return;
      }
      const { exportar } = await import('../utils/exportar');
      await exportar(formato, nombre, columnas, datos);
    } catch {
      setError('No se pudo exportar');
    } finally {
      setExportando(null);
    }
  }

  const deshabilitado =
    (filas !== undefined && filas.length === 0) || exportando !== null;

  return (
    <div className={estilos.contenedor}>
      <button
        type="button"
        className={estilos.boton}
        disabled={deshabilitado}
        onClick={() => void exportarComo('xlsx')}
      >
        {exportando === 'xlsx' ? 'Exportando...' : 'Exportar XLSX'}
      </button>
      <button
        type="button"
        className={estilos.boton}
        disabled={deshabilitado}
        onClick={() => void exportarComo('pdf')}
      >
        {exportando === 'pdf' ? 'Exportando...' : 'Exportar PDF'}
      </button>
      {error && (
        <span className={estilos.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export default BotonesExportar;
