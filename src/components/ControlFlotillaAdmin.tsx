import React, { useMemo, useState } from 'react';
import { useLogistika, getMexicoCityDateStr } from '../context/LogistikaContext';
import { MantenimientoRegistro, UnidadConfig } from '../types';
import {
  ALERTA_DIAS_ANTICIPACION,
  ALERTA_KM_ANTICIPACION,
  SemaforoEstado,
  UnidadSeguimientoResumen,
  calcularSeguimientoFlotilla,
  exportarReporteFlotillaCSV,
  formatearFechaCorta
} from '../services/flotaService';
import { formatearMesNombre } from '../services/auditoriaService';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Download,
  Edit2,
  FileCheck2,
  Gauge,
  Phone,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  Wrench,
  X
} from 'lucide-react';
import Swal from 'sweetalert2';

const HOLOGRAMA_OPCIONES = ['', '00', '0', '1', '2', 'Exento', 'Pendiente'];

const renderSemaforoBadge = (estado: SemaforoEstado, etiqueta: string) => {
  switch (estado) {
    case 'VENCIDO':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400">
          <AlertTriangle size={13} className="shrink-0" />
          <span>{etiqueta}</span>
        </span>
      );
    case 'PROXIMO':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
          <AlertTriangle size={13} className="shrink-0" />
          <span>{etiqueta}</span>
        </span>
      );
    case 'AL_CORRIENTE':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
          <CheckCircle2 size={13} className="shrink-0" />
          <span>{etiqueta}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <span>{etiqueta}</span>
        </span>
      );
  }
};

