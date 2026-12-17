export type TipoNotificacion =
  | 'VISITA_PROGRAMADA'
  | 'VISITA_REPROGRAMADA'
  | 'VISITA_CANCELADA'
  | 'VISITA_COMPLETADA'
  | 'DIAGNOSTICO_ALERTA';

export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  referenciaId?: string | null;
  leida: boolean;
  /** LocalDateTime del backend, sin zona: "2026-12-16T10:00:00" */
  createdAt: string;
}
