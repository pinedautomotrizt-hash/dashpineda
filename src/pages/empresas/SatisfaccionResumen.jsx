import React from 'react';
import { Smile, ThumbsUp } from 'lucide-react';

// Franja de CSI y NPS del mes para la tarjeta de cada empresa.

const tonoNps = (nps) => {
  if (nps >= 70) return 'bg-emerald-50 text-emerald-700';
  if (nps >= 30) return 'bg-amber-50 text-amber-700';
  return 'bg-rose-50 text-rose-700';
};

const tonoCsi = (csi) => (csi >= 90 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700');

export default function SatisfaccionResumen({ satisfaccion }) {
  if (!satisfaccion?.total) {
    return <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-400">Sin encuestas en el mes</p>;
  }

  const nps = satisfaccion.nps.valor;
  const csi = satisfaccion.satisfaccion.pctSatisfechos;
  return (
    <div className="mt-3 flex items-center gap-2 text-xs">
      <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${tonoNps(nps)}`} title="NPS: % promotores − % detractores">
        <ThumbsUp size={13} /> NPS {nps}
      </span>
      <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${tonoCsi(csi)}`} title="CSI: % de clientes satisfechos">
        <Smile size={13} /> CSI {csi}%
      </span>
      <span className="ml-auto text-slate-400">{satisfaccion.total} encuesta{satisfaccion.total === 1 ? '' : 's'}</span>
    </div>
  );
}
