import { create } from 'zustand';

interface ConexionState {
  /** Cuándo se guardó el dato más antiguo que se está mostrando, o null si todo viene del servidor. */
  copiaDe: string | null;
}

/** Avisa de que lo que se ve sale de la copia del teléfono y no del servidor. */
export const useConexionStore = create<ConexionState>(() => ({ copiaDe: null }));
