import { KilometrajeRegistro, MantenimientoRegistro, UnidadConfig } from '../types';
import { getMexicoCityDateStr } from '../context/LogistikaContext';

export type SemaforoEstado = 'AL_CORRIENTE' | 'PROXIMO' | 'VENCIDO' | 'SIN_DATOS';

export const ALERTA_KM_ANTICIPACION = 1000;
export const ALERTA_DIAS_ANTICIPACION = 30;

export interface EstadoComponente {
  estado: SemaforoEstado;
  etiqueta: string;
  detalle: string;
  diasRestantes: number | null;
  kmRestantes?: number | null;
}

export interface UnidadSeguimientoResumen {
  unidad: UnidadConfig;
  kmActual: number;
  kmFuente: 'ODOMETRO' | 'MANUAL' | 'SIN_LECTURA';
  kmFechaUltima: string;
  intervaloKm: number;
  intervaloMeses: number;
  proximoServicioKm: number | null;
  proximoServicioFecha: string | null;
  mantenimiento: EstadoComponente;
  verificacion: EstadoComponente;
  seguro: EstadoComponente;
  estadoGlobal: SemaforoEstado;
  gastoTotal: number;
  gastoPreventivo: number;
  gastoReparaciones: number;
  totalServiciosCount: number;
  totalReparacionesCount: number;
  ultimoMantenimiento: MantenimientoRegistro | null;
}

const parseYMD = (ymd: string): Date | null => {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
};

