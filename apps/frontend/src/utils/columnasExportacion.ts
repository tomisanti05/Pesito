import { apiGet } from '../services/api';
import type { Boleta } from '../types/boleta';
import type {
  Billetera,
  ListaPaginada,
  Suscripcion,
  Tarjeta,
  Transaccion,
} from '../types/finanzas';
import type { Columna } from './exportar';

const siNo = (valor: boolean) => (valor ? 'Si' : 'No');

export const columnasBilleteras: Columna<Billetera>[] = [
  { titulo: 'Nombre', valor: (b) => b.nombre },
  { titulo: 'Tipo', valor: (b) => b.tipo },
  { titulo: 'Saldo', valor: (b) => Number(b.saldo) },
];

export const columnasTarjetas: Columna<Tarjeta>[] = [
  { titulo: 'Tipo', valor: (t) => t.tipo },
  { titulo: 'Ultimos 4', valor: (t) => t.ultimosCuatro },
  { titulo: 'Titular', valor: (t) => t.titular },
  { titulo: 'Vencimiento', valor: (t) => t.vencimiento },
];

export const columnasSuscripciones: Columna<Suscripcion>[] = [
  { titulo: 'Proveedor', valor: (s) => s.proveedor },
  { titulo: 'Plan', valor: (s) => s.plan },
  { titulo: 'Monto', valor: (s) => Number(s.monto) },
  { titulo: 'Dia de cobro', valor: (s) => s.diaCobro },
  { titulo: 'Activa', valor: (s) => siNo(s.activa) },
];

export const columnasBoletas: Columna<Boleta>[] = [
  { titulo: 'Servicio', valor: (b) => b.tipoServicio },
  { titulo: 'Monto', valor: (b) => Number(b.monto) },
  { titulo: 'Vencimiento', valor: (b) => b.fechaVencimiento },
  { titulo: 'Pagada', valor: (b) => siNo(b.pagada) },
  { titulo: 'Fecha de pago', valor: (b) => b.fechaPago ?? '' },
];

export function columnasTransacciones(cuentas: Map<number, string>): Columna<Transaccion>[] {
  return [
    { titulo: 'Fecha', valor: (t) => t.fecha },
    { titulo: 'Cuenta', valor: (t) => cuentas.get(t.idBilletera) ?? '' },
    { titulo: 'Tipo', valor: (t) => t.tipo },
    { titulo: 'Categoria', valor: (t) => t.categoria },
    { titulo: 'Descripcion', valor: (t) => t.descripcion ?? '' },
    { titulo: 'Monto', valor: (t) => Number(t.monto) },
  ];
}

export async function todasLasSuscripciones(busqueda: string): Promise<Suscripcion[]> {
  const filtro = busqueda ? `&search=${encodeURIComponent(busqueda)}` : '';
  const lista = await apiGet<ListaPaginada<Suscripcion>>(`/suscripciones?limit=100${filtro}`);
  return lista.data;
}
