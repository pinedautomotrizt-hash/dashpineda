import React, { Suspense, lazy, useState } from 'react';
import { BookOpen, Car, Gauge } from 'lucide-react';
import { Panel, LoadingOverlay } from '../../components/dashboard/DashboardPrimitives';
import { number } from '../../utils/formatters';
import useMttfEmpresa from '../../hooks/useMttfEmpresa';

// MTTF resumido de una empresa: el vehiculo en vista explosionada con el MTTF
// de cada repuesto señalado sobre el auto.
// Usa el mismo calculo que el modulo KPI Repuestos, solo con sus vehiculos.

// three.js y los modelos pesan: el visor se carga solo cuando se llega aqui.
const VehiculoDespiece = lazy(() => import('../kpi/VehiculoDespiece'));

function Indicador({ icono: Icono, etiqueta, valor }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
      <span className="grid h-9 w-9 place-items-center rounded-md bg-red-50 text-red-700"><Icono size={18} /></span>
      <div>
        <p className="text-xs text-slate-500">{etiqueta}</p>
        <p className="text-lg font-bold text-slate-900">{valor}</p>
      </div>
    </div>
  );
}

export default function EmpresaMttfPanel({ nombreEmpresa, local, vehiculoInicial }) {
  const { data, loading, error } = useMttfEmpresa(nombreEmpresa, local);
  const [seleccionado, setSeleccionado] = useState(null);
  const alternar = (id) => setSeleccionado((actual) => (actual === id ? null : id));

  const repuestos = (data?.resumen || []).filter((r) => r.n > 0);
  const muestraMinima = data?.limites?.muestraMinima ?? 20;
  const totales = data?.totales || {};

  return (
    <Panel
      title="MTTF de repuestos · vida útil en su flota"
      right={<span className="text-xs text-slate-500">Kilómetros entre un cambio y el siguiente · todo el historial</span>}
    >
      <div className="relative">
        <LoadingOverlay show={loading} label="Calculando vida útil…" />
        {error && <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

        {!loading && !error && repuestos.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500">Todavía no hay suficientes cambios de repuestos registrados para esta empresa.</p>
        )}

        {repuestos.length > 0 && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Indicador icono={Gauge} etiqueta="Mediciones" valor={number.format(totales.intervalos || 0)} />
              <Indicador icono={Car} etiqueta="Vehículos medidos" valor={number.format(totales.placas || 0)} />
              <Indicador icono={BookOpen} etiqueta="Repuestos con datos confiables" valor={`${totales.repuestosConMuestra || 0} de ${repuestos.length}`} />
            </div>

            <Suspense fallback={<div className="grid h-[600px] place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">Cargando modelo…</div>}>
              <VehiculoDespiece
                resumen={data.resumen}
                muestraMinima={muestraMinima}
                local={local}
                vehiculoInicial={vehiculoInicial}
                seleccionado={seleccionado}
                onSeleccionar={alternar}
              />
            </Suspense>

            <p className="text-xs leading-relaxed text-slate-400">
              MTTF = kilómetros promedio entre un cambio y el siguiente del mismo repuesto en la misma placa. Las etiquetas en
              naranja tienen menos de {muestraMinima} cambios observados: el número es orientativo.
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}
