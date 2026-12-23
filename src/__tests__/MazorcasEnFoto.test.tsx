import React from 'react';
import { render } from '@testing-library/react-native';
import { ListaMazorcas, RecuadrosMazorcas, colorMazorca, zonaDeLaFoto } from '../components/MazorcasEnFoto';
import { MazorcaResultado } from '../types/diagnostico';

const mazorca = (over: Partial<MazorcaResultado> = {}): MazorcaResultado => ({
  x: 0.25,
  y: 0.5,
  ancho: 0.5,
  alto: 0.25,
  codigoClase: 'monilia_m2',
  nombre: 'Monilia, etapa intermedia',
  probabilidad: 0.734,
  concluyente: true,
  ...over,
});

describe('zonaDeLaFoto', () => {
  it('foto vertical en un contenedor ancho: franjas a los lados', () => {
    expect(zonaDeLaFoto({ ancho: 400, alto: 400 }, { ancho: 3000, alto: 4000 })).toEqual({ x: 50, y: 0, ancho: 300, alto: 400 });
  });

  it('foto horizontal: franjas arriba y abajo', () => {
    expect(zonaDeLaFoto({ ancho: 400, alto: 400 }, { ancho: 800, alto: 400 })).toEqual({ x: 0, y: 100, ancho: 400, alto: 200 });
  });

  it('sin tamaños válidos no dibuja nada', () => {
    expect(zonaDeLaFoto({ ancho: 0, alto: 400 }, { ancho: 10, alto: 10 })).toBeNull();
  });
});

describe('RecuadrosMazorcas', () => {
  it('ubica el recuadro sobre la parte de la foto, no sobre las franjas vacías', async () => {
    const { getByTestId } = await render(
      <RecuadrosMazorcas mazorcas={[mazorca()]} contenedor={{ ancho: 400, alto: 400 }} foto={{ ancho: 3000, alto: 4000 }} />,
    );
    const estilo = Object.assign({}, ...[getByTestId('recuadro-1', { includeHiddenElements: true }).props.style].flat());
    expect(estilo).toMatchObject({ left: 50 + 0.25 * 300, top: 200, width: 150, height: 100 });
  });
});

describe('ListaMazorcas', () => {
  it('lee cada mazorca con su número, resultado y si no es concluyente', async () => {
    const { getByLabelText } = await render(
      <ListaMazorcas
        mazorcas={[mazorca(), mazorca({ codigoClase: 'healthy', nombre: 'Sana', probabilidad: 0.4, concluyente: false })]}
        escalaTexto={1}
        colorTexto="#000"
        colorSecundario="#333"
      />,
    );
    expect(getByLabelText('Mazorca 1: Monilia, etapa intermedia, 73 %')).toBeTruthy();
    expect(getByLabelText('Mazorca 2: Sana, 40 %, no concluyente')).toBeTruthy();
  });

  it('las no concluyentes van en gris', () => {
    expect(colorMazorca({ codigoClase: 'monilia_m3', concluyente: false })).toBe('#6b7280');
    expect(colorMazorca({ codigoClase: 'monilia_m3', concluyente: true })).toBe('#ba1a1a');
  });
});
