/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLogistika, formatedDisplayDate, formatedDisplayDateTime, normalizarFecha } from '../context/LogistikaContext';
import { Pedido, Recoleccion, ChoferConfig, ProveedorConfig, PaqueteriaConfig, TiendaConfig, UnidadConfig } from '../types';
import { Truck, MapPin, Search, Plus, Settings, Eye, Clock, Calendar, CheckCircle2, ChevronRight, X, Edit2, Trash2, Camera, FileText, Fuel, DollarSign, AlertTriangle, Package, Phone } from 'lucide-react';
import Swal from 'sweetalert2';
import { ControlGasolina } from '../components/ControlGasolina';
import { SatisfaccionEntregaCard } from '../components/SatisfaccionEntregaCard';

export const Logistica: React.FC = () => {
  const {
    pedidos,
    recolecciones,
    choferes,
    proveedores,
    paqueterias,
    tiendas,
    unidades,
    cargasGasolina,
    reemplazarTablaDirecta,
    guardarUnidadFichaAdmin,
    guardarServicioConOrden,
    asignarPaqueteriaPedido,
    finalizarPedidoOficina,
    finalizarRecoleccionOficina,
    reportarIncidenciaRecoleccionOficina,
    reportarErrorCapturaPedido,
    obtenerSiguienteOrdenGlobal,
    crearNuevaRecoleccion,
    obtenerProyeccionRuta,
    // CRUD wrappers
    agregarChofer, editarChofer, eliminarChofer,
    agregarProveedor, editarProveedor, eliminarProveedor,
    guardarPaqueteria, eliminarPaqueteria,
    agregarTienda, editarTienda, eliminarTienda
  } = useLogistika();

  const [activeTab, setActiveTab] = useState<'ENTREGAS' | 'RECOLECCIONES' | 'GASOLINA'>('ENTREGAS');
  const [buscar, setBuscar] = useState('');
  const [filtroRapidoEntregas, setFiltroRapidoEntregas] = useState<'TODOS' | 'RECARGADO' | 'CORREGIR DATOS'>('TODOS');

  // Reportar Error de Captura (Logística -> Tienda)
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [errorPedido, setErrorPedido] = useState<Pedido | null>(null);
  const [errorMotivo, setErrorMotivo] = useState('Dirección incorrecta o incompleta');
  const [errorDetalle, setErrorDetalle] = useState('');

  // Settings dropdown
  const [showSettings, setShowSettings] = useState(false);
  const [activeCatalog, setActiveCatalog] = useState<'CHOFERES' | 'PROVEEDORES' | 'PAQUETERIAS' | 'TIENDAS' | 'UNIDADES' | null>(null);

  // Assignment Modal States
  const [entregasModalOpen, setEntregasModalOpen] = useState(false);
  const [selectedPedido, setSelectedPedido] = useState<Pedido | null>(null);
  const [editModalidadEnvio, setEditModalidadEnvio] = useState<'CHOFER' | 'PAQUETERIA'>('CHOFER');
  const [editFechaEnvio, setEditFechaEnvio] = useState('');
  const [editChofer, setEditChofer] = useState('');
  const [editEstatusLog, setEditEstatusLog] = useState('REVISADO');
  const [editOrden, setEditOrden] = useState<number | ''>('');
  const [editObsLog, setEditObsLog] = useState('');
  const [editPaqueteria, setEditPaqueteria] = useState('');
  const [editPaqueteriaOtra, setEditPaqueteriaOtra] = useState('');
  const [editPaqueteriaCosto, setEditPaqueteriaCosto] = useState('');
  const [editPaqueteriaGuia, setEditPaqueteriaGuia] = useState('');

  // Assignment Recoleccion Modal States
  const [recsModalOpen, setRecsModalOpen] = useState(false);
  const [selectedRec, setSelectedRec] = useState<Recoleccion | null>(null);
  const [editChoferRec, setEditChoferRec] = useState('');
  const [editFechaRec, setEditFechaRec] = useState('');
  const [editEstatusRec, setEditEstatusRec] = useState('REVISADO');
  const [editOrdenRec, setEditOrdenRec] = useState<number | ''>('');

  // Reportar Incidencia en Recolección (Logística)
  const [recIncidenciaModalOpen, setRecIncidenciaModalOpen] = useState(false);
  const [recIncidenciaTarget, setRecIncidenciaTarget] = useState<Recoleccion | null>(null);
  const [recIncidenciaMotivo, setRecIncidenciaMotivo] = useState('Material retrasado o sin stock con proveedor');
  const [recIncidenciaDetalle, setRecIncidenciaDetalle] = useState('');
  const [recIncidenciaReprogramar, setRecIncidenciaReprogramar] = useState(true);

  // Nueva Recolección Modal
  const [nuevaRecOpen, setNuevaRecOpen] = useState(false);
  const [newFolio, setNewFolio] = useState('');
  const [newProveedor, setNewProveedor] = useState('');
  const [newDireccion, setNewDireccion] = useState('');
  const [newReferencias, setNewReferencias] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [sugProvs, setSugProvs] = useState<any[]>([]);

  // Proy / Cronograma modal
  const [cronoOpen, setCronoOpen] = useState(false);
  const [cronoChofer, setCronoChofer] = useState('');
  const [cronoData, setCronoData] = useState<any>(null);

  // Catalog CRUD Modal Helper states
  const [catalogsNewName, setCatalogsNewName] = useState('');
  const [catalogsNewAddress, setCatalogsNewAddress] = useState('');
  const [catalogsNewRefOrSiglas, setCatalogsNewRefOrSiglas] = useState('');
  const [catalogsNewPlaca, setCatalogsNewPlaca] = useState('');
  const [catalogsNewRendimiento, setCatalogsNewRendimiento] = useState('10.0');
  const [catalogsNewPrecioCombustible, setCatalogsNewPrecioCombustible] = useState('24.50');
  const [editingItemIdx, setEditingItemIdx] = useState<number | null>(null);

  const recargadosCount = pedidos.filter(p => p.estatus.toUpperCase() === 'RECARGADO').length;
  const corregirDatosCount = pedidos.filter(p => p.estatus.toUpperCase() === 'CORREGIR DATOS').length;

  // Filtering list based on sheet logic
  const displayPedidos = pedidos.filter(p => {
    // Only matching pending logistics statuses
    const estatusPermitidos = ["RECARGADO", "CORREGIR DATOS", "CARGADO", "ENTREGA INMEDIATA", "REVISADO", "PROGRAMADO", "EN RUTA", "EN PAQUETERÍA", "FINALIZADO", "EN PROCESO / COMPRA", "PARCIAL", "PENDIENTE", "REPROGRAMAR POR INCIDENCIA"];
    if (!estatusPermitidos.includes(p.estatus.toUpperCase())) return false;
    if (filtroRapidoEntregas !== 'TODOS' && p.estatus.toUpperCase() !== filtroRapidoEntregas) return false;
    return true;
  }).filter(p => {
    const q = buscar.toLowerCase();
    return p.ticket.toLowerCase().includes(q) ||
           p.tienda.toLowerCase().includes(q) ||
           p.cliente.toLowerCase().includes(q) ||
           p.estatus.toLowerCase().includes(q) ||
           (p.chofer || '').toLowerCase().includes(q) ||
           (p.paqueteriaNombre || '').toLowerCase().includes(q) ||
           (p.paqueteriaGuia || '').toLowerCase().includes(q);
  }).sort((a, b) => {
    const aRec = a.estatus.toUpperCase() === 'RECARGADO' ? 0 : 1;
    const bRec = b.estatus.toUpperCase() === 'RECARGADO' ? 0 : 1;
    return aRec - bRec;
  });

  const displayRecs = recolecciones.filter(r => {
    const q = buscar.toLowerCase();
    return r.id.toLowerCase().includes(q) ||
           r.proveedor.toLowerCase().includes(q) ||
           r.material.toLowerCase().includes(q) ||
           r.estatus.toLowerCase().includes(q) ||
           (r.chofer || '').toLowerCase().includes(q);
  });

  const getTodayMexicoStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());

  // OPEN EDIT FOR DELIVERY SERVICES
  const handleOpenEntrega = (p: Pedido) => {
    setSelectedPedido(p);
    const isPaq = p.tipoEnvio === 'PAQUETERIA' || p.estatus === 'EN PAQUETERÍA' || Boolean(p.paqueteriaNombre);
    setEditModalidadEnvio(isPaq ? 'PAQUETERIA' : 'CHOFER');
    setEditFechaEnvio(p.dateenv ? normalizarFecha(p.dateenv) : getTodayMexicoStr());
    setEditChofer(p.chofer || '');
    setEditEstatusLog(
      p.estatus === 'REPROGRAMAR POR INCIDENCIA'
        ? 'PROGRAMADO'
        : (isPaq && !['EN PAQUETERÍA', 'PROGRAMADO', 'FINALIZADO'].includes(p.estatus) ? 'EN PAQUETERÍA' : p.estatus)
    );
    setEditOrden(p.orden || '');
    setEditObsLog(p.obsLogistica || '');

    const paqNom = (p.paqueteriaNombre || '').trim().toUpperCase();
    if (paqNom) {
      const enCatalogo = paqueterias.find(x => x.nombre.toUpperCase() === paqNom);
      if (enCatalogo) {
        setEditPaqueteria(enCatalogo.nombre);
        setEditPaqueteriaOtra('');
      } else {
        setEditPaqueteria('__OTRA__');
        setEditPaqueteriaOtra(paqNom);
      }
    } else {
      setEditPaqueteria(paqueterias[0]?.nombre || '__OTRA__');
      setEditPaqueteriaOtra('');
    }
    setEditPaqueteriaCosto(p.paqueteriaCosto !== undefined && p.paqueteriaCosto !== null && p.paqueteriaCosto > 0 ? String(p.paqueteriaCosto) : '');
    setEditPaqueteriaGuia(p.paqueteriaGuia || '');
    setEntregasModalOpen(true);
  };

  const handleSwitchModalidad = (mod: 'CHOFER' | 'PAQUETERIA') => {
    setEditModalidadEnvio(mod);
    if (mod === 'PAQUETERIA') {
      if (!editFechaEnvio) setEditFechaEnvio(getTodayMexicoStr());
      if (!editPaqueteria) setEditPaqueteria(paqueterias[0]?.nombre || '__OTRA__');
      if (!['EN PAQUETERÍA', 'PROGRAMADO', 'FINALIZADO'].includes(editEstatusLog)) {
        setEditEstatusLog('EN PAQUETERÍA');
      }
    } else {
      if (!['REVISADO', 'PROGRAMADO', 'REPROGRAMAR POR INCIDENCIA'].includes(editEstatusLog)) {
        setEditEstatusLog('PROGRAMADO');
      }
    }
  };

  const handleEntregaChangeDriver = (chofer: string, fecha?: string) => {
    setEditChofer(chofer);
    if (fecha !== undefined) {
      setEditFechaEnvio(fecha);
    }
    const targetFecha = fecha !== undefined ? fecha : editFechaEnvio;
    if (chofer && targetFecha) {
      const sig = obtenerSiguienteOrdenGlobal(chofer, targetFecha);
      setEditOrden(sig <= 10 ? sig : '');
    }
  };

  const handleEntregaSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPedido) return;

    if (editModalidadEnvio === 'PAQUETERIA') {
      const paqNombre = editPaqueteria === '__OTRA__'
        ? editPaqueteriaOtra.trim().toUpperCase()
        : editPaqueteria.trim().toUpperCase();
      if (!paqNombre) {
        Swal.fire({ icon: 'warning', title: 'Falta paquetería', text: 'Seleccione o escriba el nombre de la paquetería.', background: '#0d1b2a', color: '#fff' });
        return;
      }
      if (!editFechaEnvio) {
        Swal.fire({ icon: 'warning', title: 'Falta fecha', text: 'Indique la fecha de envío por paquetería.', background: '#0d1b2a', color: '#fff' });
        return;
      }
      const costoClean = editPaqueteriaCosto.replace(/,/g, '.').trim();
      const costoNum = costoClean === '' ? NaN : Number(costoClean);
      if (isNaN(costoNum) || costoNum < 0) {
        Swal.fire({ icon: 'warning', title: 'Costo inválido', text: 'Ingrese el costo del envío en MXN (puede ser 0 si no aplica).', background: '#0d1b2a', color: '#fff' });
        return;
      }

      const estPaq = (['EN PAQUETERÍA', 'PROGRAMADO', 'FINALIZADO'].includes(editEstatusLog) ? editEstatusLog : 'EN PAQUETERÍA') as 'EN PAQUETERÍA' | 'PROGRAMADO' | 'FINALIZADO';
      const resPaq = asignarPaqueteriaPedido({
        ticket: selectedPedido.ticket,
        paqueteriaNombre: paqNombre,
        paqueteriaCosto: costoNum,
        paqueteriaGuia: editPaqueteriaGuia,
        fechaEnvio: editFechaEnvio,
        estatus: estPaq,
        obs: editObsLog
      });

      if (resPaq.ok) {
        setEntregasModalOpen(false);
        Swal.fire({
          icon: 'success',
          title: 'Paquetería Asignada',
          text: `${paqNombre} · $${costoNum.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`,
          timer: 1800,
          showConfirmButton: false,
          background: '#0d1b2a',
          color: '#f8fafc'
        });
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: resPaq.msg || 'No se pudo asignar la paquetería.', background: '#0d1b2a', color: '#fff' });
      }
      return;
    }

    if (editEstatusLog !== 'REVISADO' && editEstatusLog !== 'REPROGRAMAR POR INCIDENCIA' && (!editChofer || !editFechaEnvio)) {
      Swal.fire({ icon: 'warning', title: 'Datos incompletos', text: 'Chofer y Fecha de Envío son obligatorios para programar la entrega.', background: '#0d1b2a', color: '#fff' });
      return;
    }

    const res = guardarServicioConOrden({
      id: selectedPedido.ticket,
      hoja: 'ENTREGAS',
      chofer: editChofer,
      fecha: editFechaEnvio,
      estatus: editEstatusLog,
      orden: editOrden,
      obs: editObsLog
    });

    if (res.ok) {
      setEntregasModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: '¡Ruta Guardada!',
        text: `Secuencia de servicio: ${res.ordenFinal || 'Sin orden'}`,
        timer: 1500,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#f8fafc'
      });
    } else {
      Swal.fire({ icon: 'error', title: 'Error', text: res.msg || 'No se pudo programar el envío', background: '#0d1b2a', color: '#fff' });
    }
  };

  const handleFinalizarOficina = (p: Pedido) => {
    const esPaq = p.tipoEnvio === 'PAQUETERIA' || p.estatus === 'EN PAQUETERÍA' || Boolean(p.paqueteriaNombre);
    Swal.fire({
      title: `Finalizar Pedido #${p.ticket}`,
      html: `
        <div class="text-left space-y-3 text-xs">
          <p class="text-slate-300">
            Cliente: <strong class="text-white">${p.cliente}</strong>
            ${esPaq && p.paqueteriaNombre ? `<br/>Paquetería: <strong class="text-sky-300">${p.paqueteriaNombre}</strong>` : p.chofer ? `<br/>Chofer: <strong class="text-teal-300">${p.chofer}</strong>` : ''}
          </p>
          <div>
            <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">¿Quién recibió? (Opcional)</label>
            <input id="swal-rec" class="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 text-xs uppercase" placeholder="Ej: Cliente confirmó recepción" value="${(p.receptor || '').replace(/"/g, '&quot;')}" />
          </div>
          <div>
            <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Nota de cierre en oficina (Opcional)</label>
            <textarea id="swal-nota" rows="2" class="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 text-xs" placeholder="Ej: Confirmado por teléfono / guía entregada..."></textarea>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirmar Finalizado',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#059669',
      cancelButtonColor: '#475569',
      background: '#0d1b2a',
      color: '#fff',
      preConfirm: () => {
        const rec = (document.getElementById('swal-rec') as HTMLInputElement)?.value || '';
        const nota = (document.getElementById('swal-nota') as HTMLTextAreaElement)?.value || '';
        return { rec, nota };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const res = finalizarPedidoOficina({
          ticket: p.ticket,
          receptor: result.value.rec,
          comentario: result.value.nota,
          origen: 'LOGISTICA'
        });
        if (res.ok) {
          Swal.fire({
            icon: 'success',
            title: 'Pedido Finalizado',
            text: `Ticket #${p.ticket} marcado como FINALIZADO desde Logística.`,
            timer: 1600,
            showConfirmButton: false,
            background: '#0d1b2a',
            color: '#fff'
          });
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: res.msg || 'No se pudo finalizar.', background: '#0d1b2a', color: '#fff' });
        }
      }
    });
  };

  const handleFinalizarRecoleccionOficina = (r: Recoleccion) => {
    const esc = (str: string) =>
      str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    Swal.fire({
      title: `Finalizar Recolección ${esc(r.id)}`,
      html: `
        <div class="text-left space-y-3 text-xs">
          <p class="text-slate-300">
            Proveedor: <strong class="text-white">${esc(r.proveedor)}</strong>
            ${r.chofer ? `<br/>Chofer: <strong class="text-teal-300">${esc(r.chofer)}</strong>` : ''}
            <br/>Material: <span class="text-slate-200">${esc(r.material)}</span>
          </p>
          <div>
            <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Nota de cierre en oficina (Opcional)</label>
            <textarea id="swal-rec-nota" rows="2" class="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 text-xs" placeholder="Ej: Material recibido en bodega / confirmado con proveedor..."></textarea>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirmar Finalizado',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#059669',
      cancelButtonColor: '#475569',
      background: '#0d1b2a',
      color: '#fff',
      preConfirm: () => {
        const nota = (document.getElementById('swal-rec-nota') as HTMLTextAreaElement)?.value || '';
        return { nota };
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        const res = finalizarRecoleccionOficina({
          id: r.id,
          comentario: result.value.nota,
          origen: 'LOGISTICA'
        });
        if (res.ok) {
          Swal.fire({
            icon: 'success',
            title: 'Recolección Finalizada',
            text: `Folio ${r.id} marcado como FINALIZADO desde Logística.`,
            timer: 1600,
            showConfirmButton: false,
            background: '#0d1b2a',
            color: '#fff'
          });
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: res.msg || 'No se pudo finalizar.', background: '#0d1b2a', color: '#fff' });
        }
      }
    });
  };

  const handleOpenReportarError = (p: Pedido) => {
    setErrorPedido(p);
    setErrorMotivo(p.errorCapturaMotivo || 'Dirección incorrecta o incompleta');
    setErrorDetalle(p.errorCapturaDetalle || '');
    setErrorModalOpen(true);
  };

  const handleSaveReportarError = (e: React.FormEvent) => {
    e.preventDefault();
    if (!errorPedido) return;
    if (!errorDetalle.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Falta aclaración',
        text: 'Escribe qué dato está mal (ej. falta calle, teléfono incorrecto, etc.) para que Tienda sepa qué corregir.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    const res = reportarErrorCapturaPedido({
      ticket: errorPedido.ticket,
      motivo: errorMotivo,
      detalle: errorDetalle,
      origen: 'LOGISTICA'
    });

    if (res.ok) {
      setErrorModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: 'Incidencia enviada a Tienda',
        text: `Ticket #${errorPedido.ticket} marcado como CORREGIR DATOS para ${errorPedido.tienda}.`,
        timer: 2000,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      Swal.fire({ icon: 'error', title: 'Error', text: res.msg || 'No se pudo registrar el reporte.', background: '#0d1b2a', color: '#fff' });
    }
  };

  // OPEN EDIT FOR RECOLLECTIONS SERVICES
  const handleOpenRec = (r: Recoleccion) => {
    setSelectedRec(r);
    setEditChoferRec(r.chofer || '');
    // Translate date display safely
    setEditFechaRec(r.fechaReal || r.fechaDisponible || '');
    setEditEstatusRec(r.estatus === 'REPROGRAMAR POR INCIDENCIA' ? 'PROGRAMADO' : r.estatus);
    setEditOrdenRec(r.orden || '');
    setRecsModalOpen(true);
  };

  const handleOpenRecIncidencia = (r: Recoleccion) => {
    const yaFinalizada = r.estatus === 'FINALIZADO' || r.estatus === 'RECOLECTADO';
    setRecIncidenciaTarget(r);
    setRecIncidenciaMotivo(r.incidenciaMotivo || 'Material retrasado o sin stock con proveedor');
    setRecIncidenciaDetalle(r.incidenciaDetalle || '');
    setRecIncidenciaReprogramar(!yaFinalizada);
    setRecIncidenciaModalOpen(true);
  };

  const handleSaveRecIncidencia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recIncidenciaTarget) return;
    if (!recIncidenciaDetalle.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Falta comentario',
        text: 'Escribe qué incidencia ocurrió con la recolección para dejar registro.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    const res = reportarIncidenciaRecoleccionOficina({
      id: recIncidenciaTarget.id,
      motivo: recIncidenciaMotivo,
      detalle: recIncidenciaDetalle,
      reprogramar: recIncidenciaReprogramar,
      origen: 'LOGISTICA'
    });

    if (res.ok) {
      setRecIncidenciaModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: 'Incidencia Registrada',
        text: recIncidenciaReprogramar
          ? `Recolección ${recIncidenciaTarget.id} marcada como REPROGRAMAR POR INCIDENCIA.`
          : `Incidencia guardada en la recolección ${recIncidenciaTarget.id}.`,
        timer: 1800,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: res.msg || 'No se pudo guardar la incidencia.',
        background: '#0d1b2a',
        color: '#fff'
      });
    }
  };

  const handleRecChangeDriver = (chofer: string, fecha?: string) => {
    setEditChoferRec(chofer);
    if (fecha !== undefined) {
      setEditFechaRec(fecha);
    }
    const targetFecha = fecha !== undefined ? fecha : editFechaRec;
    if (chofer && targetFecha) {
      const sig = obtenerSiguienteOrdenGlobal(chofer, targetFecha);
      setEditOrdenRec(sig);
    }
  };

  const handleRecSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRec) return;

    if (editEstatusRec !== 'REVISADO' && editEstatusRec !== 'REPROGRAMAR POR INCIDENCIA' && (!editChoferRec || !editFechaRec)) {
      Swal.fire({
        icon: 'warning',
        title: 'Datos incompletos',
        text: 'Chofer y Fecha para recolección son obligatorios para programar.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    const res = guardarServicioConOrden({
      id: selectedRec.id,
      hoja: 'RECOLECCIONES',
      chofer: editChoferRec,
      fecha: editFechaRec,
      estatus: editEstatusRec,
      orden: editOrdenRec
    });

    if (res.ok) {
      setRecsModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: '¡Recolección Actualizada!',
        text: editChoferRec ? `Asignado a chofer: ${editChoferRec}` : `Estatus: ${editEstatusRec}`,
        timer: 1500,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#f8fafc'
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: res.msg || 'No se pudo guardar la recolección',
        background: '#0d1b2a',
        color: '#fff'
      });
    }
  };

  // NEW RECOLLECTION BY LOGISTICS
  const handleOpenNuevaRecLog = () => {
    setNewFolio('');
    setNewProveedor('');
    setNewDireccion('');
    setNewReferencias('');
    setNewMaterial('');
    setNuevaRecOpen(true);
  };

  const handleProvLogChange = (val: string) => {
    setNewProveedor(val);
    if (val.length > 1) {
      const q = val.toUpperCase();
      const matchProvs = proveedores
        .filter(p => p.nombre.toUpperCase().includes(q))
        .map(p => ({ ...p, _tipoSug: 'PROVEEDOR' }));
      const matchPaqs = paqueterias
        .filter(pq => pq.nombre.toUpperCase().includes(q))
        .map(pq => ({
          nombre: pq.nombre,
          direccion: pq.direccion || '',
          referencia: pq.telefono ? `TEL: ${pq.telefono}` : '',
          _tipoSug: 'PAQUETERÍA'
        }));
      setSugProvs([...matchProvs, ...matchPaqs]);
    } else {
      setSugProvs([]);
    }
  };

  const selectProvLogSug = (p: any) => {
    setNewProveedor(p.nombre);
    setNewDireccion(p.direccion || '');
    setNewReferencias(p.referencia || '');
    setSugProvs([]);
  };

  const handleNuevaRecLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolio.trim()) return;

    const res = crearNuevaRecoleccion({
      id: `REC-${newFolio.trim().toUpperCase()}`,
      proveedor: newProveedor,
      direccion: newDireccion,
      referencias: newReferencias,
      material: newMaterial,
      solicitante: 'LOGISTICA'
    });

    if (res) {
      setNuevaRecOpen(false);
      Swal.fire({
        icon: 'success',
        title: '¡Recolección Creada!',
        text: 'Agendada en base de datos.',
        timer: 1500,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#f8fafc'
      });
    } else {
      alert('Error al guardar recolección');
    }
  };

  // TIMETRUCK PROJECTION TRIGGER
  const handleLaunchSimulation = (chofer: string, targetDate: string) => {
    const res = obtenerProyeccionRuta(chofer, targetDate);
    setCronoChofer(chofer);
    setCronoData(res);
    setCronoOpen(true);
  };

  // --- CATALOG CRUD OPERATIONS HANDLERS ---
  const handleCatalogAddClick = () => {
    if (!catalogsNewName.trim()) return;

    if (activeCatalog === 'CHOFERES') {
      agregarChofer(catalogsNewName);
    } else if (activeCatalog === 'PROVEEDORES') {
      if (!catalogsNewAddress.trim()) return;
      agregarProveedor({
        nombre: catalogsNewName,
        direccion: catalogsNewAddress,
        referencia: catalogsNewRefOrSiglas
      });
    } else if (activeCatalog === 'PAQUETERIAS') {
      guardarPaqueteria({
        nombre: catalogsNewName,
        direccion: catalogsNewAddress,
        telefono: catalogsNewRefOrSiglas
      }).then(res => {
        if (res.success) {
          Swal.fire({ icon: 'success', title: 'Paquetería Agregada', background: '#0d1b2a', color: '#fff', timer: 1400, showConfirmButton: false });
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: res.error || 'No se pudo guardar.', background: '#0d1b2a', color: '#fff' });
        }
      });
    } else if (activeCatalog === 'TIENDAS') {
      if (!catalogsNewAddress.trim() || !catalogsNewRefOrSiglas.trim()) return;
      agregarTienda({
        nombre: catalogsNewName,
        direccion: catalogsNewAddress,
        siglas: catalogsNewRefOrSiglas
      });
    } else if (activeCatalog === 'UNIDADES') {
      if (!catalogsNewPlaca.trim()) return;
      if (unidades.some(u => u.id.toLowerCase() === catalogsNewName.trim().toLowerCase())) {
        Swal.fire('Error', 'Ya existe una unidad con ese ID/Nombre', 'error');
        return;
      }
      const newU: UnidadConfig = {
        id: catalogsNewName.trim(),
        placa: catalogsNewPlaca.trim(),
        rendimiento: Number(catalogsNewRendimiento) || 10.0,
        combustiblePrecio: Number(catalogsNewPrecioCombustible) || 24.50
      };
      guardarUnidadFichaAdmin(newU).then(res => {
        if (res.success) {
          Swal.fire({ icon: 'success', title: 'Unidad Creada', text: 'Se ha añadido la nueva unidad.', background: '#0d1b2a', color: '#fff', timer: 1500 });
        } else {
          Swal.fire('Error', res.error || 'No se pudo crear la unidad.', 'error');
        }
      });
    }

    setCatalogsNewName('');
    setCatalogsNewAddress('');
    setCatalogsNewRefOrSiglas('');
    setCatalogsNewPlaca('');
    setCatalogsNewRendimiento('10.0');
    setCatalogsNewPrecioCombustible('24.50');
    setEditingItemIdx(null);
  };

  const handleCatalogEditClick = (idx: number, item: any) => {
    setEditingItemIdx(idx);
    setCatalogsNewName(item.nombre || item.id || item || '');
    setCatalogsNewAddress(item.direccion || '');
    setCatalogsNewRefOrSiglas(item.referencia || item.telefono || item.siglas || '');
    setCatalogsNewPlaca(item.placa || '');
    setCatalogsNewRendimiento(item.rendimiento !== undefined ? String(item.rendimiento) : '10.0');
    setCatalogsNewPrecioCombustible(item.combustiblePrecio !== undefined ? String(item.combustiblePrecio) : '24.50');
  };

  const handleCatalogUpdateClick = (idx: number) => {
    // translate index to 1-indexed Sheet matching row
    const fila = idx + 2; 

    if (activeCatalog === 'CHOFERES') {
      editarChofer(fila, catalogsNewName);
    } else if (activeCatalog === 'PROVEEDORES') {
      editarProveedor(fila, {
        nombre: catalogsNewName,
        direccion: catalogsNewAddress,
        referencia: catalogsNewRefOrSiglas
      });
    } else if (activeCatalog === 'PAQUETERIAS') {
      const target = paqueterias[idx];
      if (target) {
        guardarPaqueteria(
          {
            id: target.id,
            nombre: catalogsNewName,
            direccion: catalogsNewAddress,
            telefono: catalogsNewRefOrSiglas
          },
          target.id
        ).then(res => {
          if (res.success) {
            Swal.fire({ icon: 'success', title: 'Paquetería Actualizada', background: '#0d1b2a', color: '#fff', timer: 1400, showConfirmButton: false });
          } else {
            Swal.fire({ icon: 'error', title: 'Error', text: res.error || 'No se pudo actualizar.', background: '#0d1b2a', color: '#fff' });
          }
        });
      }
    } else if (activeCatalog === 'TIENDAS') {
      editarTienda(fila, {
        nombre: catalogsNewName,
        direccion: catalogsNewAddress,
        siglas: catalogsNewRefOrSiglas
      });
    } else if (activeCatalog === 'UNIDADES') {
      const originalId = unidades[idx].id;
      const updatedU: UnidadConfig = {
        ...unidades[idx],
        id: catalogsNewName.trim() || originalId,
        placa: catalogsNewPlaca.trim(),
        rendimiento: Number(catalogsNewRendimiento) || 10.0,
        combustiblePrecio: Number(catalogsNewPrecioCombustible) || 24.50
      };
      guardarUnidadFichaAdmin(updatedU, originalId).then(res => {
        if (res.success) {
          const moved = (res.renamedLogs || 0) + (res.renamedMants || 0);
          Swal.fire({
            icon: 'success',
            title: 'Unidad Actualizada',
            text: updatedU.id !== originalId
              ? `Se actualizó el vehículo y ${moved} registros históricos.`
              : 'Se han guardado los cambios del vehículo.',
            background: '#0d1b2a',
            color: '#fff',
            timer: updatedU.id !== originalId ? 2200 : 1500
          });
        } else {
          Swal.fire('Error', res.error || 'No se pudo actualizar la unidad.', 'error');
        }
      });
    }

    setCatalogsNewName('');
    setCatalogsNewAddress('');
    setCatalogsNewRefOrSiglas('');
    setCatalogsNewPlaca('');
    setCatalogsNewRendimiento('10.0');
    setCatalogsNewPrecioCombustible('24.50');
    setEditingItemIdx(null);
  };

  const handleCatalogDelete = (idx: number) => {
    Swal.fire({
      title: '¿Eliminar registro?',
      text: 'Se eliminará permanentemente este elemento del catálogo.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#475569',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      background: '#0d1b2a',
      color: '#fff'
    }).then((result) => {
      if (!result.isConfirmed) return;
      const fila = idx + 2;
      if (activeCatalog === 'CHOFERES') {
        eliminarChofer(fila);
      } else if (activeCatalog === 'PROVEEDORES') {
        eliminarProveedor(fila);
      } else if (activeCatalog === 'PAQUETERIAS') {
        const target = paqueterias[idx];
        if (target) {
          eliminarPaqueteria(target.id).then(res => {
            if (res.success) {
              Swal.fire({ icon: 'success', title: 'Paquetería Eliminada', background: '#0d1b2a', color: '#fff', timer: 1300, showConfirmButton: false });
            }
          });
        }
      } else if (activeCatalog === 'TIENDAS') {
        eliminarTienda(fila);
      } else if (activeCatalog === 'UNIDADES') {
        const nuevas = unidades.filter((_, i) => i !== idx);
        const res = reemplazarTablaDirecta('DB_UNIDADES', nuevas);
        if (res.success) {
          Swal.fire({ icon: 'success', title: 'Unidad Eliminada', background: '#0d1b2a', color: '#fff', timer: 1500 });
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Tab Control with Tools */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900/40 p-3.5 rounded-xl border border-slate-800">
        <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800/80 w-full md:w-auto">
          <button 
            onClick={() => { setActiveTab('ENTREGAS'); setBuscar(''); }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all w-full md:w-auto ${
              activeTab === 'ENTREGAS' ? 'bg-teal-600 text-white shadow shadow-teal-900/20' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Truck size={14} />
            Entregas
            <span className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full transition-all ${
              activeTab === 'ENTREGAS' ? 'bg-white/20 text-white' : 'bg-slate-900 text-slate-400'
            }`}>
              {pedidos.length}
            </span>
          </button>
          <button 
            onClick={() => { setActiveTab('RECOLECCIONES'); setBuscar(''); }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all w-full md:w-auto ${
              activeTab === 'RECOLECCIONES' ? 'bg-teal-600 text-white shadow shadow-teal-900/20' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Clock size={14} />
            Recolecciones
            <span className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full transition-all ${
              activeTab === 'RECOLECCIONES' ? 'bg-white/20 text-white' : 'bg-slate-900 text-slate-400'
            }`}>
              {recolecciones.length}
            </span>
          </button>
        </div>

        {/* Adjustments floating toggle bar */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {activeTab === 'RECOLECCIONES' && (
            <button 
              onClick={handleOpenNuevaRecLog}
              className="bg-emerald-600 hover:bg-emerald-555 text-white font-bold py-2.5 px-4 rounded-lg text-xs uppercase tracking-wide transition inline-flex items-center gap-1.5 shrink-0 justify-center cursor-pointer shadow-md"
            >
              <Plus size={14} />
              Nueva Recolección
            </button>
          )}

          <button
            type="button"
            onClick={() => { setActiveTab('GASOLINA'); setShowSettings(false); setBuscar(''); }}
            className={`font-bold py-2.5 px-3.5 rounded-lg flex items-center justify-center gap-1.5 transition text-xs uppercase cursor-pointer whitespace-nowrap shrink-0 border ${
              activeTab === 'GASOLINA'
                ? 'bg-amber-600 text-white border-amber-500 shadow shadow-amber-950/30'
                : 'bg-slate-850 hover:bg-slate-800 border-slate-700 hover:text-amber-400 text-slate-300'
            }`}
          >
            <Fuel size={15} />
            <span>Gasolina</span>
            <span className={`ml-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full ${
              activeTab === 'GASOLINA' ? 'bg-white/20 text-white' : 'bg-slate-900 text-slate-400'
            }`}>
              {cargasGasolina.length}
            </span>
          </button>

          <div className="relative flex-1 md:flex-initial">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className="bg-slate-850 hover:bg-slate-800 border border-slate-700 hover:text-teal-400 text-slate-300 font-bold p-2.5 rounded-lg flex items-center justify-center gap-1.5 transition text-xs uppercase w-full md:w-auto cursor-pointer whitespace-nowrap"
            >
              <Settings size={15} />
              🔧 Catálogos
            </button>

            {/* Dropdown Menu */}
            {showSettings && (
              <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-750 rounded-xl shadow-2xl z-40 overflow-hidden divide-y divide-slate-800">
                <span className="block px-4 py-2 text-[10px] text-teal-400 font-black tracking-widest uppercase">
                  ADMINISTRAR
                </span>
                <button 
                  onClick={() => { setActiveCatalog('CHOFERES'); setShowSettings(false); }}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  🚚 Choferes
                </button>
                <button 
                  onClick={() => { setActiveCatalog('PROVEEDORES'); setShowSettings(false); }}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  🏢 Proveedores
                </button>
                <button 
                  onClick={() => { setActiveCatalog('PAQUETERIAS'); setShowSettings(false); }}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  📦 Paqueterías
                </button>
                <button 
                  onClick={() => { setActiveCatalog('TIENDAS'); setShowSettings(false); }}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  🏪 Tiendas
                </button>
                <button 
                  onClick={() => { setActiveCatalog('UNIDADES'); setShowSettings(false); }}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                >
                  🚚 Unidades / Camionetas
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick notification banners for RECARGADO / CORREGIR DATOS in Entregas */}
      {activeTab === 'ENTREGAS' && (recargadosCount > 0 || corregirDatosCount > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recargadosCount > 0 && (
            <button
              type="button"
              onClick={() => setFiltroRapidoEntregas(prev => prev === 'RECARGADO' ? 'TODOS' : 'RECARGADO')}
              className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                filtroRapidoEntregas === 'RECARGADO'
                  ? 'bg-cyan-950/60 border-cyan-400 text-cyan-100'
                  : 'bg-cyan-950/25 border-cyan-800/70 hover:border-cyan-600 text-cyan-200'
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <CheckCircle2 size={16} className="text-cyan-400 shrink-0" />
                <span>
                  {recargadosCount} {recargadosCount === 1 ? 'pedido corregido por Tienda' : 'pedidos corregidos por Tienda'} (RECARGADO) listo{recargadosCount === 1 ? '' : 's'} para asignar
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-cyan-900/70 border border-cyan-600 px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap">
                {filtroRapidoEntregas === 'RECARGADO' ? 'Ver todos' : 'Filtrar'}
              </span>
            </button>
          )}

          {corregirDatosCount > 0 && (
            <button
              type="button"
              onClick={() => setFiltroRapidoEntregas(prev => prev === 'CORREGIR DATOS' ? 'TODOS' : 'CORREGIR DATOS')}
              className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                filtroRapidoEntregas === 'CORREGIR DATOS'
                  ? 'bg-rose-950/60 border-rose-400 text-rose-100'
                  : 'bg-rose-950/25 border-rose-900/70 hover:border-rose-700 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <AlertTriangle size={16} className="text-rose-400 shrink-0" />
                <span>
                  {corregirDatosCount} {corregirDatosCount === 1 ? 'pedido devuelto a Tienda' : 'pedidos devueltos a Tienda'} en espera de corrección
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-rose-900/60 border border-rose-700 px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap">
                {filtroRapidoEntregas === 'CORREGIR DATOS' ? 'Ver todos' : 'Filtrar'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* FILTER SEARCH INPUT (Only for Entregas & Recolecciones) */}
      {activeTab !== 'GASOLINA' && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input 
            type="text" 
            placeholder={`Buscar en ${activeTab.toLowerCase()}...`}
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 focus:border-teal-500 text-slate-100 rounded-xl py-3 pl-11 pr-4 text-xs focus:outline-none"
          />
        </div>
      )}

      {/* RENDER DYNAMIC LIST VIEW FOR ACTIVE TAB */}
      {activeTab === 'GASOLINA' ? (
        <ControlGasolina rol="LOGISTICA" />
      ) : activeTab === 'ENTREGAS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayPedidos.length === 0 ? (
            <div className="col-span-full py-16 text-center text-slate-400 text-xs bg-slate-900/10 border border-dashed border-slate-800 rounded-xl">
              No se encontraron entregas pendientes disponibles para planificación.
            </div>
          ) : (
            displayPedidos.map((p, idx) => {
              const matchesMaps = p.dir.replace(/\(.*?\)/g, '').trim();
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(matchesMaps)}`;

              return (
                <div key={p.ticket} className={`bg-slate-900/40 rounded-xl p-5 flex flex-col justify-between transition shadow border ${
                  p.estatus === 'RECARGADO'
                    ? 'border-cyan-600/80 hover:border-cyan-500'
                    : p.estatus === 'CORREGIR DATOS'
                    ? 'border-rose-700/80 hover:border-rose-600'
                    : 'border-slate-880/60 hover:border-slate-700/80'
                }`}>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-slate-300 bg-slate-800/60 px-2 py-0.5 rounded">
                          {p.ticket}
                        </span>
                        <p className="text-[10px] text-slate-450 mt-1">F. Creación: {formatedDisplayDateTime(p.fecha)}</p>
                      </div>
                      
                      {/* Active Logistics status indicator badge */}
                      <span className={`text-[9px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                        p.estatus === 'RECARGADO' ? 'bg-cyan-950 text-cyan-300 border border-cyan-600' :
                        p.estatus === 'CORREGIR DATOS' ? 'bg-rose-950 text-rose-300 border border-rose-700' :
                        p.estatus === 'CARGADO' ? 'bg-indigo-950 text-indigo-400 border border-indigo-900/60' :
                        p.estatus === 'REVISADO' ? 'bg-slate-850 text-slate-400 border border-slate-750' :
                        p.estatus === 'PROGRAMADO' ? 'bg-amber-950 text-amber-500 border border-amber-900/60' :
                        p.estatus === 'EN RUTA' ? 'bg-teal-950 text-teal-400 border border-teal-900' :
                        p.estatus === 'EN PAQUETERÍA' ? 'bg-sky-950 text-sky-300 border border-sky-800/80' :
                        p.estatus === 'FINALIZADO' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' :
                        p.estatus === 'REPROGRAMAR POR INCIDENCIA' ? 'bg-rose-950 text-rose-400 border border-rose-800' :
                        'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {p.estatus}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between items-start gap-1 pb-1.5 border-b border-slate-800/40">
                        <span className="text-[10px] text-teal-400 font-bold uppercase">{p.tienda}</span>
                        {p.tipo && <span className="text-[10px] text-slate-500 font-semibold">{p.tipo}</span>}
                      </div>

                      <h4 className="font-bold text-slate-100 text-base mt-2">{p.cliente}</h4>
                      {p.tel && (
                        <p className="text-[11px] text-slate-300 mt-0.5 font-mono flex items-center gap-1">
                          <Phone size={10} className="text-teal-400 shrink-0" />
                          <span>{p.tel}</span>
                        </p>
                      )}
                      <p className="text-xs text-slate-400 mt-1 lines-clamp flex items-start gap-1">
                        <MapPin size={11} className="text-rose-450 shrink-0 mt-0.5" />
                        <span>{p.dir}</span>
                      </p>
                    </div>

                    {/* Meta info fields: Observaciones de Tienda, Notas de Compras, Ubicación Material */}
                    <div className="bg-slate-950/30 border border-slate-850/40 rounded-lg p-2.5 space-y-1.5 text-[11px]">
                      <div className="flex items-start gap-1">
                        <span className="font-bold text-slate-400 shrink-0 w-[110px] uppercase tracking-wider text-[9px]">Obs. Tienda:</span>
                        <span className="text-slate-300 font-medium whitespace-pre-wrap break-words">{p.obs || <span className="text-slate-600 italic">Sin observaciones</span>}</span>
                      </div>
                      <div className="flex items-start gap-1">
                        <span className="font-bold text-slate-400 shrink-0 w-[110px] uppercase tracking-wider text-[9px]">Notas Compras:</span>
                        <span className="text-amber-400/90 font-medium whitespace-pre-wrap break-words">{p.comprasObs || <span className="text-slate-600 italic">Sin notas</span>}</span>
                      </div>
                      <div className="flex items-start gap-1">
                        <span className="font-bold text-slate-400 shrink-0 w-[110px] uppercase tracking-wider text-[9px]">Ubic. Material:</span>
                        <span className="text-teal-400 font-mono font-semibold whitespace-pre-wrap break-words">{p.comprasUbic || <span className="text-slate-600 italic font-normal">Sin ubicación</span>}</span>
                      </div>
                    </div>

                    {/* Logistics planning sequence indicators: Paquetería Externa vs Chofer Propio */}
                    {(p.tipoEnvio === 'PAQUETERIA' || p.estatus === 'EN PAQUETERÍA' || p.paqueteriaNombre) ? (
                      <div className="bg-sky-950/20 p-3 rounded-lg border border-sky-900/40 space-y-2">
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div>
                            <span className="block text-[9px] font-bold text-sky-400/80 uppercase">Paquetería</span>
                            <span className="text-[11px] font-bold text-sky-200 mt-0.5 block truncate">{p.paqueteriaNombre || '—'}</span>
                          </div>
                          <div>
                            <span className="block text-[9px] font-bold text-sky-400/80 uppercase">Costo Envío</span>
                            <span className="text-[11px] font-bold text-emerald-400 mt-0.5 block tabular-nums font-mono">
                              ${Number(p.paqueteriaCosto || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[9px] font-bold text-sky-400/80 uppercase">Fecha</span>
                            <span className="text-[11px] font-semibold text-slate-200 mt-0.5 block truncate">{p.dateenv ? formatedDisplayDate(p.dateenv) : '—'}</span>
                          </div>
                        </div>
                        {p.paqueteriaGuia && (
                          <div className="text-[10px] font-mono text-sky-300/90 border-t border-sky-900/30 pt-1.5 flex items-center justify-between gap-2">
                            <span className="text-slate-400 uppercase font-sans font-bold text-[9px]">Guía / Rastreo:</span>
                            <span className="truncate font-semibold">{p.paqueteriaGuia}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-800/40 grid grid-cols-3 gap-2 text-center">
                        <div>
                          <span className="block text-[9px] font-bold text-slate-500 uppercase">Chofer</span>
                          <span className="text-[11px] font-semibold text-slate-200 mt-0.5 block truncate">{p.chofer || '—'}</span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-bold text-slate-500 uppercase">Fecha</span>
                          <span className="text-[11px] font-semibold text-slate-200 mt-0.5 block truncate">{p.dateenv ? formatedDisplayDate(p.dateenv) : '—'}</span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-bold text-slate-500 uppercase">Orden</span>
                          <span className="text-[11px] font-bold text-amber-500 mt-0.5 block">{p.orden ? `#${p.orden}` : '—'}</span>
                        </div>
                      </div>
                    )}

                    {p.obsLogistica && (
                      <p className="text-[11px] italic text-slate-400 bg-slate-950/20 p-2 border-l-2 border-slate-705 whitespace-pre-wrap break-words">
                        💡 {p.obsLogistica}
                      </p>
                    )}

                    {(p.estatus === 'CORREGIR DATOS' || p.estatus === 'RECARGADO') && p.errorCapturaMotivo && (
                      <div className={`rounded-lg p-2.5 text-[11px] space-y-1 border ${
                        p.estatus === 'RECARGADO'
                          ? 'bg-cyan-950/30 border-cyan-700/70'
                          : 'bg-rose-950/35 border-rose-800/80'
                      }`}>
                        <div className={`flex items-center justify-between gap-2 ${
                          p.estatus === 'RECARGADO' ? 'text-cyan-300' : 'text-rose-300'
                        }`}>
                          <span className="font-extrabold uppercase tracking-wider text-[9px] flex items-center gap-1">
                            {p.estatus === 'RECARGADO' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                            {p.estatus === 'RECARGADO' ? 'Datos Corregidos por Tienda' : 'En espera de corrección (Tienda)'}
                          </span>
                          {(p.estatus === 'RECARGADO' ? p.errorCapturaCorregidoFecha : p.errorCapturaFecha) && (
                            <span className="font-mono text-[9px] opacity-80">
                              {formatedDisplayDateTime((p.estatus === 'RECARGADO' ? p.errorCapturaCorregidoFecha : p.errorCapturaFecha) || '')}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-100">{p.errorCapturaMotivo}</p>
                        {p.errorCapturaDetalle && (
                          <p className="text-slate-200/90 bg-slate-950/60 p-1.5 rounded italic whitespace-pre-wrap break-words">
                            {p.errorCapturaDetalle}
                          </p>
                        )}
                      </div>
                    )}

                    {p.incidenciaMotivo && (
                      <div className="bg-rose-950/30 border border-rose-800/70 rounded-lg p-2.5 text-[11px] space-y-1">
                        <div className="flex items-center justify-between gap-2 text-rose-400">
                          <span className="font-extrabold uppercase tracking-wider text-[9px] flex items-center gap-1">
                            <AlertTriangle size={11} /> Incidencia en Entrega
                          </span>
                          {p.incidenciaFecha && (
                            <span className="font-mono text-[9px] text-rose-300/80">{formatedDisplayDateTime(p.incidenciaFecha)}</span>
                          )}
                        </div>
                        <p className="font-bold text-rose-200">{p.incidenciaMotivo}</p>
                        {p.incidenciaDetalle && (
                          <p className="text-rose-100/90 bg-slate-950/60 p-1.5 rounded italic whitespace-pre-wrap break-words">
                            {p.incidenciaDetalle}
                          </p>
                        )}
                        {p.incidenciaChofer && (
                          <p className="text-[10px] text-rose-300/80">Reportó: <span className="font-semibold">{p.incidenciaChofer}</span></p>
                        )}
                      </div>
                    )}

                    {(p.receptor || p.fechaFinalizado || p.comentarioChofer) && (
                      <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 text-[11px] space-y-1">
                        {p.receptor && (
                          <div className="flex items-center gap-1 text-emerald-400">
                            <span className="font-bold uppercase tracking-wider text-[9px] text-slate-400 w-[90px]">Recibió:</span>
                            <span className="font-semibold uppercase truncate">{p.receptor}</span>
                          </div>
                        )}
                        {p.fechaFinalizado && (
                          <div className="flex items-center gap-1 text-emerald-400 font-mono">
                            <span className="font-bold uppercase tracking-wider text-[9px] text-slate-400 w-[90px] font-sans">Finalizado:</span>
                            <span>{formatedDisplayDateTime(p.fechaFinalizado)}</span>
                          </div>
                        )}
                        {p.comentarioChofer && (
                          <div className="pt-1.5 border-t border-emerald-900/20 mt-1 text-teal-300">
                            <span className="font-bold uppercase tracking-wider text-[8px] text-slate-400 block mb-0.5">Comentarios Cierre:</span>
                            <span className="italic leading-relaxed block bg-slate-900/40 p-1.5 rounded">{p.comentarioChofer}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {(p.satisfaccion || p.comentarioCliente || p.firmaCliente) && (
                      <SatisfaccionEntregaCard pedido={p} compact />
                    )}
                  </div>

                  <div className="flex justify-between items-center gap-1.5 pt-4 border-t border-slate-800 mt-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button 
                        onClick={() => handleOpenEntrega(p)}
                        className="bg-slate-800 hover:bg-slate-755 hover:text-white border border-slate-700 text-slate-200 font-bold px-3 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition shadow whitespace-nowrap"
                      >
                        {p.tipoEnvio === 'PAQUETERIA' || p.paqueteriaNombre ? <Package size={12} className="text-sky-400" /> : <Settings size={12} />}
                        {p.tipoEnvio === 'PAQUETERIA' || p.paqueteriaNombre ? 'Paquetería' : 'Asignar Envío'}
                      </button>

                      {p.estatus !== 'FINALIZADO' && (
                        <button
                          type="button"
                          onClick={() => handleOpenReportarError(p)}
                          title="Reportar error de dirección, teléfono o datos a la Tienda"
                          className="bg-rose-950/60 hover:bg-rose-800 border border-rose-800/80 text-rose-300 hover:text-white font-bold px-2.5 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                        >
                          <AlertTriangle size={12} />
                          Incidencia
                        </button>
                      )}

                      {p.estatus !== 'FINALIZADO' && (
                        <button
                          type="button"
                          onClick={() => handleFinalizarOficina(p)}
                          title="Marcar Pedido como Finalizado desde Oficina"
                          className="bg-emerald-950/70 hover:bg-emerald-700 border border-emerald-800/80 text-emerald-300 hover:text-white font-bold px-2.5 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                        >
                          <CheckCircle2 size={12} />
                          Finalizar
                        </button>
                      )}
                    </div>

                    <div className="flex gap-1 shrink-0">
                      {p.chofer && (
                        <button 
                          onClick={() => handleLaunchSimulation(p.chofer || '', p.dateenv || '')}
                          title="Ver Cronograma del Chofer"
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-teal-400 border border-slate-700 rounded-lg transition"
                        >
                          <Clock size={14} />
                        </button>
                      )}
                      {p.fotoUrl && (
                        <button 
                          onClick={() => {
                            Swal.fire({
                              title: `Foto del Ticket: #${p.ticket}`,
                              imageUrl: p.fotoUrl,
                              imageAlt: `Foto Ticket #${p.ticket}`,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#0ea5e9',
                              confirmButtonText: 'Cerrar'
                            });
                          }}
                          title="Ver Foto Ticket (Tienda)"
                          className="p-2 bg-amber-950/60 hover:bg-amber-900 border border-amber-900/60 text-amber-500 rounded-lg transition cursor-pointer"
                        >
                          <FileText size={14} />
                        </button>
                      )}
                      
                      {p.fotos && p.fotos.length > 0 && (
                        <button 
                          onClick={() => {
                            const pics = p.fotos || [];
                            Swal.fire({
                              title: `Evidencias de la Entrega: #${p.ticket}`,
                              html: `
                                <div class="space-y-3">
                                  <p class="text-xs text-slate-400">El chofer capturó <strong>${pics.length}</strong> fotografías como evidencia de entrega.</p>
                                  <div class="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
                                    ${pics.map((f, i) => `
                                      <div class="relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 aspect-[4/3] group">
                                        <img src="${f}" class="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-200" onclick="window.customShowFullPhoto('${f}')" />
                                        <span class="absolute bottom-1 left-1 bg-slate-950/80 text-[9px] px-1.5 py-0.5 rounded text-slate-300 font-mono">#${i + 1}</span>
                                      </div>
                                    `).join('')}
                                  </div>
                                </div>
                              `,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#0ea5e9',
                              confirmButtonText: 'Cerrar',
                              didOpen: () => {
                                (window as any).customShowFullPhoto = (src: string) => {
                                  Swal.fire({
                                    title: 'Evidencia Ampliada',
                                    imageUrl: src,
                                    imageAlt: 'Evidencia de Entrega',
                                    background: '#0d1b2a',
                                    color: '#fff',
                                    confirmButtonColor: '#0ea5e9',
                                    confirmButtonText: 'Atrás'
                                  });
                                };
                              }
                            });
                          }}
                          title="Ver Evidencias de Entrega (Chofer)"
                          className="p-2 bg-emerald-950 hover:bg-emerald-900 border border-emerald-900/60 text-emerald-400 rounded-lg transition cursor-pointer"
                        >
                          <Camera size={14} />
                        </button>
                      )}
                      {p.incidenciaFotos && p.incidenciaFotos.length > 0 && (
                        <button 
                          onClick={() => {
                            const pics = p.incidenciaFotos || [];
                            Swal.fire({
                              title: `Fotos de Incidencia: #${p.ticket}`,
                              html: `
                                <div class="space-y-3">
                                  <p class="text-xs text-rose-300">Motivo: <strong>${p.incidenciaMotivo || ''}</strong></p>
                                  <div class="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
                                    ${pics.map((f, i) => `
                                      <div class="relative border border-rose-900/60 rounded-lg overflow-hidden bg-slate-950 aspect-[4/3] group">
                                        <img src="${f}" class="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-200" onclick="window.customShowFullPhoto('${f}')" />
                                        <span class="absolute bottom-1 left-1 bg-slate-950/80 text-[9px] px-1.5 py-0.5 rounded text-rose-300 font-mono">#${i + 1}</span>
                                      </div>
                                    `).join('')}
                                  </div>
                                </div>
                              `,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#e11d48',
                              confirmButtonText: 'Cerrar',
                              didOpen: () => {
                                (window as any).customShowFullPhoto = (src: string) => {
                                  Swal.fire({
                                    title: 'Foto de Incidencia Ampliada',
                                    imageUrl: src,
                                    imageAlt: 'Foto de Incidencia',
                                    background: '#0d1b2a',
                                    color: '#fff',
                                    confirmButtonColor: '#e11d48',
                                    confirmButtonText: 'Atrás'
                                  });
                                };
                              }
                            });
                          }}
                          title="Ver Fotos de Incidencia (Chofer)"
                          className="p-2 bg-rose-950 hover:bg-rose-900 border border-rose-800/70 text-rose-400 rounded-lg transition cursor-pointer"
                        >
                          <Camera size={14} />
                        </button>
                      )}
                      <a 
                        href={mapsUrl} 
                        target="_blank" 
                        rel="noreferrer"
                        title="Ver en Google Maps"
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-rose-450 border border-slate-700 rounded-lg transition"
                      >
                        <MapPin size={14} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayRecs.length === 0 ? (
            <div className="col-span-full py-16 text-center text-slate-400 text-xs bg-slate-900/10 border border-dashed border-slate-800 rounded-xl">
              No se encontraron recolecciones activas disponibles para planificación.
            </div>
          ) : (
            displayRecs.map((r, idx) => {
              const matchesMaps = r.direccion.replace(/\(.*?\)/g, '').trim();
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(matchesMaps)}`;

              return (
                <div key={r.id} className="bg-slate-900/40 border border-slate-880/60 rounded-xl p-5 flex flex-col justify-between hover:border-slate-700/85 transition shadow">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-amber-500">
                          {r.id}
                        </span>
                        <p className="text-[10px] text-slate-450 mt-1">F. Creación: {formatedDisplayDateTime(r.fechaAlta)}</p>
                      </div>

                      {/* Rec Tracker Badge */}
                      <span className={`text-[9px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full ${
                        r.estatus === 'SOLICITADO' ? 'bg-amber-950/40 text-amber-400 border border-amber-900' :
                        r.estatus === 'PENDIENTE' ? 'bg-yellow-950 text-yellow-500 border border-yellow-900' :
                        r.estatus === 'REVISADO' ? 'bg-slate-850 text-slate-300 border border-slate-750' :
                        r.estatus === 'PROGRAMADO' ? 'bg-sky-950 text-sky-400 border border-sky-900' :
                        r.estatus === 'EN RUTA' ? 'bg-teal-950 text-teal-400 border border-teal-900 font-extrabold' :
                        r.estatus === 'REPROGRAMAR POR INCIDENCIA' ? 'bg-rose-950 text-rose-400 border border-rose-800 font-extrabold' :
                        r.estatus === 'FINALIZADO' || r.estatus === 'RECOLECTADO' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' :
                        'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {r.estatus}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between items-center gap-1.5 pb-2 border-b border-slate-800/40 mb-2">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">📂 Solicitó: {r.solicitante}</span>
                      </div>

                      <h4 className="font-bold text-slate-100 text-base">{r.proveedor}</h4>
                      <p className="text-xs text-slate-400 mt-1 lines-clamp flex items-start gap-1">
                        <MapPin size={11} className="text-rose-455 shrink-0 mt-0.5" />
                        <span>{r.direccion}</span>
                      </p>
                      {r.fechaDisponible && (
                        <div className="mt-2 text-amber-450 bg-amber-950/25 border border-amber-900/40 rounded px-2 py-0.5 w-fit text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                          📅 DISPONIBLE DESDE: {formatedDisplayDate(r.fechaDisponible)}
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-800/40 text-xs text-slate-300">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Material:</span>
                      {r.material}
                    </div>

                    <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-800/40 grid grid-cols-3 gap-2 text-center text-xs">
                      <div>
                        <span className="block text-[9px] font-bold text-slate-500 uppercase">Chofer</span>
                        <span className="text-[11px] font-semibold text-slate-300 truncate block mt-0.5">{r.chofer || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold text-slate-500 uppercase">F. Real / Disp</span>
                        <span className="text-[11px] font-semibold text-slate-300 truncate block mt-0.5">{r.fechaReal ? formatedDisplayDate(r.fechaReal) : formatedDisplayDate(r.fechaDisponible)}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold text-slate-500 uppercase">Secuencia</span>
                        <span className="text-[11px] font-bold text-amber-500 mt-0.5 block">{r.orden ? `#${r.orden}` : '—'}</span>
                      </div>
                    </div>

                    {r.incidenciaMotivo && (
                      <div className="bg-rose-950/30 border border-rose-800/70 rounded-lg p-2.5 text-[11px] space-y-1">
                        <div className="flex items-center justify-between gap-2 text-rose-400">
                          <span className="font-extrabold uppercase tracking-wider text-[9px] flex items-center gap-1">
                            <AlertTriangle size={11} /> Incidencia en Recolección
                          </span>
                          {r.incidenciaFecha && (
                            <span className="font-mono text-[9px] text-rose-300/80">{formatedDisplayDateTime(r.incidenciaFecha)}</span>
                          )}
                        </div>
                        <p className="font-bold text-rose-200">{r.incidenciaMotivo}</p>
                        {r.incidenciaDetalle && (
                          <p className="text-rose-100/90 bg-slate-950/60 p-1.5 rounded italic whitespace-pre-wrap break-words">
                            {r.incidenciaDetalle}
                          </p>
                        )}
                        {(r.incidenciaReportadoPor || r.incidenciaChofer) && (
                          <p className="text-[10px] text-rose-300/80">
                            Reportó: <span className="font-semibold">
                              {r.incidenciaReportadoPor === 'LOGISTICA' || r.incidenciaReportadoPor === 'ADMIN'
                                ? `${r.incidenciaReportadoPor}${r.incidenciaChofer ? ` (Chofer: ${r.incidenciaChofer})` : ''}`
                                : (r.incidenciaChofer || r.incidenciaReportadoPor)}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {(r.fechaFinalizado || r.comentarioChofer) && (
                      <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 text-[11px] space-y-1">
                        {r.fechaFinalizado && (
                          <div className="flex items-center gap-1 text-emerald-400 font-mono">
                            <span className="font-bold uppercase tracking-wider text-[9px] text-slate-400 w-[90px] font-sans">Finalizado:</span>
                            <span>{formatedDisplayDateTime(r.fechaFinalizado)}</span>
                          </div>
                        )}
                        {r.comentarioChofer && (
                          <div className={r.fechaFinalizado ? 'pt-1.5 border-t border-emerald-900/20 mt-1 text-teal-300' : 'text-teal-300'}>
                            <span className="font-bold uppercase tracking-wider text-[8px] text-slate-400 block mb-0.5">Comentarios Cierre:</span>
                            <span className="italic leading-relaxed block bg-slate-900/40 p-1.5 rounded">{r.comentarioChofer}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between items-center gap-1.5 pt-4 border-t border-slate-800 mt-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button 
                        onClick={() => handleOpenRec(r)}
                        className="bg-slate-800 hover:bg-slate-755 hover:text-white border border-slate-700 text-slate-200 font-bold px-3 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition shadow whitespace-nowrap"
                      >
                        <Settings size={12} />
                        Asignar Chofer
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenRecIncidencia(r)}
                        title="Escribir o reportar incidencia ocurrida en la recolección"
                        className="bg-rose-950/60 hover:bg-rose-800 border border-rose-800/80 text-rose-300 hover:text-white font-bold px-2.5 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                      >
                        <AlertTriangle size={12} />
                        Incidencia
                      </button>

                      {r.estatus !== 'FINALIZADO' && r.estatus !== 'RECOLECTADO' && (
                        <button
                          type="button"
                          onClick={() => handleFinalizarRecoleccionOficina(r)}
                          title="Marcar Recolección como Finalizada desde Oficina"
                          className="bg-emerald-950/70 hover:bg-emerald-700 border border-emerald-800/80 text-emerald-300 hover:text-white font-bold px-2.5 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                        >
                          <CheckCircle2 size={12} />
                          Finalizar
                        </button>
                      )}
                    </div>

                    <div className="flex gap-1 shrink-0">
                      {r.chofer && (
                        <button 
                          onClick={() => handleLaunchSimulation(r.chofer || '', r.fechaReal || r.fechaDisponible)}
                          title="Ver Cronograma del Chofer"
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-teal-400 border border-slate-700 rounded-lg transition"
                        >
                          <Clock size={14} />
                        </button>
                      )}
                      {r.fotoUrl && (
                        <button 
                          onClick={() => {
                            Swal.fire({
                              title: `Foto del Ticket: ${r.id}`,
                              imageUrl: r.fotoUrl,
                              imageAlt: `Foto Ticket ${r.id}`,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#0ea5e9',
                              confirmButtonText: 'Cerrar'
                            });
                          }}
                          title="Ver Foto Ticket (Tienda)"
                          className="p-2 bg-amber-950/60 hover:bg-amber-900 border border-amber-900/60 text-amber-500 rounded-lg transition cursor-pointer"
                        >
                          <FileText size={14} />
                        </button>
                      )}
                      
                      {r.fotos && r.fotos.length > 0 && (
                        <button 
                          onClick={() => {
                            const pics = r.fotos || [];
                            Swal.fire({
                              title: `Evidencias de Recolección: ${r.id}`,
                              html: `
                                <div class="space-y-3">
                                  <p class="text-xs text-slate-400">El chofer capturó <strong>${pics.length}</strong> fotografías de evidencia para la recolección.</p>
                                  <div class="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
                                    ${pics.map((f, i) => `
                                      <div class="relative border border-slate-800 rounded-lg overflow-hidden bg-slate-950 aspect-[4/3] group">
                                        <img src="${f}" class="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-200" onclick="window.customShowFullPhoto('${f}')" />
                                        <span class="absolute bottom-1 left-1 bg-slate-950/80 text-[9px] px-1.5 py-0.5 rounded text-slate-300 font-mono">#${i + 1}</span>
                                      </div>
                                    `).join('')}
                                  </div>
                                </div>
                              `,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#0ea5e9',
                              confirmButtonText: 'Cerrar',
                              didOpen: () => {
                                (window as any).customShowFullPhoto = (src: string) => {
                                  Swal.fire({
                                    title: 'Evidencia Ampliada',
                                    imageUrl: src,
                                    imageAlt: 'Evidencia de Recolección',
                                    background: '#0d1b2a',
                                    color: '#fff',
                                    confirmButtonColor: '#0ea5e9',
                                    confirmButtonText: 'Atrás'
                                  });
                                };
                              }
                            });
                          }}
                          title="Ver Evidencias de Recolección (Chofer)"
                          className="p-2 bg-emerald-950 hover:bg-emerald-900 border border-emerald-900/60 text-emerald-400 rounded-lg transition cursor-pointer"
                        >
                          <Camera size={14} />
                        </button>
                      )}
                      {r.incidenciaFotos && r.incidenciaFotos.length > 0 && (
                        <button 
                          onClick={() => {
                            const pics = r.incidenciaFotos || [];
                            Swal.fire({
                              title: `Fotos de Incidencia: ${r.id}`,
                              html: `
                                <div class="space-y-3">
                                  <p class="text-xs text-rose-300">Motivo: <strong>${r.incidenciaMotivo || ''}</strong></p>
                                  <div class="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
                                    ${pics.map((f, i) => `
                                      <div class="relative border border-rose-900/60 rounded-lg overflow-hidden bg-slate-950 aspect-[4/3] group">
                                        <img src="${f}" class="w-full h-full object-cover cursor-pointer hover:scale-105 transition duration-200" onclick="window.customShowFullPhoto('${f}')" />
                                        <span class="absolute bottom-1 left-1 bg-slate-950/80 text-[9px] px-1.5 py-0.5 rounded text-rose-300 font-mono">#${i + 1}</span>
                                      </div>
                                    `).join('')}
                                  </div>
                                </div>
                              `,
                              background: '#0d1b2a',
                              color: '#fff',
                              confirmButtonColor: '#e11d48',
                              confirmButtonText: 'Cerrar',
                              didOpen: () => {
                                (window as any).customShowFullPhoto = (src: string) => {
                                  Swal.fire({
                                    title: 'Foto de Incidencia Ampliada',
                                    imageUrl: src,
                                    imageAlt: 'Foto de Incidencia',
                                    background: '#0d1b2a',
                                    color: '#fff',
                                    confirmButtonColor: '#e11d48',
                                    confirmButtonText: 'Atrás'
                                  });
                                };
                              }
                            });
                          }}
                          title="Ver Fotos de Incidencia (Chofer)"
                          className="p-2 bg-rose-950 hover:bg-rose-900 border border-rose-800/70 text-rose-400 rounded-lg transition cursor-pointer"
                        >
                          <Camera size={14} />
                        </button>
                      )}
                      <a 
                        href={mapsUrl} 
                        target="_blank" 
                        rel="noreferrer"
                        title="Ver en Google Maps"
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-rose-450 border border-slate-700 rounded-lg transition"
                      >
                        <MapPin size={14} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ASSIGNMENT DELIVERIES POPUP MODAL */}
      {entregasModalOpen && selectedPedido && createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setEntregasModalOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0">
              <h2 className="text-slate-100 font-bold text-sm sm:text-base uppercase tracking-wider truncate min-w-0">
                Planificar Envío: <span className="text-teal-400">#{selectedPedido.ticket}</span>
              </h2>
              <button type="button" onClick={() => setEntregasModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition p-1 shrink-0 cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEntregaSave} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 min-h-0">
                {selectedPedido.incidenciaMotivo && (
                  <div className="bg-rose-950/40 border border-rose-800/70 rounded-xl p-3 text-xs space-y-1 break-words">
                    <div className="flex items-center gap-1.5 text-rose-400 font-extrabold uppercase text-[10px] tracking-wider">
                      <AlertTriangle size={13} /> Incidencia Previa Reportada
                    </div>
                    <p className="text-rose-200 font-bold">{selectedPedido.incidenciaMotivo}</p>
                    {selectedPedido.incidenciaDetalle && (
                      <p className="text-rose-100/90 text-[11px] italic">{selectedPedido.incidenciaDetalle}</p>
                    )}
                  </div>
                )}

                {/* Modalidad de Envío Segmented Control */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Modalidad de Envío</label>
                  <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchModalidad('CHOFER')}
                      className={`py-2.5 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-normal sm:tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer min-w-0 text-center leading-tight ${
                        editModalidadEnvio === 'CHOFER'
                          ? 'bg-teal-600 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Truck size={13} className="shrink-0" />
                      <span className="truncate">Flotilla Propia</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchModalidad('PAQUETERIA')}
                      className={`py-2.5 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold uppercase tracking-normal sm:tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer min-w-0 text-center leading-tight ${
                        editModalidadEnvio === 'PAQUETERIA'
                          ? 'bg-sky-600 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Package size={13} className="shrink-0" />
                      <span className="truncate">Paquetería Externa</span>
                    </button>
                  </div>
                </div>

                {editModalidadEnvio === 'PAQUETERIA' ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Empresa de Paquetería</label>
                        <select
                          value={editPaqueteria}
                          onChange={(e) => setEditPaqueteria(e.target.value)}
                          required
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 font-bold"
                        >
                          <option value="">Seleccione...</option>
                          {paqueterias.map(pq => (
                            <option key={pq.id} value={pq.nombre}>{pq.nombre}</option>
                          ))}
                          <option value="__OTRA__">Otra empresa...</option>
                        </select>
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Costo del Envío ($ MXN)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          enterKeyHint="done"
                          placeholder="Ej: 450.00"
                          value={editPaqueteriaCosto}
                          onChange={(e) => {
                            const normalized = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
                            const parts = normalized.split('.');
                            const sanitized = parts.length > 1
                              ? `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`
                              : parts[0];
                            setEditPaqueteriaCosto(sanitized);
                          }}
                          required
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-emerald-400 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 font-mono font-bold tabular-nums"
                        />
                      </div>
                    </div>

                    {editPaqueteria === '__OTRA__' && (
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Nombre de la Paquetería</label>
                        <input
                          type="text"
                          placeholder="Ej: ESTAFETA, CASTORES..."
                          value={editPaqueteriaOtra}
                          onChange={(e) => setEditPaqueteriaOtra(e.target.value)}
                          required
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 uppercase font-bold"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Fecha Envío</label>
                        <input
                          type="date"
                          value={editFechaEnvio}
                          onChange={(e) => setEditFechaEnvio(e.target.value)}
                          required
                          onClick={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                          onFocus={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                          className="w-full min-w-0 max-w-full appearance-none bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 cursor-pointer"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Estatus</label>
                        <select
                          value={['EN PAQUETERÍA', 'PROGRAMADO', 'FINALIZADO'].includes(editEstatusLog) ? editEstatusLog : 'EN PAQUETERÍA'}
                          onChange={(e) => setEditEstatusLog(e.target.value)}
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-sky-300 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 font-bold"
                        >
                          <option value="EN PAQUETERÍA">EN PAQUETERÍA</option>
                          <option value="PROGRAMADO">PROGRAMADO</option>
                          <option value="FINALIZADO">FINALIZADO</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2 min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">No. Guía / Rastreo</label>
                        <input
                          type="text"
                          placeholder="Opcional..."
                          value={editPaqueteriaGuia}
                          onChange={(e) => setEditPaqueteriaGuia(e.target.value)}
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-sky-300 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-sky-500 font-mono uppercase"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Fecha Envío</label>
                        <input 
                          type="date" 
                          value={editFechaEnvio}
                          onChange={(e) => handleEntregaChangeDriver(editChofer, e.target.value)}
                          required
                          onClick={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                          onFocus={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                          className="w-full min-w-0 max-w-full appearance-none bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 cursor-pointer"
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Chofer</label>
                        <select 
                          value={editChofer}
                          onChange={(e) => handleEntregaChangeDriver(e.target.value)}
                          required={editEstatusLog !== 'REVISADO' && editEstatusLog !== 'REPROGRAMAR POR INCIDENCIA'}
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500"
                        >
                          <option value="">Seleccione...</option>
                          {choferes.map(ch => (
                            <option key={ch.id} value={ch.nombre}>{ch.nombre}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Estatus</label>
                        <select 
                          value={editEstatusLog}
                          onChange={(e) => setEditEstatusLog(e.target.value)}
                          required
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 font-bold"
                        >
                          <option value="REVISADO">REVISADO</option>
                          <option value="PROGRAMADO">PROGRAMADO</option>
                          <option value="REPROGRAMAR POR INCIDENCIA">REPROGRAMAR POR INCIDENCIA</option>
                        </select>
                      </div>

                      <div className="min-w-0">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Secuencia Ruta</label>
                        <select 
                          value={editOrden}
                          onChange={(e) => setEditOrden(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-full min-w-0 bg-slate-900 border border-slate-700 text-amber-400 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 font-bold"
                        >
                          <option value="">Definir Orden...</option>
                          {Array.from({ length: 15 }, (_, i) => i + 1).map(n => (
                            <option key={n} value={n}>Parada #{n}</option>
                          ))}
                        </select>
                        <p className="text-[10px] text-slate-500 mt-1">Se recalcula aut. al cambiar chofer/fecha</p>
                      </div>
                    </div>
                  </>
                )}

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Observaciones de Logística</label>
                  <textarea 
                    placeholder={editModalidadEnvio === 'PAQUETERIA' ? 'Indicaciones sobre embalaje, recolección de paquetería o entrega en sucursal...' : 'Instrucciones al operador sobre maniobras, horarios de recepción...'}
                    value={editObsLog}
                    onChange={(e) => setEditObsLog(e.target.value)}
                    rows={2}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
                <button 
                  type="submit"
                  className={`w-full ${editModalidadEnvio === 'PAQUETERIA' ? 'bg-sky-600 hover:bg-sky-500 shadow-sky-950' : 'bg-teal-600 hover:bg-teal-500 shadow-teal-950'} text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wide transition shadow-lg cursor-pointer`}
                >
                  {editModalidadEnvio === 'PAQUETERIA' ? 'Guardar Envío por Paquetería' : 'Confirmar Planificación 🚚'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ASSIGNMENT RECOLECCION POPUP MODAL */}
      {recsModalOpen && selectedRec && createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setRecsModalOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0">
              <h2 className="text-slate-100 font-bold text-sm sm:text-base uppercase tracking-wider truncate min-w-0">
                Planificar Recolección: <span className="text-teal-400">{selectedRec.id}</span>
              </h2>
              <button type="button" onClick={() => setRecsModalOpen(false)} className="text-slate-400 hover:text-slate-200 transition p-1 shrink-0 cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleRecSave} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 min-h-0">
                {selectedRec.incidenciaMotivo && (
                  <div className="bg-rose-950/40 border border-rose-800/70 rounded-xl p-3 text-xs space-y-1 break-words">
                    <div className="flex items-center gap-1.5 text-rose-400 font-extrabold uppercase text-[10px] tracking-wider">
                      <AlertTriangle size={13} /> Incidencia Previa Reportada
                    </div>
                    <p className="text-rose-200 font-bold">{selectedRec.incidenciaMotivo}</p>
                    {selectedRec.incidenciaDetalle && (
                      <p className="text-rose-100/90 text-[11px] italic">{selectedRec.incidenciaDetalle}</p>
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Chofer Asignado</label>
                  <select 
                    value={editChoferRec}
                    onChange={(e) => handleRecChangeDriver(e.target.value)}
                    required={editEstatusRec !== 'REVISADO' && editEstatusRec !== 'REPROGRAMAR POR INCIDENCIA'}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500"
                  >
                    <option value="">Seleccione...</option>
                    {choferes.map(ch => (
                      <option key={ch.id} value={ch.nombre}>{ch.nombre}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Fecha Ejecución</label>
                    <input 
                      type="date" 
                      value={editFechaRec}
                      onChange={(e) => handleRecChangeDriver(editChoferRec, e.target.value)}
                      required={editEstatusRec !== 'REVISADO' && editEstatusRec !== 'REPROGRAMAR POR INCIDENCIA'}
                      onClick={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                      onFocus={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch (err) {} }}
                      className="w-full min-w-0 max-w-full appearance-none bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 cursor-pointer"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Estatus</label>
                    <select 
                      value={editEstatusRec}
                      onChange={(e) => setEditEstatusRec(e.target.value)}
                      required
                      className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 font-bold"
                    >
                      <option value="REVISADO">REVISADO</option>
                      <option value="PROGRAMADO">PROGRAMADO</option>
                      <option value="REPROGRAMAR POR INCIDENCIA">REPROGRAMAR POR INCIDENCIA</option>
                    </select>
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Secuencia Ruta Global</label>
                  <select 
                    value={editOrdenRec}
                    onChange={(e) => setEditOrdenRec(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-amber-400 rounded-lg text-base sm:text-xs p-2.5 focus:outline-none focus:border-teal-500 font-bold"
                  >
                    <option value="">Definir Orden...</option>
                    {Array.from({ length: 20 }, (_, i) => i + 1).map(n => (
                      <option key={n} value={n}>Parada #{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
                <button 
                  type="submit"
                  className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wide transition shadow-lg shadow-teal-950 cursor-pointer"
                >
                  Confirmar Planificación Recolección 🚚
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

          {/* NEW RECOLLECTION BY LOGISTICS BUILDER MODAL */}
      {nuevaRecOpen && createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setNuevaRecOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0">
              <h2 className="text-slate-100 font-bold text-sm tracking-widest uppercase truncate min-w-0">
                Nueva Recolección Directa
              </h2>
              <button type="button" onClick={() => setNuevaRecOpen(false)} className="text-slate-400 hover:text-slate-200 transition p-1 shrink-0 cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleNuevaRecLogSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">ID Folio</label>
                  <div className="flex">
                    <span className="bg-slate-850 text-slate-300 px-3 py-2 border border-slate-700 rounded-l-lg text-sm font-bold flex items-center font-mono shrink-0">
                      REC-
                    </span>
                    <input 
                      type="text" 
                      placeholder="Ej: L99B"
                      value={newFolio}
                      onChange={(e) => setNewFolio(e.target.value)}
                      required
                      className="w-full min-w-0 bg-slate-900 border-y border-r border-slate-700 rounded-r-lg text-base sm:text-sm text-slate-100 p-2 focus:outline-none focus:ring-1 focus:ring-teal-500 uppercase font-bold"
                    />
                  </div>
                </div>

                {/* Autocomplete suppliers inputs */}
                <div className="relative min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Proveedor</label>
                  <input 
                    type="text" 
                    placeholder="Buscar o registrar proveedor..."
                    value={newProveedor}
                    onChange={(e) => handleProvLogChange(e.target.value)}
                    required
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-sm p-2.5 focus:outline-none"
                  />

                  {sugProvs.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl max-h-40 overflow-y-auto z-50 divide-y divide-slate-800">
                      {sugProvs.map((pr, i) => (
                        <div 
                          key={i} 
                          onClick={() => selectProvLogSug(pr)}
                          className="p-2.5 hover:bg-slate-700/60 cursor-pointer text-xs transition flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-100 truncate">{pr.nombre}</p>
                            <p className="text-slate-400 text-[10px] truncate">{pr.direccion || 'Sin dirección registrada'}</p>
                          </div>
                          {pr._tipoSug === 'PAQUETERÍA' && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800 shrink-0">
                              Paquetería
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Dirección de Recolección</label>
                  <textarea 
                    placeholder="Dirección física completa..."
                    value={newDireccion}
                    onChange={(e) => setNewDireccion(e.target.value)}
                    required
                    rows={2}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-sm p-2.5 focus:outline-none"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Referencias</label>
                  <input 
                    type="text" 
                    placeholder="Detalles del local, portón..."
                    value={newReferencias}
                    onChange={(e) => setNewReferencias(e.target.value)}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-sm p-2.5 focus:outline-none"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-1.5">Materiales a Traer</label>
                  <textarea 
                    placeholder="Detalle de bultos o herrajes..."
                    value={newMaterial}
                    onChange={(e) => setNewMaterial(e.target.value)}
                    required
                    rows={2}
                    className="w-full min-w-0 bg-slate-900 border border-slate-700 text-slate-100 rounded-lg text-base sm:text-sm p-2.5 focus:outline-none"
                  />
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
                <button 
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wide transition shadow-lg shadow-emerald-950 cursor-pointer"
                >
                  ENVIAR A RUTA 🚚
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* TIMETRUCK CHRONOGRAM MODAL WINDOW */}
      {cronoOpen && cronoData && createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setCronoOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0">
              <h3 className="font-bold text-slate-100 text-sm sm:text-base truncate min-w-0">Cronograma: {cronoChofer}</h3>
              <button type="button" onClick={() => setCronoOpen(false)} className="text-slate-400 hover:text-slate-100 p-1 shrink-0 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
              <div className="bg-teal-950/40 border border-teal-900 text-teal-300 p-3 rounded-lg text-xs text-center space-y-1 mb-4 shrink-0">
                <p className="font-bold">📅 RUTA: {cronoData.fechaConsultada}</p>
                <p className="opacity-95 text-slate-300 text-center">
                  <span className="font-semibold text-slate-100">Salida de Bodega:</span>{' '}
                  <span className={cronoData.inicio.includes('Pendiente') ? 'text-teal-400 italic font-medium' : 'text-emerald-400 font-bold'}>
                    {cronoData.inicio}
                  </span>
                </p>
              </div>

              <div className="relative border-l border-slate-800 pl-4 ml-2.5 space-y-4">
                {cronoData.ruta.map((p: any, i: number) => (
                  <div key={i} className="relative">
                    <span className={`absolute -left-[23px] top-1 w-3 h-3 rounded-full border-2 ${
                      p.realizado ? 'bg-rose-500 border-slate-900' :
                      p.enRuta ? 'bg-emerald-500 border-slate-900' :
                      'bg-amber-500 border-slate-900'
                    }`} />
                    
                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 text-xs text-left">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-bold">{p.tipo} #{p.id}</span>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded shrink-0 ${
                          p.realizado ? 'bg-rose-950/40 text-rose-400 border border-rose-950' :
                          p.enRuta ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' :
                          'bg-amber-950 text-amber-400 border border-amber-900'
                        }`}>
                          {p.realizado ? 'FINALIZADO' : p.enRuta ? 'EN RUTA' : 'PROGRAMADO'}
                        </span>
                      </div>

                      <p className="font-bold mt-1 text-slate-200 break-words">{p.destino}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{p.direccion}</p>
                      
                      <p className={`text-[11px] font-extrabold mt-2 flex items-center gap-1 ${
                        p.realizado ? 'text-rose-400' : p.enRuta ? 'text-emerald-400' : 'text-amber-405'
                      }`}>
                        🕒 {p.ventana}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* CATALOG DIRECTORY CRUD INNER DRAWER / INTERACTIVE POPUP */}
      {activeCatalog && createPortal(
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setActiveCatalog(null); setEditingItemIdx(null); } }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl p-4 sm:p-6 overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh] cursor-default">
            <div className="flex justify-between items-center gap-3 pb-3 sm:pb-4 border-b border-slate-800 mb-3 sm:mb-4 shrink-0">
              <h3 className="font-bold text-slate-100 text-base sm:text-lg uppercase tracking-wide flex items-center gap-1.5 truncate min-w-0">
                ⚙️ Catálogos: {activeCatalog}
              </h3>
              <button 
                type="button"
                onClick={() => { setActiveCatalog(null); setEditingItemIdx(null); }} 
                className="text-slate-400 hover:text-slate-100 p-1 shrink-0 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Catalog inline Builder forms */}
            <div className="bg-slate-950/30 p-3.5 sm:p-4 rounded-xl border border-slate-800/80 mb-3 sm:mb-4 space-y-3 shrink-0">
              <h4 className="text-xs uppercase font-extrabold text-teal-400 tracking-wider">
                {editingItemIdx !== null ? 'Modificar Registro Seleccionado' : 'Añadir Nuevo Registro al Catálogo'}
              </h4>
              <div className={`grid grid-cols-1 ${activeCatalog === 'UNIDADES' ? 'sm:grid-cols-2 md:grid-cols-4' : 'md:grid-cols-3'} gap-3`}>
                <input 
                  type="text" 
                  placeholder={
                    activeCatalog === 'CHOFERES'
                      ? 'Nombre del Chofer'
                      : activeCatalog === 'UNIDADES'
                        ? 'ID/Nombre de Unidad (Ej: Unidad 1)'
                        : activeCatalog === 'PROVEEDORES'
                          ? 'Nombre del Proveedor'
                          : activeCatalog === 'PAQUETERIAS'
                            ? 'Nombre Paquetería (Ej: DHL, TRES GUERRAS)'
                            : 'Nombre de la Tienda'
                  }
                  value={catalogsNewName}
                  onChange={(e) => setCatalogsNewName(e.target.value)}
                  className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                />

                {activeCatalog === 'UNIDADES' ? (
                  <>
                    <input 
                      type="text" 
                      placeholder="Placa del Vehículo (Ej: JAL-1234)"
                      value={catalogsNewPlaca}
                      onChange={(e) => setCatalogsNewPlaca(e.target.value)}
                      className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                    />
                    <input 
                      type="number" 
                      step="0.1"
                      placeholder="Rendimiento (km/Lt)"
                      value={catalogsNewRendimiento}
                      onChange={(e) => setCatalogsNewRendimiento(e.target.value)}
                      className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                    />
                    <input 
                      type="number" 
                      step="0.1"
                      placeholder="Precio Combustible ($/Lt)"
                      value={catalogsNewPrecioCombustible}
                      onChange={(e) => setCatalogsNewPrecioCombustible(e.target.value)}
                      className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                    />
                  </>
                ) : (
                  <>
                    {activeCatalog !== 'CHOFERES' && (
                      <input 
                        type="text" 
                        placeholder={activeCatalog === 'PAQUETERIAS' ? 'Dirección de Sucursal / Bodega' : 'Dirección Física Completa'}
                        value={catalogsNewAddress}
                        onChange={(e) => setCatalogsNewAddress(e.target.value)}
                        className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                      />
                    )}

                    {activeCatalog !== 'CHOFERES' && (
                      <input 
                        type="text" 
                        placeholder={
                          activeCatalog === 'PROVEEDORES'
                            ? 'Referencias de ubicación'
                            : activeCatalog === 'PAQUETERIAS'
                              ? 'Teléfono / WhatsApp de Contacto'
                              : 'Siglas (Ej: TIV)'
                        }
                        value={catalogsNewRefOrSiglas}
                        onChange={(e) => setCatalogsNewRefOrSiglas(e.target.value)}
                        className="w-full min-w-0 bg-slate-900 border border-slate-800 rounded-lg text-base sm:text-xs p-2.5 text-slate-100 focus:outline-none"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="flex gap-2 justify-end pt-1">
                {editingItemIdx !== null ? (
                  <>
                    <button 
                      onClick={() => handleCatalogUpdateClick(editingItemIdx)}
                      className="bg-teal-650 hover:bg-teal-600 text-white font-bold px-4 py-2 rounded-lg text-xs cursor-pointer transition shadow"
                    >
                      Actualizar
                    </button>
                    <button 
                      onClick={() => { 
                        setEditingItemIdx(null); 
                        setCatalogsNewName(''); 
                        setCatalogsNewAddress(''); 
                        setCatalogsNewRefOrSiglas(''); 
                        setCatalogsNewPlaca('');
                        setCatalogsNewRendimiento('10.0');
                        setCatalogsNewPrecioCombustible('24.50');
                      }}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2 rounded-lg text-xs cursor-pointer transition"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button 
                    onClick={handleCatalogAddClick}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-lg text-xs cursor-pointer transition shadow flex items-center gap-1.5"
                  >
                    <Plus size={13} />
                    Guardar Registro
                  </button>
                )}
              </div>
            </div>

            {/* Catalog inline Table directories list */}
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    {activeCatalog === 'CHOFERES' ? (
                      <th className="py-2.5 px-3">Nombre del Chofer</th>
                    ) : activeCatalog === 'UNIDADES' ? (
                      <>
                        <th className="py-2.5 px-3">ID de Unidad</th>
                        <th className="py-2.5 px-3">Placa</th>
                        <th className="py-2.5 px-3">Rendimiento (km/Lt)</th>
                        <th className="py-2.5 px-3">Precio Combustible</th>
                      </>
                    ) : activeCatalog === 'PROVEEDORES' ? (
                      <>
                        <th className="py-2.5 px-3">Proveedor</th>
                        <th className="py-2.5 px-3">Dirección Completa</th>
                        <th className="py-2.5 px-3">Referencias</th>
                      </>
                    ) : activeCatalog === 'PAQUETERIAS' ? (
                      <>
                        <th className="py-2.5 px-3">Paquetería</th>
                        <th className="py-2.5 px-3">Dirección</th>
                        <th className="py-2.5 px-3">Teléfono</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2.5 px-3">Tienda</th>
                        <th className="py-2.5 px-3">Dirección</th>
                        <th className="py-2.5 px-3">Siglas</th>
                      </>
                    )}
                    <th className="py-2.5 px-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-xs text-slate-300">
                  {activeCatalog === 'CHOFERES' ? (
                    choferes.map((ch, i) => (
                      <tr key={ch.id} className="hover:bg-slate-850/20">
                        <td className="py-3 px-3 font-semibold text-slate-100">{ch.nombre}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1.5">
                          <button onClick={() => handleCatalogEditClick(i, ch.nombre)} className="text-teal-400 hover:bg-teal-950/40 p-1.5 rounded"><Edit2 size={13} /></button>
                          <button onClick={() => handleCatalogDelete(i)} className="text-rose-400 hover:bg-rose-950/45 p-1.5 rounded"><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))
                  ) : activeCatalog === 'UNIDADES' ? (
                    unidades.map((u, i) => (
                      <tr key={u.id} className="hover:bg-slate-850/20">
                        <td className="py-3 px-3 font-semibold text-slate-100 flex items-center gap-1.5">
                          <Truck size={14} className="text-teal-400" />
                          {u.id}
                        </td>
                        <td className="py-3 px-3 font-mono text-indigo-400 font-bold uppercase">{u.placa}</td>
                        <td className="py-3 px-3 font-mono text-slate-200">⛽ {u.rendimiento} km/Lt</td>
                        <td className="py-3 px-3 font-mono text-emerald-400">${u.combustiblePrecio} / Lt</td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleCatalogEditClick(i, u)} className="text-teal-400 hover:bg-teal-950/40 p-1.5 rounded" title="Editar"><Edit2 size={13} /></button>
                            <button onClick={() => handleCatalogDelete(i)} className="text-rose-400 hover:bg-rose-950/45 p-1.5 rounded" title="Eliminar"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : activeCatalog === 'PROVEEDORES' ? (
                    proveedores.map((pv, i) => (
                      <tr key={i} className="hover:bg-slate-850/20">
                        <td className="py-3 px-3 font-semibold text-slate-100">{pv.nombre}</td>
                        <td className="py-3 px-3 max-w-xs truncate">{pv.direccion}</td>
                        <td className="py-3 px-3 max-w-[150px] truncate">{pv.referencia}</td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleCatalogEditClick(i, pv)} className="text-teal-400 hover:bg-teal-950/40 p-1.5 rounded"><Edit2 size={13} /></button>
                            <button onClick={() => handleCatalogDelete(i)} className="text-rose-400 hover:bg-rose-950/45 p-1.5 rounded"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : activeCatalog === 'PAQUETERIAS' ? (
                    paqueterias.map((pq, i) => (
                      <tr key={pq.id} className="hover:bg-slate-850/20">
                        <td className="py-3 px-3 font-semibold text-slate-100 flex items-center gap-1.5">
                          <Package size={14} className="text-sky-400 shrink-0" />
                          {pq.nombre}
                        </td>
                        <td className="py-3 px-3 max-w-xs truncate text-slate-300">{pq.direccion || <span className="text-slate-600 italic">Sin dirección</span>}</td>
                        <td className="py-3 px-3 font-mono text-sky-300">{pq.telefono || <span className="text-slate-600 font-sans italic">—</span>}</td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleCatalogEditClick(i, pq)} className="text-teal-400 hover:bg-teal-950/40 p-1.5 rounded" title="Editar"><Edit2 size={13} /></button>
                            <button onClick={() => handleCatalogDelete(i)} className="text-rose-400 hover:bg-rose-950/45 p-1.5 rounded" title="Eliminar"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    tiendas.map((t, i) => (
                      <tr key={t.nombre} className="hover:bg-slate-850/20">
                        <td className="py-3 px-3 font-semibold text-slate-100">{t.nombre}</td>
                        <td className="py-3 px-3 max-w-xs truncate">{t.direccion}</td>
                        <td className="py-3 px-3 font-mono text-amber-500 font-bold">{t.siglas}</td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleCatalogEditClick(i, t)} className="text-teal-400 hover:bg-teal-950/40 p-1.5 rounded"><Edit2 size={13} /></button>
                            <button onClick={() => handleCatalogDelete(i)} className="text-rose-400 hover:bg-rose-950/45 p-1.5 rounded"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: REPORTAR ERROR DE CAPTURA A TIENDA */}
      {errorModalOpen && errorPedido && createPortal(
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setErrorModalOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-rose-800/70 rounded-2xl w-full max-w-lg shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0 bg-rose-950/25">
              <div className="min-w-0">
                <h2 className="text-rose-200 font-bold text-sm tracking-wider uppercase flex items-center gap-2 truncate">
                  <AlertTriangle size={16} className="text-rose-400 shrink-0" />
                  <span className="truncate">Reportar Error de Captura · #{errorPedido.ticket}</span>
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  Tienda origen: <strong className="text-teal-300">{errorPedido.tienda}</strong> · Cliente: <strong className="text-slate-200">{errorPedido.cliente}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setErrorModalOpen(false)} className="text-slate-400 hover:text-slate-100 p-1 shrink-0 cursor-pointer"><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveReportarError} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs space-y-1 text-slate-300 break-words">
                  <p><span className="text-slate-500 font-semibold">Tel registrado:</span> <span className="font-mono text-slate-100">{errorPedido.tel || 'Sin teléfono'}</span></p>
                  <p><span className="text-slate-500 font-semibold">Dirección:</span> <span className="text-slate-200">{errorPedido.dir || 'Sin dirección'}</span></p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                    ¿Qué dato está incorrecto o incompleto?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'Dirección incorrecta o incompleta',
                      'Teléfono incorrecto o no contesta',
                      'Faltan referencias o núm. interior',
                      'Error en datos de cliente o carga',
                      'Otro error de captura'
                    ].map((opcion) => (
                      <button
                        key={opcion}
                        type="button"
                        onClick={() => setErrorMotivo(opcion)}
                        className={`text-left text-xs font-semibold px-3 py-2.5 rounded-lg border transition cursor-pointer ${
                          errorMotivo === opcion
                            ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {opcion}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Aclaración para la Tienda <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    value={errorDetalle}
                    onChange={(e) => setErrorDetalle(e.target.value)}
                    rows={3}
                    required
                    placeholder="Ej: La calle no existe en ese código postal, confirmar número exterior y teléfono válido del cliente..."
                    className="w-full min-w-0 bg-slate-950 border border-slate-700 focus:border-rose-500 text-slate-100 rounded-xl p-3 text-base sm:text-xs focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    El pedido pasará a <strong className="text-rose-300">CORREGIR DATOS</strong> hasta que la tienda lo edite; al corregirlo regresará como <strong className="text-cyan-300">RECARGADO</strong>.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
                <button
                  type="button"
                  onClick={() => setErrorModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold uppercase cursor-pointer transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition shadow"
                >
                  Enviar a Corrección
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: REPORTAR INCIDENCIA EN RECOLECCIÓN (LOGÍSTICA) */}
      {recIncidenciaModalOpen && recIncidenciaTarget && createPortal(
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setRecIncidenciaModalOpen(false); }}
          className="fixed inset-0 z-[100] flex justify-center items-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4 cursor-pointer"
        >
          <div className="bg-slate-900 border border-rose-800/70 rounded-2xl w-full max-w-lg shadow-2xl cursor-default overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
            <div className="flex justify-between items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-800 shrink-0 bg-rose-950/25">
              <div className="min-w-0">
                <h2 className="text-rose-200 font-bold text-sm tracking-wider uppercase flex items-center gap-2 truncate">
                  <AlertTriangle size={16} className="text-rose-400 shrink-0" />
                  <span className="truncate">Incidencia en Recolección · {recIncidenciaTarget.id}</span>
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  Proveedor: <strong className="text-amber-300">{recIncidenciaTarget.proveedor}</strong>
                  {recIncidenciaTarget.chofer ? <> · Chofer: <strong className="text-slate-200">{recIncidenciaTarget.chofer}</strong></> : null}
                </p>
              </div>
              <button type="button" onClick={() => setRecIncidenciaModalOpen(false)} className="text-slate-400 hover:text-slate-100 p-1 shrink-0 cursor-pointer"><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveRecIncidencia} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs space-y-1 text-slate-300 break-words">
                  <p><span className="text-slate-500 font-semibold">Material:</span> <span className="text-slate-100">{recIncidenciaTarget.material || 'Sin detalle'}</span></p>
                  <p><span className="text-slate-500 font-semibold">Dirección:</span> <span className="text-slate-200">{recIncidenciaTarget.direccion || 'Sin dirección'}</span></p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                    Motivo de la Incidencia
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'Material retrasado o sin stock con proveedor',
                      'Proveedor cerrado o sin quien entregue',
                      'Material incompleto o dañado al recolectar',
                      'Falta factura, orden o autorización',
                      'Cambio de fecha o horario con proveedor',
                      'Otra incidencia en recolección'
                    ].map((opcion) => (
                      <button
                        key={opcion}
                        type="button"
                        onClick={() => setRecIncidenciaMotivo(opcion)}
                        className={`text-left text-xs font-semibold px-3 py-2.5 rounded-lg border transition cursor-pointer ${
                          recIncidenciaMotivo === opcion
                            ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {opcion}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Comentarios / Detalle de la Incidencia <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    value={recIncidenciaDetalle}
                    onChange={(e) => setRecIncidenciaDetalle(e.target.value)}
                    rows={3}
                    required
                    placeholder="Ej: Proveedor indicó que el pedido estará listo hasta mañana después de las 12:00 pm / faltaron 2 cajas..."
                    className="w-full min-w-0 bg-slate-950 border border-slate-700 focus:border-rose-500 text-slate-100 rounded-xl p-3 text-base sm:text-xs focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 bg-slate-950/50 border border-slate-800 rounded-xl p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recIncidenciaReprogramar}
                    onChange={(e) => setRecIncidenciaReprogramar(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-rose-500 rounded cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-300 leading-relaxed">
                    Cambiar estatus a <strong className="text-rose-300">REPROGRAMAR POR INCIDENCIA</strong> (libera la parada actual del chofer hasta asignar nueva fecha).
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-800 bg-slate-900/95 shrink-0">
                <button
                  type="button"
                  onClick={() => setRecIncidenciaModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold uppercase cursor-pointer transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition shadow"
                >
                  Guardar Incidencia
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
