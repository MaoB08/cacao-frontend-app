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
  const [total, setTotal] = useState(0);
  const [quedan, setQuedan] = useState(false);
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
      setTotal(res.totalElements ?? 0);
      siguiente.current = 1;
      hayMas.current = !res.last;
      setQuedan(!res.last);
    } catch (e: any) {
      if (id !== solicitud.current) return;
      setError(e?.mensaje || e?.message || 'No se pudo cargar la lista');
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
      // Si entró un registro nuevo entre páginas, una fila puede llegar repetida
      setItems((prev) => {
        const vistos = new Set(prev.map((i) => i.id));
        return [...prev, ...(res.content ?? []).filter((i) => !vistos.has(i.id))];
      });
      setTotal(res.totalElements ?? 0);
      siguiente.current += 1;
      hayMas.current = !res.last;
      setQuedan(!res.last);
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
    /** Registros que hay en el servidor, aunque no estén todos cargados. */
    total,
    hayMas: quedan,
    cargando,
    refrescando,
    cargandoMas,
    error,
    errorMas,
    reintentar: () => {
      setCargando(true);
      recargar();
    },
    /** Vuelve a pedir la primera página sin mostrar indicadores. */
    recargar,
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
