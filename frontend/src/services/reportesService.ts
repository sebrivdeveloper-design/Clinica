
import { http } from '../api/httpClient';
import type { ResumenReporte } from '../types/reportes';

/** HU10: consulta los indicadores del periodo directamente en Oracle. */
export const reportesService = {
  /** GET /api/reportes/resumen?desde=&hasta= (fechas yyyy-MM-dd) */
  resumen: (desde: string, hasta: string, signal?: AbortSignal) =>
    http.get<ResumenReporte>('/api/reportes/resumen', {
      query: { desde, hasta },
      signal,
    }),
};
