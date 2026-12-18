import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from './api';
import { useAuthStore } from '../store/useAuthStore';
import { Envio, TipoEnvio, useEnviosStore } from '../store/useEnviosStore';

/**
 * Cola de lo registrado en el campo. Todo se guarda primero en el teléfono y después se envía:
 * si no hay señal, o la app se cierra a mitad del envío, sigue pendiente y sale más tarde.
 */

const claveDisco = (usuarioId: string) => `@cultivia_envios_${usuarioId}`;
const usuarioActual = () => useAuthStore.getState().user?.id;

const nuevaClave = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

// ---------- Fotos ----------

// La cámara deja la foto en una carpeta temporal que el sistema puede vaciar: se copia a la de
// documentos. Se guarda solo el nombre porque en iOS la ruta cambia al actualizar la app.
const carpetaFotos = () => `${FileSystem.documentDirectory}envios/`;
export const rutaFoto = (archivo: string) => (archivo.includes('/') ? archivo : carpetaFotos() + archivo);

const conservarFoto = async (uri: string, clave: string): Promise<string> => {
  if (Platform.OS === 'web') return uri;
  const ext = /\.(jpe?g|png|webp)$/i.exec(uri.split('?')[0])?.[1].toLowerCase() ?? 'jpg';
  await FileSystem.makeDirectoryAsync(carpetaFotos(), { intermediates: true });
  await FileSystem.copyAsync({ from: uri, to: `${carpetaFotos()}${clave}.${ext}` });
  return `${clave}.${ext}`;
};

const borrarFoto = async (envio: Envio) => {
  if (envio.tipo !== 'foto_visita' || envio.datos.archivo.includes('/')) return;
  await FileSystem.deleteAsync(rutaFoto(envio.datos.archivo), { idempotent: true }).catch(() => {});
};

const enviarFoto = async ({ clave, datos }: Envio) => {
  const uri = rutaFoto(datos.archivo);
  const nombre = uri.split('/').pop() || 'evidencia.jpg';
  const ext = /\.(\w+)$/.exec(nombre)?.[1].toLowerCase();
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  const form = new FormData();

  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(uri)).blob(), nombre);
  } else {
    // Sin esto, un archivo perdido parece una falla de red y se reintentaría para siempre
    if (!(await FileSystem.getInfoAsync(uri)).exists) {
      throw { error: 'foto_perdida', mensaje: 'La foto ya no está en el teléfono.' };
    }
    form.append('file', { uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri, name: nombre, type } as any);
  }
  if (datos.loteId) form.append('loteId', datos.loteId);
  if (datos.notas) form.append('notas', datos.notas);
  form.append('claveCliente', clave);

  return api.post(`/visitas/${datos.visitaId}/imagenes`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000, // con mala señal una foto tarda más que una consulta
  });
};

const ENVIAR: Record<TipoEnvio, (e: Envio) => Promise<{ data: any }>> = {
  venta: (e) => api.post('/ventas', { ...e.datos, claveCliente: e.clave, registradaEn: e.creadoEn }),
  lote: (e) => api.post('/lotes', { ...e.datos, claveCliente: e.clave }),
  diagnostico: (e) => api.post('/diagnosticos', { ...e.datos, claveCliente: e.clave }),
  iniciar_visita: (e) => api.post(`/visitas/${e.datos.visitaId}/iniciar`, { iniciadaEn: e.creadoEn }),
  foto_visita: enviarFoto,
  finalizar_visita: ({ clave, creadoEn, datos: { visitaId, ...informe } }) =>
    api.post(`/visitas/${visitaId}/finalizar`, { ...informe, claveCliente: clave, finalizadaEn: creadoEn }),
};

// ---------- Estado y disco ----------

/** Devuelve false si la cuenta ya es otra y no se tocó nada. */
const cambiar = async (usuarioId: string, cambio: (envios: Envio[]) => Envio[]): Promise<boolean> => {
  if (usuarioActual() !== usuarioId) return false;
  const envios = cambio(useEnviosStore.getState().envios);
  // Primero la memoria: así dos cambios seguidos no se pisan mientras se escribe el disco
  useEnviosStore.setState({ envios });
  await AsyncStorage.setItem(claveDisco(usuarioId), JSON.stringify(envios));
  return true;
};

const quitar = async (usuarioId: string, envio: Envio) => {
  const quitado = await cambiar(usuarioId, (l) => l.filter((e) => e.clave !== envio.clave));
  if (quitado) await borrarFoto(envio);
};

let carga: { usuarioId?: string; lista: Promise<void> } = { lista: Promise.resolve() };

/** Trae del disco lo pendiente de la cuenta actual (una vez por cuenta). */
const cargar = (): Promise<void> => {
  const usuarioId = usuarioActual();
  if (carga.usuarioId !== usuarioId) {
    useEnviosStore.setState({ envios: [] });
    carga = {
      usuarioId,
      lista: (async () => {
        if (!usuarioId) return;
        try {
          const texto = await AsyncStorage.getItem(claveDisco(usuarioId));
          if (texto && usuarioActual() === usuarioId) useEnviosStore.setState({ envios: JSON.parse(texto) });
        } catch (e) {
          carga = { lista: Promise.resolve() }; // que se vuelva a leer: escribir encima perdería lo pendiente
          throw e;
        }
      })(),
    };
  }
  return carga.lista;
};

// ---------- Envío ----------

// Un solo envío a la vez: sin esto, la sincronización y un botón podrían mandar lo mismo en paralelo
let turno: Promise<unknown> = Promise.resolve();
const enTurno = <T>(tarea: () => Promise<T>): Promise<T> => {
  const r = turno.then(tarea);
  turno = r.catch(() => {});
  return r;
};

