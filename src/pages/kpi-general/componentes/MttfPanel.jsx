import React from 'react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { APP_PATHS } from '../../../config/appConfig';
import { kmText, vidaText, zonaColor, zonaLabel } from '../../kpi/kpiLabels';
import { entero } from '../formato';
import { Aviso, BarraProporcion, IrModulo, Nota } from './comunes';

// MTTF de los repuestos de desgaste (del modulo KPI Repuestos). La barra
// compara el MTTF de cada repuesto con el mas duradero de la lista.

export default function MttfPanel({ data, error }) {
  const filas = (data?.resumen || []).filter((fila) => fila.n > 0);
  const mayorMttf = Math.max(1, ...filas.map((fila) => fila.mttf || 0));
  const muestraMinima = data?.limites?.muestraMinima ?? 20;

  return (
    <Panel title="MTTF de repuestos · vida útil" right={<IrModulo to={APP_PATHS.kpi}>Ver KPI Repuestos</IrModulo>}>
      {error && <Aviso>KPI Repuestos: {error}</Aviso>}
      {data && (
        <>
          <ul className="space-y-3">
            {filas.length === 0 && <li className="py-3 text-center text-sm text-slate-400">Sin mediciones</li>}
            {filas.map((fila) => (
              <li key={fila.id} className={fila.confiable ? '' : 'opacity-50'} title={fila.confiable ? '' : 'Muestra insuficiente'}>
                <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: zonaColor(fila.zona) }} title={zonaLabel(fila.zona)} />
                    <span className="truncate text-slate-800">{fila.label}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500">
                    <strong className="text-slate-900">{kmText(fila.mttf)}</strong> · mediana {vidaText(fila.km?.kmMediana, fila.km?.curva)} · {entero(fila.n)} med.
                  </span>
                </div>
                <BarraProporcion proporcion={(fila.mttf || 0) / mayorMttf} color={zonaColor(fila.zona)} />
              </li>
            ))}
          </ul>
          <Nota>
            MTTF = km promedio entre un cambio y el siguiente. Atenuados: menos de {muestraMinima} fallas observadas
            (el dato todavía no es confiable). Universo: solo flota.
          </Nota>
        </>
      )}
    </Panel>
  );
}
