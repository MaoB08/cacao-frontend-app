import { estiloEstadoVisita } from '../utils/estadoVisita';
import { Theme } from '../constants/theme';

describe('estiloEstadoVisita', () => {
  it('da el mismo texto y colores a cada estado en todas las pantallas', () => {
    expect(estiloEstadoVisita('EN_CURSO')).toEqual({
      bg: Theme.estados.aviso.fondo,
      text: Theme.estados.aviso.texto,
      label: 'En curso',
    });
    expect(estiloEstadoVisita('COMPLETADA').label).toBe('Completada');
    expect(estiloEstadoVisita('REPROGRAMADA').label).toBe('Reprogramada');
  });

  it('usa un estilo neutro para un estado desconocido', () => {
    expect(estiloEstadoVisita('OTRO')).toEqual({
      bg: Theme.estados.neutro.fondo,
      text: Theme.estados.neutro.texto,
      label: 'OTRO',
    });
  });
});
