import { Theme } from '../constants/theme';
import type { EstadoVisita } from '../types/visita';

export interface EstiloEstado {
  bg: string;
  text: string;
  label: string;
}

const { estados } = Theme;

const ESTILOS: Record<EstadoVisita, EstiloEstado> = {
  PROGRAMADA: { bg: estados.info.fondo, text: estados.info.texto, label: 'Programada' },
  EN_CURSO: { bg: estados.aviso.fondo, text: estados.aviso.texto, label: 'En curso' },
  COMPLETADA: { bg: estados.exito.fondo, text: estados.exito.texto, label: 'Completada' },
  CANCELADA: { bg: estados.peligro.fondo, text: estados.peligro.texto, label: 'Cancelada' },
  REPROGRAMADA: { bg: estados.especial.fondo, text: estados.especial.texto, label: 'Reprogramada' },
};

/** Colores y texto de la insignia de estado de una visita técnica. */
export function estiloEstadoVisita(estado: EstadoVisita | string): EstiloEstado {
  return (
    ESTILOS[estado as EstadoVisita] ?? { bg: estados.neutro.fondo, text: estados.neutro.texto, label: String(estado) }
  );
}

/** Insignia de una visita atrasada (programada con fecha vencida). */
export const ESTILO_ATRASADA: EstiloEstado = {
  bg: Theme.colors.errorContainer,
  text: Theme.colors.error,
  label: 'Atrasada',
};
