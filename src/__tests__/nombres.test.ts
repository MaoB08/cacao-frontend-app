import { inicialDeNombre, nombreConTitulo } from '../utils/nombres';

describe('inicialDeNombre', () => {
  it('omite títulos profesionales', () => {
    expect(inicialDeNombre('Ing. Carlos Gómez')).toBe('C');
    expect(inicialDeNombre('Dra. María Pérez')).toBe('M');
    expect(inicialDeNombre('dr ana')).toBe('A');
  });

  it('usa la primera letra del nombre normal', () => {
    expect(inicialDeNombre('juan Pérez')).toBe('J');
    expect(inicialDeNombre('Ángela')).toBe('Á');
  });

  it('devuelve el respaldo si no hay nombre', () => {
    expect(inicialDeNombre('')).toBe('?');
    expect(inicialDeNombre(undefined, 'A')).toBe('A');
    expect(inicialDeNombre('   ', 'A')).toBe('A');
  });
});

describe('nombreConTitulo', () => {
  it('agrega el título si el nombre no lo trae', () => {
    expect(nombreConTitulo('Carlos Gómez')).toBe('Ing. Carlos Gómez');
  });

  it('no repite un título que ya viene en el nombre', () => {
    expect(nombreConTitulo('Ing. Carlos Gómez')).toBe('Ing. Carlos Gómez');
    expect(nombreConTitulo('Dra. María Pérez')).toBe('Dra. María Pérez');
  });
});
