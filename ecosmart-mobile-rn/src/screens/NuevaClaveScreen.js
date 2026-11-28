import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Lock } from 'lucide-react-native';
import Campo from '../components/Campo';
import RequisitosClave from '../components/RequisitosClave';
import { cambiarClaveConCodigo, mensajeError, verificarCodigoClave } from '../services/auth';
import { claveValida } from '../utils/clave';
import { temaDe } from '../tema';

// A esta pantalla llega el enlace del correo de "Recuperar contraseña" (solo web). Al terminar vuelve al login.
export default function NuevaClaveScreen({ darkMode, codigo, onListo }) {
  const t = temaDe(darkMode);
  const [fase, setFase] = useState('verificando'); // verificando | formulario | listo | invalido
  const [correo, setCorreo] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Primero se revisa que el enlace sirva (no vencido ni usado) y de paso se obtiene el correo de la cuenta.
  useEffect(() => {
    let vivo = true;
    verificarCodigoClave(codigo)
      .then((c) => { if (vivo) { setCorreo(c); setFase('formulario'); } })
      .catch((err) => { if (vivo) { setError(mensajeError(err)); setFase('invalido'); } });
    return () => { vivo = false; };
  }, [codigo]);

  // Con la contraseña ya cambiada, vuelve solo al inicio de sesión.
  useEffect(() => {
    if (fase !== 'listo') return undefined;
    const espera = setTimeout(onListo, 2500);
    return () => clearTimeout(espera);
  }, [fase]);

  async function guardar() {
    if (!claveValida(nueva)) return setError('La contraseña nueva no cumple todos los requisitos.');
    if (nueva !== repetir) return setError('Las contraseñas no coinciden.');
    setError('');
    setGuardando(true);
    try {
      await cambiarClaveConCodigo(codigo, nueva);
      setFase('listo');
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled" style={{ backgroundColor: t.fondoApp }}>
      <View style={[e.tarjeta, { backgroundColor: t.superficie, borderColor: t.borde }]}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: t.texto, marginBottom: 6 }}>Nueva contraseña</Text>

        {fase === 'verificando' && <ActivityIndicator style={{ marginVertical: 24 }} color="#10b981" />}

        {fase === 'invalido' && (
          <>
            <Text style={{ color: t.error, fontSize: 13, fontWeight: '500', marginTop: 8, lineHeight: 19 }}>{error}</Text>
            <Pressable onPress={onListo} style={[e.boton, { marginTop: 20 }]}>
              <Text style={e.botonTxt}>Volver a iniciar sesión</Text>
            </Pressable>
          </>
        )}

        {fase === 'formulario' && (
          <>
            <Text style={{ fontSize: 12, color: t.textoSuave, marginBottom: 16, lineHeight: 18 }}>
              Crea una contraseña nueva para {correo}.
            </Text>
            <Campo darkMode={darkMode} Icono={Lock} etiqueta="Contraseña nueva" value={nueva} onChangeText={setNueva} secureTextEntry placeholder="Mínimo 8 caracteres" />
            <RequisitosClave clave={nueva} darkMode={darkMode} />
            <Campo darkMode={darkMode} Icono={Lock} etiqueta="Repite la contraseña nueva" value={repetir} onChangeText={setRepetir} secureTextEntry onSubmitEditing={guardar} returnKeyType="done" placeholder="••••••••" />
            {!!error && <Text style={{ color: t.error, fontSize: 12, fontWeight: '500', marginBottom: 8 }}>{error}</Text>}
            <Pressable onPress={guardar} disabled={guardando} style={[e.boton, { opacity: guardando ? 0.6 : 1 }]}>
              {guardando ? <ActivityIndicator color="#fff" /> : <Text style={e.botonTxt}>Cambiar contraseña</Text>}
            </Pressable>
          </>
        )}

        {fase === 'listo' && (
          <View style={{ alignItems: 'center', marginTop: 12 }}>
            <CheckCircle2 size={48} color="#10b981" />
            <Text style={{ color: '#10b981', fontSize: 14, fontWeight: '700', marginTop: 10, textAlign: 'center' }}>
              Tu contraseña se cambió. Te llevamos al inicio de sesión.
            </Text>
            <Pressable onPress={onListo} style={[e.boton, { marginTop: 20, alignSelf: 'stretch' }]}>
              <Text style={e.botonTxt}>Iniciar sesión</Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const e = StyleSheet.create({
  contenido: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  tarjeta: { borderWidth: 1, borderRadius: 24, padding: 24 },
  boton: { borderRadius: 12, paddingVertical: 13, alignItems: 'center', backgroundColor: '#059669' },
  botonTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
});