import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactECharts from 'echarts-for-react';
import { Target } from 'lucide-react';
import { LoadingOverlay, Panel, VariationBadge } from './DashboardPrimitives';
import { money, number } from '../../utils/formatters';
import { MONTH_NAMES } from '../../config/appConfig';
import { api } from '../../api';

// Cada sede conserva su color en todo el panel.
const ESTILO = {
  'Pineda Callao': {
    color: '#2563eb', suave: '#bfdbfe', cabecera: 'from-blue-950 to-blue-700', texto: 'text-blue-700',
    fondo: 'bg-blue-50', borde: 'border-blue-200', barra: 'bg-blue-600',
    solido: 'bg-blue-700', oscuro: '#1e3a8a', fondoFuerte: 'bg-blue-100/70', textoFuerte: 'text-blue-950',
  },
  'Pineda Trujillo': {
    color: '#059669', suave: '#a7f3d0', cabecera: 'from-emerald-950 to-emerald-700', texto: 'text-emerald-700',
    fondo: 'bg-emerald-50', borde: 'border-emerald-200', barra: 'bg-emerald-600',
    solido: 'bg-emerald-700', oscuro: '#064e3b', fondoFuerte: 'bg-emerald-100/70', textoFuerte: 'text-emerald-950',
  },
};
const ESTILO_OTRA = {
  color: '#475569', suave: '#cbd5e1', cabecera: 'from-slate-950 to-slate-700', texto: 'text-slate-700',
  fondo: 'bg-slate-50', borde: 'border-slate-200', barra: 'bg-slate-600',
  solido: 'bg-slate-700', oscuro: '#0f172a', fondoFuerte: 'bg-slate-100', textoFuerte: 'text-slate-950',
};
const entero = (v) => number.format(Math.round(v || 0));
const nombreMes = (mes) => MONTH_NAMES[mes - 1];
const listaMeses = (meses) => meses.map(nombreMes).join(', ');
const porcentaje = (v) => (v === null ? 'Sin dato' : `${v > 0 ? '▲' : v < 0 ? '▼' : ''} ${Math.abs(v * 100).toFixed(1)}%`);

