import React, { useMemo, useState } from 'react';
import {
  useLogistika,
  formatedDisplayDate,
  getMexicoCityDateStr
} from '../context/LogistikaContext';
import { CargaGasolina } from '../types';
import { formatearMesNombre } from '../services/auditoriaService';
import {
  Fuel,
  Plus,
  Edit2,
  Trash2,
  Search,
  Calendar,
  Truck,
  Download,
  Printer,
  X,
  Check,
  RefreshCw
} from 'lucide-react';
import Swal from 'sweetalert2';

interface Props {
  rol: 'LOGISTICA' | 'ADMIN';
}

export const ControlGasolina: React.FC<Props> = ({ rol }) => {
  const {
    unidades,
    cargasGasolina,
    guardarCargaGasolina,
    eliminarCargaGasolina
  } = useLogistika();

  // Filters
  const [filtroMes, setFiltroMes] = useState<string>('TODOS');
  const [filtroUnidad, setFiltroUnidad] = useState<string>('TODAS');
  const [buscar, setBuscar] = useState<string>('');

  // Modal state (Create / Edit)
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingCarga, setEditingCarga] = useState<CargaGasolina | null>(null);
  const [formUnidadId, setFormUnidadId] = useState<string>('');
  const [formFecha, setFormFecha] = useState<string>(getMexicoCityDateStr());
  const [formLitros, setFormLitros] = useState<string>('');
  const [formMonto, setFormMonto] = useState<string>('');
  const [formNotas, setFormNotas] = useState<string>('');
  const [guardando, setGuardando] = useState<boolean>(false);

  const unidadesOrdenadas = useMemo(() => {
    return [...unidades].sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
  }, [unidades]);

  const getPlacaUnidad = (unidadId: string, fallbackPlaca?: string) => {
    const u = unidades.find(
      item => item.id.trim().toLowerCase() === String(unidadId || '').trim().toLowerCase()
    );
    return u?.placa || fallbackPlaca || 'S/P';
  };

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    cargasGasolina.forEach(c => {
      if (c.fecha && c.fecha.length >= 7) {
        set.add(c.fecha.substring(0, 7));
      }
    });
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map(key => ({ key, label: formatearMesNombre(key) }));
  }, [cargasGasolina]);

  const filteredCargas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return cargasGasolina
      .filter(c => {
        if (filtroMes !== 'TODOS') {
          const mes = (c.fecha || '').substring(0, 7);
          if (mes !== filtroMes) return false;
        }
        if (filtroUnidad !== 'TODAS') {
          if ((c.unidadId || '').trim().toLowerCase() !== filtroUnidad.trim().toLowerCase()) {
            return false;
          }
        }
        if (q) {
          const placaActual = getPlacaUnidad(c.unidadId, c.placa).toLowerCase();
          const match =
            (c.unidadId || '').toLowerCase().includes(q) ||
            placaActual.includes(q) ||
            (c.notas || '').toLowerCase().includes(q) ||
            (c.fecha || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = (b.fecha || '').localeCompare(a.fecha || '');
        if (cmp !== 0) return cmp;
        return (b.creadoEn || b.id).localeCompare(a.creadoEn || a.id);
      });
  }, [cargasGasolina, filtroMes, filtroUnidad, buscar, unidades]);

  const kpis = useMemo(() => {
    const totalRecargas = filteredCargas.length;
    const totalLitros = filteredCargas.reduce((sum, c) => sum + (Number(c.litros) || 0), 0);
    const totalMonto = filteredCargas.reduce((sum, c) => sum + (Number(c.monto) || 0), 0);
    const promedioPonderado = totalLitros > 0 ? totalMonto / totalLitros : 0;
    return {
      totalRecargas,
      totalLitros,
      totalMonto,
      promedioPonderado
    };
  }, [filteredCargas]);

  const resumenPorUnidad = useMemo(() => {
    const map: Record<
      string,
      { unidadId: string; placa: string; recargas: number; litros: number; monto: number }
    > = {};

    filteredCargas.forEach(c => {
      const uMatch = unidades.find(
        u => u.id.trim().toLowerCase() === (c.unidadId || '').trim().toLowerCase()
      );
      const key = uMatch ? uMatch.id : c.unidadId || 'Sin Unidad';
      const placa = uMatch?.placa || c.placa || 'S/P';
      if (!map[key]) {
        map[key] = { unidadId: key, placa, recargas: 0, litros: 0, monto: 0 };
      }
      map[key].recargas += 1;
      map[key].litros += Number(c.litros) || 0;
      map[key].monto += Number(c.monto) || 0;
    });

    return Object.values(map).sort((a, b) => b.monto - a.monto);
  }, [filteredCargas, unidades]);

  const openNuevoModal = () => {
    setEditingCarga(null);
    setFormUnidadId('');
    setFormFecha(getMexicoCityDateStr());
    setFormLitros('');
    setFormMonto('');
    setFormNotas('');
    setModalOpen(true);
  };

  const openEditarModal = (carga: CargaGasolina) => {
    const uMatch = unidades.find(
      u => u.id.trim().toLowerCase() === (carga.unidadId || '').trim().toLowerCase()
    );
    setEditingCarga(carga);
    setFormUnidadId(uMatch ? uMatch.id : carga.unidadId);
    setFormFecha(carga.fecha || getMexicoCityDateStr());
    setFormLitros(String(carga.litros ?? ''));
    setFormMonto(String(carga.monto ?? ''));
    setFormNotas(carga.notas || '');
    setModalOpen(true);
  };

  const precioLitroPreview = useMemo(() => {
    const l = parseFloat(formLitros);
    const m = parseFloat(formMonto);
    if (!isNaN(l) && l > 0 && !isNaN(m) && m > 0) {
      return m / l;
    }
    return 0;
  }, [formLitros, formMonto]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const litrosNum = parseFloat(formLitros);
    const montoNum = parseFloat(formMonto);

    if (!formUnidadId.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Unidad obligatoria',
        text: 'Selecciona la unidad y placa a la que corresponde la carga.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }
    if (!formFecha) {
      Swal.fire({
        icon: 'warning',
        title: 'Fecha obligatoria',
        text: 'Indica la fecha de la recarga.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }
    if (isNaN(litrosNum) || litrosNum <= 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Litros inválidos',
        text: 'Ingresa una cantidad de litros mayor a 0.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }
    if (isNaN(montoNum) || montoNum <= 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Monto inválido',
        text: 'Ingresa el monto pagado en pesos mayor a 0.',
        background: '#0d1b2a',
        color: '#fff'
      });
      return;
    }

    const unitObj = unidades.find(
      u => u.id.trim().toLowerCase() === formUnidadId.trim().toLowerCase()
    );
    const resolvedId = unitObj ? unitObj.id : formUnidadId.trim();
    const resolvedPlaca = unitObj?.placa || editingCarga?.placa || '';

    setGuardando(true);
    const res = await guardarCargaGasolina({
      id: editingCarga ? editingCarga.id : `GAS-${Date.now()}`,
      unidadId: resolvedId,
      placa: resolvedPlaca,
      fecha: formFecha,
      litros: Number(litrosNum.toFixed(2)),
      monto: Number(montoNum.toFixed(2)),
      notas: formNotas.trim() || undefined,
      registradoPor: editingCarga?.registradoPor || rol,
      creadoEn: editingCarga?.creadoEn
    });
    setGuardando(false);

    if (res.success) {
      setModalOpen(false);
      Swal.fire({
        icon: 'success',
        title: editingCarga ? 'Recarga Actualizada' : 'Recarga Registrada',
        text: `${resolvedId} (${resolvedPlaca || 'S/P'}) · ${litrosNum.toFixed(2)} L · $${montoNum.toFixed(2)} MXN`,
        background: '#0d1b2a',
        color: '#fff',
        timer: 1800,
        showConfirmButton: false
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error al guardar',
        text: res.error || 'No se pudo sincronizar la recarga de gasolina.',
        background: '#0d1b2a',
        color: '#fff'
      });
    }
  };

  const handleDelete = async (carga: CargaGasolina) => {
    const placa = getPlacaUnidad(carga.unidadId, carga.placa);
    const confirm = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar recarga de gasolina?',
      html: `<p class="text-xs text-slate-300">Se eliminará el registro de <strong>${carga.unidadId} · Placa ${placa}</strong> del <strong>${formatedDisplayDate(carga.fecha)}</strong> (${Number(carga.litros).toFixed(2)} L / $${Number(carga.monto).toFixed(2)} MXN).</p>`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#e11d48',
      background: '#0d1b2a',
      color: '#fff'
    });

    if (!confirm.isConfirmed) return;

    const res = await eliminarCargaGasolina(carga.id);
    if (res.success) {
      Swal.fire({
        icon: 'success',
        title: 'Recarga Eliminada',
        background: '#0d1b2a',
        color: '#fff',
        timer: 1400,
        showConfirmButton: false
      });
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: res.error || 'No se pudo eliminar el registro.',
        background: '#0d1b2a',
        color: '#fff'
      });
    }
  };

  const handleExportCSV = () => {
    const BOM = '\uFEFF';
    const lines: string[] = [];
    lines.push('CONTROL DE GASTOS REALES DE GASOLINA - LOGISTIKA');
    lines.push(`Mes,${filtroMes === 'TODOS' ? 'Todos' : formatearMesNombre(filtroMes)}`);
    lines.push(`Unidad,${filtroUnidad}`);
    lines.push(`Generado,${new Date().toLocaleString('es-MX')}`);
    lines.push('');
    lines.push('Fecha,Unidad,Placa,Litros,Precio/L (MXN),Monto Pagado (MXN),Registrado Por,Notas');
    filteredCargas.forEach(c => {
      const placa = getPlacaUnidad(c.unidadId, c.placa);
      const precioL = c.litros > 0 ? (c.monto / c.litros).toFixed(2) : '0.00';
      const notasEsc = (c.notas || '').replace(/"/g, '""');
      lines.push(
        `"${c.fecha}","${c.unidadId}","${placa}",${Number(c.litros).toFixed(2)},${precioL},${Number(c.monto).toFixed(2)},"${c.registradoPor || ''}","${notasEsc}"`
      );
    });
    lines.push('');
    lines.push(
      `TOTALES,,,${kpis.totalLitros.toFixed(2)},${kpis.promedioPonderado.toFixed(2)},${kpis.totalMonto.toFixed(2)},,`
    );

    const blob = new Blob([BOM + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Gasolina_Real_${filtroMes}_${getMexicoCityDateStr()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base md:text-lg font-black uppercase tracking-wide text-slate-100 flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <Fuel size={18} />
            </span>
            Control de Gastos Reales de Gasolina
          </h2>
          <p className="text-xs text-slate-400">
            Registro real de recargas por unidad y placa · {rol === 'LOGISTICA' ? 'Captura Logística' : 'Supervisión y Edición Administrador'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredCargas.length === 0}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download size={14} />
            <span>Excel (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer size={14} />
            <span>Imprimir / PDF</span>
          </button>

          <button
            type="button"
            onClick={openNuevoModal}
            className="px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-600 hover:bg-amber-500 text-white shadow-md shadow-amber-950/30 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus size={15} />
            <span>Registrar Carga</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
              <Calendar size={13} className="text-amber-400" /> Mes:
            </span>
            <select
              value={filtroMes}
              onChange={(e) => setFiltroMes(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-100 text-xs font-bold rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
            >
              <option value="TODOS">Todos los Meses</option>
              {mesesDisponibles.map(m => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
              <Truck size={13} className="text-teal-400" /> Unidad:
            </span>
            <select
              value={filtroUnidad}
              onChange={(e) => setFiltroUnidad(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-100 text-xs font-bold rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
            >
              <option value="TODAS">Todas las Unidades</option>
              {unidadesOrdenadas.map(u => (
                <option key={u.id} value={u.id}>
                  {u.id} · Placa {u.placa}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input
            type="text"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar placa, unidad o notas..."
            className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Recargas Registradas
          </span>
          <div className="text-2xl font-black text-slate-100 font-mono tabular-nums">
            {kpis.totalRecargas}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Tickets de combustible
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Litros Reales Cargados
          </span>
          <div className="text-2xl font-black text-amber-400 font-mono tabular-nums">
            {kpis.totalLitros.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Volumen acumulado en bomba
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Gasto Real Total
          </span>
          <div className="text-2xl font-black text-emerald-400 font-mono tabular-nums">
            ${kpis.totalMonto.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            MXN pagados
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Precio Promedio Real
          </span>
          <div className="text-2xl font-black text-sky-400 font-mono tabular-nums">
            ${kpis.promedioPonderado.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            MXN / Litro ponderado
          </span>
        </div>
      </div>

      {/* Summary by Unit */}
      {resumenPorUnidad.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Acumulado Real por Unidad
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">
              {resumenPorUnidad.length} {resumenPorUnidad.length === 1 ? 'unidad' : 'unidades'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Unidad</th>
                  <th className="py-2.5 px-3 font-bold">Placa</th>
                  <th className="py-2.5 px-3 font-bold text-center">Cargas</th>
                  <th className="py-2.5 px-3 font-bold text-right">Litros Reales</th>
                  <th className="py-2.5 px-3 font-bold text-right">Precio Prom. / L</th>
                  <th className="py-2.5 px-4 font-bold text-right">Gasto Real (MXN)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {resumenPorUnidad.map(row => {
                  const prom = row.litros > 0 ? row.monto / row.litros : 0;
                  return (
                    <tr key={row.unidadId} className="hover:bg-slate-800/30 transition">
                      <td className="py-2.5 px-4 font-bold text-slate-100">{row.unidadId}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-800/60 text-[11px] font-mono font-bold uppercase">
                          {row.placa}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums">{row.recargas}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-300">
                        {row.litros.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">
                        ${prom.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-400">
                        ${row.monto.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Fuel Reloads Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Historial de Recargas de Gasolina
          </h3>
          <span className="text-[11px] text-slate-400 font-mono">
            {filteredCargas.length} {filteredCargas.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {filteredCargas.length === 0 ? (
          <div className="py-14 px-4 text-center space-y-3">
            <p className="text-xs text-slate-400">
              No hay recargas registradas con los filtros actuales.
            </p>
            <button
              type="button"
              onClick={openNuevoModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition"
            >
              <Plus size={14} /> Registrar Primera Carga
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-bold">Fecha</th>
                  <th className="py-3 px-3 font-bold">Unidad & Placa</th>
                  <th className="py-3 px-3 font-bold text-right">Litros</th>
                  <th className="py-3 px-3 font-bold text-right">Precio / L</th>
                  <th className="py-3 px-3 font-bold text-right">Monto Pagado</th>
                  <th className="py-3 px-3 font-bold">Notas / Captura</th>
                  <th className="py-3 px-4 font-bold text-center print:hidden">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredCargas.map(c => {
                  const placa = getPlacaUnidad(c.unidadId, c.placa);
                  const precioL = c.litros > 0 ? c.monto / c.litros : (c.precioLitro || 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/35 transition">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {formatedDisplayDate(c.fecha)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-slate-100">{c.unidadId}</span>
                        <span className="text-slate-500 mx-1.5">·</span>
                        <span className="px-2 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-800/60 text-[10px] font-mono font-bold uppercase">
                          {placa}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                        {Number(c.litros).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        ${precioL.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                        ${Number(c.monto).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="text-[11px] text-slate-300 truncate">
                          {c.notas || <span className="text-slate-500 italic">Sin notas</span>}
                        </div>
                        {c.registradoPor && (
                          <div className="text-[10px] text-slate-500">
                            Capturó: {c.registradoPor}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center print:hidden">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditarModal(c)}
                            title="Editar recarga"
                            className="p-1.5 rounded-lg text-teal-400 hover:bg-teal-950/50 border border-transparent hover:border-teal-800/60 transition cursor-pointer"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            title="Eliminar recarga"
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 border border-transparent hover:border-rose-800/60 transition cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget && !guardando) setModalOpen(false); }}
          className="fixed inset-0 z-50 flex justify-center items-start bg-black/70 backdrop-blur-sm p-4 overflow-y-auto cursor-pointer"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl my-8 cursor-default overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  <Fuel size={17} />
                </span>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-100">
                  {editingCarga ? 'Editar Carga de Gasolina' : 'Registrar Carga de Gasolina'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !guardando && setModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {/* Unidad (Obligatorio + Placa visible) */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">
                  Unidad y Placa <span className="text-rose-400">*</span>
                </label>
                <select
                  value={formUnidadId}
                  onChange={(e) => setFormUnidadId(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 rounded-xl text-xs font-bold p-3 focus:outline-none"
                >
                  <option value="">Selecciona la camioneta (Unidad · Placa)...</option>
                  {unidadesOrdenadas.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.id} · Placa {u.placa}
                    </option>
                  ))}
                  {editingCarga &&
                    formUnidadId &&
                    !unidadesOrdenadas.some(
                      u => u.id.trim().toLowerCase() === formUnidadId.trim().toLowerCase()
                    ) && (
                      <option value={formUnidadId}>
                        {formUnidadId} · Placa {editingCarga.placa || 'S/P'}
                      </option>
                    )}
                </select>
              </div>

              {/* Fecha (Obligatorio) */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">
                  Fecha de Recarga <span className="text-rose-400">*</span>
                </label>
                <input
                  type="date"
                  value={formFecha}
                  onChange={(e) => setFormFecha(e.target.value)}
                  required
                  onClick={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch {} }}
                  onFocus={(e) => { try { (e.currentTarget as any).showPicker?.(); } catch {} }}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 rounded-xl text-xs font-bold p-3 focus:outline-none cursor-pointer"
                />
              </div>

              {/* Litros y Monto */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">
                    Litros Cargados <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Ej: 45.50"
                    value={formLitros}
                    onChange={(e) => setFormLitros(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 rounded-xl text-sm font-mono tabular-nums font-bold p-3 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">
                    Monto Pagado ($) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Ej: 1120.00"
                    value={formMonto}
                    onChange={(e) => setFormMonto(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-emerald-400 rounded-xl text-sm font-mono tabular-nums font-bold p-3 focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Price/Liter Preview */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-semibold">Precio calculado por litro:</span>
                <span className="font-mono tabular-nums font-bold text-sky-400">
                  {precioLitroPreview > 0 ? `$${precioLitroPreview.toFixed(2)} MXN / L` : '—'}
                </span>
              </div>

              {/* Notas */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide mb-1.5">
                  Notas / Estación / No. Ticket (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Ticket #4821 · Pemex / Shell"
                  value={formNotas}
                  onChange={(e) => setFormNotas(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 text-slate-100 rounded-xl text-xs p-3 focus:outline-none"
                />
              </div>

              {/* Submit */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white shadow-lg shadow-amber-950/30 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  {guardando ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" /> Guardando...
                    </>
                  ) : (
                    <>
                      <Check size={14} /> {editingCarga ? 'Guardar Cambios' : 'Registrar Carga'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
