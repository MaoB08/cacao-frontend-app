/**
 * Convierte una fecha del backend (LocalDateTime sin zona, en hora local del
 * servidor) en un texto corto: "Hace 5 min", "Hoy, 9:30 a. m.", "Ayer", "Hace 3 días"
 * o la fecha completa si tiene más de una semana.
 */
export function fechaRelativa(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';

  const diffMs = ahora.getTime() - fecha.getTime();
  const minutos = Math.floor(diffMs / 60000);
  if (minutos < 1) return 'Ahora';
  if (minutos < 60) return `Hace ${minutos} min`;

  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const inicioFecha = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const dias = Math.round((inicioHoy.getTime() - inicioFecha.getTime()) / 86400000);

  if (dias <= 0) {
    return `Hoy, ${fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (dias === 1) return 'Ayer';
  if (dias < 7) return `Hace ${dias} días`;
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Lee una fecha del backend en hora local. "2026-12-17" (sin hora) JavaScript lo toma
 * como medianoche UTC, que en Colombia es el día anterior.
 */
export function fechaLocal(iso: string): Date {
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return soloFecha
    ? new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]))
    : new Date(iso);
}

/** Duración legible a partir de minutos: "45 min", "2 h 5 min", "3 d 4 h". */
export function duracionLegible(minutos: number): string {
  const total = Math.max(0, Math.floor(minutos));
  const dias = Math.floor(total / 1440);
  const horas = Math.floor((total % 1440) / 60);
  const min = total % 60;
  if (dias > 0) return horas > 0 ? `${dias} d ${horas} h` : `${dias} d`;
  if (horas > 0) return min > 0 ? `${horas} h ${min} min` : `${horas} h`;
  return `${min} min`;
}
