import { api } from './api';
import { enviar, rutaFoto } from './colaEnvios';
import { Envio, useEnviosStore } from '../store/useEnviosStore';
import { safeStorage } from '../utils/safeStorage';
import {
  VisitaResumen,
  VisitaDetalle,
  VisitaImagen,
  AnalisisImagenResult,
  BorradorVisita,
  CrearVisitaRequest,
  ReprogramarVisitaRequest,
  CancelarVisitaRequest,
  FinalizarVisitaRequest,
  PageResponse,
} from '../types/visita';

export interface ListarVisitasParams {
  estado?: string; // uno o varios, separados por coma
  busqueda?: string;
  fincaId?: string;
  desde?: string; // ISO date string YYYY-MM-DDTHH:mm:ss
  hasta?: string;
  page?: number;
  size?: number;
}

// ---------- Lo hecho sin señal, encima de lo último que se sabe del servidor ----------

const grupoVisita = (id: string) => `visita:${id}`;
const pendientesDe = (id: string) =>
  useEnviosStore.getState().envios.filter((e) => e.grupo === grupoVisita(id));

const fotoPendiente = (e: Envio): VisitaImagen => ({
  id: e.clave,
  imagenUrl: rutaFoto(e.datos.archivo),
  notas: e.datos.notas,
  loteId: e.datos.loteId,
  createdAt: e.creadoEn,
  pendienteEnvio: true,
});

const fotosConPendientes = (id: string, imagenes: VisitaImagen[]): VisitaImagen[] => [
  ...pendientesDe(id).filter((e) => e.tipo === 'foto_visita').map(fotoPendiente).reverse(),
  ...imagenes,
];

const conPendientes = <T extends VisitaResumen>(visita: T): T => {
  const pendientes = pendientesDe(visita.id);
  if (!pendientes.length) return visita;
  const r: any = { ...visita, pendienteEnvio: true };
  for (const e of pendientes) {
    if (e.tipo === 'iniciar_visita') Object.assign(r, { estado: 'EN_CURSO', fechaInicioReal: e.creadoEn });
    if (e.tipo === 'finalizar_visita') Object.assign(r, e.datos, { estado: 'COMPLETADA', fechaFinReal: e.creadoEn });
  }
  if (r.imagenes) r.imagenes = fotosConPendientes(visita.id, r.imagenes);
  return r;
};

/**
 * Servicio para la gestión integral de visitas técnicas del agrónomo.
 */
export const visitaService = {
  /**
   * Lista visitas técnicas del agrónomo con filtros y paginación.
   */
  listarVisitas: async (params?: ListarVisitasParams): Promise<PageResponse<VisitaResumen>> => {
    const { data } = await api.get('/visitas', { params });
    return { ...data, content: data.content.map(conPendientes) };
  },

  /**
   * Obtiene el detalle completo de una visita técnica.
   */
  obtenerDetalle: async (id: string): Promise<VisitaDetalle> => {
    const response = await api.get(`/visitas/${id}`);
    return conPendientes(response.data);
  },

  /**
   * Agenda una nueva visita técnica a una finca autorizada.
   */
  crearVisita: async (data: CrearVisitaRequest): Promise<VisitaDetalle> => {
    const response = await api.post('/visitas', data);
    return response.data;
  },

  /**
   * Reprograma fecha, hora o notas de una visita PROGRAMADA o REPROGRAMADA.
   */
  reprogramarVisita: async (
    id: string,
    data: ReprogramarVisitaRequest
  ): Promise<VisitaDetalle> => {
    const response = await api.patch(`/visitas/${id}`, data);
    return response.data;
  },

  /**
   * Cancela una visita antes de su inicio registrando motivo.
   */
  cancelarVisita: async (
    id: string,
    motivoCancelacion: string
  ): Promise<VisitaDetalle> => {
    const body: CancelarVisitaRequest = { motivoCancelacion };
    const response = await api.post(`/visitas/${id}/cancelar`, body);
    return response.data;
  },

  /**
   * Inicia la visita en campo cambiando su estado a EN_CURSO. Sin señal queda pendiente de
   * enviar (`pendienteEnvio`) y conserva la hora real en que se inició.
   */
  iniciarVisita: async (id: string): Promise<VisitaDetalle> => {
    const r = await enviar<VisitaDetalle>('iniciar_visita', { visitaId: id }, 'Inicio de visita', grupoVisita(id));
    return r.enviado ? r.data : visitaService.obtenerDetalle(id);
  },

  /**
   * Finaliza la visita técnica con informe, observaciones y recomendaciones. Sin señal queda
   * pendiente de enviar, detrás de sus fotos.
   */
  finalizarVisita: async (
    id: string,
    data: FinalizarVisitaRequest
  ): Promise<VisitaDetalle> => {
    const r = await enviar<VisitaDetalle>('finalizar_visita', { visitaId: id, ...data }, 'Informe de visita', grupoVisita(id));
    return r.enviado ? r.data : visitaService.obtenerDetalle(id);
  },

  /**
   * Sube una imagen de evidencia fotográfica vinculada a la visita en curso.
   */
  subirImagen: async (
    visitaId: string,
    imageUri: string,
    loteId?: string,
    notas?: string
  ): Promise<VisitaImagen> => {
    const datos = { visitaId, archivo: imageUri, loteId, notas };
    const r = await enviar<VisitaImagen>('foto_visita', datos, 'Foto de visita', grupoVisita(visitaId));
    if (r.enviado) return r.data;
    const pendiente = useEnviosStore.getState().envios.find((e) => e.clave === r.clave);
    return { id: r.clave, createdAt: new Date().toISOString(), ...datos, imagenUrl: imageUri, ...(pendiente && fotoPendiente(pendiente)) };
  },

  /**
   * Obtiene la lista de evidencias fotográficas cargadas para la visita.
   */
  listarImagenes: async (visitaId: string): Promise<VisitaImagen[]> => {
    const response = await api.get(`/visitas/${visitaId}/imagenes`);
    return fotosConPendientes(visitaId, response.data);
  },

  /**
   * Solicita el análisis IA (detección de moniliasis/enfermedad) de una imagen de visita.
   */
  analizarImagen: async (
    visitaId: string,
    imagenId: string
  ): Promise<AnalisisImagenResult> => {
    const response = await api.post(`/visitas/${visitaId}/imagenes/${imagenId}/analizar`);
    return response.data;
  },

  /**
   * Guarda un borrador local de la visita en progreso para soporte offline en campo.
   */
  guardarBorrador: async (
    visitaId: string,
    borrador: BorradorVisita
  ): Promise<void> => {
    await safeStorage.setItem(
      `@borrador_visita_${visitaId}`,
      JSON.stringify(borrador)
    );
  },

  /**
   * Recupera el borrador guardado localmente de una visita técnica.
   */
  obtenerBorrador: async (visitaId: string): Promise<BorradorVisita | null> => {
    const json = await safeStorage.getItem(`@borrador_visita_${visitaId}`);
    if (!json) return null;
    try {
      return JSON.parse(json);
    } catch {
      return null;
    }
  },

  /**
   * Elimina el borrador local tras finalizar con éxito la visita técnica.
   */
  limpiarBorrador: async (visitaId: string): Promise<void> => {
    await safeStorage.removeItem(`@borrador_visita_${visitaId}`);
  },
};