type Resultado =
  | { tipo: 'ok'; data: any }
  | { tipo: 'sin_red' }
  | { tipo: 'ocupado' }
  | { tipo: 'rechazado'; error: any };

const intentar = async (envio: Envio): Promise<Resultado> => {
  try {
    return { tipo: 'ok', data: (await ENVIAR[envio.tipo](envio)).data };
  } catch (error: any) {
    if (error?.error === 'offline' || error?.error === 'sin_servidor') return { tipo: 'sin_red' };
    const estado = error?.httpStatus;
    // Saturado, caído o dos cambios a la vez: pasajero, se repite más tarde
    if (estado >= 500 || [401, 408, 409, 429].includes(estado)) return { tipo: 'ocupado' };
    return { tipo: 'rechazado', error };
  }
};

export const textoDeError = (error: any): string =>
  error?.mensaje || error?.error || error?.message || 'El servidor no aceptó el registro.';

/**
 * Registra algo y trata de enviarlo ya.
 * - `enviado: true`: el servidor lo confirmó.
 * - `enviado: false`: quedó guardado en el teléfono y saldrá solo.
 * - Lanza un error si el servidor lo rechaza (dato inválido) o si no se pudo guardar.
 */
export const enviar = async <T>(
  tipo: TipoEnvio,
  datos: any,
  titulo: string,
  grupo?: string,
): Promise<{ enviado: true; data: T } | { enviado: false; clave: string }> => {
  await cargar();
  const usuarioId = usuarioActual();
  const clave = nuevaClave();
  const envio: Envio = { clave, tipo, datos, titulo, grupo: grupo ?? clave, creadoEn: new Date().toISOString() };

  let guardado = !!usuarioId;
  if (usuarioId) {
    try {
      if (tipo === 'foto_visita') {
        envio.datos = { ...datos, archivo: await conservarFoto(datos.archivo, clave) };
      }
      await cambiar(usuarioId, (l) => [...l, envio]);
    } catch {
      // Teléfono sin espacio: se intenta enviar igual, pero no se promete que quede pendiente
      guardado = false;
      await quitar(usuarioId, envio).catch(() => {});
      envio.datos = datos;
    }
  }

  return enTurno(async () => {
    // Cambió la cuenta mientras esperaba turno: no enviarlo a nombre de otra persona
    if (usuarioActual() !== usuarioId) return { enviado: false, clave };

    const anteriores = guardado
      ? useEnviosStore.getState().envios.filter((e) => e.grupo === envio.grupo && e.clave !== clave)
      : [];
    for (const previo of anteriores) {
      if (previo.rechazo || !(await procesar(usuarioId!, previo))) return { enviado: false, clave };
    }

    const r = await intentar(envio);
    if (r.tipo === 'ok') {
      if (guardado) await quitar(usuarioId!, envio);
      return { enviado: true, data: r.data as T };
    }
    if (r.tipo === 'rechazado') {
      if (guardado) await quitar(usuarioId!, envio);
      throw r.error;
    }
    if (!guardado) throw { error: 'sin_servidor', mensaje: 'No se pudo enviar ni guardar en el teléfono.' };
    return { enviado: false, clave };
  });
};

/** Envía uno que ya estaba en la cola. Devuelve si el servidor lo confirmó. */
const procesar = async (usuarioId: string, envio: Envio): Promise<boolean> => {
  const r = await intentar(envio);
  if (r.tipo === 'ok') {
    await quitar(usuarioId, envio);
    return true;
  }
  if (r.tipo === 'rechazado') {
    const rechazo = textoDeError(r.error);
    await cambiar(usuarioId, (l) => l.map((e) => (e.clave === envio.clave ? { ...e, rechazo } : e)));
  }
  return false;
};

export const colaEnvios = {
  cargar,

  /** Envía lo pendiente. Se llama al recuperar señal, al volver a la app y cada minuto si queda algo. */
  sincronizar: async (): Promise<void> => {
    await cargar();
    const usuarioId = usuarioActual();
    if (!usuarioId || !useEnviosStore.getState().envios.some((e) => !e.rechazo)) return;

    await enTurno(async () => {
      useEnviosStore.setState({ enviando: true });
      try {
        const detenidos = new Set<string>();
        for (const envio of [...useEnviosStore.getState().envios]) {
          if (usuarioActual() !== usuarioId || !useAuthStore.getState().isConnected) return;
          if (envio.rechazo) detenidos.add(envio.grupo);
          if (detenidos.has(envio.grupo)) continue;
          const actual = useEnviosStore.getState().envios.find((e) => e.clave === envio.clave);
          if (!actual) continue; // descartado mientras tanto
          if (!(await procesar(usuarioId, actual))) detenidos.add(envio.grupo);
        }
      } finally {
        useEnviosStore.setState({ enviando: false });
      }
    });
  },

  /** La persona pide intentar de nuevo algo que el servidor rechazó. */
  reintentar: async (clave: string): Promise<void> => {
    const usuarioId = usuarioActual();
    if (!usuarioId) return;
    await cambiar(usuarioId, (l) => l.map((e) => (e.clave === clave ? { ...e, rechazo: undefined } : e)));
    await colaEnvios.sincronizar();
  },

  /** La persona decide no enviarlo. */
  descartar: async (clave: string): Promise<void> => {
    const usuarioId = usuarioActual();
    const envio = useEnviosStore.getState().envios.find((e) => e.clave === clave);
    if (usuarioId && envio) await quitar(usuarioId, envio);
  },
};

// Al cambiar de cuenta se cambia de cola; la de la otra cuenta espera en el disco a que vuelva
useAuthStore.subscribe((actual, anterior) => {
  if (actual.user?.id !== anterior.user?.id) cargar().catch(() => {});
});
