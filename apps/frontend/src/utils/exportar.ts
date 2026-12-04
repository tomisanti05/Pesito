import { Workbook } from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fechaDeHoy } from './formato';

export type Formato = 'csv' | 'xlsx' | 'pdf';

export interface Columna<T> {
  titulo: string;
  valor: (fila: T) => string | number;
}

type Celda = string | number;

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function celdaCsv(valor: Celda): string {
  if (typeof valor === 'number') return String(valor).replace('.', ',');
  const seguro = /^[=+\-@]/.test(valor) ? `'${valor}` : valor;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

function armarCsv(encabezados: string[], datos: Celda[][]): Blob {
  const lineas = [encabezados, ...datos].map((fila) => fila.map(celdaCsv).join(';'));
  return new Blob(['\uFEFF' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
}

async function armarXlsx(nombre: string, encabezados: string[], datos: Celda[][]): Promise<Blob> {
  const libro = new Workbook();
  const hoja = libro.addWorksheet(nombre.slice(0, 31));
  hoja.columns = encabezados.map((titulo, i) => ({
    header: titulo,
    key: String(i),
    width: Math.min(Math.max(titulo.length, ...datos.map((fila) => String(fila[i]).length)) + 2, 50),
  }));
  hoja.addRows(datos);
  hoja.getRow(1).font = { bold: true };
  const buffer = await libro.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function armarPdf(titulo: string, encabezados: string[], datos: Celda[][]): Blob {
  const documento = new jsPDF({ orientation: encabezados.length > 5 ? 'landscape' : 'portrait' });
  documento.setFontSize(14);
  documento.text(titulo, 14, 16);
  autoTable(documento, {
    head: [encabezados],
    body: datos.map((fila) => fila.map(String)),
    startY: 22,
    styles: { fontSize: 9 },
    headStyles: { fillColor: [21, 101, 192] },
  });
  return documento.output('blob');
}

export async function exportar<T>(
  formato: Formato,
  nombre: string,
  columnas: Columna<T>[],
  filas: T[],
) {
  const encabezados = columnas.map((columna) => columna.titulo);
  const datos = filas.map((fila) => columnas.map((columna) => columna.valor(fila)));
  const archivo = `${nombre}-${fechaDeHoy()}`;

  if (formato === 'csv') {
    descargar(armarCsv(encabezados, datos), `${archivo}.csv`);
  } else if (formato === 'xlsx') {
    descargar(await armarXlsx(nombre, encabezados, datos), `${archivo}.xlsx`);
  } else {
    descargar(armarPdf(nombre, encabezados, datos), `${archivo}.pdf`);
  }
}
