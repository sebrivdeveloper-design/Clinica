import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, Stethoscope } from 'lucide-react';
import { citasService } from '../services/citasService';
import { historiaService } from '../services/historiaService';
import { useConsulta } from '../hooks/useConsulta';
import { useEnvio } from '../hooks/useEnvio';
import { useToast } from '../components/ui/Toast';
import { Card, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CampoArea, CampoTexto } from '../components/ui/Form';
import { DataTable } from '../components/ui/DataTable';
import { EstadoConsulta } from '../components/ui/Feedback';
import { fechaISO, leerId } from '../utils/format';
import type { CitaPorAtender } from '../types/citas';

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return fechaISO(d);
}

function hora(valor: string): string {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

/** Registro de la atención: el médico elige una de sus citas pendientes del día. */
export default function ConsultaPage() {
  const toast = useToast();
  const hoy = fechaISO(new Date());
  const [fecha, setFecha] = useState(hoy);
  const [seleccionada, setSeleccionada] = useState<CitaPorAtender | null>(null);
  const [diagnostico, setDiagnostico] = useState('');
  const [notas, setNotas] = useState('');
  const [registrada, setRegistrada] = useState<number | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Oracle devuelve solo las citas PENDIENTES del médico en sesión para la fecha elegida.
  const citas = useConsulta((s) => citasService.porAtender(fecha, s), [fecha]);
  const envio = useEnvio(historiaService.registrar);

  useEffect(() => {
    if (seleccionada) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [seleccionada]);

  function cambiarFecha(nueva: string) {
    if (!nueva) return;
    setFecha(nueva);
    setSeleccionada(null);
  }

  function elegir(c: CitaPorAtender) {
    setSeleccionada(c);
    setRegistrada(null);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!seleccionada || !diagnostico.trim()) return;
    const r = await envio.ejecutar({
      idCita: seleccionada.idCita,
      diagnostico: diagnostico.trim(),
      notasMedicas: notas.trim() || undefined,
    });
    if (r.ok) {
      const id = leerId(r.datos, 'idHistoria', 'id');
      setRegistrada(id);
      toast.mostrar({ tipo: 'exito', titulo: 'Consulta registrada', mensaje: id ? `Historia clínica Nº ${id}` : undefined });
      setSeleccionada(null);
      setDiagnostico('');
      setNotas('');
      citas.recargar(); // la cita atendida deja de aparecer como pendiente
    }
  }

  return (
    <>
      <PageHeader titulo="Registrar consulta" descripcion="Elija una de sus citas pendientes y registre el diagnóstico." />

      {registrada != null && (
        <div className="aviso aviso--exito" role="status">
          <CheckCircle2 size={20} aria-hidden />
          <div>
            <strong>Historia clínica Nº {registrada} registrada.</strong>
            <p>
              Si necesita prescribir medicamentos, <Link to={`/recetas?idHistoria=${registrada}`}>cree la receta</Link>.
            </p>
          </div>
        </div>
      )}

      <Card
        titulo="Mis citas por atender"
        descripcion={fecha === hoy ? 'Citas pendientes de hoy.' : 'Citas pendientes de la fecha seleccionada.'}
        icono={<CalendarDays size={20} />}
        acciones={
          <div className="page-header__acciones">
            <Button variante="secundario" icono={<ChevronLeft size={16} />} onClick={() => cambiarFecha(sumarDias(fecha, -1))} aria-label="Día anterior" />
            <input
              className="input"
              type="date"
              aria-label="Fecha de las citas"
              value={fecha}
              onChange={(e) => cambiarFecha(e.target.value)}
            />
            <Button variante="secundario" icono={<ChevronRight size={16} />} onClick={() => cambiarFecha(sumarDias(fecha, 1))} aria-label="Día siguiente" />
            <Button variante="secundario" onClick={() => cambiarFecha(hoy)} disabled={fecha === hoy}>
              Hoy
            </Button>
            <Button variante="secundario" icono={<RefreshCw size={16} />} onClick={citas.recargar} disabled={citas.cargando} aria-label="Actualizar" />
          </div>
        }
      >
        <EstadoConsulta
          {...citas}
          textoVacio="No tiene citas pendientes para esta fecha."
          alReintentar={citas.recargar}
        >
          {(filas) => (
            <DataTable<CitaPorAtender>
              filas={filas}
              claveFila={(c) => c.idCita}
              columnas={[
                { clave: 'fechaHoraInicio', titulo: 'Hora', render: (c) => `${hora(c.fechaHoraInicio)} – ${hora(c.fechaHoraFin)}` },
                { clave: 'paciente', titulo: 'Paciente' },
                { clave: 'documento', titulo: 'Documento' },
                { clave: 'idCita', titulo: 'Cita Nº' },
              ]}
              acciones={(c) => (
                <Button
                  variante={seleccionada?.idCita === c.idCita ? 'secundario' : 'primario'}
                  icono={<Stethoscope size={16} />}
                  onClick={() => elegir(c)}
                >
                  {seleccionada?.idCita === c.idCita ? 'Seleccionada' : 'Atender'}
                </Button>
              )}
            />
          )}
        </EstadoConsulta>
      </Card>

      {seleccionada && (
        <div ref={formRef}>
          <Card
            titulo="Datos de la atención"
            descripcion={`${seleccionada.paciente} · ${hora(seleccionada.fechaHoraInicio)} · Cita Nº ${seleccionada.idCita}`}
            icono={<Stethoscope size={20} />}
          >
            <form className="form" onSubmit={enviar}>
              <CampoTexto etiqueta="Paciente" value={`${seleccionada.paciente} — Doc. ${seleccionada.documento ?? '—'}`} readOnly />
              <CampoArea
                etiqueta="Diagnóstico"
                maxLength={1000}
                rows={3}
                value={diagnostico}
                onChange={(e) => setDiagnostico(e.target.value)}
                required
              />
              <CampoArea
                etiqueta="Notas médicas"
                maxLength={4000}
                rows={6}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                ayuda={`${notas.length}/4000 caracteres`}
              />
              <div className="form__acciones">
                <Button variante="fantasma" type="button" onClick={() => setSeleccionada(null)} disabled={envio.enviando}>
                  Cancelar
                </Button>
                <Button type="submit" cargando={envio.enviando} disabled={!diagnostico.trim()}>
                  Registrar consulta
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}