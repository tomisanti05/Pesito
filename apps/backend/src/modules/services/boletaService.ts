import { Op } from "sequelize";
import Boleta from "../models/boleta.js";
import { HttpError } from "../../utils/httpError.js";
import { parsePagination } from "../../utils/pagination.js";

const CAMPOS_ORDEN_BOLETA = [
  "idBoleta",
  "tipoServicio",
  "monto",
  "fechaVencimiento",
  "pagada",
  "fechaPago",
  "createdAt",
  "updatedAt",
] as const;

function errorHttp(mensaje: string, status: number): HttpError {
  return new HttpError(status, mensaje);
}

async function buscarBoleta(id: number, idUsuario?: number) {
  const boleta = idUsuario
    ? await Boleta.findOne({ where: { idBoleta: id, idUsuario } })
    : await Boleta.findByPk(id);
  if (!boleta) throw errorHttp("Boleta no encontrada", 404);
  return boleta;
}

export async function listarBoletas(idUsuario?: number, query?: Record<string, unknown>) {
  const where: Record<string, unknown> = {};
  if (idUsuario) where.idUsuario = idUsuario;

  // Sin page/limit en el query se mantiene el comportamiento anterior
  // (array plano) para no romper consumidores existentes.
  const conPaginado = query?.page !== undefined || query?.limit !== undefined;
  if (!conPaginado) {
    return await Boleta.findAll({
      where: Object.keys(where).length > 0 ? where : undefined,
      order: [["fechaVencimiento", "ASC"]],
    });
  }

  const paginacion = parsePagination(query ?? {}, CAMPOS_ORDEN_BOLETA, "idBoleta");
  const whereFinal = paginacion.search
    ? { ...where, tipoServicio: { [Op.iLike]: `%${paginacion.search}%` } }
    : where;

  const { rows, count } = await Boleta.findAndCountAll({
    where: whereFinal,
    limit: paginacion.limit,
    offset: paginacion.offset,
    order: paginacion.order,
  });

  return {
    data: rows,
    total: count,
    page: paginacion.page,
    limit: paginacion.limit,
  };
}

export async function obtenerBoleta(id: number, idUsuario?: number) {
  return await buscarBoleta(id, idUsuario);
}

export async function crearBoleta(dto: any, idUsuario: number) {
  if (!dto.monto || Number(dto.monto) <= 0) throw errorHttp("Monto invalido", 400);
  if (!dto.fechaVencimiento) throw errorHttp("Fecha de vencimiento requerida", 400);

  return await Boleta.create({
    idUsuario,
    tipoServicio: dto.tipoServicio,
    monto: String(dto.monto),
    fechaVencimiento: dto.fechaVencimiento,
    pagada: dto.pagada || false,
    fechaPago: dto.fechaPago || null,
  });
}

export async function editarBoleta(id: number, dto: any, idUsuario?: number) {
  const boleta = await buscarBoleta(id, idUsuario);
  return await boleta.update(dto);
}

export async function eliminarBoleta(id: number, idUsuario?: number) {
  const boleta = await buscarBoleta(id, idUsuario);
  await boleta.destroy();
  return { mensaje: "Boleta eliminada" };
}
