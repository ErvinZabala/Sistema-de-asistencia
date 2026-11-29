/**
 * Traduce cualquier error a un mensaje para el usuario.
 * Los errores de dominio ya traen mensajes legibles; los inesperados se
 * registran en consola y se muestran con un texto genérico.
 */
export function mensajeDeError(error) {
  const conocidos = ['ErrorValidacion', 'ErrorReglaNegocio', 'ErrorNoEncontrado', 'ErrorDominio', 'ErrorPersistencia'];
  if (conocidos.includes(error?.name)) return error.message;
  console.error(error);
  return 'Ocurrió un error inesperado. Intenta nuevamente.';
}