const soles = (v) => `S/ ${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Explicacion de cada campo proyectado: { titulo, lineas: [[texto, formula]], resultado }
function explicarEnero(sede, anios) {
  const n = anios.mesesBase.length;
  const { unidades, ots, venta } = sede.base;
  return {
    titulo: `Enero ${anios.anioProyeccion}: promedio de ${n} meses de ${anios.anioBase}`,
    lineas: [
      ['Unidades atendidas por mes', `${entero(unidades)} ÷ ${n} meses = ${sede.unidadesPromedio.toFixed(2)}`],
      ['OT por unidad', `${entero(ots)} OT abiertas ÷ ${entero(unidades)} unidades = ${sede.otPorUnidad.toFixed(4)}`],
      ['Ticket por OT', `${soles(venta)} ÷ ${entero(ots)} OT = ${soles(sede.ticket)}`],
      ['Se multiplica', `${sede.unidadesPromedio.toFixed(2)} × ${sede.otPorUnidad.toFixed(4)} × ${soles(sede.ticket)}`],
    ],
    resultado: money(sede.proyeccionEnero),
  };
}

function explicarMes(sede, mes, anios) {
  if (mes === 1) return explicarEnero(sede, anios);
  const t = sede.tendencia;
  const factor = 1 + sede.crecimientoMensual;
  const anual = t.facturado === null ? 0 : t.facturado * 100;
  return {
    titulo: `${nombreMes(mes)} ${anios.anioProyeccion}: mes anterior más su crecimiento`,
    lineas: [
      [`Crecimiento anual (${listaMeses(t.meses)})`, `${money(t.facturadoAhora)} ÷ ${money(t.facturadoAntes)} − 1 = ${anual.toFixed(2)}%`],
      ['Repartido en 12 meses', `(1 + ${anual.toFixed(2)}%) ^ (1/12) − 1 = ${(sede.crecimientoMensual * 100).toFixed(4)}%`],
      [`${nombreMes(mes - 1)} × crecimiento`, `${money(sede.meses[mes - 2].proyeccion)} × ${factor.toFixed(6)}`],
    ],
    resultado: money(sede.meses[mes - 1].proyeccion),
  };
}

function explicarAnio(sede, anios) {
  return {
    titulo: `Año ${anios.anioProyeccion}: suma de los 12 meses`,
    lineas: [0, 4, 8].map((i) => {
      const tramo = sede.meses.slice(i, i + 4);
      return [`${nombreMes(tramo[0].mes)}–${nombreMes(tramo[3].mes)}`, money(tramo.reduce((s, m) => s + m.proyeccion, 0))];
    }),
    resultado: money(sede.total),
  };
}

// Columna comparativa: mismas formulas de "Proyección anual por sede".
function explicarAnual(sede, i, anios) {
  const f = sede.formulaAnual;
  const actual = f.serie[i];
  const previo = f.serie[i - 1];
  const porcentaje = `${Number((f.crecimientoMensual * 100).toFixed(2))}%`;
  const factor = 1 + f.crecimientoMensual;
  const base = [
    [`OT abiertas (${listaMeses(f.ventana.map((m) => m.mes))} ${anios.anioBase})`, `${entero(f.otsVentana)} ÷ ${f.ventana.length} meses = ${entero(f.otsPromedio)}`],
    ['Ticket por OT', `${soles(f.ventaVentana)} ÷ ${entero(f.otsVentana)} OT = ${soles(f.ticket)}`],
    ['Base', `${entero(f.otsPromedio)} × ${soles(f.ticket)}`],
  ];
  let lineas;
  if (actual.anio === anios.anioBase) lineas = [...base, ['Sin aumento', `El ${porcentaje} empieza en enero ${anios.anioProyeccion}`]];
  else if (!previo) lineas = [...base, [`Base + ${porcentaje}`, `${money(f.base)} × ${factor}`]];
  else lineas = [[`${nombreMes(previo.mes)} ${previo.anio} + ${porcentaje}`, `${money(previo.proyeccion)} × ${factor}`]];
  return {
    titulo: actual.anio === anios.anioBase
      ? `${nombreMes(actual.mes)} ${actual.anio}: base`
      : `${nombreMes(actual.mes)} ${actual.anio}: mes anterior + ${porcentaje}`,
    lineas,
    resultado: money(actual.proyeccion),
  };
}

function explicarAnualTotal(sede, anios) {
  const f = sede.formulaAnual;
  const meses = f.serie.filter((m) => m.anio === anios.anioProyeccion);
  return {
    titulo: `Año ${anios.anioProyeccion}: suma de enero a diciembre`,
    lineas: [0, 4, 8].map((i) => {
      const tramo = meses.slice(i, i + 4);
      return [`${nombreMes(tramo[0].mes)}–${nombreMes(tramo[3].mes)}`, money(tramo.reduce((s, m) => s + m.proyeccion, 0))];
    }),
    resultado: money(f.total),
  };
}

function explicarTotal(data, total) {
  return {
    titulo: `Proyección ${data.anioProyeccion}: suma de las sedes`,
    lineas: data.sedes.map((s) => [s.sede, money(s.total)]),
    resultado: money(total),
  };
}

// Muestra la formula al pasar el cursor, con Tab o al tocar en el celular.
// Va en un portal porque las tablas y tarjetas recortan lo que sobresale.
function ConFormula({ explica, children }) {
  const [pos, setPos] = useState(null);
  const cerrar = () => setPos(null);

  useEffect(() => {
    if (!pos) return undefined;
    const tecla = (ev) => { if (ev.key === 'Escape') cerrar(); };
    window.addEventListener('scroll', cerrar, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('scroll', cerrar, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [pos]);

  const abrir = (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const ancho = Math.min(380, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.right - ancho, window.innerWidth - ancho - 8));
    const arriba = r.top > 290;
    setPos({ width: ancho, left, ...(arriba ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  };

  return (
    <>
      <span
        tabIndex={0}
        onMouseEnter={abrir}
        onMouseLeave={cerrar}
        onFocus={abrir}
        onBlur={cerrar}
        onClick={abrir}
        className="cursor-help underline decoration-dotted decoration-1 underline-offset-4"
      >
        {children}
      </span>
      {pos && createPortal(
        <div role="tooltip" style={pos} className="pointer-events-none fixed z-50 rounded-lg border border-slate-200 bg-white p-4 text-left shadow-xl">
          <p className="text-sm font-bold text-slate-950">{explica.titulo}</p>
          <dl className="mt-2 space-y-2">
            {explica.lineas.map(([texto, formula]) => (
              <div key={texto}>
                <dt className="text-xs text-slate-500">{texto}</dt>
                <dd className="text-sm font-medium tabular-nums text-slate-800">{formula}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold tabular-nums text-slate-950">
            <span>Resultado</span><span>{explica.resultado}</span>
          </p>
        </div>,
        document.body,
      )}
    </>
  );
}

// Proyeccion del año siguiente por volumen, con el mismo formato que
// "Proyección anual por sede": grafico arriba y meses en columnas. No depende
// del filtro de mes/sede: siempre muestra las dos sedes, cada una con su color.
export default function ProyeccionVolumenPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    api.get('/dashboard/proyeccion-volumen')
      .then((r) => { if (vigente) setData(r.data); })
      .catch((e) => { if (vigente) setError(e.response?.data?.message || e.message || 'No se pudo cargar la proyección'); });
    return () => { vigente = false; };
  }, []);

  const total = (data?.sedes || []).reduce((s, x) => s + x.total, 0);
  const totalCrecimiento = (data?.sedes || []).reduce((s, x) => s + x.formulaAnual.total, 0);

  return (
    <section className="mb-4">
      <Panel
        title={`Proyección ${data?.anioProyeccion || 2027}`}
        right={<span className="text-xs text-slate-500">Facturación sin IGV · base {data?.anioBase || 2026}</span>}
      >
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        {!data && !error && <div className="relative min-h-[260px]"><LoadingOverlay show /></div>}
        {data && (
          <>
            <div className="mb-5 flex flex-wrap gap-3 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-3 py-1">
                Las dos sedes · Proyección: <span className="font-semibold text-slate-800"><ConFormula explica={explicarTotal(data, total)}>{money(total)}</ConFormula></span>
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1">
                +{pctCrecimiento(data.sedes[0])} por mes: <span className="font-semibold text-slate-800">{money(totalCrecimiento)}</span>
              </span>
            </div>
            <div className="space-y-8">
              {data.sedes.map((sede) => <SedeProyeccion key={sede.sede} sede={sede} anios={data} />)}
            </div>
          </>
        )}
      </Panel>
    </section>
  );
}

const pctCrecimiento = (sede) => `${Number((sede.formulaAnual.crecimientoMensual * 100).toFixed(2))}%`;

function SedeProyeccion({ sede, anios }) {
  const e = ESTILO[sede.sede] || ESTILO_OTRA;
  const meses = sede.meses;
  const crecimiento = sede.formulaAnual.serie.map((m, i) => ({ ...m, i }));
  const previos = crecimiento.filter((m) => m.anio === anios.anioBase);
  const enSerie = (mes) => crecimiento.find((m) => m.anio === anios.anioProyeccion && m.mes === mes);
  const avance = sede.metaAnual ? (sede.total / sede.metaAnual) * 100 : null;
  const metaMes = sede.metaAnual / 12;
  const suma = (clave) => meses.reduce((s, m) => s + (m[clave] || 0), 0);
  // Cuanto mas da la columna +3.7% por mes que la Proyeccion, mes a mes.
  const variacion = (m) => {
    const punto = enSerie(m.mes);
    return punto && m.proyeccion ? punto.proyeccion / m.proyeccion - 1 : null;
  };
  const variacionTotal = sede.total ? sede.formulaAnual.total / sede.total - 1 : null;

  const opcion = {
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v === null || v === undefined ? '—' : money(v)) },
    legend: { top: 0, right: 0, textStyle: { fontSize: 11 } },
    grid: { left: 55, right: 15, top: 35, bottom: 25 },
    xAxis: { type: 'category', data: MONTH_NAMES, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisLabel: { color: '#475569' } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f1f5f9' } }, axisLabel: { formatter: (v) => `${Math.round(v / 1000)}k` } },
    series: [
      {
        name: `Facturado ${anios.anioBase}`,
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: '#cbd5e1', borderRadius: [3, 3, 0, 0] },
        data: meses.map((m) => (m.cerrado ? Math.round(m.facturado) : null)),
      },
      {
        name: `Proyección ${anios.anioProyeccion}`,
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: e.color, borderRadius: [3, 3, 0, 0] },
        data: meses.map((m) => Math.round(m.proyeccion)),
      },
      {
        name: `+${pctCrecimiento(sede)} por mes`,
        type: 'line',
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2, color: e.oscuro },
        itemStyle: { color: e.oscuro },
        data: meses.map((m) => Math.round(enSerie(m.mes)?.proyeccion || 0)),
      },
      ...(metaMes ? [{
        name: sede.metaReferencial ? 'Meta vigente' : `Meta ${anios.anioProyeccion}`,
        type: 'line',
        symbol: 'none',
        lineStyle: { type: 'dashed', width: 2, color: '#dc2626' },
        itemStyle: { color: '#dc2626' },
        data: meses.map(() => Math.round(metaMes)),
      }] : []),
    ],
  };

  const celda = 'px-2 py-1.5 text-right';
  const etiqueta = 'sticky left-0 z-10 px-3 py-1.5 text-left font-medium';

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className={`grid h-7 w-7 place-items-center rounded-md ${e.fondo} ${e.texto}`}><Target size={15} /></span>
          {sede.sede}
        </h3>
        <div className="flex flex-wrap gap-2 text-xs text-slate-500">
          <span className={`rounded-full px-3 py-1 ${e.fondo}`}>
            Proyección {anios.anioProyeccion}: <span className={`font-semibold ${e.texto}`}><ConFormula explica={explicarAnio(sede, anios)}>{money(sede.total)}</ConFormula></span>
          </span>
          {avance !== null && (
            <span className="rounded-full bg-slate-100 px-3 py-1">
              {avance.toFixed(0)}% de la meta {sede.metaReferencial ? 'vigente' : anios.anioProyeccion}: <span className="font-semibold text-slate-700">{money(sede.metaAnual)}</span>
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-3 py-1">
            Tendencia {anios.anioBase - 1}→{anios.anioBase}: <span className="font-semibold text-slate-700">{porcentaje(sede.tendencia.facturado)}</span>
          </span>
        </div>
      </div>

      <div className="mb-5 h-[220px] sm:h-[260px]">
        <ReactECharts option={opcion} style={{ height: '100%' }} notMerge lazyUpdate />
      </div>

      <div className="space-y-3">
        <div className={`overflow-x-auto rounded-lg border ${e.borde}`}>
          <table className="w-full min-w-[980px] border-collapse text-xs tabular-nums">
            <thead>
              <tr className="bg-slate-600 text-white">
                <th className="sticky left-0 z-10 bg-slate-600 px-3 py-2 text-left font-semibold">{anios.anioBase} real</th>
                {MONTH_NAMES.map((n) => <th key={n} className="px-2 py-2 text-right font-semibold">{n}</th>)}
                <th className="px-3 py-2 text-right font-semibold">Total</th>
                <th className="px-3 py-2 text-right font-semibold">Base ({anios.mesesBase.length} meses)</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Unidades atendidas', (x) => entero(x.unidades)],
                ['OT abiertas', (x) => entero(x.ots)],
                ['OT por unidad', (x) => (x.unidades ? (x.ots / x.unidades).toFixed(2) : '—')],
                ['Facturado', (x) => money(x.venta)],
                ['Ticket por OT', (x) => (x.ots ? money(x.venta / x.ots) : '—')],
              ].map(([texto, mostrar]) => (
                <tr key={texto} className="border-t border-slate-200 bg-slate-50">
                  <td className={`${etiqueta} bg-slate-50 text-slate-600`}>{texto}</td>
                  {meses.map((m) => (
                    <td key={m.mes} className={`${celda} text-slate-900`}>
                      {m.cerrado ? mostrar({ unidades: m.unidades, ots: m.ots, venta: m.facturado }) : 'Sin cerrar'}
                    </td>
                  ))}
                  <td className={`${celda} px-3 font-semibold text-slate-900`}>
                    {mostrar({ unidades: suma('unidades'), ots: suma('ots'), venta: suma('facturado') })}
                  </td>
                  <td className={`${celda} px-3 font-semibold ${e.texto}`}>{mostrar(sede.base)}</td>
                </tr>
              ))}

              <tr className={`${e.solido} text-white`}>
                <td className={`sticky left-0 z-10 px-3 py-2 text-left font-semibold ${e.solido}`}>Proyección {anios.anioProyeccion}</td>
                {MONTH_NAMES.map((n) => <td key={n} className="px-2 py-2 text-right font-semibold">{n}</td>)}
                <td className="px-3 py-2 text-right font-semibold">Total</td>
                <td className="px-3 py-2 text-right font-semibold">Cómo sale</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className={`${etiqueta} bg-white text-slate-600`}>Unidades estimadas</td>
                {meses.map((m) => <td key={m.mes} className={`${celda} text-slate-700`}>{entero(sede.unidadesPromedio)}</td>)}
                <td className={`${celda} px-3 font-semibold text-slate-900`}>{entero(sede.unidadesPromedio * 12)}</td>
                <td className={`${celda} px-3 text-slate-500`}>Promedio de la base</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className={`${etiqueta} bg-white text-slate-600`}>OT por unidad</td>
                {meses.map((m) => <td key={m.mes} className={`${celda} text-slate-700`}>{sede.otPorUnidad.toFixed(2)}</td>)}
                <td className="px-3 py-1.5" />
                <td className={`${celda} px-3 text-slate-500`}>{entero(sede.base.ots)} ÷ {entero(sede.base.unidades)}</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className={`${etiqueta} bg-white text-slate-600`}>Ticket por OT</td>
                {meses.map((m) => <td key={m.mes} className={`${celda} text-slate-700`}>{money(sede.ticket)}</td>)}
                <td className="px-3 py-1.5" />
                <td className={`${celda} px-3 text-slate-500`}>Facturado ÷ OT</td>
              </tr>
              <tr className={`border-t ${e.borde} ${e.fondo}`}>
                <td className={`sticky left-0 z-10 px-3 py-1.5 text-left font-semibold ${e.fondo} ${e.texto}`}>Proyección</td>
                {meses.map((m) => (
                  <td key={m.mes} className={`${celda} font-semibold ${e.texto}`}>
                    <ConFormula explica={explicarMes(sede, m.mes, anios)}>{money(m.proyeccion)}</ConFormula>
                  </td>
                ))}
                <td className={`${celda} px-3 font-bold ${e.texto}`}><ConFormula explica={explicarAnio(sede, anios)}>{money(sede.total)}</ConFormula></td>
                <td className={`${celda} px-3 ${e.texto}`}>Sube {(sede.crecimientoMensual * 100).toFixed(2)}% por mes</td>
              </tr>
              <tr className={`border-t ${e.borde} ${e.fondoFuerte}`}>
                <td className={`sticky left-0 z-10 px-3 py-1.5 text-left font-semibold ${e.fondoFuerte} ${e.textoFuerte}`}>+{pctCrecimiento(sede)} por mes</td>
                {meses.map((m) => {
                  const punto = enSerie(m.mes);
                  return (
                    <td key={m.mes} className={`${celda} font-semibold ${e.textoFuerte}`}>
                      {punto ? <ConFormula explica={explicarAnual(sede, punto.i, anios)}>{money(punto.proyeccion)}</ConFormula> : '—'}
                    </td>
                  );
                })}
                <td className={`${celda} px-3 font-bold ${e.textoFuerte}`}><ConFormula explica={explicarAnualTotal(sede, anios)}>{money(sede.formulaAnual.total)}</ConFormula></td>
                <td className={`${celda} px-3 ${e.textoFuerte}`}>
                  {previos.length > 0
                    ? <>Base {previos.map((m) => `${nombreMes(m.mes)} ${m.anio}`).join(', ')}: <ConFormula explica={explicarAnual(sede, previos[0].i, anios)}>{money(previos[0].proyeccion)}</ConFormula></>
                    : `Base: ${money(sede.formulaAnual.base)}`}
                </td>
              </tr>
              <tr className="border-t border-slate-100 bg-slate-50/60">
                <td className={`${etiqueta} bg-slate-50/60 text-slate-600`}>Variación</td>
                {meses.map((m) => (
                  <td key={m.mes} className={`${celda}`}><VariationBadge value={variacion(m) === null ? null : variacion(m) * 100} /></td>
                ))}
                <td className={`${celda} px-3`}><VariationBadge value={variacionTotal === null ? null : variacionTotal * 100} /></td>
                <td className={`${celda} px-3 text-slate-500`}>+{pctCrecimiento(sede)} por mes vs. Proyección</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className={`rounded-lg border px-4 py-3 text-xs leading-5 ${e.borde} ${e.fondo} ${e.textoFuerte}`}>
          <span className="font-semibold">¿Cómo se calcula?</span>{' '}
          Enero = {sede.unidadesPromedio.toFixed(2)} unidades × {sede.otPorUnidad.toFixed(4)} OT × {soles(sede.ticket)} = {money(sede.proyeccionEnero)}.
          Son los promedios de {listaMeses(anios.mesesBase)} {anios.anioBase}; {listaMeses(meses.filter((m) => m.cerrado && !m.enBase).map((m) => m.mes))} quedan fuera por atípicos.
          Luego cada mes sube {(sede.crecimientoMensual * 100).toFixed(2)}%: el {porcentaje(sede.tendencia.facturado).replace(/[▲▼] /, '')} que creció lo facturado
          de {anios.anioBase - 1} a {anios.anioBase} ({listaMeses(sede.tendencia.meses)}), repartido en 12 meses.
          <br />
          <span className="font-semibold">+{pctCrecimiento(sede)} por mes:</span>{' '}
          fórmula de Proyección anual por sede: OT abiertas promedio de {listaMeses(sede.formulaAnual.ventana.map((m) => m.mes))} ({entero(sede.formulaAnual.otsPromedio)}) × su ticket ({soles(sede.formulaAnual.ticket)}),
          y desde enero sube {pctCrecimiento(sede)} cada mes sobre el anterior.
          Unidades y OT se cuentan por fecha de apertura; lo facturado, por fecha de factura. Pasa el cursor por los montos subrayados para ver su fórmula.
        </div>
      </div>
    </div>
  );
}
