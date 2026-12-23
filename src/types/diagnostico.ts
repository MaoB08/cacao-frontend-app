export interface RecomendacionItem {
  id: string;
  tipo: 'rojo' | 'naranja' | 'cafe' | 'verde';
  titulo: string;
  descripcion: string;
}

/** Una mazorca encontrada en la foto (versión 1.1.0). El recuadro va en proporción de la foto, de 0 a 1. */
export interface MazorcaResultado {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  codigoClase: string;           // "healthy", "monilia_m1", "monilia_m2", "monilia_m3"
  nombre: string;
  probabilidad: number;
  concluyente: boolean;
}

export interface DiagnosticoResult {
  id?: string;
  imagenUrl: string;
  tieneEnfermedad: boolean;
  nombreEnfermedad: string;
  nombreCientifico: string;
  codigoClase: string;           // "healthy", "monilia_m1", "monilia_m2", "monilia_m3" o "no_pod"
  probabilidad: number;          // valor numérico [0.0, 1.0]
  confianza: string;
  severidad: string;
  modelVersion: string;          // "monilia-mobilenet_v3_large-0.1.0"
  concluyente: boolean;          // true si status == "ok", false si "not_conclusive"
  recomendaciones: RecomendacionItem[];
  createdAt?: string;
  /** Solo con el modelo 1.1.0; con el 1.0.0 no viene. */
  mazorcas?: MazorcaResultado[] | null;
}
