import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from "sequelize";
import sequelize from "../../config/database.js";

export type RolUsuario = "usuario" | "admin";

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare email: string;
  declare telefono: CreationOptional<string | null>;
  declare passwordHash: CreationOptional<string | null>;
  declare verificado: CreationOptional<boolean>;
  declare rol: CreationOptional<RolUsuario>;
  declare activo: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

User.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    telefono: { type: DataTypes.STRING(30), allowNull: true },
    passwordHash: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "password_hash",
    },
    verificado: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "verificado",
    },
    rol: {
      type: DataTypes.ENUM("usuario", "admin"),
      allowNull: false,
      defaultValue: "usuario",
    },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    createdAt: { type: DataTypes.DATE, allowNull: false },
    updatedAt: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "Usuarios",
    timestamps: true,
    defaultScope: {
      attributes: { exclude: ["passwordHash"] },
    },
  },
);

export default User;