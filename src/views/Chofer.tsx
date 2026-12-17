/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLogistika, formatedDisplayDate, getMexicoCityDateStr } from '../context/LogistikaContext';
import { Truck, MapPin, Phone, CheckCircle, Play, Image, Upload, RefreshCw, Wifi, WifiOff, X, AlertTriangle, Shield, Copy, MessageSquareHeart } from 'lucide-react';
import Swal from 'sweetalert2';
import { compressBase64Image } from '../lib/imageCompressor';
import { SignaturePad } from '../components/SignaturePad';

const INCIDENCIA_OPCIONES_ENTREGA = [
  'No hay quien reciba Materiales.',
  'Entrega Incompleta.',
  'Material Dañado.',
  'Otros'
] as const;

const INCIDENCIA_OPCIONES_RECOLECCION = [
  'Material no listo o incompleto en proveedor.',
  'Proveedor cerrado o sin quien entregue.',
  'Material dañado o incorrecto.',
  'Otros'
] as const;

export const Chofer: React.FC<{ lockedDriver?: string }> = ({ lockedDriver }) => {
  const {
    choferes,
    offlineQueue,
    obtenerTareasChofer,
    actualizarEstatusChofer,
    subirFotoDrive,
    obtenerEtaParaTicket,
    guardarLocalPendiente,
    sincronizarPendientesLocales,
    clearOfflineQueue,
    kilometrajes,
    guardarKilometrajeHoy,
    unidades,
    initialDataLoaded
  } = useLogistika();

  const [internalActiveChofer, setInternalActiveChofer] = useState<string>(() => {
    return localStorage.getItem('logistika_selected_driver') || choferes[0]?.nombre || 'Elias';
  });
  const activeChofer = lockedDriver || internalActiveChofer;
  const [offlineSimulated, setOfflineSimulated] = useState(false);
  const [syncing, setSyncing] = useState(false);

  React.useEffect(() => {
    if (internalActiveChofer) {
      localStorage.setItem('logistika_selected_driver', internalActiveChofer);
    }
  }, [internalActiveChofer]);

  React.useEffect(() => {
    if (!lockedDriver && choferes.length > 0) {
      const saved = localStorage.getItem('logistika_selected_driver');
      if (saved && choferes.some(c => c.nombre.toLowerCase() === saved.toLowerCase())) {
        setInternalActiveChofer(saved);
      } else if (!choferes.some(c => c.nombre.toLowerCase() === internalActiveChofer.toLowerCase())) {
        setInternalActiveChofer(choferes[0].nombre);
      }
    }
  }, [choferes, lockedDriver]);

  // Mileage verification state
  const [mileageTaskToStart, setMileageTaskToStart] = useState<any | null>(null);
  const [mileageBase64, setMileageBase64] = useState<string | null>(null);
  const [savingMileage, setSavingMileage] = useState(false);
  const [selectedUnidadId, setSelectedUnidadId] = useState<string>('');
  const [ocrMileage, setOcrMileage] = useState<string>('');
  const [isOcrProcessing, setIsOcrProcessing] = useState<boolean>(false);

  // Active inputs inside delivery completions
  const [completionTicketId, setCompletionTicketId] = useState<string | null>(null);
  const [receptor, setReceptor] = useState('');
  const [comentarios, setComentarios] = useState('');
  const [capturedFotos, setCapturedFotos] = useState<string[]>([]);
  const [satisfaccion, setSatisfaccion] = useState<'ENOJADO' | 'NORMAL' | 'ALEGRE' | undefined>(undefined);
  const [comentarioCliente, setComentarioCliente] = useState('');
  const [firmaCliente, setFirmaCliente] = useState('');

  // Active inputs inside delivery incidence report
  const [incidenciaTicketId, setIncidenciaTicketId] = useState<string | null>(null);
  const [incidenciaMotivo, setIncidenciaMotivo] = useState<string>('');
  const [incidenciaDetalle, setIncidenciaDetalle] = useState<string>('');
  const [incidenciaFotos, setIncidenciaFotos] = useState<string[]>([]);

  // Discreet read-only emergency insurance modal
  const [seguroModalOpen, setSeguroModalOpen] = useState(false);
  const [seguroUnidadId, setSeguroUnidadId] = useState<string>('');
  const [polizaCopiada, setPolizaCopiada] = useState(false);

  const activeTaskList = obtenerTareasChofer(activeChofer);

  const todayStr = getMexicoCityDateStr();
  const existingLog = selectedUnidadId
    ? (kilometrajes || []).find(
        k => k.unidadId === selectedUnidadId && k.fecha === todayStr && k.kmValue !== undefined && k.kmValue !== null
      )
    : undefined;
  const unidadAlreadyRegistered = !!existingLog;

  const runOdometerOcr = async (base64Str: string) => {
    setIsOcrProcessing(true);
    setOcrMileage('');
    try {
      const response = await fetch('/api/gemini/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Str })
      });
      if (!response.ok) {
        throw new Error('Server returned error status');
      }
      const data = await response.json();
      if (data && (typeof data.kmValue === 'number' || data.kmValue)) {
        setOcrMileage(String(data.kmValue));
      }
    } catch (err) {
      console.error("Error during odometer OCR:", err);
    } finally {
      setIsOcrProcessing(false);
    }
  };

  const handleToggleOffline = () => {
    setOfflineSimulated(!offlineSimulated);
  };

  const handleSyncClick = async () => {
    if (offlineSimulated) {
      Swal.fire({
        icon: 'warning',
        title: 'Desactive el modo offline',
        text: 'Aún se encuentra en modo sin conexión simulado. Desactívelo primero para poder sincronizar sus datos con la red.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    if (offlineQueue.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Todo Sincronizado',
        text: 'No tienes entregas pendientes en tu buzón local de almacenamiento.',
        timer: 1500,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    setSyncing(true);
    // Simulate slight syncing delay for beautiful, realistic loading progress
    setTimeout(async () => {
      const syncedCount = await sincronizarPendientesLocales();
      setSyncing(false);
      Swal.fire({
        icon: 'success',
        title: '¡Sincronización Terminada!',
        text: `Se subieron ${syncedCount} entregas al sistema central de forma segura.`,
        background: '#0d1b2a',
        color: '#fff'
      });
    }, 1800);
  };

  const handleStartRoute = async (task: any) => {
    // Check if this driver already registered mileage for today
    const todayStr = getMexicoCityDateStr();
    const hasMileage = (kilometrajes || []).some(
      k => k.chofer?.toLowerCase() === activeChofer.toLowerCase() && k.fecha === todayStr
    );

    if (!hasMileage) {
      // Intercept with mileage photo prompt modal
      setMileageTaskToStart(task);
      setMileageBase64(null);
      return;
    }

    await proceedStartRoute(task);
  };

  const proceedStartRoute = async (task: any) => {
    // 1. WhatsApp notification trigger
    const phoneClean = task.telefono ? task.telefono.replace(/\D/g, '') : '';
    const formattedTel = phoneClean.length === 10 ? `52${phoneClean}` : phoneClean;
    const isEntrega = task.tipo === 'Entrega';
    const isEntregaEnTienda = task.direccion && task.direccion.toUpperCase().includes('ENTREGA EN TIENDA');
    const todayStr = getMexicoCityDateStr();

    let etaWindow = 'en los próximos minutos';
    if (isEntrega) {
      etaWindow = obtenerEtaParaTicket(activeChofer, task.id, todayStr, true);
    }

    const templateMsg = `Hola ${task.cliente}!!!\n\nSoy ${activeChofer}, chofer de la tienda ${task.tienda || 'LOGISTIKA'} y me dirijo a su domicilio para hacer la entrega de los materiales que usted adquirió con nosotros. Mi tiempo estimado de llegada es ${etaWindow} del día de hoy.`;

    if (isEntrega && formattedTel && !isEntregaEnTienda) {
      const { isConfirmed } = await Swal.fire({
        title: 'Aviso de WhatsApp',
        html: `
          <p class="text-xs text-slate-300 text-left leading-relaxed">
            Se ha calculado su arribo en la secuencia actual. Presione <strong>Enviar</strong> para simular abrir WhatsApp e informar al cliente:
          </p>
          <div class="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs text-left mt-3 font-mono text-slate-300 whitespace-pre-line">
            ${templateMsg}
          </div>
        `,
        icon: 'info',
        showCancelButton: true,
        confirmButtonColor: '#25D366',
        confirmButtonText: '💬 Abrir WhatsApp',
        cancelButtonText: 'Omitir Aviso',
        background: '#0d1b2a',
        color: '#fff'
      });

      if (isConfirmed) {
        // Simulated click inside safe window tab
        window.open(`https://wa.me/${formattedTel}?text=${encodeURIComponent(templateMsg)}`, '_blank');
      }
    }

    // Toggle status to EN RUTA
    if (offlineSimulated) {
      // offline status
      guardarLocalPendiente({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'EN RUTA',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740,
        receptor: ''
      });
      Swal.fire({
        icon: 'warning',
        title: 'Recorrido Resguardado Offline',
        text: 'Sin señal de red. El inicio de ruta se sincronizará automáticamente al recuperar conexión.',
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      actualizarEstatusChofer({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'EN RUTA',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740
      });
    }
  };

  const handleOpenFinalizar = (task: any) => {
    setCompletionTicketId(task.id);
    setReceptor('');
    setComentarios('');
    setCapturedFotos([]);
    setSatisfaccion(undefined);
    setComentarioCliente('');
    setFirmaCliente('');
  };

  const handleFotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (capturedFotos.length >= 5) {
        Swal.fire({
          icon: 'warning',
          title: 'Límite alcanzado',
          text: 'Solo se pueden agregar hasta 5 fotografías de evidencia.',
          background: '#0d1b2a',
          color: '#fff'
        });
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = async (event) => {
        const rawBase64 = event.target?.result as string;
        try {
          const compressed = await compressBase64Image(rawBase64);
          setCapturedFotos(prev => [...prev, compressed]);
        } catch (error) {
          console.error("Compression failed, using raw base64 instead:", error);
          setCapturedFotos(prev => [...prev, rawBase64]);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleRemoveFoto = (idxToRemove: number) => {
    setCapturedFotos(prev => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleCompleteTask = () => {
    if (!completionTicketId) return;

    const task = activeTaskList.find(t => t.id === completionTicketId);
    if (!task) return;

    const isEntrega = task.tipo === 'Entrega';
    if (isEntrega && !receptor.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Atención',
        text: 'Debe ingresar el nombre de la persona que recibe el material de forma obligatoria.',
        background: '#0d1b2a',
        color: '#fff',
        confirmButtonColor: '#eab308'
      });
      return;
    }

    const receptorLabel = isEntrega ? receptor.toUpperCase().trim() : 'RECOLECTADO';

    if (offlineSimulated) {
      guardarLocalPendiente({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'FINALIZADO',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740,
        receptor: receptorLabel,
        fotos: capturedFotos,
        comentarioChofer: comentarios.trim(),
        ...(isEntrega && satisfaccion ? { satisfaccion } : {}),
        ...(isEntrega && comentarioCliente.trim() ? { comentarioCliente: comentarioCliente.trim() } : {}),
        ...(isEntrega && firmaCliente ? { firmaCliente } : {})
      });

      Swal.fire({
        icon: 'info',
        title: isEntrega ? 'Entrega Resguardada' : 'Recolección Resguardada',
        text: isEntrega
          ? 'Sin señal de internet. Esta entrega se guardó localmente de forma segura. Recuerda darle al botón Sincronizar al recuperar señal.'
          : 'Sin señal de internet. Esta recolección se guardó localmente de forma segura. Recuerda darle al botón Sincronizar al recuperar señal.',
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      actualizarEstatusChofer({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'FINALIZADO',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740,
        receptor: receptorLabel,
        fotos: capturedFotos,
        comentarioChofer: comentarios.trim(),
        ...(isEntrega && satisfaccion ? { satisfaccion } : {}),
        ...(isEntrega && comentarioCliente.trim() ? { comentarioCliente: comentarioCliente.trim() } : {}),
        ...(isEntrega && firmaCliente ? { firmaCliente } : {})
      });

      Swal.fire({
        icon: 'success',
        title: isEntrega ? '¡Entrega Completada!' : '¡Recolección Completada!',
        text: 'Registrado en base de datos central.',
        timer: 1500,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    }

    setCompletionTicketId(null);
    setReceptor('');
    setComentarios('');
    setCapturedFotos([]);
    setSatisfaccion(undefined);
    setComentarioCliente('');
    setFirmaCliente('');
  };

  const handleOpenIncidencia = (task: any) => {
    setIncidenciaTicketId(task.id);
    setIncidenciaMotivo('');
    setIncidenciaDetalle('');
    setIncidenciaFotos([]);
  };

  const handleIncidenciaFotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (incidenciaFotos.length >= 5) {
        Swal.fire({
          icon: 'warning',
          title: 'Límite alcanzado',
          text: 'Solo se pueden agregar hasta 5 fotografías de la incidencia.',
          background: '#0d1b2a',
          color: '#fff'
        });
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = async (event) => {
        const rawBase64 = event.target?.result as string;
        try {
          const compressed = await compressBase64Image(rawBase64);
          setIncidenciaFotos(prev => [...prev, compressed]);
        } catch (error) {
          console.error("Compression failed, using raw base64 instead:", error);
          setIncidenciaFotos(prev => [...prev, rawBase64]);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleRemoveIncidenciaFoto = (idxToRemove: number) => {
    setIncidenciaFotos(prev => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleSubmitIncidencia = () => {
    if (!incidenciaTicketId) return;
    const task = activeTaskList.find(t => t.id === incidenciaTicketId);
    if (!task) return;

    if (!incidenciaMotivo) {
      Swal.fire({
        icon: 'warning',
        title: 'Seleccione una opción',
        text: 'Por favor seleccione el motivo de la incidencia.',
        background: '#0d1b2a',
        color: '#fff',
        confirmButtonColor: '#e11d48'
      });
      return;
    }

    if (incidenciaMotivo === 'Otros' && !incidenciaDetalle.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Explique el motivo',
        text: 'Al seleccionar "Otros", debe escribir una breve explicación de la incidencia.',
        background: '#0d1b2a',
        color: '#fff',
        confirmButtonColor: '#e11d48'
      });
      return;
    }

    const detalleFinal = incidenciaDetalle.trim();
    const isEntrega = task.tipo === 'Entrega';

    if (offlineSimulated) {
      guardarLocalPendiente({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'REPROGRAMAR POR INCIDENCIA',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740,
        fotos: incidenciaFotos,
        incidenciaMotivo,
        incidenciaDetalle: detalleFinal
      });

      Swal.fire({
        icon: 'info',
        title: 'Incidencia Resguardada',
        text: 'Sin señal de internet. La incidencia se guardó localmente. Presiona Sincronizar al recuperar señal.',
        background: '#0d1b2a',
        color: '#fff'
      });
    } else {
      actualizarEstatusChofer({
        id: task.id,
        hoja: task.hoja,
        nuevoEstatus: 'REPROGRAMAR POR INCIDENCIA',
        chofer: activeChofer,
        lat: 19.3980,
        lng: -99.2740,
        fotos: incidenciaFotos,
        incidenciaMotivo,
        incidenciaDetalle: detalleFinal
      });

      Swal.fire({
        icon: 'success',
        title: 'Incidencia Reportada',
        text: isEntrega
          ? 'El pedido pasó a estatus REPROGRAMAR POR INCIDENCIA para que Logística le asigne nueva fecha.'
          : 'La recolección pasó a estatus REPROGRAMAR POR INCIDENCIA para que Logística le dé seguimiento.',
        timer: 2000,
        showConfirmButton: false,
        background: '#0d1b2a',
        color: '#fff'
      });
    }

    setIncidenciaTicketId(null);
    setIncidenciaMotivo('');
    setIncidenciaDetalle('');
    setIncidenciaFotos([]);
  };

  return (
    <div className="space-y-6 max-w-md mx-auto">
      {/* Syncing loader indicator */}
      {syncing && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-sm">
          <RefreshCw className="animate-spin text-teal-400 mb-3" size={32} />
          <h4 className="text-slate-100 font-bold text-sm">Sincronizando caja fuerte de datos local...</h4>
          <p className="text-slate-500 text-xs mt-1">Subiendo fotos y registros de Sheets en una única transacción.</p>
        </div>
      )}

      {/* Driver profile selector */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
        <div className="flex justify-between items-center">
          <div className="space-y-0.5">
            <h3 className="font-bold text-slate-100 text-lg">Módulo Chofer</h3>
            <span className="text-teal-400 text-xs font-semibold">Consola móvil del transportista</span>
          </div>

          {/* Sync Button */}
          <button 
            onClick={handleSyncClick}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              offlineQueue.length > 0 
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 animate-pulse' 
                : 'bg-slate-800 text-slate-500 hover:text-slate-400 border border-slate-700/50'
            }`}
          >
            <RefreshCw size={12} className={offlineQueue.length > 0 ? "animate-spin" : ""} />
            Sincronizar {offlineQueue.length > 0 && `(${offlineQueue.length})`}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-1">Operador Activo</label>
            {lockedDriver ? (
              <div className="w-full bg-slate-800 border border-slate-700 text-teal-400 font-bold text-xs rounded-lg p-2.5 select-none">
                👤 {lockedDriver}
              </div>
            ) : (
              <select 
                value={activeChofer}
                onChange={(e) => setInternalActiveChofer(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg p-2 focus:outline-none"
              >
                {choferes.map(ch => (
                  <option key={ch.id} value={ch.nombre}>{ch.nombre}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-1">Estado de Red</label>
            <button 
              onClick={handleToggleOffline}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition border ${
                offlineSimulated 
                  ? 'bg-rose-950/20 text-rose-400 border-rose-920' 
                  : 'bg-teal-950/20 text-teal-400 border-teal-920'
              }`}
            >
              {offlineSimulated ? (
                <>
                  <WifiOff size={13} />
                  Modo Offline
                </>
              ) : (
                <>
                  <Wifi size={13} />
                  Online
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {offlineSimulated && (
        <div className="bg-rose-950/30 text-rose-400 border border-rose-910 p-3 rounded-xl text-center text-xs font-semibold flex items-center justify-center gap-2">
          <span>⚠️ Modo Sin Conexión Activado</span>
          <span className="text-[10px] bg-rose-900 text-white font-black px-1.5 py-0.5 rounded">LOCAL CACHE</span>
        </div>
      )}

      {/* Task list list */}
      <div className="space-y-4">
        <h4 className="text-xs uppercase font-extrabold tracking-widest text-slate-450 border-b border-slate-800 pb-2 flex justify-between items-center">
          <span>Ruta de Trabajo</span>
          <span className="text-slate-500">{activeTaskList.length} paradas</span>
        </h4>

        {activeTaskList.length === 0 ? (
          !initialDataLoaded ? (
            <div className="text-center py-12 bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-300 text-xs flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-7 h-7 text-teal-400 animate-spin" />
              <div className="font-bold text-slate-100 text-sm">Sincronizando ruta de hoy...</div>
              <p className="text-slate-400 max-w-xs text-center text-[11px] leading-relaxed">
                Cargando pedidos y recolecciones asignados a <strong className="text-teal-400">{activeChofer}</strong> desde la base de datos y caché local.
              </p>
            </div>
          ) : (
            <div className="text-center py-12 bg-slate-900/40 border border-slate-800 rounded-2xl text-slate-400 text-xs flex flex-col items-center justify-center gap-2">
              <Truck className="w-8 h-8 text-slate-600 mb-1" />
              <span className="font-semibold text-slate-300">Sin servicios o recolecciones pendientes para hoy</span>
              <span className="text-[11px] text-slate-500">Operador: {activeChofer}</span>
            </div>
          )
        ) : (
          activeTaskList.map((t, index) => {
            const enRuta = t.estatus === 'EN RUTA';
            const esEntrega = t.tipo === 'Entrega';
            const mapsQuery = t.direccion.replace(/\(.*?\)/g, '').trim();
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;

            return (
              <div key={t.id} className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow">
                <div className="bg-slate-950/80 p-3 border-b border-slate-900 flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-teal-400 inline-flex items-center gap-1">
                    🎯 Parada #{index + 1} ({t.id})
                  </span>
                  
                  <span className={`text-[9px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded ${
                    enRuta 
                      ? 'bg-rose-955 text-rose-400 border border-rose-900' 
                      : 'bg-amber-955 text-amber-500 border border-amber-900/60'
                  }`}>
                    {t.estatus}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div>
                    <h4 className="text-base font-bold text-slate-100 leading-tight">{t.cliente}</h4>
                    <p className="text-xs text-slate-400 flex items-start gap-1 mt-1.5 leading-relaxed">
                      <MapPin size={12} className="text-rose-455 shrink-0 mt-0.5" />
                      <span>{t.direccion}</span>
                    </p>
                    {t.referencia && (
                      <p className="text-[11px] text-teal-350 ml-4 mt-1">Ref: {t.referencia}</p>
                    )}
                  </div>

                  {/* Operational driver instructions and logistics/compras fields */}
                  {(t.material || t.obs || t.obsLogistica || t.comprasObs || t.comprasUbic) && (
                    <div className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5 space-y-3.5 text-xs">
                      {!esEntrega && t.material && (
                        <div className="space-y-1">
                          <span className="block text-[10px] uppercase font-extrabold tracking-wider text-amber-400">
                            📦 Material a Recolectar
                          </span>
                          <p className="text-slate-200 font-medium bg-slate-900 border border-slate-800/50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words leading-relaxed">
                            {t.material}
                          </p>
                        </div>
                      )}

                      {t.obs && (
                        <div className="space-y-1">
                          <span className="block text-[10px] uppercase font-extrabold tracking-wider text-rose-455">
                            🏪 Obs. de la Tienda
                          </span>
                          <p className="text-slate-200 font-medium bg-slate-900 border border-slate-800/50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words leading-relaxed">
                            {t.obs}
                          </p>
                        </div>
                      )}

                      {t.obsLogistica && (
                        <div className="space-y-1">
                          <span className="block text-[10px] uppercase font-extrabold tracking-wider text-teal-400">
                            📋 Obs. Logística
                          </span>
                          <p className="text-slate-200 font-medium bg-slate-900 border border-slate-800/50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words leading-relaxed">
                            {t.obsLogistica}
                          </p>
                        </div>
                      )}

                      {t.comprasObs && (
                        <div className="space-y-1">
                          <span className="block text-[10px] uppercase font-extrabold tracking-wider text-amber-500">
                            📝 Notas de Compras
                          </span>
                          <p className="text-slate-200 font-medium bg-slate-900 border border-slate-800/50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words leading-relaxed">
                            {t.comprasObs}
                          </p>
                        </div>
                      )}

                      {t.comprasUbic && (
                        <div className="space-y-1">
                          <span className="block text-[10px] uppercase font-extrabold tracking-wider text-sky-400">
                            📍 Ubicación de Material
                          </span>
                          <p className="text-slate-250 font-mono bg-slate-900 border border-slate-800/50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words tracking-wide leading-relaxed">
                            {t.comprasUbic}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Operational navigation drivers buttons */}
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <a 
                      href={mapsUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      className="bg-slate-800 hover:bg-slate-700/80 border border-slate-700 hover:text-white text-slate-350 text-xs font-bold py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <MapPin size={13} className="text-rose-500" />
                      Navegar (Maps)
                    </a>

                    {t.telefono ? (
                      <a 
                        href={`tel:${t.telefono}`}
                        className="bg-slate-800 hover:bg-slate-700/80 border border-slate-700 hover:text-white text-slate-350 text-xs font-bold py-2.5 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Phone size={13} className="text-emerald-500" />
                        Llamar Cliente
                      </a>
                    ) : (
                      <button disabled className="bg-slate-800/40 border border-slate-800/40 text-slate-600 text-xs font-bold py-2.5 rounded-lg shrink-0 cursor-not-allowed">
                        Teléfono N/A
                      </button>
                    )}
                  </div>

                  {/* Actions buttons */}
                  {enRuta ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button 
                        onClick={() => handleOpenFinalizar(t)}
                        className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-3.5 px-2 rounded-xl text-[11px] uppercase tracking-wider transition shadow shadow-amber-950 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle size={15} className="shrink-0" />
                        <span>{esEntrega ? 'Finalizar Entrega' : 'Finalizar Recolección'}</span>
                      </button>
                      <button 
                        onClick={() => handleOpenIncidencia(t)}
                        className="w-full bg-rose-600 hover:bg-rose-500 text-white font-bold py-3.5 px-2 rounded-xl text-[11px] uppercase tracking-wider transition shadow shadow-rose-950 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <AlertTriangle size={15} className="shrink-0" />
                        <span>Reportar Incidencia</span>
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={() => handleStartRoute(t)}
                      className="w-full bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold py-3.5 rounded-xl text-xs uppercase tracking-widest transition shadow shadow-teal-950 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Play size={13} fill="currentColor" />
                      Iniciar Recorrido
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Discreet emergency insurance access at bottom so daily tasks remain the visual priority */}
      <div className="pt-2 pb-4 flex justify-center">
        <button
          type="button"
          onClick={() => {
            const logHoyChofer = (kilometrajes || []).find(
              k => k.chofer?.toLowerCase() === activeChofer.toLowerCase() && k.fecha === todayStr && k.unidadId
            );
            setSeguroUnidadId(logHoyChofer?.unidadId || unidades[0]?.id || '');
            setPolizaCopiada(false);
            setSeguroModalOpen(true);
          }}
          className="px-3.5 py-2 rounded-xl border border-slate-800/80 bg-slate-900/40 hover:bg-slate-900 text-slate-400 hover:text-slate-200 text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer"
        >
          <Shield size={13} className="text-slate-500" />
          <span>Seguro automotriz (emergencia vial)</span>
        </button>
      </div>

      {/* FINALIZATION DETAILS FILLERS MODAL */}
      {completionTicketId && (() => {
        const completionIsEntrega = activeTaskList.find(t => t.id === completionTicketId)?.tipo === 'Entrega';
        return (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setCompletionTicketId(null); }}
          className="fixed inset-0 z-50 flex justify-center items-start bg-black/70 backdrop-blur-sm p-4 overflow-y-auto cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 mt-24 mb-8 md:my-8 cursor-default overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800 mb-4 shrink-0">
              <h3 className="font-bold text-slate-100 text-xs uppercase tracking-widest text-teal-400">
                {completionIsEntrega ? 'Evidencia de Entrega:' : 'Evidencia de Recolección:'} #{completionTicketId}
              </h3>
              <button onClick={() => setCompletionTicketId(null)} className="text-slate-400 hover:text-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto flex-grow pr-1">
              {completionIsEntrega && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">¿Quién Recibe el Material?</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Lic. Rodolfo Huerta Huerta"
                    value={receptor}
                    onChange={(e) => setReceptor(e.target.value)}
                    required
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-teal-500 uppercase font-semibold"
                  />
                </div>
              )}

              {/* Photo Evidence block */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  {completionIsEntrega ? 'Captura Fotográfica de la Entrega' : 'Captura Fotográfica de lo Recolectado'}
                </label>
                
                <div className="bg-slate-950 border border-dashed border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                  {capturedFotos.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center py-4 gap-2">
                      <Image size={32} className="text-slate-600" />
                      <div>
                        <p className="text-[11px] text-slate-400 font-bold">Sin fotografías capturadas</p>
                        <p className="text-[9px] text-slate-500 mt-0.5">Captura hasta 5 fotos directo con la cámara móvil</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        {capturedFotos.map((pic, idx) => (
                          <div key={idx} className="relative aspect-square border border-slate-800 rounded-lg overflow-hidden bg-slate-900">
                            <img 
                              src={pic} 
                              alt={`Foto ${idx + 1}`} 
                              className="w-full h-full object-cover" 
                            />
                            <button 
                              type="button"
                              onClick={() => handleRemoveFoto(idx)}
                              className="absolute top-1 right-1 bg-rose-600/90 hover:bg-rose-500 text-white rounded-full p-1 cursor-pointer shadow-lg outline-none"
                              title="Suprimir foto"
                            >
                              <X size={10} />
                            </button>
                            <span className="absolute bottom-1 left-1 bg-slate-950/80 text-[8px] text-slate-300 px-1 py-0.5 rounded font-mono">
                              #{idx + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[10px] text-teal-400 font-bold text-right">
                        {capturedFotos.length} de 5 fotos capturadas
                      </p>
                    </div>
                  )}

                  {capturedFotos.length < 5 && (
                    <div className="flex justify-center pt-1">
                      <button 
                        type="button"
                        onClick={() => document.getElementById('cameraInput')?.click()}
                        className="bg-teal-950/40 hover:bg-teal-900/60 border border-teal-900/50 hover:border-teal-800 text-teal-300 text-xs font-bold px-4 py-2.5 rounded-lg cursor-pointer transition inline-flex items-center gap-1.5 shadow"
                      >
                        <Upload size={12} />
                        {capturedFotos.length > 0 ? 'Tomar Otra Foto' : 'Tomar Foto'}
                      </button>
                    </div>
                  )}
                  
                  <input 
                    type="file" 
                    id="cameraInput" 
                    accept="image/*" 
                    capture="environment" 
                    className="hidden" 
                    onChange={handleFotoUpload} 
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 font-sans">
                  {completionIsEntrega ? 'Comentarios o Anotaciones del Chofer' : 'Comentarios o Incidencias de la Recolección'}
                </label>
                <textarea 
                  placeholder={completionIsEntrega
                    ? 'Escribe aquí observaciones internas de carga o entrega (opcional)...'
                    : 'Escribe aquí observaciones, bultos incompletos o incidencias al recolectar (opcional)...'}
                  value={comentarios}
                  onChange={(e) => setComentarios(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-teal-500 font-semibold"
                />
              </div>

              {completionIsEntrega && (
                <div className="mt-2 pt-4 border-t-2 border-teal-800/60 space-y-4">
                  <div className="bg-teal-950/40 border border-teal-800/70 rounded-xl p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                        <MessageSquareHeart size={14} className="text-teal-400" />
                        Opinión y Firma del Cliente
                      </span>
                      <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
                        Opcional
                      </span>
                    </div>
                    <p className="text-[11px] text-teal-100/90 leading-relaxed">
                      <strong>Indicación al chofer:</strong> Por favor invita amablemente al cliente (o a quien recibe el material) a calificar cómo fue nuestro servicio, dejarnos sus comentarios y firmar abajo antes de finalizar.
                    </p>
                  </div>

                  {/* 1. Caritas de satisfacción */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-widest mb-2">
                      1. ¿Cómo califica su experiencia de entrega?
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          value: 'ENOJADO' as const,
                          emoji: '😠',
                          label: 'Malo',
                          activeCls: 'bg-rose-950/80 border-rose-500 text-rose-200 ring-2 ring-rose-500/40',
                          idleCls: 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-rose-800'
                        },
                        {
                          value: 'NORMAL' as const,
                          emoji: '😐',
                          label: 'Normal',
                          activeCls: 'bg-amber-950/80 border-amber-500 text-amber-200 ring-2 ring-amber-500/40',
                          idleCls: 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-amber-800'
                        },
                        {
                          value: 'ALEGRE' as const,
                          emoji: '😊',
                          label: 'Alegre',
                          activeCls: 'bg-emerald-950/80 border-emerald-500 text-emerald-200 ring-2 ring-emerald-500/40',
                          idleCls: 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-emerald-800'
                        }
                      ].map(opt => {
                        const isSelected = satisfaccion === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setSatisfaccion(prev => (prev === opt.value ? undefined : opt.value))}
                            className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition cursor-pointer ${
                              isSelected ? opt.activeCls : opt.idleCls
                            }`}
                          >
                            <span className="text-2xl leading-none mb-1">{opt.emoji}</span>
                            <span className="text-[11px] font-extrabold uppercase tracking-wide">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Comentarios del cliente (siempre visible) */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-widest mb-1.5">
                      2. Comentarios del Cliente
                    </label>
                    <textarea
                      placeholder="Espacio para que el cliente escriba comentarios buenos, sugerencias o cualquier detalle de su entrega (opcional)..."
                      value={comentarioCliente}
                      onChange={(e) => setComentarioCliente(e.target.value)}
                      rows={2}
                      className="w-full bg-slate-950 border border-slate-700 text-slate-100 text-xs rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                    />
                  </div>

                  {/* 3. Firma electrónica táctil */}
                  <div>
                    <SignaturePad value={firmaCliente} onChange={setFirmaCliente} />
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-800">
                <button 
                  onClick={handleCompleteTask}
                  className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-3 rounded-lg text-xs uppercase tracking-widest shadow shadow-rose-950 transition cursor-pointer"
                >
                  Confirmar Conclusión ✔️
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* DELIVERY / RECOLLECTION INCIDENCE REPORT MODAL */}
      {incidenciaTicketId && (() => {
        const incidenciaTask = activeTaskList.find(t => t.id === incidenciaTicketId);
        const incidenciaIsEntrega = incidenciaTask?.tipo === 'Entrega';
        const opcionesIncidencia = incidenciaIsEntrega ? INCIDENCIA_OPCIONES_ENTREGA : INCIDENCIA_OPCIONES_RECOLECCION;
        return (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIncidenciaTicketId(null); }}
          className="fixed inset-0 z-50 flex justify-center items-start bg-black/75 backdrop-blur-sm p-4 overflow-y-auto cursor-pointer"
        >
          <div className="bg-slate-900 border border-rose-900/60 rounded-2xl w-full max-w-sm shadow-2xl p-5 mt-16 mb-8 md:my-8 cursor-default overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800 mb-4 shrink-0">
              <h3 className="font-bold text-rose-400 text-xs uppercase tracking-widest flex items-center gap-1.5">
                <AlertTriangle size={15} />
                Reportar Incidencia: #{incidenciaTicketId}
              </h3>
              <button onClick={() => setIncidenciaTicketId(null)} className="text-slate-400 hover:text-slate-100 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto flex-grow pr-1">
              <div className="bg-rose-950/30 border border-rose-900/50 rounded-xl p-3 text-[11px] text-rose-200 leading-relaxed">
                {incidenciaIsEntrega
                  ? <>Seleccione el motivo por el cual no se pudo realizar la entrega. El pedido cambiará a estatus <strong>REPROGRAMAR POR INCIDENCIA</strong>.</>
                  : <>Seleccione el motivo de la incidencia durante la recolección. El folio cambiará a estatus <strong>REPROGRAMAR POR INCIDENCIA</strong>.</>
                }
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Motivo de la Incidencia <span className="text-rose-400">*</span>
                </label>
                <div className="space-y-2">
                  {opcionesIncidencia.map((opcion) => {
                    const selected = incidenciaMotivo === opcion;
                    return (
                      <button
                        key={opcion}
                        type="button"
                        onClick={() => setIncidenciaMotivo(opcion)}
                        className={`w-full text-left px-3.5 py-3 rounded-xl border text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                          selected
                            ? 'bg-rose-950/60 border-rose-500 text-white shadow-sm'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40'
                        }`}
                      >
                        <span>{opcion}</span>
                        <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-rose-400 bg-rose-500' : 'border-slate-600'
                        }`}>
                          {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-rose-300 uppercase tracking-widest mb-1.5">
                  Comentarios de la Incidencia {incidenciaMotivo === 'Otros' ? <span className="text-rose-400">*</span> : <span className="text-slate-500 font-normal">(Opcional)</span>}
                </label>
                <textarea 
                  placeholder={incidenciaIsEntrega
                    ? 'Describa brevemente lo ocurrido o detalles de la entrega...'
                    : 'Describa qué ocurrió con el proveedor o el material recolectado...'}
                  value={incidenciaDetalle}
                  onChange={(e) => setIncidenciaDetalle(e.target.value)}
                  rows={3}
                  required={incidenciaMotivo === 'Otros'}
                  className="w-full bg-slate-950 border border-rose-800/70 text-slate-100 text-xs rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-rose-500 font-semibold"
                />
              </div>

              {/* Optional Photo Evidence block */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Evidencia Fotográfica <span className="text-slate-500 font-normal">(Opcional)</span>
                </label>
                
                <div className="bg-slate-950 border border-dashed border-slate-800 rounded-xl p-3.5 flex flex-col gap-3">
                  {incidenciaFotos.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center py-2 gap-1.5">
                      <Image size={26} className="text-slate-600" />
                      <p className="text-[11px] text-slate-400 font-semibold">No es obligatorio tomar fotografía</p>
                      <p className="text-[9px] text-slate-500">Si lo desea, puede adjuntar hasta 5 fotos de respaldo</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        {incidenciaFotos.map((pic, idx) => (
                          <div key={idx} className="relative aspect-square border border-slate-800 rounded-lg overflow-hidden bg-slate-900">
                            <img 
                              src={pic} 
                              alt={`Incidencia ${idx + 1}`} 
                              className="w-full h-full object-cover" 
                            />
                            <button 
                              type="button"
                              onClick={() => handleRemoveIncidenciaFoto(idx)}
                              className="absolute top-1 right-1 bg-rose-600/90 hover:bg-rose-500 text-white rounded-full p-1 cursor-pointer shadow-lg outline-none"
                              title="Suprimir foto"
                            >
                              <X size={10} />
                            </button>
                            <span className="absolute bottom-1 left-1 bg-slate-950/80 text-[8px] text-slate-300 px-1 py-0.5 rounded font-mono">
                              #{idx + 1}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[10px] text-rose-400 font-bold text-right">
                        {incidenciaFotos.length} de 5 fotos adjuntas
                      </p>
                    </div>
                  )}

                  {incidenciaFotos.length < 5 && (
                    <div className="flex justify-center pt-1">
                      <button 
                        type="button"
                        onClick={() => document.getElementById('incidenciaCameraInput')?.click()}
                        className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold px-4 py-2 rounded-lg cursor-pointer transition inline-flex items-center gap-1.5 shadow"
                      >
                        <Upload size={12} />
                        {incidenciaFotos.length > 0 ? 'Tomar Otra Foto (Opcional)' : 'Tomar Foto (Opcional)'}
                      </button>
                    </div>
                  )}
                  
                  <input 
                    type="file" 
                    id="incidenciaCameraInput" 
                    accept="image/*" 
                    capture="environment" 
                    className="hidden" 
                    onChange={handleIncidenciaFotoUpload} 
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800">
                <button 
                  type="button"
                  onClick={handleSubmitIncidencia}
                  className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-3 rounded-lg text-xs uppercase tracking-widest shadow shadow-rose-950 transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <AlertTriangle size={14} />
                  Confirmar Incidencia
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ODÓMETRO / MILEAGE ENTRY MODAL */}
      {mileageTaskToStart && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) {
            setMileageTaskToStart(null);
            setSelectedUnidadId('');
            setOcrMileage('');
            setMileageBase64(null);
          }}}
          className="fixed inset-0 z-50 flex justify-center items-start bg-black/70 backdrop-blur-sm p-4 overflow-y-auto cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 mt-24 mb-8 md:my-8 cursor-default overflow-hidden flex flex-col justify-between">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800 mb-4 shrink-0">
              <h3 className="font-bold text-slate-100 text-xs uppercase tracking-widest text-amber-500">
                Primer Viaje del Día: Kilometraje
              </h3>
              <button onClick={() => {
                setMileageTaskToStart(null);
                setSelectedUnidadId('');
                setOcrMileage('');
                setMileageBase64(null);
              }} className="text-slate-400 hover:text-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed text-left">
                Hola, <strong>{activeChofer}</strong>. Este es tu primer viaje del día actual. Por políticas de la empresa, debes seleccionar la camioneta e ingresar el kilometraje actual antes de iniciar el recorrido.
              </p>

              {/* Vehicle Selection dropdown */}
              <div className="space-y-1.5 text-left">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Selecciona la Camioneta / Unidad <span className="text-amber-500">*</span>
                </label>
                <select
                  value={selectedUnidadId}
                  onChange={(e) => setSelectedUnidadId(e.target.value)}
                  className="w-full bg-slate-950 text-slate-200 text-xs border border-slate-800 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-amber-500 font-bold"
                >
                  <option value="">-- Seleccionar Camioneta --</option>
                  {unidades.map(u => (
                    <option key={u.id} value={u.id}>{u.id} - {u.placa}</option>
                  ))}
                </select>
              </div>

              {/* Manual Mileage input or Already Registered notice */}
              {unidadAlreadyRegistered ? (
                <div className="bg-slate-950 border border-emerald-900/30 p-3.5 rounded-xl text-left space-y-2.5">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[10px] uppercase tracking-wider">
                    <CheckCircle size={14} /> Unidad Registrada Hoy
                  </div>
                  <p className="text-[11px] text-slate-350 leading-relaxed">
                    El kilometraje inicial de esta unidad ya fue registrado hoy por otro operador (<strong>{existingLog?.chofer}</strong>). No es necesario volver a ingresarlo.
                  </p>
                  <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 flex justify-between items-center text-xs font-mono">
                    <span className="text-slate-400">Lectura inicial:</span>
                    <span className="text-emerald-400 font-bold">{existingLog?.kmValue?.toLocaleString()} km</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 text-left">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Kilometraje Actual de la Unidad <span className="text-amber-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="Ingrese kilómetros mostrados en el tablero"
                      value={ocrMileage}
                      onChange={(e) => setOcrMileage(e.target.value)}
                      className="w-full bg-slate-950 text-slate-100 text-xs border border-slate-800 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800 mt-6">
              <button 
                onClick={async () => {
                  if (!selectedUnidadId) {
                    Swal.fire({
                      icon: 'warning',
                      title: 'Camioneta Requerida',
                      text: 'Por favor, selecciona la unidad o camioneta que vas a conducir hoy.',
                      background: '#0d1b2a',
                      color: '#fff'
                    });
                    return;
                  }
                  if (!unidadAlreadyRegistered && (!ocrMileage || Number(ocrMileage) <= 0)) {
                    Swal.fire({
                      icon: 'warning',
                      title: 'Kilometraje Requerido',
                      text: 'Por favor ingresa un número de kilómetros válido mayor a cero.',
                      background: '#0d1b2a',
                      color: '#fff'
                    });
                    return;
                  }
                  setSavingMileage(true);
                  const finalMileage = unidadAlreadyRegistered ? (existingLog?.kmValue || null) : Number(ocrMileage);
                  
                  const saved = await guardarKilometrajeHoy(activeChofer, todayStr, "", selectedUnidadId, finalMileage !== null ? finalMileage : undefined);
                  if (saved) {
                    const task = mileageTaskToStart;
                    setMileageTaskToStart(null);
                    setMileageBase64(null);
                    setSelectedUnidadId('');
                    setOcrMileage('');
                    setSavingMileage(false);
                    // Now proceed normally to starting the route!
                    proceedStartRoute(task);
                  } else {
                    setSavingMileage(false);
                    Swal.fire({
                      icon: 'error',
                      title: 'Error al Guardar',
                      text: 'No se pudo registrar el kilometraje. Verifique su señal e intente nuevamente.',
                      background: '#0d1b2a',
                      color: '#fff'
                    });
                  }
                }}
                disabled={savingMileage || !selectedUnidadId || (!unidadAlreadyRegistered && !ocrMileage)}
                className={`w-full font-black py-3 rounded-lg text-xs uppercase tracking-widest transition cursor-pointer ${
                  !selectedUnidadId || (!unidadAlreadyRegistered && !ocrMileage) || savingMileage
                    ? 'bg-slate-850 border border-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow shadow-amber-950/20'
                }`}
              >
                {savingMileage ? 'Guardando...' : 'Comenzar Ruta del Día 🚚'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* READ-ONLY EMERGENCY INSURANCE MODAL */}
      {seguroModalOpen && (() => {
        const selectedUnit = unidades.find(u => u.id === seguroUnidadId) || unidades[0] || null;
        const telLimpio = (selectedUnit?.telefonoSiniestros || '').replace(/[^\d+]/g, '');
        return (
          <div
            onClick={(e) => { if (e.target === e.currentTarget) setSeguroModalOpen(false); }}
            className="fixed inset-0 z-50 flex justify-center items-start bg-black/75 backdrop-blur-sm p-4 overflow-y-auto cursor-pointer"
          >
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-5 mt-20 mb-8 cursor-default space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-teal-400" />
                  <h3 className="font-bold text-slate-100 text-sm">Seguro Automotriz</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSeguroModalOpen(false)}
                  className="text-slate-400 hover:text-slate-100 p-1 rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="block text-[11px] font-semibold text-slate-400">
                  Unidad / Camioneta
                </label>
                <select
                  value={selectedUnit?.id || ''}
                  onChange={(e) => { setSeguroUnidadId(e.target.value); setPolizaCopiada(false); }}
                  className="w-full bg-slate-950 border border-slate-800 text-slate-100 text-xs rounded-lg p-2.5 font-semibold focus:outline-none focus:ring-1 focus:ring-teal-500"
                >
                  {unidades.map(u => (
                    <option key={u.id} value={u.id}>{u.id} · {u.placa}</option>
                  ))}
                </select>
              </div>

              {selectedUnit ? (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-left text-xs">
                  <div className="pb-2.5 border-b border-slate-800/80 space-y-0.5">
                    <div className="text-[11px] text-slate-400">Vehículo y placas</div>
                    <div className="font-bold text-slate-100">
                      {selectedUnit.id} · Placa <span className="font-mono text-indigo-300">{selectedUnit.placa}</span>
                    </div>
                    {(selectedUnit.modelo || selectedUnit.anio || selectedUnit.numeroSerie) && (
                      <div className="text-[11px] text-slate-400">
                        {[selectedUnit.modelo, selectedUnit.anio, selectedUnit.numeroSerie ? `Serie: ${selectedUnit.numeroSerie}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>

                  {selectedUnit.aseguradora || selectedUnit.numeroPoliza || selectedUnit.telefonoSiniestros ? (
                    <>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <div className="text-[11px] text-slate-400">Aseguradora</div>
                          <div className="font-semibold text-slate-100 text-sm">
                            {selectedUnit.aseguradora || 'Sin registrar'}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-slate-400">Número de Póliza</div>
                            <div className="font-mono font-bold text-slate-100 text-sm">
                              {selectedUnit.numeroPoliza || 'Sin registrar'}
                            </div>
                          </div>
                          {selectedUnit.numeroPoliza && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(selectedUnit.numeroPoliza || '');
                                setPolizaCopiada(true);
                                setTimeout(() => setPolizaCopiada(false), 1800);
                              }}
                              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
                            >
                              <Copy size={11} />
                              <span>{polizaCopiada ? 'Copiada' : 'Copiar'}</span>
                            </button>
                          )}
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-400">Fecha de Vencimiento</div>
                          <div className="font-mono text-slate-200">
                            {selectedUnit.fechaVencimientoSeguro || 'Sin registrar'}
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-400">Teléfono de Siniestros</div>
                          <div className="font-mono font-bold text-teal-400 text-sm">
                            {selectedUnit.telefonoSiniestros || 'Sin registrar'}
                          </div>
                        </div>
                      </div>

                      {telLimpio && (
                        <a
                          href={`tel:${telLimpio}`}
                          className="mt-2 w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition"
                        >
                          <Phone size={14} />
                          <span>Llamar a Siniestros ({selectedUnit.telefonoSiniestros})</span>
                        </a>
                      )}
                    </>
                  ) : (
                    <p className="text-slate-400 leading-relaxed py-2">
                      Aún no hay datos de póliza capturados para esta unidad. En caso de requerir asistencia, comunícate con Administración.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-3">No hay unidades registradas en el catálogo.</p>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
