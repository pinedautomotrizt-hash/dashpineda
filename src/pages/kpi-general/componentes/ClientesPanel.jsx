import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { entero, etiquetaMes, nombreSede, porcentaje, ultimo } from '../formato';
import { COLORES, ejeMeses, ejeValores, eventosSeleccionMes, leyenda, resaltarMes } from '../graficos';
import { Aviso, AyudaClicMes, BarraProporcion, Nota, Subtitulo } from './comunes';

// Unidades atendidas en el mes separadas en nuevas (primera OT en la sede) y
// recurrentes (ya habian venido antes). El historial de OT arranca en 2021.

function opcionTendencia(meses, mesSeleccionado) {
  return {
    tooltip: {
      trigger: 'axis',
      formatter: (puntos) => {
        const m = meses[puntos[0].dataIndex];
        return `<b>${etiquetaMes(m.mes)}</b><br/>Nuevas: ${entero(m.nuevas)} (${porcentaje(m.pctNuevas, 0)})<br/>Recurrentes: ${entero(m.recurrentes)}<br/>Total: ${entero(m.unidades)} unidades`;
      },
    },
    legend: leyenda,
    grid: { left: 44, right: 44, top: 24, bottom: 40 },
    xAxis: ejeMeses(meses),
    yAxis: [
      ejeValores({ name: 'Unidades', minInterval: 1 }),
      ejeValores({ name: '% nuevas', max: 100, axisLabel: { color: COLORES.texto, formatter: '{value}%' }, splitLine: { show: false } }),
    ],
    series: [
      { name: 'Recurrentes', type: 'bar', stack: 'unidades', barMaxWidth: 32, itemStyle: { color: COLORES.azul }, data: resaltarMes(meses, mesSeleccionado, (m) => m.recurrentes) },
      { name: 'Nuevas', type: 'bar', stack: 'unidades', barMaxWidth: 32, itemStyle: { color: COLORES.ambar, borderRadius: [4, 4, 0, 0] }, data: resaltarMes(meses, mesSeleccionado, (m) => m.nuevas) },
      {
        name: '% nuevas', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 7, lineStyle: { width: 3 }, itemStyle: { color: COLORES.marca },
        data: meses.map((m) => (m.pctNuevas === null ? null : Number((m.pctNuevas * 100).toFixed(1)))),
      },
    ],
  };
}

function opcionDona(mes) {
  return {
    tooltip: { trigger: 'item', formatter: ({ name, value, percent }) => `${name}: <b>${entero(value)}</b> (${percent}%)` },
    series: [{
      type: 'pie',
      radius: ['58%', '82%'],
      avoidLabelOverlap: true,
      label: { show: true, position: 'center', formatter: () => `{n|${entero(mes?.unidades)}}\n{t|unidades}`, rich: { n: { fontSize: 24, fontWeight: 800, color: '#0f172a' }, t: { fontSize: 12, color: COLORES.texto } } },
      emphasis: { scale: true, scaleSize: 6 },
      data: [
        { name: 'Recurrentes', value: mes?.recurrentes || 0, itemStyle: { color: COLORES.azul } },
        { name: 'Nuevas', value: mes?.nuevas || 0, itemStyle: { color: COLORES.ambar } },
      ],
    }],
  };
}

export default function ClientesPanel({ data, error, mesSeleccionado, onSeleccionarMes }) {
  const meses = useMemo(() => data?.meses || [], [data]);
  const mes = ultimo(meses);
  const opciones = useMemo(() => ({
    tendencia: opcionTendencia(meses, mesSeleccionado),
    dona: opcionDona(mes),
  }), [meses, mesSeleccionado, mes]);
  const eventos = useMemo(() => eventosSeleccionMes(meses, onSeleccionarMes), [meses, onSeleccionarMes]);

  return (
    <Panel title="Clientes nuevos vs. recurrentes" right={<AyudaClicMes />}>
      {error && <Aviso>Clientes: {error}</Aviso>}
      {mes && (
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          <div>
            <Subtitulo>{etiquetaMes(mes.mes)}</Subtitulo>
            <ReactECharts option={opciones.dona} style={{ height: 200 }} notMerge />
            <div className="mt-2 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-amber-50 px-2 py-2">
                <p className="text-xl font-bold text-amber-700">{entero(mes.nuevas)}</p>
                <p className="text-xs text-amber-700">Nuevas · {porcentaje(mes.pctNuevas, 0)}</p>
              </div>
              <div className="rounded-lg bg-blue-50 px-2 py-2">
                <p className="text-xl font-bold text-blue-700">{entero(mes.recurrentes)}</p>
                <p className="text-xs text-blue-700">Recurrentes</p>
              </div>
            </div>
            {(data.porSede || []).length > 1 && (
              <div className="mt-4 space-y-3">
                {data.porSede.map((sede) => (
                  <div key={sede.sede}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{nombreSede(sede.sede)}</span>
                      <span className="tabular-nums text-slate-500">{entero(sede.nuevas)} nuevas de {entero(sede.unidades)} · <strong className="text-slate-900">{porcentaje(sede.pctNuevas, 0)}</strong></span>
                    </div>
                    <BarraProporcion proporcion={sede.pctNuevas} color={COLORES.ambar} />
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <Subtitulo>Unidades atendidas · últimos 12 meses</Subtitulo>
            <ReactECharts option={opciones.tendencia} onEvents={eventos} style={{ height: 320, cursor: 'pointer' }} notMerge />
            <Nota>Nueva = placa cuya primera OT en la sede fue ese mes. Recurrente = ya tenía OT antes. Se cuenta por fecha de apertura de la OT.</Nota>
          </div>
        </div>
      )}
    </Panel>
  );
}
