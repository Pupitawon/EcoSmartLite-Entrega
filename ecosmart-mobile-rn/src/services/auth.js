import {
  confirmPasswordReset, createUserWithEmailAndPassword, EmailAuthProvider, reauthenticateWithCredential, signInWithEmailAndPassword, signOut,
  updatePassword, verifyPasswordResetCode,
} from 'firebase/auth';
import { auth } from '../firebase';
import { llamar, llamarPublico } from './api';

const MENSAJES = {
  'auth/email-already-in-use': 'Ese correo ya está registrado. Inicia sesión.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/missing-email': 'Ingresa tu correo.',
  'auth/weak-password': 'La contraseña es muy débil. Usa una más larga o más variada.',
  'auth/password-does-not-meet-requirements': 'La contraseña no cumple los requisitos de seguridad.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
    'auth/expired-action-code': 'El enlace venció. Pide uno nuevo desde "Olvidé mi contraseña".',
  'auth/invalid-action-code': 'El enlace no es válido o ya se usó. Pide uno nuevo desde "Olvidé mi contraseña".',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
};
export const mensajeError = (e) => MENSAJES[e?.code] || e?.message || 'Ocurrió un error inesperado.';

/** Crea la cuenta en Firebase y luego el perfil en la base. Si el perfil falla, deshace la cuenta para poder reintentar. */
export async function registrar({ correo, clave, rut, nombre_completo, recibe_notificaciones = true }) {
  const cred = await createUserWithEmailAndPassword(auth, correo, clave);
  try {
    const { status, datos } = await llamar('/api/usuarios/registro', {
      method: 'POST',
      body: JSON.stringify({ rut, nombre_completo, recibe_notificaciones }),
    });
    if (status === 201 || status === 200) return datos.usuario;
    throw new Error(
      status === 409 ? 'Ese RUT ya está registrado.'
        : status === 422 ? 'RUT inválido.'
        : 'No se pudo guardar tu perfil. Inténtalo de nuevo.'
    );
  } catch (e) {
    await cred.user.delete().catch(() => {}); // evita una cuenta de Firebase sin perfil
    throw e;
  }
}

/**
 * Devuelve el perfil de la base del usuario autenticado (null si no completó su registro).
 * Un administrador desactivado recibe { desactivado: true } para que la app le muestre el aviso.
 */
export async function obtenerPerfil() {
  const { status, datos } = await llamar('/api/usuarios/me');
  if (status === 200) return datos.usuario;
  if (status === 404) return null;
  if (status === 403 && datos?.error === 'admin_desactivado') return { desactivado: true };
  throw new Error('No se pudo cargar tu perfil. Inténtalo de nuevo.');
}

/** El admin con contraseña temporal avisa que ya la cambió (después de cambiarla en Firebase). */
export async function marcarClaveCambiada() {
  const { status } = await llamar('/api/usuarios/me/clave-cambiada', { method: 'POST' });
  if (status === 200) return;
  throw new Error('Tu contraseña se cambió, pero no se pudo avisar al servidor. Inténtalo de nuevo.');
}

/** Guarda si el ciudadano quiere recibir notificaciones. Devuelve el perfil actualizado. */
export async function guardarNotificaciones(recibe) {
  const { status, datos } = await llamar('/api/usuarios/me', {
    method: 'PATCH',
    body: JSON.stringify({ recibe_notificaciones: recibe }),
  });
  if (status === 200) return datos.usuario;
  throw new Error('No se pudo guardar tu preferencia. Inténtalo de nuevo.');
}

/** Inicia sesión y devuelve el perfil (null si la cuenta no completó su registro). */
export async function iniciarSesion(correo, clave) {
  await signInWithEmailAndPassword(auth, correo, clave);
  return obtenerPerfil();
}

/**
 * Pide el correo de restablecimiento de contraseña. El backend valida que correo y RUT sean de la misma cuenta.
 * Por seguridad responde siempre lo mismo, coincidan o no los datos.
 */
export async function recuperarClave(correo, rut) {
  const { status } = await llamarPublico('/api/usuarios/recuperar-clave', {
    method: 'POST',
    body: JSON.stringify({ correo: correo.trim(), rut }),
  });
  if (status === 200) return;
  throw new Error(
    status === 422 ? 'Revisa tu correo y tu RUT (formato 12345678-5).'
      : status === 429 ? 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'
      : 'No se pudo enviar el correo. Inténtalo de nuevo.'
  );
}

/** Envía un reporte ciudadano de anomalía (RF-05). Lo revisa el administrador (Innova Recicla) desde la app. */
export async function enviarReporte({ id_contenedor, tipo_anomalia, descripcion }) {
  const { status, datos } = await llamar('/api/reportes', {
    method: 'POST',
    body: JSON.stringify({ id_contenedor, tipo_anomalia, descripcion }),
  });
  if (status === 201) return datos.reporte;
  throw new Error(
    datos.error === 'contenedor_no_existe' ? 'Este contenedor ya no existe.'
      : datos.error === 'perfil_no_encontrado' ? 'Completa tu registro antes de reportar.'
      : status === 422 ? 'El comentario es obligatorio (máx. 500 caracteres).'
      : 'No se pudo enviar el reporte. Inténtalo de nuevo.'
  );
}

export const cerrarSesion = () => (auth ? signOut(auth) : Promise.resolve());

/**
 * Cambia la contraseña del usuario autenticado. Firebase exige una sesión reciente, así que primero se
 * confirma la contraseña actual (reautenticación) y luego se guarda la nueva.
 */
export async function cambiarClave(claveActual, claveNueva) {
  const usuario = auth?.currentUser;
  if (!usuario?.email) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
  try {
    await reauthenticateWithCredential(usuario, EmailAuthProvider.credential(usuario.email, claveActual));
  } catch (e) {
    if (e?.code === 'auth/invalid-credential' || e?.code === 'auth/wrong-password') {
      throw new Error('La contraseña actual no es correcta.');
    }
    throw new Error(mensajeError(e));
  }
  try {
    await updatePassword(usuario, claveNueva);
  } catch (e) {
    throw new Error(mensajeError(e));
  }
}

/** Revisa el código del enlace del correo y devuelve el correo de la cuenta. Falla si venció o ya se usó. */
export const verificarCodigoClave = (codigo) => verifyPasswordResetCode(auth, codigo);

/** Cambia la contraseña con el código del enlace. El código se gasta: no sirve una segunda vez. */
export const cambiarClaveConCodigo = (codigo, clave) => confirmPasswordReset(auth, codigo, clave);