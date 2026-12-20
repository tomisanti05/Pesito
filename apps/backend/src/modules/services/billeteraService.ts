import { Decimal } from "decimal.js";
import User from "../models/user.js";
import Billetera from "../models/billetera.js";
import { Op, Transaction } from "sequelize";
import type { PaginationParams } from "../../utils/pagination.js";
import { HttpError } from "../../utils/httpError.js";

// Campos por los que se puede ordenar el listado de billeteras
export const CAMPOS_ORDEN_BILLETERA = [
    "idBilletera",
    "nombre",
    "tipo",
    "saldo",
    "createdAt",
    "updatedAt",
] as const;

// PATRON STRATEGY PARA CALCULOS INGRESO EGRESO
export interface calculoSaldoStrategy {
    calcularSaldo(saldo:string,monto:string):string;
}

export class ingresoStrategy implements calculoSaldoStrategy{
    calcularSaldo(saldo: string, monto: string): string {
        return new Decimal(saldo).plus(new Decimal(monto)).toFixed(2);
    }
}

export class egresoStrategy implements calculoSaldoStrategy{
    calcularSaldo(saldo: string, monto: string): string {
        const actualSaldo = new Decimal(saldo)
        const gastoSaldo = new Decimal(monto)

        if (actualSaldo.lt(gastoSaldo)){
            throw new HttpError(409, "fondos insuficientes");
        }

        return actualSaldo.minus(gastoSaldo).toFixed(2);
    }
}

export function calcularNuevoSaldo(saldo:string,tipo:string,monto:string):string{
    if (!monto || new Decimal(monto).lte(0)){
        throw new HttpError(400, "el monto debe ser positivo");
    }
    const strategies: Record<string, calculoSaldoStrategy> ={ //diccionario de strategias
        ingreso: new ingresoStrategy(),  
        egreso: new egresoStrategy()    

    };
    const strategy = strategies[tipo];
    if (!strategy){
        throw new HttpError(400, "tipo de movimiento invalido (debe ser ingreso o egreso)");
    }
    return strategy.calcularSaldo(saldo,monto)
}

export async function CrearBilletera(data:{idUsuario:number;nombre:string; tipo:string}) {
    if (!data.idUsuario || !data.nombre || !data.tipo){
        throw new HttpError(400, "Faltan datos para la creacion de la billetera, por favor ingrese los datos correctos");
    }
    const usuario = await User.findByPk(data.idUsuario);

    if(!usuario){
        throw new HttpError(404, "el usuario no existe");
    }
    if(!usuario.activo){
        throw new HttpError(400, "el usuario esta inactivo");
    }

    return await Billetera.create({
        idUsuario: data.idUsuario,
        nombre:data.nombre,
        tipo:data.tipo,
        saldo:"0.00"
    });
}

async function buscarBilletera(idBilletera:number, idUsuario?: number) {
    const billetera = idUsuario
        ? await Billetera.findOne({ where: { idBilletera, idUsuario } })
        : await Billetera.findByPk(idBilletera);

    if(!billetera){
        throw new HttpError(404, "la billetera no existe");
    }
    return billetera
}

export async function obtenerBilleteraPorId(idBilletera:number, idUsuario?: number) {
    return await buscarBilletera(idBilletera, idUsuario);
}

export async function listarBilleteras(paginacion: PaginationParams, idUsuario?: number) {
    const condiciones: Record<string, unknown>[] = [];
    if (idUsuario) {
        condiciones.push({ idUsuario });
    }

    const where = paginacion.search
        ? {
            [Op.or]: [
                { nombre: { [Op.iLike]: `%${paginacion.search}%` } },
                { tipo: { [Op.iLike]: `%${paginacion.search}%` } },
            ],
            ...(condiciones.length > 0 ? { [Op.and]: condiciones } : {}),
        }
        : (condiciones.length > 0 ? { [Op.and]: condiciones } : undefined);

    const { rows, count } = await Billetera.findAndCountAll({
        where,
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

export async function eliminarBilletera(idBilletera:number, idUsuario?: number) {
    const billetera = await buscarBilletera(idBilletera, idUsuario);

    // Las transacciones asociadas se eliminan por ON DELETE CASCADE del esquema
    await billetera.destroy();
    return billetera;
}

export async function editarBilletera(idBilletera:number,data:{nombre?:string;tipo?:string;saldo?:any;idUsuario?:any;}, idUsuario?: number) {
    if (data.saldo !== undefined || data.idUsuario !== undefined){
        throw new HttpError(400, "no se permite modificar el saldo o el propietario de la billetera");
    }
    
    const billetera = await buscarBilletera(idBilletera, idUsuario);

    if(data.nombre){
        billetera.nombre = data.nombre.trim();
    } 
    if(data.tipo){
        billetera.tipo = data.tipo.trim();
    } 
    await billetera.save()
    return billetera
}

export async function aplicarMovimiento(idBilletera:number,tipo:string,monto:string,t:Transaction) {
    const billetera = await Billetera.findByPk(idBilletera,{
        transaction:t,
        lock: t.LOCK.UPDATE // bloqueo pesimista para evitar condiciones de carrera en egresos simultaneos
    });
    
    if (!billetera){
        throw new HttpError(404, "la billetera no existe");
    }
    const nuevoSaldo = calcularNuevoSaldo(billetera.saldo,tipo,monto)
    
    billetera.saldo = nuevoSaldo
    await billetera.save({ transaction: t});
    
    return billetera;
}