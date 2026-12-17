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
