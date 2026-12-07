import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MousePointerClick } from 'lucide-react';

// Piezas chicas que comparten los paneles de la vista KPI.

export function Aviso({ children }) {
  return <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{children}</div>;
}

export function IrModulo({ to, children }) {
  return (
    <Link to={to} className="flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900">
      {children} <ArrowRight size={14} />
    </Link>
  );
}

export function Subtitulo({ children, derecha }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</p>
      {derecha}
    </div>
  );
}

export function Nota({ children }) {
  return <p className="mt-2 text-xs leading-relaxed text-slate-400">{children}</p>;
}

export function AyudaClicMes() {
  return (
    <span className="flex items-center gap-1 text-xs text-slate-400">
      <MousePointerClick size={13} /> Clic en un mes para verlo
    </span>
  );
}

// Selector de pestañas pequeño: [{ valor, etiqueta }].
export function Segmentado({ opciones, valor, onCambiar }) {
  return (
    <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-xs font-semibold">
      {opciones.map((opcion) => (
        <button
          key={opcion.valor}
          type="button"
          onClick={() => onCambiar(opcion.valor)}
          className={`rounded px-2.5 py-1 transition ${valor === opcion.valor ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
        >
          {opcion.etiqueta}
        </button>
      ))}
    </div>
  );
}

// Tabla simple: la primera columna a la izquierda, el resto numericas a la derecha.
export function TablaSimple({ columnas, filas, resaltar = () => false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500">
            {columnas.map((columna, i) => (
              <th key={columna} className={`py-2 font-semibold ${i === 0 ? 'text-left' : 'text-right'}`}>{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.length === 0 && (
            <tr><td colSpan={columnas.length} className="py-3 text-center text-slate-400">Sin datos</td></tr>
          )}
          {filas.map((fila) => (
            <tr key={fila[0]} className={`border-b border-slate-100 ${resaltar(fila) ? 'bg-rose-50' : ''}`}>
              {fila.map((valor, i) => (
                <td key={i} className={`py-2 ${i === 0 ? 'pr-3 text-left text-slate-800' : 'pl-3 text-right tabular-nums text-slate-900'}`}>{valor}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Barra horizontal de proporcion con etiqueta: para rankings dentro de tablas.
export function BarraProporcion({ proporcion, color = '#2563eb' }) {
  const ancho = Math.max(0, Math.min(1, proporcion || 0)) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full" style={{ width: `${ancho}%`, backgroundColor: color }} />
    </div>
  );
}
