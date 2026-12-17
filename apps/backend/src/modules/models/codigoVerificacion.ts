import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from "sequelize";
import sequelize from "../../config/database.js";

export class CodigoVerificacion extends Model<
  InferAttributes<CodigoVerificacion>,
  InferCreationAttributes<CodigoVerificacion>
> {
  declare id: CreationOptional<number>;
  declare idUsuario: number;
  declare codigoHash: string;
  declare expiresAt: Date;
  declare usedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
}

CodigoVerificacion.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    idUsuario: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "idUsuario",
    },
    codigoHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
      field: "codigoHash",
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "expiresAt",
    },
    usedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "usedAt",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "created_at",
    },
  },
  {
    sequelize,
    tableName: "CodigoVerificacion",
    timestamps: true,
    updatedAt: false,
  },
);

export default CodigoVerificacion;
