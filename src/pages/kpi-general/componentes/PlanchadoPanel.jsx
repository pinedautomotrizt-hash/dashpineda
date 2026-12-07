import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { Wrench } from 'lucide-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { APP_PATHS } from '../../../config/appConfig';
import { dias, entero, porcentaje } from '../formato';
import { COLORES, ejeCategorias, ejeValores, leyenda } from '../graficos';
import { Aviso, IrModulo, Nota } from './comunes';

// Resumen de Planchado y Pintura: lead time contra el target de cada nivel.

const NIVEL_LABEL = Object.freeze({ LIGERO: 'Ligero', MEDIANO: 'Mediano', PESADO: 'Pesado' });

function opcionNiveles(niveles) {
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (puntos) => {
        const n = niveles[puntos[0].dataIndex];
        return `<b>${NIVEL_LABEL[n.nivel]}</b><br/>Lead time ${dias(n.ltPromedio)} · target ${n.target} días<br/>${entero(n.terminadas)} terminadas · ${porcentaje(n.pctTarget, 0)} en target`;
      },
    },
    legend: leyenda,
    grid: { left: 36, right: 12, top: 20, bottom: 40 },
    xAxis: ejeCategorias(niveles.map((n) => NIVEL_LABEL[n.nivel] || n.nivel)),
    yAxis: ejeValores({ name: 'Días' }),
    series: [
      {
        name: 'Lead time',
        type: 'bar',
        barMaxWidth: 36,
        label: { show: true, position: 'top', color: COLORES.texto, formatter: ({ value }) => (value === null ? '' : Number(value).toFixed(1)) },
        data: niveles.map((n) => ({
          value: n.ltPromedio === null ? null : Number(n.ltPromedio.toFixed(1)),
          itemStyle: { color: n.ltPromedio !== null && n.ltPromedio > n.target ? COLORES.rosa : COLORES.verde, borderRadius: [4, 4, 0, 0] },
        })),
      },
      {
        name: 'Target',
        type: 'scatter',
        symbol: 'rect',
        symbolSize: [44, 3],
        itemStyle: { color: '#0f172a' },
        data: niveles.map((n) => n.target),
      },
    ],
  };
}

export default function PlanchadoPanel({ data, error }) {
  const resumen = data?.resumen;
  const opcion = useMemo(() => opcionNiveles(data?.porNivel || []), [data]);

  return (
    <Panel title="Planchado y Pintura" right={<IrModulo to={APP_PATHS.planchadoPintura}>Ver módulo</IrModulo>}>
      {error && <Aviso>Planchado y Pintura: {error}</Aviso>}
      {resumen && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[
              ['OT recibidas', entero(resumen.recibidas)],
              ['Terminadas', entero(resumen.terminadas)],
              ['Paños pintados', entero(resumen.panos)],
            ].map(([etiqueta, valor]) => (
              <div key={etiqueta} className="rounded-lg border border-slate-200 px-3 py-2">
                <p className="text-xs text-slate-500">{etiqueta}</p>
                <p className="text-lg font-bold text-slate-900">{valor}</p>
              </div>
            ))}
          </div>
          <ReactECharts option={opcion} style={{ height: 250 }} notMerge />
          <Nota>
            <span className="inline-flex items-center gap-1.5"><Wrench size={13} /> Barra verde = dentro del target del nivel; roja = fuera. La raya negra es el target.</span>
          </Nota>
        </>
      )}
    </Panel>
  );
}