export const ControlFlotillaAdmin: React.FC = () => {
  const {
    unidades,
    kilometrajes,
    mantenimientosUnidades,
    guardarUnidadFichaAdmin,
    guardarMantenimientoUnidad,
    eliminarMantenimientoUnidad
  } = useLogistika();

  // Filters
  const [filtroUnidad, setFiltroUnidad] = useState<string>('TODAS');
  const [filtroEstado, setFiltroEstado] = useState<'TODOS' | 'ALERTAS' | 'AL_CORRIENTE'>('TODOS');
  const [filtroMesHistorial, setFiltroMesHistorial] = useState<string>('TODOS');
  const [filtroTipoHistorial, setFiltroTipoHistorial] = useState<'TODOS' | 'SERVICIO_PREVENTIVO' | 'REPARACION'>('TODOS');
  const [busquedaHistorial, setBusquedaHistorial] = useState<string>('');

  // Modal: Edit Unit Dossier
  const [editingUnit, setEditingUnit] = useState<UnidadConfig | null>(null);
  const [savingUnit, setSavingUnit] = useState<boolean>(false);
  const [formUnit, setFormUnit] = useState<{
    id: string;
    placa: string;
    modelo: string;
    anio: string;
    numeroSerie: string;
    kmActualManual: string;
    kmUltimoServicio: string;
    fechaUltimoServicio: string;
    intervaloServicioKm: string;
    intervaloServicioMeses: string;
    holograma: string;
    ultimoPeriodoVerificado: string;
    fechaLimiteVerificacion: string;
    aseguradora: string;
    numeroPoliza: string;
    telefonoSiniestros: string;
    fechaVencimientoSeguro: string;
  }>({
    id: '',
    placa: '',
    modelo: '',
    anio: '',
    numeroSerie: '',
    kmActualManual: '',
    kmUltimoServicio: '',
    fechaUltimoServicio: '',
    intervaloServicioKm: '10000',
    intervaloServicioMeses: '6',
    holograma: '',
    ultimoPeriodoVerificado: '',
    fechaLimiteVerificacion: '',
    aseguradora: '',
    numeroPoliza: '',
    telefonoSiniestros: '',
    fechaVencimientoSeguro: ''
  });

  // Modal: Create / Edit Maintenance or Repair Record
  const [mantModalOpen, setMantModalOpen] = useState<boolean>(false);
  const [savingMant, setSavingMant] = useState<boolean>(false);
  const [editingMantId, setEditingMantId] = useState<string | null>(null);
  const [formMant, setFormMant] = useState<{
    unidadId: string;
    fecha: string;
    kilometraje: string;
    tipo: 'SERVICIO_PREVENTIVO' | 'REPARACION';
    concepto: string;
    taller: string;
    monto: string;
    notas: string;
    actualizarUltimoServicio: boolean;
  }>({
    unidadId: '',
    fecha: getMexicoCityDateStr(),
    kilometraje: '',
    tipo: 'SERVICIO_PREVENTIVO',
    concepto: '',
    taller: '',
    monto: '',
    notas: '',
    actualizarUltimoServicio: true
  });

  // Compute full fleet status summary
  const resumenFlotilla = useMemo(() => {
    return calcularSeguimientoFlotilla(unidades, kilometrajes, mantenimientosUnidades);
  }, [unidades, kilometrajes, mantenimientosUnidades]);

  // Available months in maintenance history
  const mesesHistorialDisponibles = useMemo(() => {
    const set = new Set<string>();
    mantenimientosUnidades.forEach(m => {
      if (m.fecha && m.fecha.length >= 7) {
        set.add(m.fecha.substring(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [mantenimientosUnidades]);

  // Filtered units
  const resumenFiltrado = useMemo(() => {
    return resumenFlotilla.filter(r => {
      if (filtroUnidad !== 'TODAS' && r.unidad.id !== filtroUnidad) return false;
      if (filtroEstado === 'ALERTAS' && r.estadoGlobal !== 'VENCIDO' && r.estadoGlobal !== 'PROXIMO') return false;
      if (filtroEstado === 'AL_CORRIENTE' && r.estadoGlobal !== 'AL_CORRIENTE') return false;
      return true;
    });
  }, [resumenFlotilla, filtroUnidad, filtroEstado]);

  // Filtered maintenance history
  const historialFiltrado = useMemo(() => {
    const q = busquedaHistorial.trim().toLowerCase();
    return mantenimientosUnidades.filter(m => {
      if (filtroUnidad !== 'TODAS' && m.unidadId.toUpperCase() !== filtroUnidad.toUpperCase()) return false;
      if (filtroMesHistorial !== 'TODOS' && !(m.fecha || '').startsWith(filtroMesHistorial)) return false;
      if (filtroTipoHistorial !== 'TODOS' && m.tipo !== filtroTipoHistorial) return false;
      if (q) {
        const haystack = `${m.unidadId} ${m.concepto} ${m.taller || ''} ${m.notas || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [mantenimientosUnidades, filtroUnidad, filtroMesHistorial, filtroTipoHistorial, busquedaHistorial]);

  // Top KPIs (over all units or filtered units)
  const kpis = useMemo(() => {
    const totalUnidades = resumenFiltrado.length;
    const alCorriente = resumenFiltrado.filter(r => r.estadoGlobal === 'AL_CORRIENTE').length;
    const mantAlertas = resumenFiltrado.filter(
      r => r.mantenimiento.estado === 'VENCIDO' || r.mantenimiento.estado === 'PROXIMO'
    ).length;
    const docsAlertas = resumenFiltrado.filter(
      r =>
        r.verificacion.estado === 'VENCIDO' ||
        r.verificacion.estado === 'PROXIMO' ||
        r.seguro.estado === 'VENCIDO' ||
        r.seguro.estado === 'PROXIMO'
    ).length;
    const gastoFiltrado = historialFiltrado.reduce((s, m) => s + (Number(m.monto) || 0), 0);
    const gastoHistoricoTotal = resumenFiltrado.reduce((s, r) => s + r.gastoTotal, 0);

    return {
      totalUnidades,
      alCorriente,
      mantAlertas,
      docsAlertas,
      gastoFiltrado,
      gastoHistoricoTotal
    };
  }, [resumenFiltrado, historialFiltrado]);

  // Open unit editor modal
  const handleOpenEditUnit = (item: UnidadSeguimientoResumen) => {
    const u = item.unidad;
    setEditingUnit(u);
    setFormUnit({
      id: u.id || '',
      placa: u.placa || '',
      modelo: u.modelo || '',
      anio: u.anio ? String(u.anio) : '',
      numeroSerie: u.numeroSerie || '',
      kmActualManual: u.kmActualManual !== undefined && u.kmActualManual !== null ? String(u.kmActualManual) : '',
      kmUltimoServicio: u.kmUltimoServicio !== undefined && u.kmUltimoServicio !== null ? String(u.kmUltimoServicio) : '',
      fechaUltimoServicio: u.fechaUltimoServicio || '',
      intervaloServicioKm: String(u.intervaloServicioKm || 10000),
      intervaloServicioMeses: String(u.intervaloServicioMeses || 6),
      holograma: u.holograma || '',
      ultimoPeriodoVerificado: u.ultimoPeriodoVerificado || '',
      fechaLimiteVerificacion: u.fechaLimiteVerificacion || '',
      aseguradora: u.aseguradora || '',
      numeroPoliza: u.numeroPoliza || '',
      telefonoSiniestros: u.telefonoSiniestros || '',
      fechaVencimientoSeguro: u.fechaVencimientoSeguro || ''
    });
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit) return;
    const cleanNewId = formUnit.id.trim().replace(/\//g, '-');
    if (!cleanNewId) {
      Swal.fire({ icon: 'warning', title: 'Nombre requerido', text: 'El nombre o ID de la unidad es obligatorio.', background: '#0d1b2a', color: '#fff' });
      return;
    }
    if (!formUnit.placa.trim()) {
      Swal.fire({ icon: 'warning', title: 'Placa requerida', text: 'La placa de la unidad es obligatoria.', background: '#0d1b2a', color: '#fff' });
      return;
    }

    setSavingUnit(true);
    const payload: UnidadConfig = {
      ...editingUnit,
      id: cleanNewId,
      placa: formUnit.placa.trim().toUpperCase(),
      modelo: formUnit.modelo.trim(),
      anio: formUnit.anio.trim(),
      numeroSerie: formUnit.numeroSerie.trim().toUpperCase(),
      kmActualManual: formUnit.kmActualManual.trim() !== '' ? Number(formUnit.kmActualManual) : 0,
      kmUltimoServicio: formUnit.kmUltimoServicio.trim() !== '' ? Number(formUnit.kmUltimoServicio) : undefined,
      fechaUltimoServicio: formUnit.fechaUltimoServicio.trim(),
      intervaloServicioKm: Number(formUnit.intervaloServicioKm) > 0 ? Number(formUnit.intervaloServicioKm) : 10000,
      intervaloServicioMeses: Number(formUnit.intervaloServicioMeses) > 0 ? Number(formUnit.intervaloServicioMeses) : 6,
      holograma: formUnit.holograma.trim(),
      ultimoPeriodoVerificado: formUnit.ultimoPeriodoVerificado.trim(),
      fechaLimiteVerificacion: formUnit.fechaLimiteVerificacion.trim(),
      aseguradora: formUnit.aseguradora.trim(),
      numeroPoliza: formUnit.numeroPoliza.trim(),
      telefonoSiniestros: formUnit.telefonoSiniestros.trim(),
      fechaVencimientoSeguro: formUnit.fechaVencimientoSeguro.trim()
    };

    const res = await guardarUnidadFichaAdmin(payload, editingUnit.id);
    setSavingUnit(false);
    if (res.success) {
      if (filtroUnidad === editingUnit.id && payload.id !== editingUnit.id) {
        setFiltroUnidad(payload.id);
      }
      const renamedCount = (res.renamedLogs || 0) + (res.renamedMants || 0);
      setEditingUnit(null);
      Swal.fire({
        icon: 'success',
        title: 'Expediente Actualizado',
        text:
          payload.id !== editingUnit.id
            ? `Unidad renombrada a "${payload.id}" (${renamedCount} registros históricos actualizados automáticamente).`
            : `Se guardaron los datos de ${payload.id}.`,
        timer: payload.id !== editingUnit.id ? 2600 : 1600,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      Swal.fire({ icon: 'error', title: 'Error', text: res.error || 'No se pudo guardar.', background: '#0d1b2a', color: '#fff' });
    }
  };

  // Open new maintenance modal
  const handleOpenNewMant = (preselectedUnitId?: string) => {
    const unitId = preselectedUnitId || (filtroUnidad !== 'TODAS' ? filtroUnidad : unidades[0]?.id || '');
    const resumen = resumenFlotilla.find(r => r.unidad.id === unitId);
    setEditingMantId(null);
    setFormMant({
      unidadId: unitId,
      fecha: getMexicoCityDateStr(),
      kilometraje: resumen && resumen.kmActual > 0 ? String(resumen.kmActual) : '',
      tipo: 'SERVICIO_PREVENTIVO',
      concepto: '',
      taller: '',
      monto: '',
      notas: '',
      actualizarUltimoServicio: true
    });
    setMantModalOpen(true);
  };

  // Open edit maintenance modal
  const handleOpenEditMant = (reg: MantenimientoRegistro) => {
    setEditingMantId(reg.id);
    setFormMant({
      unidadId: reg.unidadId,
      fecha: reg.fecha,
      kilometraje: String(reg.kilometraje || ''),
      tipo: reg.tipo,
      concepto: reg.concepto,
      taller: reg.taller || '',
      monto: String(reg.monto ?? ''),
      notas: reg.notas || '',
      actualizarUltimoServicio: false
    });
    setMantModalOpen(true);
  };

  const handleSaveMant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMant.unidadId) {
      Swal.fire({ icon: 'warning', title: 'Unidad requerida', text: 'Selecciona una camioneta.', background: '#0d1b2a', color: '#fff' });
      return;
    }
    if (!formMant.fecha) {
      Swal.fire({ icon: 'warning', title: 'Fecha requerida', text: 'Indica la fecha del servicio o reparación.', background: '#0d1b2a', color: '#fff' });
      return;
    }
    if (!formMant.concepto.trim()) {
      Swal.fire({ icon: 'warning', title: 'Concepto requerido', text: 'Describe el servicio o reparación realizada.', background: '#0d1b2a', color: '#fff' });
      return;
    }
    const montoNum = Number(formMant.monto);
    if (isNaN(montoNum) || montoNum < 0) {
      Swal.fire({ icon: 'warning', title: 'Monto inválido', text: 'Ingresa el monto pagado (puede ser 0 si fue garantía).', background: '#0d1b2a', color: '#fff' });
      return;
    }

    setSavingMant(true);
    const registro: MantenimientoRegistro = {
      id: editingMantId || `MNT-${Date.now()}`,
      unidadId: formMant.unidadId,
      fecha: formMant.fecha,
      kilometraje: Number(formMant.kilometraje) || 0,
      tipo: formMant.tipo,
      concepto: formMant.concepto.trim(),
      taller: formMant.taller.trim(),
      monto: montoNum,
      notas: formMant.notas.trim()
    };

    const res = await guardarMantenimientoUnidad(
      registro,
      formMant.tipo === 'SERVICIO_PREVENTIVO' && formMant.actualizarUltimoServicio
    );
    setSavingMant(false);

    if (res.success) {
      setMantModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: editingMantId ? 'Registro Actualizado' : 'Servicio Registrado',
        text:
          formMant.tipo === 'SERVICIO_PREVENTIVO' && formMant.actualizarUltimoServicio
            ? 'Se guardó el registro y se actualizó el último servicio de la unidad.'
            : 'Se guardó en el historial de la unidad.',
        timer: 1800,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      Swal.fire({ icon: 'error', title: 'Error', text: res.error || 'No se pudo guardar el registro.', background: '#0d1b2a', color: '#fff' });
    }
  };

  const handleDeleteMant = (reg: MantenimientoRegistro) => {
    Swal.fire({
      title: '¿Eliminar registro?',
      text: `Se borrará "${reg.concepto}" (${reg.unidadId}, $${Number(reg.monto || 0).toLocaleString()} MXN) del historial.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#e11d48',
      background: '#0d1b2a',
      color: '#fff'
    }).then(async result => {
      if (result.isConfirmed) {
        const res = await eliminarMantenimientoUnidad(reg.id);
        if (res.success) {
          Swal.fire({ icon: 'success', title: 'Eliminado', timer: 1300, showConfirmButton: false, background: '#0d1b2a', color: '#fff' });
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: res.error, background: '#0d1b2a', color: '#fff' });
        }
      }
    });
  };

  const handleExportCSV = () => {
    const labelParts: string[] = [];
    labelParts.push(filtroUnidad === 'TODAS' ? 'Todas las unidades' : filtroUnidad);
    if (filtroEstado !== 'TODOS') labelParts.push(filtroEstado === 'ALERTAS' ? 'Solo con alertas' : 'Al corriente');
    if (filtroMesHistorial !== 'TODOS') labelParts.push(formatearMesNombre(filtroMesHistorial));
    exportarReporteFlotillaCSV(resumenFiltrado, historialFiltrado, labelParts.join(' · '));
  };

  const handlePrint = () => {
    window.print();
  };

  const editingUnitSummary = editingUnit ? resumenFlotilla.find(r => r.unidad.id === editingUnit.id) : null;

  return (
    <div className="space-y-6 animate-fade-in text-slate-100">
      {/* Print-only executive header */}
      <div className="hidden print:block border-b-2 border-slate-300 pb-3 mb-4 text-slate-900">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-tight">Reporte de Seguimiento de Flotilla y Unidades</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Logistika · Control de Mantenimiento, Verificación Vehicular y Seguro Automotriz
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Fecha de emisión: {formatearFechaCorta(getMexicoCityDateStr())}</div>
            <div>Anticipación de alertas: {ALERTA_KM_ANTICIPACION.toLocaleString()} km / {ALERTA_DIAS_ANTICIPACION} días</div>
          </div>
        </div>
      </div>

      {/* Top Action & Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-teal-400 font-bold text-lg tracking-tight flex items-center gap-2 font-display">
              <ClipboardCheck size={20} className="text-teal-400 shrink-0" />
              <span>Control y Seguimiento de Flotilla</span>
            </h3>
            <p className="text-slate-400 text-xs max-w-3xl leading-relaxed">
              Expediente maestro exclusivo de Administración: datos fijos, servicios por kilometraje o fecha, verificaciones y pólizas de seguro.
              Alertas tempranas configuradas a {ALERTA_KM_ANTICIPACION.toLocaleString()} km y {ALERTA_DIAS_ANTICIPACION} días de anticipación.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewMant()}
              className="bg-teal-600 hover:bg-teal-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 shadow shadow-teal-950/40"
            >
              <Plus size={14} />
              <span>Registrar Servicio / Reparación</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Printer size={14} />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Download size={14} />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-800/80">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Filtrar por Unidad</label>
            <select
              value={filtroUnidad}
              onChange={(e) => setFiltroUnidad(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="TODAS">Todas las unidades ({unidades.length})</option>
              {unidades.map(u => (
                <option key={u.id} value={u.id}>
                  {u.id} · {u.placa}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Estado de Seguimiento</label>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="TODOS">Todos los estatus</option>
              <option value="ALERTAS">Con alertas (Próximos o Vencidos)</option>
              <option value="AL_CORRIENTE">Solo al corriente</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Mes (Historial de Gastos)</label>
            <select
              value={filtroMesHistorial}
              onChange={(e) => setFiltroMesHistorial(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="TODOS">Todos los meses</option>
              {mesesHistorialDisponibles.map(m => (
                <option key={m} value={m}>{formatearMesNombre(m)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Tipo en Historial</label>
            <select
              value={filtroTipoHistorial}
              onChange={(e) => setFiltroTipoHistorial(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="TODOS">Servicios y Reparaciones</option>
              <option value="SERVICIO_PREVENTIVO">Solo Servicios Preventivos</option>
              <option value="REPARACION">Solo Reparaciones</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between print:bg-white print:border-slate-300">
          <div className="space-y-1">
            <span className="block text-xs text-slate-400 font-semibold print:text-slate-600">Flotilla Supervisada</span>
            <span className="block text-2xl font-black font-mono tabular-nums text-slate-100 print:text-slate-900">
              {kpis.totalUnidades} u.
            </span>
            <span className="block text-xs text-emerald-400 print:text-emerald-700">
              {kpis.alCorriente} al corriente en todo
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-teal-400 print:hidden">
            <Truck size={20} />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between print:bg-white print:border-slate-300">
          <div className="space-y-1">
            <span className="block text-xs text-slate-400 font-semibold print:text-slate-600">Alertas de Mantenimiento</span>
            <span className={`block text-2xl font-black font-mono tabular-nums ${kpis.mantAlertas > 0 ? 'text-amber-400 print:text-amber-700' : 'text-emerald-400 print:text-emerald-700'}`}>
              {kpis.mantAlertas}
            </span>
            <span className="block text-xs text-slate-400 print:text-slate-600">
              Umbral {ALERTA_KM_ANTICIPACION.toLocaleString()} km / {ALERTA_DIAS_ANTICIPACION} d
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-amber-400 print:hidden">
            <Wrench size={20} />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between print:bg-white print:border-slate-300">
          <div className="space-y-1">
            <span className="block text-xs text-slate-400 font-semibold print:text-slate-600">Verificación / Seguro</span>
            <span className={`block text-2xl font-black font-mono tabular-nums ${kpis.docsAlertas > 0 ? 'text-rose-400 print:text-rose-700' : 'text-emerald-400 print:text-emerald-700'}`}>
              {kpis.docsAlertas}
            </span>
            <span className="block text-xs text-slate-400 print:text-slate-600">
              Unidades por atender
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-rose-400 print:hidden">
            <ShieldAlert size={20} />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center justify-between print:bg-white print:border-slate-300">
          <div className="space-y-1">
            <span className="block text-xs text-slate-400 font-semibold print:text-slate-600">Gasto Mantenimiento</span>
            <span className="block text-2xl font-black font-mono tabular-nums text-emerald-400 print:text-emerald-800">
              ${kpis.gastoFiltrado.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="block text-xs text-slate-400 print:text-slate-600">
              Histórico filtro: {historialFiltrado.length} reg.
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-emerald-400 print:hidden">
            <DollarSign size={20} />
          </div>
        </div>
      </div>

      {/* Unit Dossier Cards */}
      <div className="space-y-3 print:hidden">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-200 tracking-tight">Expediente por Camioneta</h4>
          <span className="text-xs text-slate-400">{resumenFiltrado.length} unidades mostradas</span>
        </div>

        {resumenFiltrado.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <p className="text-sm text-slate-300 font-semibold">No hay unidades que coincidan con el filtro seleccionado.</p>
            <p className="text-xs text-slate-500">Prueba cambiando el filtro de unidad o estatus para ver la flotilla completa.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {resumenFiltrado.map(item => {
              const u = item.unidad;
              const specsLine = [
                u.modelo || 'Modelo sin registrar',
                u.anio || 'Año —',
                u.numeroSerie ? `Serie: ${u.numeroSerie}` : 'Serie sin registrar'
              ].join(' · ');

              return (
                <div
                  key={u.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-slate-800">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h5 className="text-base font-bold text-slate-100">{u.id}</h5>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-mono font-semibold text-indigo-300">Placa {u.placa}</span>
                      </div>
                      <p className="text-xs text-slate-400 truncate" title={specsLine}>
                        {specsLine}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditUnit(item)}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                      >
                        <Edit2 size={12} />
                        <span>Editar Ficha</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenNewMant(u.id)}
                        className="px-3 py-1.5 bg-teal-600/90 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
                      >
                        <Plus size={12} />
                        <span>Servicio</span>
                      </button>
                    </div>
                  </div>

                  {/* Current Mileage Strip */}
                  <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-800/70">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Gauge size={14} className="text-teal-400 shrink-0" />
                      <span className="font-medium">Kilometraje actual:</span>
                      <span className="font-mono tabular-nums font-bold text-slate-100 text-sm">
                        {item.kmActual > 0 ? `${item.kmActual.toLocaleString()} km` : 'Sin lectura'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {item.kmFuente === 'ODOMETRO'
                        ? `Odómetro app (${formatearFechaCorta(item.kmFechaUltima)})`
                        : item.kmFuente === 'MANUAL'
                        ? 'Ajuste manual'
                        : 'Sin lecturas'}
                    </span>
                  </div>

                  {/* 3 Tracking Rows: Mantenimiento, Verificación, Seguro */}
                  <div className="divide-y divide-slate-800/70 text-xs">
                    {/* Mantenimiento */}
                    <div className="py-3 first:pt-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Wrench size={13} className="text-slate-400 shrink-0" />
                          <span>Mantenimiento (cada {item.intervaloKm.toLocaleString()} km / {item.intervaloMeses} meses)</span>
                        </span>
                        {renderSemaforoBadge(item.mantenimiento.estado, item.mantenimiento.etiqueta)}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                        <span className="font-mono tabular-nums">
                          Último:{' '}
                          {u.kmUltimoServicio !== undefined && u.kmUltimoServicio !== null
                            ? `${Number(u.kmUltimoServicio).toLocaleString()} km`
                            : '—'}{' '}
                          · {formatearFechaCorta(u.fechaUltimoServicio)}
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {item.mantenimiento.detalle}
                        </span>
                      </div>
                    </div>

                    {/* Verificación */}
                    <div className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <FileCheck2 size={13} className="text-slate-400 shrink-0" />
                          <span>Verificación Vehicular</span>
                        </span>
                        {renderSemaforoBadge(item.verificacion.estado, item.verificacion.etiqueta)}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                        <span>
                          Holograma: <strong className="text-slate-200">{u.holograma || '—'}</strong> · Último periodo:{' '}
                          <strong className="text-slate-200">{u.ultimoPeriodoVerificado || '—'}</strong>
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {item.verificacion.detalle}
                        </span>
                      </div>
                    </div>

                    {/* Seguro */}
                    <div className="py-3 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <ShieldCheck size={13} className="text-slate-400 shrink-0" />
                          <span>Seguro Automotriz</span>
                        </span>
                        {renderSemaforoBadge(item.seguro.estado, item.seguro.etiqueta)}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                        <span>
                          {u.aseguradora || 'Sin aseguradora'} · Póliza:{' '}
                          <strong className="text-slate-200 font-mono">{u.numeroPoliza || '—'}</strong> · Siniestros:{' '}
                          <strong className="text-slate-200 font-mono">{u.telefonoSiniestros || '—'}</strong>
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {item.seguro.detalle}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    <div className="text-slate-400">
                      Gasto acumulado:{' '}
                      <span className="font-mono tabular-nums font-bold text-emerald-400">
                        ${item.gastoTotal.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN
                      </span>
                      <span className="mx-1.5">·</span>
                      <span>{item.totalServiciosCount} serv. / {item.totalReparacionesCount} rep.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroUnidad(u.id);
                        document.getElementById('historial-mantenimiento-tabla')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-teal-400 hover:text-teal-300 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Ver historial
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Executive Master Tracking Table (also prints cleanly for PDF) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 print:bg-white print:border-slate-300 print:text-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800 print:border-slate-300">
          <div>
            <h4 className="text-sm font-bold text-slate-100 print:text-slate-900">
              Tabla Maestra de Seguimiento por Unidad
            </h4>
            <p className="text-xs text-slate-400 print:text-slate-600">
              Consolidado de vencimientos próximos y acumulados de mantenimiento de toda la flotilla.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums print:text-slate-600">
            {resumenFiltrado.length} unidades
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/60 print:bg-slate-100 print:text-slate-700 print:border-slate-300">
                <th className="py-2.5 px-3">Unidad / Datos Fijos</th>
                <th className="py-2.5 px-3 text-right">Km Actual</th>
                <th className="py-2.5 px-3">Mantenimiento</th>
                <th className="py-2.5 px-3">Verificación</th>
                <th className="py-2.5 px-3">Seguro Automotriz</th>
                <th className="py-2.5 px-3 text-right">Gasto Acum.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 print:divide-slate-200">
              {resumenFiltrado.map(r => {
                const u = r.unidad;
                return (
                  <tr key={u.id} className="hover:bg-slate-850/30 print:hover:bg-transparent">
                    <td className="py-3 px-3 align-top">
                      <div className="font-bold text-slate-100 print:text-slate-900">{u.id}</div>
                      <div className="font-mono text-indigo-300 print:text-slate-700">Placa: {u.placa}</div>
                      <div className="text-slate-400 print:text-slate-600">
                        {[u.modelo, u.anio].filter(Boolean).join(' · ') || 'Sin modelo'}
                      </div>
                      {u.numeroSerie && (
                        <div className="font-mono text-[11px] text-slate-500 print:text-slate-600">VIN: {u.numeroSerie}</div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-100 print:text-slate-900">
                        {r.kmActual > 0 ? `${r.kmActual.toLocaleString()} km` : '—'}
                      </div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        {r.kmFechaUltima ? formatearFechaCorta(r.kmFechaUltima) : ''}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top space-y-1">
                      <div>{renderSemaforoBadge(r.mantenimiento.estado, r.mantenimiento.etiqueta)}</div>
                      <div className="font-mono tabular-nums text-slate-300 print:text-slate-800">
                        Próx: {r.proximoServicioKm !== null ? `${r.proximoServicioKm.toLocaleString()} km` : '—'} ·{' '}
                        {formatearFechaCorta(r.proximoServicioFecha)}
                      </div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">{r.mantenimiento.detalle}</div>
                    </td>

                    <td className="py-3 px-3 align-top space-y-1">
                      <div>{renderSemaforoBadge(r.verificacion.estado, r.verificacion.etiqueta)}</div>
                      <div className="text-slate-300 print:text-slate-800">
                        Hol: <strong>{u.holograma || '—'}</strong> · {u.ultimoPeriodoVerificado || '—'}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums print:text-slate-600">
                        {r.verificacion.detalle}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top space-y-1">
                      <div>{renderSemaforoBadge(r.seguro.estado, r.seguro.etiqueta)}</div>
                      <div className="text-slate-300 print:text-slate-800">
                        {u.aseguradora || '—'} · Pól: <span className="font-mono">{u.numeroPoliza || '—'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums print:text-slate-600">
                        Tel: {u.telefonoSiniestros || '—'} · {r.seguro.detalle}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top text-right font-mono tabular-nums">
                      <div className="font-bold text-emerald-400 print:text-slate-900">
                        ${r.gastoTotal.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        {r.totalServiciosCount + r.totalReparacionesCount} mov.
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Maintenance & Repairs Expense History */}
      <div id="historial-mantenimiento-tabla" className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 print:bg-white print:border-slate-300 print:text-slate-900">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800 print:border-slate-300">
          <div>
            <h4 className="text-sm font-bold text-slate-100 print:text-slate-900">
              Historial de Servicios Preventivos y Reparaciones
            </h4>
            <p className="text-xs text-slate-400 print:text-slate-600">
              Bitácora de intervenciones mecánicas y montos pagados por unidad.
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={busquedaHistorial}
                onChange={(e) => setBusquedaHistorial(e.target.value)}
                placeholder="Buscar concepto o taller..."
                className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500 w-56"
              />
            </div>
            <button
              type="button"
              onClick={() => handleOpenNewMant()}
              className="px-3 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
            >
              <Plus size={13} />
              <span>Nuevo</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/60 print:bg-slate-100 print:text-slate-700 print:border-slate-300">
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Unidad</th>
                <th className="py-2.5 px-3">Tipo</th>
                <th className="py-2.5 px-3">Concepto / Detalle</th>
                <th className="py-2.5 px-3">Taller</th>
                <th className="py-2.5 px-3 text-right">Kilometraje</th>
                <th className="py-2.5 px-3 text-right">Monto Pagado</th>
                <th className="py-2.5 px-3 text-center print:hidden">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 print:divide-slate-200">
              {historialFiltrado.map(reg => (
                <tr key={reg.id} className="hover:bg-slate-850/30 print:hover:bg-transparent">
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap print:text-slate-800">
                    {formatearFechaCorta(reg.fecha)}
                  </td>
                  <td className="py-3 px-3 font-bold text-slate-100 whitespace-nowrap print:text-slate-900">
                    {reg.unidadId}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={`font-semibold ${reg.tipo === 'SERVICIO_PREVENTIVO' ? 'text-teal-400 print:text-teal-800' : 'text-amber-400 print:text-amber-800'}`}>
                      {reg.tipo === 'SERVICIO_PREVENTIVO' ? 'Servicio Preventivo' : 'Reparación'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-200 print:text-slate-900">
                    <div className="font-medium">{reg.concepto}</div>
                    {reg.notas && <div className="text-[11px] text-slate-400 print:text-slate-600">{reg.notas}</div>}
                  </td>
                  <td className="py-3 px-3 text-slate-300 print:text-slate-800">
                    {reg.taller || '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap print:text-slate-800">
                    {reg.kilometraje ? `${Number(reg.kilometraje).toLocaleString()} km` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap print:text-slate-900">
                    ${Number(reg.monto || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-center print:hidden">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditMant(reg)}
                        className="p-1.5 text-slate-400 hover:text-teal-400 hover:bg-slate-800 rounded-lg cursor-pointer transition"
                        title="Editar registro"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMant(reg)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer transition"
                        title="Eliminar registro"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {historialFiltrado.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 text-xs">
                    Aún no hay servicios ni reparaciones registrados para este filtro. Haz clic en <strong>Registrar Servicio / Reparación</strong> para agregar el primero.
                  </td>
                </tr>
              )}
            </tbody>
            {historialFiltrado.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-800 bg-slate-950/60 font-bold print:bg-slate-100 print:border-slate-300">
                  <td colSpan={6} className="py-3 px-3 text-right text-slate-300 print:text-slate-800">
                    Total en historial mostrado ({historialFiltrado.length} registros):
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-400 print:text-slate-900">
                    ${kpis.gastoFiltrado.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="print:hidden"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* MODAL 1: EDIT UNIT DOSSIER */}
      {editingUnit && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget && !savingUnit) setEditingUnit(null); }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto print:hidden"
        >
          <form
            onSubmit={handleSaveUnit}
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-8 overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-100">Expediente de Unidad · {editingUnit.id}</h3>
                <p className="text-xs text-slate-400">Edición exclusiva de Administración</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Block 1: Datos Fijos */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-teal-400 tracking-wide">1. Datos Fijos de la Camioneta</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Nombre / ID de Unidad *</label>
                    <input
                      type="text"
                      required
                      value={formUnit.id}
                      onChange={(e) => setFormUnit(p => ({ ...p, id: e.target.value }))}
                      placeholder="Ej. Unidad 1"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Si cambias el nombre, su historial se migra automáticamente.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Placas *</label>
                    <input
                      type="text"
                      required
                      value={formUnit.placa}
                      onChange={(e) => setFormUnit(p => ({ ...p, placa: e.target.value }))}
                      placeholder="Ej. LH24076"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono uppercase focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Modelo / Marca</label>
                    <input
                      type="text"
                      value={formUnit.modelo}
                      onChange={(e) => setFormUnit(p => ({ ...p, modelo: e.target.value }))}
                      placeholder="Ej. Ford Transit / Nissan NP300"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Año</label>
                    <input
                      type="text"
                      value={formUnit.anio}
                      onChange={(e) => setFormUnit(p => ({ ...p, anio: e.target.value }))}
                      placeholder="Ej. 2022"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Número de Serie (VIN)</label>
                    <input
                      type="text"
                      value={formUnit.numeroSerie}
                      onChange={(e) => setFormUnit(p => ({ ...p, numeroSerie: e.target.value }))}
                      placeholder="17 caracteres alfanuméricos"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono uppercase focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>

              {/* Block 2: Mantenimiento */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-amber-400 tracking-wide">2. Parámetros de Mantenimiento</h4>
                  {editingUnitSummary && editingUnitSummary.kmActual > 0 && (
                    <span className="text-[11px] text-slate-400 font-mono">
                      Odómetro actual detectado: {editingUnitSummary.kmActual.toLocaleString()} km
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Km del Último Servicio</label>
                    <input
                      type="number"
                      min="0"
                      value={formUnit.kmUltimoServicio}
                      onChange={(e) => setFormUnit(p => ({ ...p, kmUltimoServicio: e.target.value }))}
                      placeholder="Ej. 65000"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Fecha del Último Servicio</label>
                    <input
                      type="date"
                      value={formUnit.fechaUltimoServicio}
                      onChange={(e) => setFormUnit(p => ({ ...p, fechaUltimoServicio: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Intervalo por Kilometraje (km)</label>
                    <input
                      type="number"
                      min="500"
                      step="500"
                      value={formUnit.intervaloServicioKm}
                      onChange={(e) => setFormUnit(p => ({ ...p, intervaloServicioKm: e.target.value }))}
                      placeholder="10000"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Intervalo por Tiempo (meses)</label>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={formUnit.intervaloServicioMeses}
                      onChange={(e) => setFormUnit(p => ({ ...p, intervaloServicioMeses: e.target.value }))}
                      placeholder="6"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Kilometraje Manual / Base (opcional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formUnit.kmActualManual}
                      onChange={(e) => setFormUnit(p => ({ ...p, kmActualManual: e.target.value }))}
                      placeholder="Déjalo vacío para tomar automáticamente la lectura de los choferes"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>

              {/* Block 3: Verificación */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <h4 className="text-xs font-bold text-indigo-400 tracking-wide">3. Verificación Vehicular</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Holograma</label>
                    <select
                      value={formUnit.holograma}
                      onChange={(e) => setFormUnit(p => ({ ...p, holograma: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    >
                      {HOLOGRAMA_OPCIONES.map(op => (
                        <option key={op || 'empty'} value={op}>{op || '-- Seleccionar --'}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Último Periodo Verificado</label>
                    <input
                      type="text"
                      value={formUnit.ultimoPeriodoVerificado}
                      onChange={(e) => setFormUnit(p => ({ ...p, ultimoPeriodoVerificado: e.target.value }))}
                      placeholder="Ej. 2do Semestre 2026"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Fecha Límite Siguiente</label>
                    <input
                      type="date"
                      value={formUnit.fechaLimiteVerificacion}
                      onChange={(e) => setFormUnit(p => ({ ...p, fechaLimiteVerificacion: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>

              {/* Block 4: Seguro Automotriz */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <h4 className="text-xs font-bold text-emerald-400 tracking-wide">4. Seguro Automotriz (Visible al chofer en emergencias)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Aseguradora</label>
                    <input
                      type="text"
                      value={formUnit.aseguradora}
                      onChange={(e) => setFormUnit(p => ({ ...p, aseguradora: e.target.value }))}
                      placeholder="Ej. Qualitas / GNP / AXA"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Número de Póliza</label>
                    <input
                      type="text"
                      value={formUnit.numeroPoliza}
                      onChange={(e) => setFormUnit(p => ({ ...p, numeroPoliza: e.target.value }))}
                      placeholder="Ej. 004-882910-1"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Teléfono de Siniestros</label>
                    <input
                      type="tel"
                      value={formUnit.telefonoSiniestros}
                      onChange={(e) => setFormUnit(p => ({ ...p, telefonoSiniestros: e.target.value }))}
                      placeholder="Ej. 800 800 2021"
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Fecha de Vencimiento</label>
                    <input
                      type="date"
                      value={formUnit.fechaVencimientoSeguro}
                      onChange={(e) => setFormUnit(p => ({ ...p, fechaVencimientoSeguro: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                disabled={savingUnit}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingUnit}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold cursor-pointer transition disabled:opacity-50"
              >
                {savingUnit ? 'Guardando...' : 'Guardar Expediente'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: REGISTER / EDIT MAINTENANCE OR REPAIR */}
      {mantModalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget && !savingMant) setMantModalOpen(false); }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto print:hidden"
        >
          <form
            onSubmit={handleSaveMant}
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-8 overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  {editingMantId ? 'Editar Servicio / Reparación' : 'Registrar Servicio o Reparación'}
                </h3>
                <p className="text-xs text-slate-400">Registra el mantenimiento y monto pagado en el historial</p>
              </div>
              <button
                type="button"
                onClick={() => setMantModalOpen(false)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Unidad *</label>
                  <select
                    required
                    value={formMant.unidadId}
                    onChange={(e) => setFormMant(p => ({ ...p, unidadId: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  >
                    <option value="">-- Seleccionar --</option>
                    {unidades.map(u => (
                      <option key={u.id} value={u.id}>{u.id} ({u.placa})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Tipo *</label>
                  <select
                    value={formMant.tipo}
                    onChange={(e) => setFormMant(p => ({ ...p, tipo: e.target.value as any }))}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  >
                    <option value="SERVICIO_PREVENTIVO">Servicio Preventivo (Afinación / Aceite)</option>
                    <option value="REPARACION">Reparación Correctiva</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={formMant.fecha}
                    onChange={(e) => setFormMant(p => ({ ...p, fecha: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Kilometraje al realizarlo</label>
                  <input
                    type="number"
                    min="0"
                    value={formMant.kilometraje}
                    onChange={(e) => setFormMant(p => ({ ...p, kilometraje: e.target.value }))}
                    placeholder="Ej. 75711"
                    className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Concepto / Trabajo Realizado *</label>
                <input
                  type="text"
                  required
                  value={formMant.concepto}
                  onChange={(e) => setFormMant(p => ({ ...p, concepto: e.target.value }))}
                  placeholder="Ej. Cambio de aceite, filtros y revisión de frenos"
                  className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Taller / Proveedor (opcional)</label>
                  <input
                    type="text"
                    value={formMant.taller}
                    onChange={(e) => setFormMant(p => ({ ...p, taller: e.target.value }))}
                    placeholder="Ej. Taller Mecánico López"
                    className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Monto Pagado (MXN) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formMant.monto}
                    onChange={(e) => setFormMant(p => ({ ...p, monto: e.target.value }))}
                    placeholder="Ej. 3850.00"
                    className="w-full bg-slate-950 border border-slate-800 text-emerald-400 font-bold text-xs rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Notas / Factura (opcional)</label>
                <textarea
                  rows={2}
                  value={formMant.notas}
                  onChange={(e) => setFormMant(p => ({ ...p, notas: e.target.value }))}
                  placeholder="No. de factura, garantía o detalles adicionales..."
                  className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>

              {formMant.tipo === 'SERVICIO_PREVENTIVO' && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formMant.actualizarUltimoServicio}
                    onChange={(e) => setFormMant(p => ({ ...p, actualizarUltimoServicio: e.target.checked }))}
                    className="mt-0.5 accent-teal-500"
                  />
                  <span className="text-xs text-slate-300 leading-relaxed">
                    Actualizar el <strong>último servicio</strong> de la camioneta con esta fecha y kilometraje (reinicia el contador para el próximo servicio).
                  </span>
                </label>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setMantModalOpen(false)}
                disabled={savingMant}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingMant}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold cursor-pointer transition disabled:opacity-50"
              >
                {savingMant ? 'Guardando...' : 'Guardar Registro'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
