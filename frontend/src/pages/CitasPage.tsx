import { useCallback, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, CalendarPlus, CalendarX, CalendarX2 } from 'lucide-react';
import { useSesion } from '../auth/AuthContext';
import { citasService } from '../services/citasService';
import { useConsulta } from '../hooks/useConsulta';
import { useEnvio } from '../hooks/useEnvio';
import { useToast } from '../components/ui/Toast';
import { Badge, Card, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CampoArea, CampoSeleccion, CampoTexto, FilaFormulario, enteroPositivo } from '../components/ui/Form';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable } from '../components/ui/DataTable';
import { EstadoConsulta } from '../components/ui/Feedback';
import { Tabs, type Pestana } from '../components/ui/Tabs';
import { formatearFecha, leerId } from '../utils/format';
import type { CitaPaciente } from '../types/citas';

export default function CitasPage() {
  const sesion = useSesion();
  const gestionaCitas = sesion.rol === 'RECEPCIONISTA' || sesion.rol === 'ADMINISTRADOR';
  const veCitasDePaciente = gestionaCitas || sesion.rol === 'PACIENTE';
  const pestanas: Pestana[] = [
    { id: 'reservar', etiqueta: 'Reservar', icono: <CalendarPlus size={16} /> },
    ...(veCitasDePaciente ? [{ id: 'mias', etiqueta: sesion.rol === 'PACIENTE' ? 'Mis citas' : 'Citas de un paciente', icono: <CalendarCheck size={16} /> }] : []),
    ...(gestionaCitas
      ? [{ id: 'masiva', etiqueta: 'Cancelación masiva', icono: <CalendarX2 size={16} /> }]
      : []),
  ];
  const [activa, setActiva] = useState('reservar');

  return (
    <>
      <PageHeader titulo="Citas" descripcion="La disponibilidad y las reglas de cada operación las valida la base de datos." />
      {pestanas.length > 1 && <Tabs pestanas={pestanas} activa={activa} alCambiar={setActiva} />}
      {activa === 'reservar' && <ReservarCita />}
      {activa === 'mias' && veCitasDePaciente && <MisCitas />}
      {activa === 'masiva' && gestionaCitas && <CancelacionMasiva />}
    </>
  );
}