export const addMonthsYMD = (ymd: string, months: number): string | null => {
  const dt = parseYMD(ymd);
  if (!dt || !months || months <= 0) return null;
  const target = new Date(dt.getFullYear(), dt.getMonth() + months, dt.getDate(), 12, 0, 0);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const diffDaysFromToday = (targetYMD: string, todayYMD?: string): number | null => {
  const todayStr = todayYMD || getMexicoCityDateStr();
  const tDate = parseYMD(todayStr);
  const dDate = parseYMD(targetYMD);
  if (!tDate || !dDate) return null;
  return Math.round((dDate.getTime() - tDate.getTime()) / (1000 * 60 * 60 * 24));
};

export const formatearFechaCorta = (ymd?: string | null): string => {
  if (!ymd) return '—';
  const dt = parseYMD(ymd);
  if (!dt) return ymd;
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return `${String(dt.getDate()).padStart(2, '0')} ${meses[dt.getMonth()]} ${dt.getFullYear()}`;
};

const evaluarFechaLimite = (
  fechaLimite: string | undefined,
  labelVencido: string,
  labelProximo: string,
  labelVigente: string,
  labelSinDatos: string,
  todayYMD: string
): EstadoComponente => {
  if (!fechaLimite) {
    return {
      estado: 'SIN_DATOS',
      etiqueta: labelSinDatos,
      detalle: 'Sin fecha límite registrada',
      diasRestantes: null
    };
  }
  const dias = diffDaysFromToday(fechaLimite, todayYMD);
  if (dias === null) {
    return {
      estado: 'SIN_DATOS',
      etiqueta: labelSinDatos,
      detalle: 'Fecha inválida',
      diasRestantes: null
    };
  }
  if (dias < 0) {
    return {
      estado: 'VENCIDO',
      etiqueta: labelVencido,
      detalle: `Venció hace ${Math.abs(dias)} día${Math.abs(dias) === 1 ? '' : 's'} (${formatearFechaCorta(fechaLimite)})`,
      diasRestantes: dias
    };
  }
  if (dias === 0) {
    return {
      estado: 'VENCIDO',
      etiqueta: 'Vence hoy',
      detalle: `Límite hoy (${formatearFechaCorta(fechaLimite)})`,
      diasRestantes: 0
    };
  }
  if (dias <= ALERTA_DIAS_ANTICIPACION) {
    return {
      estado: 'PROXIMO',
      etiqueta: labelProximo,
      detalle: `Faltan ${dias} día${dias === 1 ? '' : 's'} (${formatearFechaCorta(fechaLimite)})`,
      diasRestantes: dias
    };
  }
  return {
    estado: 'AL_CORRIENTE',
    etiqueta: labelVigente,
    detalle: `Faltan ${dias} días (${formatearFechaCorta(fechaLimite)})`,
    diasRestantes: dias
  };
};

const PRIORITY: Record<SemaforoEstado, number> = {
  VENCIDO: 3,
  PROXIMO: 2,
  AL_CORRIENTE: 1,
  SIN_DATOS: 0
};

export const calcularSeguimientoFlotilla = (
  unidades: UnidadConfig[],
  kilometrajes: KilometrajeRegistro[],
  mantenimientos: MantenimientoRegistro[],
  todayYMD?: string
): UnidadSeguimientoResumen[] => {
  const hoy = todayYMD || getMexicoCityDateStr();

  return unidades.map(unit => {
    // 1. Latest odometer from driver logs for this unit
    const unitLogs = (kilometrajes || [])
      .filter(k =>
        k.unidadId &&
        k.unidadId.trim().toUpperCase() === unit.id.trim().toUpperCase() &&
        typeof k.kmValue === 'number' &&
        k.kmValue > 0
      )
      .sort((a, b) => (b.fechaAlta || b.fecha || '').localeCompare(a.fechaAlta || a.fecha || ''));

    const latestAppLog = unitLogs[0] || null;
    const latestAppKm = latestAppLog?.kmValue ?? 0;
    const manualKm = Number(unit.kmActualManual) || 0;

    let kmActual = 0;
    let kmFuente: 'ODOMETRO' | 'MANUAL' | 'SIN_LECTURA' = 'SIN_LECTURA';
    let kmFechaUltima = '';

    if (manualKm > latestAppKm && manualKm > 0) {
      kmActual = manualKm;
      kmFuente = 'MANUAL';
      kmFechaUltima = hoy;
    } else if (latestAppKm > 0) {
      kmActual = latestAppKm;
      kmFuente = 'ODOMETRO';
      kmFechaUltima = latestAppLog?.fecha || '';
    } else if (manualKm > 0) {
      kmActual = manualKm;
      kmFuente = 'MANUAL';
      kmFechaUltima = hoy;
    }

    const intervaloKm = unit.intervaloServicioKm !== undefined && unit.intervaloServicioKm > 0 ? unit.intervaloServicioKm : 10000;
    const intervaloMeses = unit.intervaloServicioMeses !== undefined && unit.intervaloServicioMeses > 0 ? unit.intervaloServicioMeses : 6;

    // 2. Maintenance status (by km OR by date, whichever triggers first)
    const hasKmUltimo = unit.kmUltimoServicio !== undefined && unit.kmUltimoServicio !== null && unit.kmUltimoServicio >= 0;
    const proximoServicioKm = hasKmUltimo && intervaloKm > 0 ? Number(unit.kmUltimoServicio) + intervaloKm : null;
    const kmRestantes = proximoServicioKm !== null && kmActual > 0 ? proximoServicioKm - kmActual : null;

    const proximoServicioFecha = unit.fechaUltimoServicio ? addMonthsYMD(unit.fechaUltimoServicio, intervaloMeses) : null;
    const diasRestantesServicio = proximoServicioFecha ? diffDaysFromToday(proximoServicioFecha, hoy) : null;

    let mantenimiento: EstadoComponente;
    if (proximoServicioKm === null && !proximoServicioFecha) {
      mantenimiento = {
        estado: 'SIN_DATOS',
        etiqueta: 'Sin configurar',
        detalle: 'Registra km o fecha del último servicio',
        diasRestantes: null,
        kmRestantes: null
      };
    } else {
      const kmVencido = kmRestantes !== null && kmRestantes <= 0;
      const fechaVencida = diasRestantesServicio !== null && diasRestantesServicio <= 0;
      const kmProximo = kmRestantes !== null && kmRestantes > 0 && kmRestantes <= ALERTA_KM_ANTICIPACION;
      const fechaProxima = diasRestantesServicio !== null && diasRestantesServicio > 0 && diasRestantesServicio <= ALERTA_DIAS_ANTICIPACION;

      const partesDetalle: string[] = [];
      if (kmRestantes !== null) {
        if (kmRestantes < 0) partesDetalle.push(`Excedido por ${Math.abs(kmRestantes).toLocaleString()} km`);
        else if (kmRestantes === 0) partesDetalle.push('Al límite exacto de km');
        else partesDetalle.push(`Faltan ${kmRestantes.toLocaleString()} km`);
      } else if (proximoServicioKm !== null) {
        partesDetalle.push(`Próx: ${proximoServicioKm.toLocaleString()} km (falta odómetro actual)`);
      }

      if (diasRestantesServicio !== null && proximoServicioFecha) {
        if (diasRestantesServicio < 0) partesDetalle.push(`vencido hace ${Math.abs(diasRestantesServicio)} d`);
        else if (diasRestantesServicio === 0) partesDetalle.push('vence hoy por fecha');
        else partesDetalle.push(`faltan ${diasRestantesServicio} d (${formatearFechaCorta(proximoServicioFecha)})`);
      }

      if (kmVencido || fechaVencida) {
        mantenimiento = {
          estado: 'VENCIDO',
          etiqueta: 'Servicio requerido',
          detalle: partesDetalle.join(' · '),
          diasRestantes: diasRestantesServicio,
          kmRestantes
        };
      } else if (kmProximo || fechaProxima) {
        mantenimiento = {
          estado: 'PROXIMO',
          etiqueta: 'Servicio próximo',
          detalle: partesDetalle.join(' · '),
          diasRestantes: diasRestantesServicio,
          kmRestantes
        };
      } else {
        mantenimiento = {
          estado: 'AL_CORRIENTE',
          etiqueta: 'Al corriente',
          detalle: partesDetalle.join(' · '),
          diasRestantes: diasRestantesServicio,
          kmRestantes
        };
      }
    }

    // 3. Verificación & Seguro
    const verificacion = evaluarFechaLimite(
      unit.fechaLimiteVerificacion,
      'Verificación vencida',
      'Verificación próxima',
      'Al corriente',
      'Sin configurar',
      hoy
    );

    const seguro = evaluarFechaLimite(
      unit.fechaVencimientoSeguro,
      'Póliza vencida',
      'Por vencer',
      'Vigente',
      'Sin configurar',
      hoy
    );

    // 4. Overall status
    const estados = [mantenimiento.estado, verificacion.estado, seguro.estado];
    let estadoGlobal: SemaforoEstado = 'SIN_DATOS';
    estados.forEach(st => {
      if (PRIORITY[st] > PRIORITY[estadoGlobal]) {
        estadoGlobal = st;
      }
    });

    // 5. Maintenance expenses history
    const unitMants = (mantenimientos || [])
      .filter(m => m.unidadId && m.unidadId.trim().toUpperCase() === unit.id.trim().toUpperCase())
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

    const gastoPreventivo = unitMants
      .filter(m => m.tipo === 'SERVICIO_PREVENTIVO')
      .reduce((s, m) => s + (Number(m.monto) || 0), 0);
    const gastoReparaciones = unitMants
      .filter(m => m.tipo === 'REPARACION')
      .reduce((s, m) => s + (Number(m.monto) || 0), 0);

    return {
      unidad: unit,
      kmActual,
      kmFuente,
      kmFechaUltima,
      intervaloKm,
      intervaloMeses,
      proximoServicioKm,
      proximoServicioFecha,
      mantenimiento,
      verificacion,
      seguro,
      estadoGlobal,
      gastoTotal: gastoPreventivo + gastoReparaciones,
      gastoPreventivo,
      gastoReparaciones,
      totalServiciosCount: unitMants.filter(m => m.tipo === 'SERVICIO_PREVENTIVO').length,
      totalReparacionesCount: unitMants.filter(m => m.tipo === 'REPARACION').length,
      ultimoMantenimiento: unitMants[0] || null
    };
  });
};

export const exportarReporteFlotillaCSV = (
  resumen: UnidadSeguimientoResumen[],
  mantenimientosFiltrados: MantenimientoRegistro[],
  filtroLabel: string
) => {
  const BOM = '\uFEFF';
  const lines: string[] = [];

  const totalGasto = mantenimientosFiltrados.reduce((s, m) => s + (Number(m.monto) || 0), 0);
  const totalAlertas = resumen.filter(r => r.estadoGlobal === 'VENCIDO' || r.estadoGlobal === 'PROXIMO').length;

  lines.push('REPORTE DE SEGUIMIENTO DE FLOTILLA Y UNIDADES - LOGISTIKA');
  lines.push(`Filtro Aplicado: ${filtroLabel}`);
  lines.push(`Fecha de Emisión: ${new Date().toLocaleString('es-MX')}`);
  lines.push(`Umbral de Alerta Anticipada: ${ALERTA_KM_ANTICIPACION} km / ${ALERTA_DIAS_ANTICIPACION} días`);
  lines.push('');

  lines.push('--- RESUMEN EJECUTIVO ---');
  lines.push(`Unidades Registradas,${resumen.length}`);
  lines.push(`Unidades con Alertas (Próximas o Vencidas),${totalAlertas}`);
  lines.push(`Gasto Total en Historial Filtrado,$${totalGasto.toFixed(2)} MXN`);
  lines.push('');

  lines.push('--- SEGUIMIENTO PUNTUAL POR UNIDAD ---');
  lines.push(
    'Unidad,Placa,Modelo,Año,No. de Serie,Km Actual,Km Último Servicio,Fecha Último Servicio,Intervalo (Km / Meses),Próx. Servicio Km,Próx. Servicio Fecha,Estatus Mantenimiento,Holograma,Último Periodo Verif.,Fecha Límite Verif.,Estatus Verificación,Aseguradora,No. Póliza,Tel. Siniestros,Vencimiento Seguro,Estatus Seguro,Gasto Acumulado Histórico (MXN)'
  );

  resumen.forEach(r => {
    const u = r.unidad;
    const esc = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    lines.push([
      esc(u.id),
      esc(u.placa),
      esc(u.modelo || ''),
      esc(u.anio || ''),
      esc(u.numeroSerie || ''),
      r.kmActual || 0,
      u.kmUltimoServicio ?? '',
      esc(u.fechaUltimoServicio || ''),
      esc(`${r.intervaloKm} km / ${r.intervaloMeses} m`),
      r.proximoServicioKm ?? '',
      esc(r.proximoServicioFecha || ''),
      esc(`${r.mantenimiento.etiqueta} (${r.mantenimiento.detalle})`),
      esc(u.holograma || ''),
      esc(u.ultimoPeriodoVerificado || ''),
      esc(u.fechaLimiteVerificacion || ''),
      esc(`${r.verificacion.etiqueta} (${r.verificacion.detalle})`),
      esc(u.aseguradora || ''),
      esc(u.numeroPoliza || ''),
      esc(u.telefonoSiniestros || ''),
      esc(u.fechaVencimientoSeguro || ''),
      esc(`${r.seguro.etiqueta} (${r.seguro.detalle})`),
      r.gastoTotal.toFixed(2)
    ].join(','));
  });

  lines.push('');
  lines.push('--- HISTORIAL DE MANTENIMIENTOS Y REPARACIONES ---');
  lines.push('Fecha,Unidad,Tipo,Concepto,Taller,Kilometraje,Monto Pagado (MXN),Notas');
  mantenimientosFiltrados.forEach(m => {
    const esc = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    lines.push([
      esc(m.fecha),
      esc(m.unidadId),
      esc(m.tipo === 'SERVICIO_PREVENTIVO' ? 'Servicio Preventivo' : 'Reparación'),
      esc(m.concepto),
      esc(m.taller || ''),
      m.kilometraje || 0,
      (Number(m.monto) || 0).toFixed(2),
      esc(m.notas || '')
    ].join(','));
  });

  const csvContent = BOM + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Reporte_Flotilla_Unidades_${getMexicoCityDateStr()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
