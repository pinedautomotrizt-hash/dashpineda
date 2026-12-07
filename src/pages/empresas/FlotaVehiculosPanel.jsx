import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Car, Layers, Tag } from 'lucide-react';
import { number } from '../../utils/formatters';

// Vehiculos de la flota de una empresa por marca y modelo. Dos vistas:
//   - Marcas y modelos: anillos (marca adentro, modelos afuera). Clic en una
//     marca para entrar a sus modelos; clic al centro para volver.
//   - Ranking: barras de modelos con vehiculos y OT.
// Los chips de marca filtran las dos vistas.

const COLORES_MARCA = ['#2563eb', '#059669', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#ea580c', '#db2777', '#65a30d', '#475569'];
const VISTAS = [
  { valor: 'anillos', etiqueta: 'Marcas y modelos' },
  { valor: 'ranking', etiqueta: 'Ranking' },
];
const MAX_RANKING = 15;

const porcentaje = (parte, total) => (total ? `${((parte / total) * 100).toFixed(1)}%` : '—');

function agruparPorMarca(filas) {
  const marcas = new Map();
  filas.forEach((fila) => {
    const marca = String(fila.marca || 'SIN MARCA').trim();
    const actual = marcas.get(marca) || { marca, vehiculos: 0, ots: 0, modelos: [] };
    actual.vehiculos += Number(fila.vehiculos || 0);
    actual.ots += Number(fila.unidades || 0);
    actual.modelos.push({ modelo: String(fila.modelo || 'SIN MODELO').trim(), vehiculos: Number(fila.vehiculos || 0), ots: Number(fila.unidades || 0) });
    marcas.set(marca, actual);
  });
  return [...marcas.values()]
    .sort((a, b) => b.vehiculos - a.vehiculos)
    .map((marca, i) => ({ ...marca, color: COLORES_MARCA[i % COLORES_MARCA.length] }));
}

function opcionAnillos(marcas, totalVehiculos) {
  return {
    tooltip: {
      formatter: ({ data, treePathInfo }) => {
        if (!data) return '';
        const ruta = treePathInfo.map((n) => n.name).filter(Boolean).join(' ');
        return `<b>${ruta}</b><br/>${number.format(data.value)} vehículos · ${porcentaje(data.value, totalVehiculos)} de la flota<br/>${number.format(data.ots)} OT atendidas`;
      },
    },
    series: [{
      type: 'sunburst',
      radius: ['18%', '92%'],
      sort: null,
      nodeClick: 'rootToNode',
      emphasis: { focus: 'ancestor' },
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      // Las porciones chicas van sin texto para que las etiquetas no se monten:
      // su nombre sigue en el tooltip y en los chips de marca.
      label: { rotate: 'radial', color: '#fff', fontWeight: 600, fontSize: 11 },
      levels: [
        {},
        { r0: '18%', r: '50%', label: { rotate: 'radial', fontSize: 11, minAngle: 16, width: 80, overflow: 'truncate' } },
        { r0: '50%', r: '92%', label: { align: 'right', fontSize: 10, minAngle: 7, width: 90, overflow: 'truncate' }, itemStyle: { opacity: 0.85 } },
      ],
      data: marcas.map((marca) => ({
        name: marca.marca,
        value: marca.vehiculos,
        ots: marca.ots,
        itemStyle: { color: marca.color },
        children: marca.modelos.map((m) => ({ name: m.modelo, value: m.vehiculos, ots: m.ots, itemStyle: { color: marca.color } })),
      })),
    }],
  };
}

function opcionRanking(marcas) {
  const modelos = marcas
    .flatMap((marca) => marca.modelos.map((m) => ({ ...m, marca: marca.marca, color: marca.color })))
    .sort((a, b) => b.vehiculos - a.vehiculos)
    .slice(0, MAX_RANKING)
    .reverse();
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: ([p]) => {
        const m = modelos[p.dataIndex];
        return `<b>${m.marca} ${m.modelo}</b><br/>${number.format(m.vehiculos)} vehículos<br/>${number.format(m.ots)} OT atendidas`;
      },
    },
    legend: { bottom: 0, data: ['Vehículos', 'OT atendidas'], textStyle: { color: '#475569' } },
    grid: { left: 8, right: 40, top: 8, bottom: 32, containLabel: true },
    xAxis: { type: 'value', axisLabel: { color: '#475569' }, splitLine: { lineStyle: { color: '#eef2f7' } } },
    yAxis: {
      type: 'category',
      data: modelos.map((m) => `${m.marca} ${m.modelo}`),
      axisLabel: { color: '#334155', width: 160, overflow: 'truncate' },
      axisTick: { show: false },
    },
    series: [
      {
        name: 'Vehículos',
        type: 'bar',
        barMaxWidth: 16,
        label: { show: true, position: 'right', color: '#0f172a', fontWeight: 600 },
        data: modelos.map((m) => ({ value: m.vehiculos, itemStyle: { color: m.color, borderRadius: [0, 4, 4, 0] } })),
      },
      {
        name: 'OT atendidas',
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: '#cbd5e1', borderRadius: [0, 4, 4, 0] },
        data: modelos.map((m) => m.ots),
      },
    ],
  };
}

