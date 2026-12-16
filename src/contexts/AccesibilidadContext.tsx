import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { safeStorage } from '../utils/safeStorage';
import { Theme } from '../constants/theme';

export type TamanoTextoType = 'pequeno' | 'normal' | 'grande';

interface AccesibilidadConfig {
  tamanoTexto: TamanoTextoType;
  altoContraste: boolean;
  lectorPantalla: boolean;
  botonesGrandes: boolean;
}

interface AccesibilidadContextData extends AccesibilidadConfig {
  escalaTexto: number;
  escalaBoton: number;
  colores: typeof Theme.colors;
  setTamanoTexto: (val: TamanoTextoType) => void;
  setAltoContraste: (val: boolean) => void;
  setLectorPantalla: (val: boolean) => void;
  setBotonesGrandes: (val: boolean) => void;
}

const STORAGE_KEY = 'cacao_accesibilidad';

const AccesibilidadContext = createContext<AccesibilidadContextData | undefined>(undefined);

export const AccesibilidadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<AccesibilidadConfig>({
    tamanoTexto: 'normal',
    altoContraste: false,
    lectorPantalla: false,
    botonesGrandes: false,
  });

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const stored = await safeStorage.getItem(STORAGE_KEY);
        if (stored) {
          setConfig(JSON.parse(stored));
        }
      } catch (e) {
        console.warn('Error al cargar accesibilidad', e);
      }
    };
    loadConfig();
  }, []);

  // Última configuración conocida: los setters la leen aquí para no partir de un
  // `config` obsoleto cuando se encadenan dos cambios antes de re-renderizar.
  const configRef = useRef(config);
  configRef.current = config;

  const updateConfig = useCallback((patch: Partial<AccesibilidadConfig>) => {
    const next = { ...configRef.current, ...patch };
    configRef.current = next;
    setConfig(next);
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch((e) => {
      console.warn('Error al guardar accesibilidad', e);
    });
  }, []);

  const setTamanoTexto = useCallback((tamanoTexto: TamanoTextoType) => updateConfig({ tamanoTexto }), [updateConfig]);
  const setAltoContraste = useCallback((altoContraste: boolean) => updateConfig({ altoContraste }), [updateConfig]);
  const setLectorPantalla = useCallback((lectorPantalla: boolean) => updateConfig({ lectorPantalla }), [updateConfig]);
  const setBotonesGrandes = useCallback((botonesGrandes: boolean) => updateConfig({ botonesGrandes }), [updateConfig]);

  // Colores dinámicos para alto contraste (solo se recalculan si cambia esa opción)
  const colores = useMemo(() => {
    const base = { ...Theme.colors };
    if (config.altoContraste) {
      base.background = '#ffffff';
      base.surface = '#ffffff';
      base.surfaceContainerLowest = '#ffffff';
      base.surfaceContainer = '#f5f5f5';
      base.onSurface = '#000000';
      base.onSurfaceVariant = '#222222';
      base.primary = '#002201'; // Más oscuro
      base.secondary = '#2b1611'; // Más oscuro
      base.outline = '#000000';
      base.outlineVariant = '#888888';
    }
    return base;
  }, [config.altoContraste]);

  // Valor estable: los ~30 consumidores solo se re-renderizan cuando cambia algo real.
  const value = useMemo<AccesibilidadContextData>(() => {
    let escalaTexto = 1.0;
    if (config.tamanoTexto === 'pequeno') escalaTexto = 0.85;
    if (config.tamanoTexto === 'grande') escalaTexto = 1.25;
    const escalaBoton = config.botonesGrandes ? 1.25 : 1.0;

    return {
      ...config,
      escalaTexto,
      escalaBoton,
      colores,
      setTamanoTexto,
      setAltoContraste,
      setLectorPantalla,
      setBotonesGrandes,
    };
  }, [config, colores, setTamanoTexto, setAltoContraste, setLectorPantalla, setBotonesGrandes]);

  return (
    <AccesibilidadContext.Provider value={value}>
      {children}
    </AccesibilidadContext.Provider>
  );
};

export const useAccesibilidad = () => {
  const context = useContext(AccesibilidadContext);
  if (!context) {
    throw new Error('useAccesibilidad debe usarse dentro de AccesibilidadProvider');
  }
  return context;
};
