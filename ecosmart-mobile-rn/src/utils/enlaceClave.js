// Enlace del correo de "Recuperar contraseña" (solo web). Firebase manda a la página con
// ?mode=resetPassword&oobCode=XXXX; con el código se pide la contraseña nueva.

/** Lee la parte "?..." de la dirección. Devuelve { codigo } si es un enlace de restablecer contraseña, si no null. */
export function leerEnlaceClave(busqueda = '') {
  const p = new URLSearchParams(busqueda);
  const codigo = p.get('oobCode');
  if (p.get('mode') !== 'resetPassword' || !codigo) return null;
  return { codigo };
}

/** El enlace con el que se abrió la página (null en el teléfono o si la página se abrió normal). */
export const enlaceClaveActual = () => (typeof window !== 'undefined' && window.location ? leerEnlaceClave(window.location.search) : null);

/** Quita el código de la dirección para que un refresco no vuelva a mostrar la pantalla. */
export function limpiarEnlaceClave() {
  if (typeof window !== 'undefined' && window.history?.replaceState) window.history.replaceState({}, '', window.location.pathname);
}