function Dato({ icono: Icono, etiqueta, valor }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
      <Icono size={16} className="text-slate-400" />
      <div>
        <p className="text-[11px] text-slate-500">{etiqueta}</p>
        <p className="text-base font-bold text-slate-900">{valor}</p>
      </div>
    </div>
  );
}

export default function FlotaVehiculosPanel({ porVehiculo }) {
  const [vista, setVista] = useState('anillos');
  const [marcaFiltro, setMarcaFiltro] = useState(null);

  const marcas = useMemo(() => agruparPorMarca(porVehiculo), [porVehiculo]);
  const visibles = marcaFiltro ? marcas.filter((m) => m.marca === marcaFiltro) : marcas;
  const totalVehiculos = marcas.reduce((s, m) => s + m.vehiculos, 0);
  const totalModelos = marcas.reduce((s, m) => s + m.modelos.length, 0);
  const opcion = useMemo(
    () => (vista === 'anillos' ? opcionAnillos(visibles, totalVehiculos) : opcionRanking(visibles)),
    [vista, visibles, totalVehiculos],
  );

  return (
    <section className="flex h-full min-w-0 flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-950">Vehículos de la flota</h2>
        <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-xs font-semibold">
          {VISTAS.map((opcionVista) => (
            <button
              key={opcionVista.valor}
              type="button"
              onClick={() => setVista(opcionVista.valor)}
              className={`rounded px-2.5 py-1 transition ${vista === opcionVista.valor ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {opcionVista.etiqueta}
            </button>
          ))}
        </div>
      </div>

      {porVehiculo.length === 0 ? (
        <div className="grid flex-1 place-items-center text-sm text-slate-500">Sin datos.</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Dato icono={Car} etiqueta="Vehículos" valor={number.format(totalVehiculos)} />
            <Dato icono={Tag} etiqueta="Marcas" valor={number.format(marcas.length)} />
            <Dato icono={Layers} etiqueta="Modelos" valor={number.format(totalModelos)} />
          </div>

          <div className="relative mt-3 min-h-[420px] flex-1">
            <ReactECharts option={opcion} style={{ position: 'absolute', inset: 0, height: '100%' }} notMerge />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setMarcaFiltro(null)}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${marcaFiltro ? 'border-slate-200 text-slate-500 hover:bg-slate-50' : 'border-slate-800 bg-slate-800 text-white'}`}
            >
              Todas
            </button>
            {marcas.map((marca) => {
              const activa = marcaFiltro === marca.marca;
              return (
                <button
                  key={marca.marca}
                  type="button"
                  onClick={() => setMarcaFiltro(activa ? null : marca.marca)}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:shadow-sm"
                  style={activa ? { backgroundColor: marca.color, borderColor: marca.color, color: '#fff' } : { borderColor: '#e2e8f0', color: '#334155' }}
                >
                  {!activa && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: marca.color }} />}
                  {marca.marca} · {marca.vehiculos} ({porcentaje(marca.vehiculos, totalVehiculos)})
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {vista === 'anillos'
              ? 'Anillo interior = marca, exterior = modelos. Clic en una marca para ver solo sus modelos; clic al centro para volver.'
              : `Los ${MAX_RANKING} modelos con más vehículos. La barra gris son las OT que generaron.`}
          </p>
        </>
      )}
    </section>
  );
}
