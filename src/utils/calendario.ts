/**
 * Utilidades puras para los selectores de fecha y hora (sin dependencias nativas).
 * Las fechas viajan como texto local "AAAA-MM-DD" y las horas como "HH:mm",
 * el mismo formato que espera el backend al combinarlas en "AAAA-MM-DDTHH:mm:00".
 */

export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const DIAS_SEMANA_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dos = (n: number) => String(n).padStart(2, '0');

/** Date local → "AAAA-MM-DD" (sin pasar por UTC, que cambiaría el día por la noche). */
export const aFechaStr = (d: Date): string =>
  `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** "AAAA-MM-DD" → Date local a medianoche, o null si el texto no es una fecha real. */
export const deFechaStr = (s: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return aFechaStr(d) === s ? d : null;
};

/** "2026-12-18" → "viernes, 18 de diciembre de 2026". */
export const formatearFechaLarga = (s: string): string => {
  const d = deFechaStr(s);
  if (!d) return '';
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
};

/** "14:30" → "2:30 p. m." (formato que usa el resto de la app). */
export const formatearHora = (h: string): string => {
  const m = /^(\d{2}):(\d{2})$/.exec(h);
  if (!m) return '';
  const hh = Number(m[1]);
  const sufijo = hh < 12 ? 'a. m.' : 'p. m.';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${m[2]} ${sufijo}`;
};

/**
 * Celdas de un mes para una cuadrícula que empieza en lunes.
 * Devuelve null en los huecos antes del día 1 y "AAAA-MM-DD" en cada día.
 */
export const celdasDelMes = (anio: number, mes: number): (string | null)[] => {
  const primero = new Date(anio, mes, 1);
  const huecos = (primero.getDay() + 6) % 7; // lunes = 0
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();
  const celdas: (string | null)[] = Array(huecos).fill(null);
  for (let dia = 1; dia <= diasEnMes; dia++) {
    celdas.push(`${anio}-${dos(mes + 1)}-${dos(dia)}`);
  }
  return celdas;
};

/** Horas en pasos de `paso` minutos entre `desde` y `hasta` (incluidas), como "HH:mm". */
export const franjasHorarias = (desde = 6, hasta = 18, paso = 30): string[] => {
  const out: string[] = [];
  for (let min = desde * 60; min <= hasta * 60; min += paso) {
    out.push(`${dos(Math.floor(min / 60))}:${dos(min % 60)}`);
  }
  return out;
};
