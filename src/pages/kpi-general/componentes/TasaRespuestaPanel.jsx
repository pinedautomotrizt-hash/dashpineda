import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { entero, nombreSede, porcentaje } from '../formato';
import { COLORES, ejeCategorias, ejeMeses, ejeValores, leyenda } from '../graficos';
import { Aviso, BarraProporcion, Nota, Segmentado, Subtitulo } from './comunes';

// Tasa de respuesta = encuestas recibidas / OT de cliente cerradas en el mes.
// Muestra cuanto de lo que sale del taller llega a medirse.

const METRICAS_ASESOR = Object.freeze({
  tasa: { etiqueta: 'Tasa de respuesta', valor: (a) => (a.tasa === null ? null : a.tasa * 100), formato: (v) => `${v.toFixed(1)}%`, color: COLORES.violeta },
  nps: { etiqueta: 'NPS', valor: (a) => a.nps, formato: (v) => `${v}`, color: COLORES.marca },
  total: { etiqueta: 'Encuestas', valor: (a) => a.total, formato: (v) => `${v}`, color: COLORES.azul },
});

const nombreCorto = (nombre) => String(nombre || '').split(' ').slice(0, 2).join(' ');

function opcionHistoria(historia) {
  return {
    tooltip: { trigger: 'axis' },
    legend: leyenda,
    grid: { left: 44, right: 44, top: 24, bottom: 40 },
    xAxis: ejeMeses(historia),
    yAxis: [
      ejeValores({ name: 'Cantidad', minInterval: 1 }),
      ejeValores({ name: 'Tasa', axisLabel: { color: COLORES.texto, formatter: '{value}%' }, splitLine: { show: false } }),
    ],
    series: [
      { name: 'OT cerradas', type: 'bar', barGap: '-100%', barMaxWidth: 30, itemStyle: { color: COLORES.gris, borderRadius: [4, 4, 0, 0] }, data: historia.map((h) => h.ots) },
      { name: 'Encuestas', type: 'bar', barMaxWidth: 30, itemStyle: { color: COLORES.violeta, borderRadius: [4, 4, 0, 0] }, data: historia.map((h) => h.total) },
      {
        name: 'Tasa', type: 'line', yAxisIndex: 1, smooth: true, connectNulls: true, symbolSize: 8, lineStyle: { width: 3 }, itemStyle: { color: COLORES.marca },
        data: historia.map((h) => (h.tasa === null ? null : Number((h.tasa * 100).toFixed(1)))),
        tooltip: { valueFormatter: (v) => (v === null || v === undefined ? '—' : `${v}%`) },
      },
    ],
  };
}

function opcionAsesores(asesores, metrica) {
  const { valor, formato, color } = METRICAS_ASESOR[metrica];
  const filas = asesores
    .filter((a) => valor(a) !== null)
    .sort((a, b) => valor(a) - valor(b));
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: ([p]) => {
        const a = filas[p.dataIndex];
        return `<b>${a.asesor}</b><br/>${entero(a.total)} encuestas de ${entero(a.ots)} OT · tasa ${porcentaje(a.tasa)}<br/>NPS ${a.nps} · CSI ${a.pctSatisfechos}%`;
      },
    },
    grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
    xAxis: ejeValores({ axisLabel: { show: false } }),
    yAxis: ejeCategorias(filas.map((a) => nombreCorto(a.asesor))),
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: COLORES.texto, formatter: ({ value }) => formato(value) },
      data: filas.map(valor),
    }],
  };
}

export default function TasaRespuestaPanel({ data, error }) {
  const [metrica, setMetrica] = useState('tasa');
  const actual = data?.actual;
  const asesores = useMemo(() => actual?.porAsesor || [], [actual]);
  const opciones = useMemo(() => ({
    historia: opcionHistoria(data?.historia || []),
    asesores: opcionAsesores(asesores, metrica),
  }), [data, asesores, metrica]);

  return (
    <Panel title="Tasa de respuesta de encuestas" right={<span className="text-xs text-slate-500">Encuestas ÷ OT cerradas del mes</span>}>
      {error && <Aviso>Encuestas: {error}</Aviso>}
      {actual && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
            <div className="space-y-4">
              <div className="rounded-xl bg-violet-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">Tasa del mes</p>
                <p className="mt-1 text-4xl font-black text-violet-900">{porcentaje(actual.tasa)}</p>
                <p className="mt-1 text-xs text-violet-700">{entero(actual.total)} encuestas de {entero(actual.ots)} OT cerradas</p>
              </div>
              <div className="space-y-3">
                {(actual.porSede || []).map((sede) => (
                  <div key={sede.sede}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{nombreSede(sede.sede)}</span>
                      <span className="tabular-nums text-slate-500">{entero(sede.total)} / {entero(sede.ots)} · <strong className="text-slate-900">{porcentaje(sede.tasa)}</strong></span>
                    </div>
                    <BarraProporcion proporcion={sede.tasa} color={COLORES.violeta} />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Subtitulo>OT cerradas vs. encuestas · últimos 6 meses</Subtitulo>
              <ReactECharts option={opciones.historia} style={{ height: 260 }} notMerge />
            </div>
          </div>

          <div>
            <Subtitulo
              derecha={(
                <Segmentado
                  valor={metrica}
                  onCambiar={setMetrica}
                  opciones={Object.entries(METRICAS_ASESOR).map(([valor, { etiqueta }]) => ({ valor, etiqueta }))}
                />
              )}
            >
              Por asesor
            </Subtitulo>
            <ReactECharts option={opciones.asesores} style={{ height: Math.max(160, asesores.length * 34) }} notMerge />
          </div>
          <Nota>Solo cuentan las OT de cliente (sin servicio interno). Antes de que empezaran las encuestas la tasa queda vacía, no en 0%.</Nota>
        </div>
      )}
    </Panel>
  );
}
