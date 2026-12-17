// Títulos profesionales que no deben usarse como inicial del avatar.
const TITULOS = /^(ing|ingeniero|ingeniera|dr|dra|doctor|doctora|lic|licenciado|licenciada|agr|agrón|agrónomo|agrónoma|mvz|msc|phd|sr|sra|srta)\.?$/i;

/**
 * Inicial para el avatar, ignorando títulos: "Ing. Carlos Gómez" → "C".
 * Devuelve `respaldo` si no hay nombre utilizable.
 */
export function inicialDeNombre(nombre: string | null | undefined, respaldo = '?'): string {
  if (!nombre) return respaldo;
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const primera = palabras.find((p) => !TITULOS.test(p)) ?? palabras[0];
  const letra = primera?.match(/\p{L}/u)?.[0];
  return letra ? letra.toLocaleUpperCase('es-CO') : respaldo;
}
