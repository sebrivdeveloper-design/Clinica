/** Campos según TBL_HISTORIA_CLINICA en camelCase (a confirmar con el procedimiento). */
export interface HistoriaClinica {
  idHistoria: number;
  idCita: number;
  diagnostico: string;
  notasMedicas?: string | null;
  fechaAtencion: string;
  /** Receta de la historia (null si aún no tiene). */
  idReceta?: number | null;
  /** Estado de la receta según TBL_PARAMETROS: No entregada, Parcial o Entregada. */
  estadoReceta?: string | null;
  [extra: string]: unknown;
}

export interface HistoriaRequest {
  idCita: number;
  diagnostico: string;
  notasMedicas?: string;
}
