import { useCallback, useEffect, useRef, useState } from 'react';
import { PageResponse } from '../types/visita';

/**
 * Lista que se carga por páginas. Se reinicia cuando cambia `pedir` (p. ej. otro filtro);
 * las respuestas de un filtro anterior se descartan. `pedir` debe venir de useCallback.
 */
export function useListaPaginada<T extends { id: string }>(
  pedir: (pagina: number) => Promise<PageResponse<T>>,
  activa: boolean = true,
) {
  const [items, setItems] = useState<T[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMas, setErrorMas] = useState(false);

  // En refs: deben leerse al instante, no en el siguiente redibujado
  const solicitud = useRef(0);
  const siguiente = useRef(0);
  const hayMas = useRef(false);
  const ocupada = useRef(false);

  const recargar = useCallback(async () => {
    const id = ++solicitud.current;
    ocupada.current = true;
    setCargandoMas(false);
    setErrorMas(false);
    setError(null);
    try {
      const res = await pedir(0);
      if (id !== solicitud.current) return;
      setItems(res.content ?? []);
      siguiente.current = 1;
      hayMas.current = !res.last;
    } catch (e: any) {
      if (id !== solicitud.current) return;
      setError(e?.mensaje || e?.message || 'No se pudieron cargar las visitas técnicas');
    } finally {
      if (id === solicitud.current) {
        ocupada.current = false;
        setCargando(false);
        setRefrescando(false);
      }
    }
  }, [pedir]);

  useEffect(() => {
    if (!activa) return;
    setCargando(true);
    recargar();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- es un contador: se quiere el valor más reciente
      solicitud.current++;
    };
  }, [activa, recargar]);

  const pedirSiguiente = async () => {
    if (ocupada.current || !hayMas.current) return;
    const id = solicitud.current;
    ocupada.current = true;
    setErrorMas(false);
    setCargandoMas(true);
    try {
      const res = await pedir(siguiente.current);
      if (id !== solicitud.current) return;
      // Si entró una visita nueva entre páginas, una fila puede llegar repetida
      setItems((prev) => {
        const vistos = new Set(prev.map((i) => i.id));
        return [...prev, ...(res.content ?? []).filter((i) => !vistos.has(i.id))];
      });
      siguiente.current += 1;
      hayMas.current = !res.last;
    } catch {
      if (id === solicitud.current) setErrorMas(true);
    } finally {
      if (id === solicitud.current) {
        ocupada.current = false;
        setCargandoMas(false);
      }
    }
  };

  return {
    items,
    cargando,
    refrescando,
    cargandoMas,
    error,
    errorMas,
    reintentar: () => {
      setCargando(true);
      recargar();
    },
    refrescar: () => {
      setRefrescando(true);
      recargar();
    },
    /** Para onEndReached: tras un fallo espera a que la persona pida reintentar. */
    cargarMas: () => {
      if (!errorMas) pedirSiguiente();
    },
    reintentarMas: pedirSiguiente,
  };
}
