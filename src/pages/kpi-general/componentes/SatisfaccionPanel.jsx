import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { MessageSquareWarning } from 'lucide-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { entero, nombreSede } from '../formato';
import { COLORES, ejeCategorias, ejeMeses, ejeValores, leyenda, medidor } from '../graficos';
import { Aviso, Nota, Segmentado, Subtitulo, TablaSimple } from './comunes';

// CSI y NPS: medidores del mes, evolucion de 6 meses, reparto de notas 0-10,
// resultado por sede y comentarios de clientes.

const colorNota = (nota) => {
  if (nota >= 9) return COLORES.verde;
  if (nota >= 7) return COLORES.ambar;
  return COLORES.rosa;
};

function opcionDistribucionNps(distribucion = []) {
  return {
    tooltip: { trigger: 'axis', formatter: ([p]) => `Nota ${p.name}: <b>${p.value}</b> clientes` },
    grid: { left: 32, right: 8, top: 12, bottom: 24 },
    xAxis: ejeCategorias(distribucion.map((_, nota) => String(nota))),
    yAxis: ejeValores({ minInterval: 1 }),
    series: [{
      type: 'bar',
      barMaxWidth: 22,
      data: distribucion.map((valor, nota) => ({ value: valor, itemStyle: { color: colorNota(nota), borderRadius: [4, 4, 0, 0] } })),
    }],
  };
}

function opcionHistoria(historia) {
  return {
    tooltip: { trigger: 'axis' },
    legend: leyenda,
    grid: { left: 40, right: 40, top: 24, bottom: 40 },
    xAxis: ejeMeses(historia),
    yAxis: [
      ejeValores({ name: 'NPS', min: -100, max: 100 }),
      ejeValores({ name: 'CSI %', min: 0, max: 100, splitLine: { show: false } }),
    ],
    series: [
      { name: 'NPS', type: 'line', smooth: true, connectNulls: true, symbolSize: 8, lineStyle: { width: 3 }, itemStyle: { color: COLORES.marca }, data: historia.map((h) => h.nps) },
      {
        name: 'CSI', type: 'line', smooth: true, connectNulls: true, yAxisIndex: 1, symbolSize: 8, lineStyle: { width: 3 }, itemStyle: { color: COLORES.verde },
        data: historia.map((h) => h.csi), tooltip: { valueFormatter: (v) => (v === null || v === undefined ? '—' : `${v}%`) },
      },
    ],
  };
}

function Comentarios({ comentarios }) {
  const [filtro, setFiltro] = useState('detractores');
  const visibles = filtro === 'detractores' ? comentarios.filter((c) => c.detractor) : comentarios;

  return (
    <div>
      <Subtitulo
        derecha={(
          <Segmentado
            valor={filtro}
            onCambiar={setFiltro}
            opciones={[
              { valor: 'detractores', etiqueta: `A atender (${comentarios.filter((c) => c.detractor).length})` },
              { valor: 'todos', etiqueta: `Todos (${comentarios.length})` },
            ]}
          />
        )}
      >
        <span className="flex items-center gap-1.5"><MessageSquareWarning size={14} /> Comentarios del mes</span>
      </Subtitulo>
      {visibles.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
          {filtro === 'detractores' ? 'Ningún cliente insatisfecho ni detractor en el mes.' : 'Sin comentarios en el mes.'}
        </p>
      ) : (
        <ul className="max-h-[330px] space-y-2 overflow-y-auto pr-1">
          {visibles.map((c, i) => (
            <li key={`${c.ot}-${i}`} className={`rounded-lg border px-3 py-2 text-sm ${c.detractor ? 'border-rose-200 bg-rose-50' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{c.placa} · {c.cliente}</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${c.detractor ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                  Recomienda {c.recomendacion}/10
                </span>
              </div>
              {c.comentario && <p className="mt-1 text-slate-800">“{c.comentario}”</p>}
              <p className="mt-1 text-xs text-slate-400">{nombreSede(c.sede)} · {c.asesor} · OT {c.ot} · {String(c.fecha || '').slice(0, 10)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SatisfaccionPanel({ data, error, titulo = 'Satisfacción del cliente · CSI y NPS' }) {
  const actual = data?.actual;
  const historia = useMemo(() => data?.historia || [], [data]);
  const opciones = useMemo(() => ({
    nps: medidor({ valor: actual?.total ? actual.nps?.valor : null, min: -100, max: 100, color: COLORES.marca }),
    csi: medidor({ valor: actual?.total ? actual.satisfaccion?.pctSatisfechos : null, sufijo: '%', color: COLORES.verde }),
    distribucion: opcionDistribucionNps(actual?.nps?.distribucion),
    historia: opcionHistoria(historia),
  }), [actual, historia]);

  return (
    <Panel
      title={titulo}
      right={(
        <span className="text-xs text-slate-500">
          {actual ? `${entero(actual.total)} encuestas en el mes` : ''}
          {data?.ultimaCarga ? ` · Encuestas actualizadas: ${data.ultimaCarga.slice(0, 16)}` : ''}
        </span>
      )}
    >
      {error && <Aviso>Encuestas: {error}</Aviso>}
      {actual && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-[1fr_1fr_1.6fr]">
            <div className="text-center">
              <Subtitulo>NPS · ¿Nos recomendaría?</Subtitulo>
              <ReactECharts option={opciones.nps} style={{ height: 170 }} notMerge />
              <p className="-mt-6 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">{actual.nps?.promotores ?? 0} promotores</span> ·{' '}
                <span className="font-semibold text-amber-600">{actual.nps?.pasivos ?? 0} pasivos</span> ·{' '}
                <span className="font-semibold text-rose-600">{actual.nps?.detractores ?? 0} detractores</span>
              </p>
            </div>
            <div className="text-center">
              <Subtitulo>CSI · ¿Quedó satisfecho?</Subtitulo>
              <ReactECharts option={opciones.csi} style={{ height: 170 }} notMerge />
              <p className="-mt-6 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">{actual.satisfaccion?.distribucion?.[2] ?? 0} satisfechos</span> ·{' '}
                <span className="font-semibold text-amber-600">{actual.satisfaccion?.distribucion?.[1] ?? 0} neutrales</span> ·{' '}
                <span className="font-semibold text-rose-600">{actual.satisfaccion?.distribucion?.[0] ?? 0} insatisfechos</span>
              </p>
            </div>
            <div>
              <Subtitulo>Notas de recomendación (0 a 10)</Subtitulo>
              <ReactECharts option={opciones.distribucion} style={{ height: 190 }} notMerge />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <Subtitulo>Evolución · últimos 6 meses</Subtitulo>
              <ReactECharts option={opciones.historia} style={{ height: 280 }} notMerge />
            </div>
            <div className="space-y-5">
              <div>
                <Subtitulo>Por sede</Subtitulo>
                <TablaSimple
                  columnas={['Sede', 'Encuestas', 'NPS', 'CSI']}
                  filas={(actual.porSede || []).map((s) => [nombreSede(s.sede), s.total, s.nps, `${s.pctSatisfechos}%`])}
                />
              </div>
              <Comentarios comentarios={actual.comentarios || []} />
            </div>
          </div>
          <Nota>NPS = % promotores (9-10) − % detractores (0-6). CSI = % de clientes que se declaran satisfechos.</Nota>
        </div>
      )}
    </Panel>
  );
}