function ReservarCita() {
  const sesion = useSesion();
  const toast = useToast();
  const [params] = useSearchParams();
  const esPaciente = sesion.rol === 'PACIENTE';
  const eligePaciente = sesion.rol === 'ADMINISTRADOR' || sesion.rol === 'RECEPCIONISTA';

  const [idMedico, setIdMedico] = useState(params.get('idMedico') ?? '');
  // Cada franja libre se identifica por turno + hora de inicio: "idAgenda|yyyy-MM-ddTHH:mm:ss"
  const [franja, setFranja] = useState(
    params.get('idAgenda') && params.get('horaInicio') ? `${params.get('idAgenda')}|${params.get('horaInicio')}` : '',
  );
  // El paciente reserva a su nombre; recepción y administrador eligen el paciente de una lista.
  const [idPaciente, setIdPaciente] = useState(esPaciente && sesion.idEntidad != null ? String(sesion.idEntidad) : '');
  const [observacion, setObservacion] = useState('');
  const envio = useEnvio(citasService.reservar);

  const medicoNum = enteroPositivo(idMedico);
  const paciente = enteroPositivo(idPaciente);
  const [idAgendaTxt, horaInicio] = franja.split('|');
  const agenda = enteroPositivo(idAgendaTxt ?? '');

  const medicos = useConsulta((s) => citasService.medicos(s), []);
  const bloques = useConsulta(medicoNum != null ? (s) => citasService.agendaDisponible(medicoNum, s) : null, [medicoNum]);
  const pacientes = useConsulta(eligePaciente ? (s) => citasService.pacientes(s) : null, [eligePaciente]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (paciente == null || agenda == null) return;
    const r = await envio.ejecutar({ idPaciente: paciente, idAgenda: agenda, horaInicio, observacion: observacion.trim() || undefined });
    if (r.ok) {
      const id = leerId(r.datos, 'idCita', 'id');
      toast.mostrar({ tipo: 'exito', titulo: 'Cita reservada', mensaje: id ? `Número de cita: ${id}` : undefined });
      setFranja('');
      setObservacion('');
      if (!esPaciente) setIdPaciente('');
      bloques.recargar(); // el bloque reservado deja de aparecer como libre
    }
  }

  return (
    <Card titulo="Reservar cita" descripcion="Elija el médico, un horario libre y el paciente." icono={<CalendarPlus size={20} />}>
      <form className="form" onSubmit={enviar}>
        <FilaFormulario>
          <CampoSeleccion
            etiqueta="Médico"
            value={idMedico}
            onChange={(e) => {
              setIdMedico(e.target.value);
              setFranja('');
            }}
            required
          >
            <option value="">{medicos.cargando ? 'Cargando médicos…' : 'Seleccione un médico…'}</option>
            {(medicos.datos ?? []).map((m) => (
              <option key={m.idMedico} value={m.idMedico}>
                {m.nombre} — {m.especialidad}
              </option>
            ))}
          </CampoSeleccion>

          <CampoSeleccion
            etiqueta="Horario libre"
            value={franja}
            onChange={(e) => setFranja(e.target.value)}
            disabled={medicoNum == null}
            ayuda={
              medicoNum == null
                ? 'Primero seleccione un médico.'
                : bloques.datos && bloques.datos.length === 0
                  ? 'El médico no tiene bloques libres.'
                  : undefined
            }
            required
          >
            <option value="">{bloques.cargando ? 'Cargando horarios…' : 'Seleccione un horario…'}</option>
            {(bloques.datos ?? []).map((b) => (
              <option key={`${b.idAgenda}|${b.fechaHoraInicio}`} value={`${b.idAgenda}|${b.fechaHoraInicio}`}>
                {formatearFecha(b.fechaHoraInicio)} — {new Date(b.fechaHoraFin).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
              </option>
            ))}
          </CampoSeleccion>
        </FilaFormulario>

        {esPaciente && (
          <CampoTexto etiqueta="Paciente" value="Usted (su registro de paciente)" readOnly ayuda="La cita se reserva a su nombre." />
        )}
        {eligePaciente && (
          <CampoSeleccion etiqueta="Paciente" value={idPaciente} onChange={(e) => setIdPaciente(e.target.value)} required>
            <option value="">{pacientes.cargando ? 'Cargando pacientes…' : 'Seleccione un paciente…'}</option>
            {(pacientes.datos ?? []).map((p) => (
              <option key={p.idPaciente} value={p.idPaciente}>
                {p.nombre} — Doc. {p.documento}
              </option>
            ))}
          </CampoSeleccion>
        )}
        <CampoArea etiqueta="Observación" maxLength={500} rows={3} value={observacion} onChange={(e) => setObservacion(e.target.value)} />
        <div className="form__acciones">
          <Button type="submit" cargando={envio.enviando} disabled={paciente == null || agenda == null}>
            Reservar cita
          </Button>
        </div>
      </form>
    </Card>
  );
}

function MisCitas() {
  const sesion = useSesion();
  const toast = useToast();
  const esPaciente = sesion.rol === 'PACIENTE';
  const [idPaciente, setIdPaciente] = useState('');
  const elegido = enteroPositivo(idPaciente);
  const pacientes = useConsulta(esPaciente ? null : (s) => citasService.pacientes(s), [esPaciente]);

  // El paciente consulta siempre las suyas; recepción/admin eligen de quién.
  const consultar = esPaciente || elegido != null;
  const q = useConsulta(consultar ? (s) => citasService.misCitas(esPaciente ? undefined : (elegido ?? undefined), s) : null, [esPaciente, elegido]);

  // Cancelación (HU02) de la cita elegida en la tabla.
  const [aCancelar, setACancelar] = useState<CitaPaciente | null>(null);
  const [motivo, setMotivo] = useState('');
  const envio = useEnvio(citasService.cancelar);
  // Estable entre renders: ConfirmDialog devuelve el foco a su botón cada vez que cambia esta función.
  const cerrar = useCallback(() => setACancelar(null), []);

  async function cancelar() {
    if (!aCancelar) return;
    const r = await envio.ejecutar(aCancelar.idCita, { observacion: motivo.trim() });
    if (r.ok) {
      toast.mostrar({ tipo: 'exito', titulo: 'Cita cancelada', mensaje: `La cita ${aCancelar.idCita} fue cancelada.` });
    }
    // Si la cita ya no existe o cambió de estado se actualiza la tabla; con otro error se conserva el motivo para reintentar.
    if (r.ok || r.error.codigo === 20002 || r.error.codigo === 20003) {
      cerrar();
      q.recargar();
    }
  }

  return (
    <Card
      titulo={esPaciente ? 'Mis citas' : 'Citas de un paciente'}
      descripcion="Las citas pendientes se pueden cancelar desde la tabla."
      icono={<CalendarCheck size={20} />}
    >
      {!esPaciente && (
        <div className="form-busqueda">
          <CampoSeleccion etiqueta="Paciente" value={idPaciente} onChange={(e) => setIdPaciente(e.target.value)}>
            <option value="">{pacientes.cargando ? 'Cargando pacientes…' : 'Seleccione un paciente…'}</option>
            {(pacientes.datos ?? []).map((p) => (
              <option key={p.idPaciente} value={p.idPaciente}>
                {p.nombre} — Doc. {p.documento}
              </option>
            ))}
          </CampoSeleccion>
        </div>
      )}
      {consultar && (
        <EstadoConsulta {...q} textoVacio="No hay citas registradas." alReintentar={q.recargar}>
          {(citas) => (
            <DataTable<CitaPaciente>
              filas={citas}
              claveFila={(c) => c.idCita}
              columnas={[
                { clave: 'idCita', titulo: 'Cita' },
                { clave: 'fechaHoraInicio', titulo: 'Fecha y hora' },
                { clave: 'medico', titulo: 'Médico' },
                { clave: 'especialidad', titulo: 'Especialidad' },
                {
                  clave: 'estado',
                  titulo: 'Estado',
                  render: (c) => (
                    <Badge tono={c.estado === 'Cancelada' ? 'peligro' : c.estado === 'Finalizada' ? 'exito' : 'info'}>{c.estado}</Badge>
                  ),
                },
              ]}
              acciones={(c) => (
                // Misma regla de la HU02: solo citas Pendientes. Oracle la vuelve a validar.
                <Button
                  variante={c.estado === 'Pendiente' ? 'peligro' : 'secundario'}
                  icono={<CalendarX size={16} />}
                  aria-label={`Cancelar la cita ${c.idCita}`}
                  title={c.estado === 'Pendiente' ? undefined : `No se puede cancelar: la cita está ${c.estado}`}
                  disabled={c.estado !== 'Pendiente'}
                  onClick={() => {
                    setMotivo('');
                    setACancelar(c);
                  }}
                >
                  Cancelar
                </Button>
              )}
            />
          )}
        </EstadoConsulta>
      )}
      <ConfirmDialog
        abierto={aCancelar != null}
        titulo={`¿Cancelar la cita ${aCancelar?.idCita ?? ''}?`}
        textoConfirmar="Sí, cancelar la cita"
        textoCancelar="Volver"
        peligro
        cargando={envio.enviando}
        deshabilitado={motivo.trim() === ''}
        alConfirmar={cancelar}
        alCancelar={cerrar}
      >
        <div className="form">
          <p>
            {aCancelar?.medico} — <strong>{formatearFecha(aCancelar?.fechaHoraInicio)}</strong>. El horario quedará libre.
          </p>
          <CampoArea
            etiqueta="Motivo de la cancelación"
            maxLength={490}
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            disabled={envio.enviando}
            required
          />
        </div>
      </ConfirmDialog>
    </Card>
  );
}

function CancelacionMasiva() {
  const toast = useToast();
  const [idMedico, setIdMedico] = useState('');
  const [fecha, setFecha] = useState('');
  const [observacion, setObservacion] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const envio = useEnvio(citasService.cancelacionMasiva);
  const medico = enteroPositivo(idMedico);
  const medicos = useConsulta((s) => citasService.medicos(s), []);
  const nombreMedico = medicos.datos?.find((m) => m.idMedico === medico)?.nombre ?? '';
  const completo = medico != null && fecha !== '' && observacion.trim() !== '';

  async function ejecutar() {
    if (medico == null || !completo) return;
    const r = await envio.ejecutar({ idMedico: medico, fecha, observacion: observacion.trim() });
    setConfirmar(false);
    if (r.ok) {
      const n = leerId(r.datos, 'citasCanceladas', 'cantidad', 'total');
      toast.mostrar(
        n === 0
          ? { tipo: 'info', titulo: 'No había citas para cancelar', mensaje: `${nombreMedico} no tiene citas pendientes el ${formatearFecha(fecha)}.` }
          : { tipo: 'exito', titulo: 'Cancelación masiva realizada', mensaje: n != null ? `Citas canceladas: ${n}` : undefined },
      );
    }
  }

  return (
    <Card
      titulo="Cancelación masiva"
      descripcion="Cancela todas las citas pendientes de un médico en una fecha."
      icono={<CalendarX2 size={20} />}
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (completo) setConfirmar(true);
        }}
      >
        <FilaFormulario>
          <CampoSeleccion
            etiqueta="Médico"
            value={idMedico}
            onChange={(e) => setIdMedico(e.target.value)}
            ayuda={medicos.error ? 'No fue posible cargar los médicos.' : undefined}
            required
          >
            <option value="">{medicos.cargando ? 'Cargando médicos…' : 'Seleccione un médico…'}</option>
            {(medicos.datos ?? []).map((m) => (
              <option key={m.idMedico} value={m.idMedico}>
                {m.nombre} — {m.especialidad}
              </option>
            ))}
          </CampoSeleccion>
          <CampoTexto etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </FilaFormulario>
        <CampoArea
          etiqueta="Motivo de la cancelación"
          maxLength={490}
          rows={3}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          required
        />
        <div className="form__acciones">
          <Button type="submit" variante="peligro" disabled={!completo}>
            Cancelar citas de la fecha
          </Button>
        </div>
      </form>
      <ConfirmDialog
        abierto={confirmar}
        titulo="¿Confirmar cancelación masiva?"
        textoConfirmar="Sí, cancelar todas"
        peligro
        cargando={envio.enviando}
        alConfirmar={ejecutar}
        alCancelar={() => setConfirmar(false)}
      >
        <p>
          Se cancelarán todas las citas pendientes de <strong>{nombreMedico}</strong> el{' '}
          <strong>{formatearFecha(fecha)}</strong>. Esta acción no se puede deshacer desde la aplicación.
        </p>
      </ConfirmDialog>
    </Card>
  );
}