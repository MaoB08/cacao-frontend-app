import { Theme } from '../constants/theme';

/**
 * Colores según la severidad. El backend envía textos como
 * "Alta — esporulación blanca visible", así que solo cuenta la primera palabra.
 */
export const estiloSeveridad = (severidad?: string | null): { fondo: string; texto: string } => {
  switch ((severidad ?? '').trim().split(/\s+/)[0].toLowerCase()) {
    case 'alta':
      return { fondo: Theme.colors.errorContainer, texto: Theme.colors.error };
    case 'media':
      return Theme.estados.severidadMedia;
    case 'baja':
      return Theme.estados.severidadBaja;
    case 'nula':
    case 'saludable':
      return Theme.estados.saludable;
    default:
      return Theme.estados.neutro;
  }
};
