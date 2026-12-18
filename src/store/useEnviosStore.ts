import { create } from 'zustand';

export type TipoEnvio = 'venta' | 'lote' | 'diagnostico' | 'iniciar_visita' | 'foto_visita' | 'finalizar_visita';

/** Algo registrado en el teléfono que el servidor todavía no ha confirmado. */
export interface Envio {
  /** Identifica el envío ante el servidor: repetirlo con la misma clave no crea un duplicado. */
  clave: string;
  tipo: TipoEnvio;
  /** Los envíos de un mismo grupo van en orden: no se finaliza una visita antes que sus fotos. */
  grupo: string;
  /** Texto para la lista de pendientes. */
  titulo: string;
  datos: any;
  creadoEn: string;
  /** El servidor lo rechazó: no se reintenta solo, la persona decide. */
  rechazo?: string;
}

interface EnviosState {
  envios: Envio[];
  enviando: boolean;
}

/** Lo pendiente de la cuenta actual. Solo lo modifica `colaEnvios`. */
export const useEnviosStore = create<EnviosState>(() => ({ envios: [], enviando: false }));
