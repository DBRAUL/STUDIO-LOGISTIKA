import React from 'react';
import { Pedido } from '../types';
import { PenTool, MessageSquare } from 'lucide-react';
import Swal from 'sweetalert2';

export const getSatisfaccionMeta = (sat?: Pedido['satisfaccion']) => {
  if (sat === 'ALEGRE') {
    return {
      emoji: '😊',
      label: 'Alegre',
      badgeCls: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/80',
      boxCls: 'bg-emerald-950/20 border-emerald-800/60'
    };
  }
  if (sat === 'NORMAL') {
    return {
      emoji: '😐',
      label: 'Normal',
      badgeCls: 'bg-amber-950/80 text-amber-300 border-amber-700/80',
      boxCls: 'bg-amber-950/20 border-amber-800/60'
    };
  }
  if (sat === 'ENOJADO') {
    return {
      emoji: '😠',
      label: 'Enojado',
      badgeCls: 'bg-rose-950/90 text-rose-300 border-rose-600/80',
      boxCls: 'bg-rose-950/35 border-rose-700/80'
    };
  }
  return null;
};

export const SatisfaccionBadge: React.FC<{ satisfaccion?: Pedido['satisfaccion'] }> = ({ satisfaccion }) => {
  const meta = getSatisfaccionMeta(satisfaccion);
  if (!meta) return null;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wide ${meta.badgeCls}`}>
      <span>{meta.emoji}</span>
      <span>{meta.label}</span>
    </span>
  );
};

interface CardProps {
  pedido: Pick<Pedido, 'ticket' | 'satisfaccion' | 'comentarioCliente' | 'firmaCliente' | 'receptor'>;
  compact?: boolean;
}

export const SatisfaccionEntregaCard: React.FC<CardProps> = ({ pedido, compact = false }) => {
  const { satisfaccion, comentarioCliente, firmaCliente, ticket, receptor } = pedido;
  if (!satisfaccion && !comentarioCliente && !firmaCliente) return null;

  const meta = getSatisfaccionMeta(satisfaccion);
  const boxCls = meta ? meta.boxCls : 'bg-slate-950/40 border-slate-800';

  const openSignatureModal = () => {
    if (!firmaCliente) return;
    Swal.fire({
      title: `Firma de Conformidad: #${ticket}`,
      html: `
        <div class="space-y-3 text-left">
          ${receptor ? `<p class="text-xs text-slate-300">Recibió: <strong class="text-white">${receptor}</strong></p>` : ''}
          ${meta ? `<p class="text-xs text-slate-300">Satisfacción: <strong class="text-white">${meta.emoji} ${meta.label}</strong></p>` : ''}
          ${comentarioCliente ? `<div class="bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 italic">"${comentarioCliente.replace(/</g, '&lt;').replace(/>/g, '&gt;')}"</div>` : ''}
          <div class="bg-white rounded-xl p-3 border border-slate-300 flex items-center justify-center">
            <img src="${firmaCliente}" alt="Firma del cliente" class="max-h-56 w-auto object-contain" />
          </div>
        </div>
      `,
      background: '#0d1b2a',
      color: '#fff',
      confirmButtonColor: '#0ea5e9',
      confirmButtonText: 'Cerrar'
    });
  };

  return (
    <div className={`rounded-xl border ${compact ? 'p-2.5 space-y-1.5 text-[11px]' : 'p-4 space-y-3 text-xs'} ${boxCls}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <MessageSquare size={12} className={satisfaccion === 'ENOJADO' ? 'text-rose-400' : 'text-teal-400'} />
          Satisfacción del Cliente
        </span>
        {satisfaccion && <SatisfaccionBadge satisfaccion={satisfaccion} />}
      </div>

      {comentarioCliente && (
        <p className="text-slate-100 bg-slate-950/60 border border-slate-800/70 rounded-lg p-2 italic whitespace-pre-wrap break-words leading-relaxed">
          "{comentarioCliente}"
        </p>
      )}

      {firmaCliente && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={openSignatureModal}
            className="flex items-center gap-2 bg-white/95 hover:bg-white border border-slate-300 rounded-lg p-1.5 pr-3 cursor-pointer transition group"
            title="Ampliar firma del cliente"
          >
            <img
              src={firmaCliente}
              alt={`Firma #${ticket}`}
              className={`${compact ? 'h-9 w-24' : 'h-14 w-36'} object-contain rounded bg-white`}
            />
            <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-700 group-hover:text-teal-700 inline-flex items-center gap-1">
              <PenTool size={11} />
              Ver Firma
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
