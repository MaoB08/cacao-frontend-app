import { useEffect } from 'react';
import { AppState } from 'react-native';
import { colaEnvios } from '../services/colaEnvios';
import { useAuthStore } from '../store/useAuthStore';
import { useEnviosStore } from '../store/useEnviosStore';

const sincronizar = () => void colaEnvios.sincronizar().catch(() => {});

/** Envía lo pendiente al entrar, al recuperar señal, al volver a la app y cada minuto si queda algo. */
export function useSincronizacion() {
  const usuarioId = useAuthStore((s) => s.user?.id);
  const conectado = useAuthStore((s) => s.isConnected);
  const hayPendientes = useEnviosStore((s) => s.envios.some((e) => !e.rechazo));

  useEffect(() => {
    if (!usuarioId || !conectado) return;
    sincronizar();
    const sub = AppState.addEventListener('change', (estado) => estado === 'active' && sincronizar());
    return () => sub.remove();
  }, [usuarioId, conectado]);

  // Con señal pero sin servidor NetInfo no avisa de nada: se prueba cada minuto
  useEffect(() => {
    if (!conectado || !hayPendientes) return;
    const reloj = setInterval(sincronizar, 60_000);
    return () => clearInterval(reloj);
  }, [conectado, hayPendientes]);
}
