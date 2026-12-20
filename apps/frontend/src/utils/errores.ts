/** Mensaje legible para el usuario a partir de un error desconocido. */
export function mensajeDeError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocurrió un error inesperado.";
}
