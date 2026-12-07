import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { dias, entero, etiquetaMes, nombreSede, porcentaje } from '../formato';
import { COLORES, ejeCategorias, ejeMeses, ejeValores, eventosSeleccionMes, resaltarMes } from '../graficos';
import { Aviso, AyudaClicMes, Nota, Segmentado, Subtitulo, TablaSimple } from './comunes';

// Lead time del taller: dias desde la apertura hasta el cierre de cada OT de
// cliente, por fecha de cierre. Promedio y mediana, porque unas pocas OT muy
// largas (garantias, siniestros) mueven mucho el promedio.

const MEDIDAS = Object.freeze({
  promedio: { etiqueta: 'Promedio', color: COLORES.marca },
  mediana: { etiqueta: 'Mediana', color: COLORES.azul },
});

const COLORES_RANGO = ['#059669', '#10b981', '#84cc16', '#f59e0b', '#f97316', '#e11d48', '#9f1239'];

function opcionTendencia(meses, mesSeleccionado, medida) {
  const { etiqueta, color } = MEDIDAS[medida];
  return {
    tooltip: {
      trigger: 'axis',
      formatter: ([p]) => {
        const m = meses[p.dataIndex];
        return `<b>${etiquetaMes(m.mes)}</b><br/>${etiqueta}: ${dias(m[medida])}<br/>${entero(m.ots)} OT cerradas · ${porcentaje(m.pctMismoDia, 0)} el mismo día`;
      },
    },
    grid: { left: 40, right: 16, top: 36, bottom: 28 },
    xAxis: ejeMeses(meses),
    yAxis: ejeValores({ name: 'Días' }),
    series: [{
      type: 'bar',
      barMaxWidth: 30,
      itemStyle: { color, borderRadius: [4, 4, 0, 0] },
      label: { show: true, position: 'top', color: COLORES.texto, fontSize: 11, formatter: ({ value }) => (value === null ? '' : Number(value).toFixed(1)) },
      data: resaltarMes(meses, mesSeleccionado, (m) => m[medida]),
    }],
  };
}

function opcionDistribucion(distribucion) {
  const total = distribucion.reduce((s, r) => s + r.ots, 0);
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ([p]) => `${p.name}: <b>${p.value}</b> OT (${porcentaje(total ? p.value / total : null, 0)})` },
    grid: { left: 36, right: 8, top: 16, bottom: 28 },
    xAxis: { ...ejeCategorias(distribucion.map((r) => r.rango)), axisLabel: { color: COLORES.texto, interval: 0, fontSize: 11 } },
    yAxis: ejeValores({ minInterval: 1 }),
    series: [{
      type: 'bar',
      barMaxWidth: 34,
      data: distribucion.map((r, i) => ({ value: r.ots, itemStyle: { color: COLORES_RANGO[i], borderRadius: [4, 4, 0, 0] } })),
    }],
  };
}

function opcionPorTipo(porTipo) {
  const filas = [...porTipo].reverse();
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: ([p]) => {
        const t = filas[p.dataIndex];
        return `<b>${t.clave}</b><br/>Promedio ${dias(t.promedio)} · mediana ${dias(t.mediana)}<br/>${entero(t.ots)} OT`;
      },
    },
    grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
    xAxis: ejeValores({ axisLabel: { show: false } }),
    yAxis: ejeCategorias(filas.map((t) => t.clave)),
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color: COLORES.marca, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: COLORES.texto, formatter: ({ value }) => `${Number(value).toFixed(1)} d` },
      data: filas.map((t) => t.promedio),
    }],
  };
}

export default function LeadTimePanel({ data, error, mesSeleccionado, onSeleccionarMes }) {
  const [medida, setMedida] = useState('promedio');
  const meses = useMemo(() => data?.meses || [], [data]);
  const actual = data?.actual;
  const opciones = useMemo(() => ({
    tendencia: opcionTendencia(meses, mesSeleccionado, medida),
    distribucion: opcionDistribucion(actual?.distribucion || []),
    porTipo: opcionPorTipo(actual?.porTipo || []),
  }), [meses, mesSeleccionado, medida, actual]);
  const eventos = useMemo(() => eventosSeleccionMes(meses, onSeleccionarMes), [meses, onSeleccionarMes]);
  const enTaller = data?.enTaller;

  return (
    <Panel title="Lead time del taller" right={<AyudaClicMes />}>
      {error && <Aviso>Lead time: {error}</Aviso>}
      {actual && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[
              ['Promedio del mes', dias(actual.promedio), 'text-red-700'],
              ['Mediana', dias(actual.mediana), 'text-blue-700'],
              ['Cerradas el mismo día', porcentaje(actual.pctMismoDia, 0), 'text-emerald-700'],
              ['Siguen en taller > 15 días', entero(enTaller?.masDe15), 'text-rose-700'],
            ].map(([etiqueta, valor, color]) => (
              <div key={etiqueta} className="rounded-lg border border-slate-200 px-3 py-2">
                <p className="text-xs text-slate-500">{etiqueta}</p>
                <p className={`text-xl font-bold ${color}`}>{valor}</p>
              </div>
            ))}
          </div>

          <div>
            <Subtitulo
              derecha={(
                <Segmentado
                  valor={medida}
                  onCambiar={setMedida}
                  opciones={Object.entries(MEDIDAS).map(([valor, { etiqueta }]) => ({ valor, etiqueta }))}
                />
              )}
            >
              Días por mes · últimos 12 meses
            </Subtitulo>
            <ReactECharts option={opciones.tendencia} onEvents={eventos} style={{ height: 260, cursor: 'pointer' }} notMerge />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <Subtitulo>¿Cuánto tardan las OT del mes?</Subtitulo>
              <ReactECharts option={opciones.distribucion} style={{ height: 240 }} notMerge />
            </div>
            <div>
              <Subtitulo>Promedio por tipo de trabajo</Subtitulo>
              <ReactECharts option={opciones.porTipo} style={{ height: 240 }} notMerge />
            </div>
          </div>

          {actual.porSede.length > 1 && (
            <TablaSimple
              columnas={['Sede', 'OT cerradas', 'Promedio', 'Mediana', 'Mismo día']}
              filas={actual.porSede.map((s) => [nombreSede(s.clave), entero(s.ots), dias(s.promedio), dias(s.mediana), porcentaje(s.pctMismoDia, 0)])}
            />
          )}
          <Nota>
            Días calendario de la apertura al cierre de la OT, por mes de cierre. Sin OT internas.
            En taller ahora: {entero(enTaller?.total)} OT abiertas ({entero(enTaller?.masDe7)} con más de 7 días, {entero(enTaller?.masDe30)} con más de 30).
          </Nota>
        </div>
      )}
    </Panel>
  );
}
