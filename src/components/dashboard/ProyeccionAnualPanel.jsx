import React, { useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Target } from 'lucide-react';
import { Panel, LoadingOverlay, VariationBadge } from './DashboardPrimitives';
import { money, pct } from '../../utils/formatters';
import { MONTH_NAMES } from '../../config/appConfig';
import { api } from '../../api';
import ReprocesosAnualPanel from './ReprocesosAnualPanel';

const hoy = new Date();
const anioActual = hoy.getFullYear();
const mesActual = hoy.getMonth() + 1;
const DASH = '\u2014';
// Cuantos meses cerrados entran al promedio que proyecta el mes en curso.
// Es una ventana movil: en octubre promedia julio-agosto-setiembre, en
// noviembre agosto-setiembre-octubre, y asi. Tres meses reaccionan rapido a un
// cambio de tendencia sin que un mes atipico se lleve la proyeccion entera.
const MESES_VENTANA_PROMEDIO = 3;
//Incremento del sector automotriz (Actual) Gerson 
const INCREMENTO_TALLER_AUTOMOTRIZ = 0.05;
const MES_INICIO_INCREMENTO_PROYECCION = 10;




// La meta de un año puede ser un número fijo (misma meta los 12 meses) o un
// arreglo de 12 valores cuando cambia dentro del año (ver metas.js backend).
function metaDelMes(metaAnio, mes) {
  return Array.isArray(metaAnio) ? Number(metaAnio[mes - 1] || 0) : Number(metaAnio || 0);
}

function resumenMeta(metaAnio) {
  if (!Array.isArray(metaAnio)) return `${money(metaAnio)}/mes`;
  const min = Math.min(...metaAnio);
  const max = Math.max(...metaAnio);
  return min === max ? `${money(min)}/mes` : `${money(min)} – ${money(max)}/mes`;
}

// Semáforo del % de alcance: mismo criterio que el Excel de facturación
// (colorSemaforo en reportesFacturacion.service.js) — bueno / regular / bajo.
function toneAlcance(porcentaje) {
  if (porcentaje === null) return 'bg-slate-50 text-slate-400';
  if (porcentaje >= 100) return 'bg-emerald-50 text-emerald-700 font-semibold';
  if (porcentaje >= 85) return 'bg-amber-50 text-amber-700 font-semibold';
  return 'bg-rose-50 text-rose-700 font-semibold';
}

// Panel de planeamiento anual: Meta / Alcance / % Alcance / Variación
// interanual por sede y por mes, para 2025 en adelante. Vive aparte del
// resto de la página porque muestra el año completo, no depende del filtro
// de mes/sede que ya tiene FacturacionDashboard.
export default function ProyeccionAnualPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/proyeccion-anual')
      .then(({ data: response }) => setData(response))
      .catch((requestError) => {
        setError(requestError.response?.data?.message || requestError.message || 'No se pudo cargar la proyección anual');
      })
      .finally(() => setLoading(false));
  }, []);

  const facturadoPorCelda = useMemo(() => {
    const mapa = new Map();
    (data?.filas || []).forEach((fila) => {
      mapa.set(`${fila.local_nombre}|${fila.anio}|${fila.mes}`, Number(fila.facturado || 0));
    });
    return mapa;
  }, [data]);

  const unidadesPorCelda = useMemo(() => {
    const mapa = new Map();
    (data?.unidades || []).forEach((fila) => {
      mapa.set(`${fila.local_nombre}|${fila.anio}|${fila.mes}`, Number(fila.unidades || 0));
    });
    return mapa;
  }, [data]);

  // Dia del mes hasta el que cada sede tiene datos. Si la ultima carga no es del
  // mes en curso, el mes todavia no tiene nada y no hay ritmo que medir.
  const diasCubiertosPorSede = useMemo(() => {
    const mapa = new Map();
    (data?.cobertura || []).forEach((fila) => {
      if (!fila.ultima_fecha) return;
      const ultima = new Date(fila.ultima_fecha);
      const delMesEnCurso = ultima.getUTCFullYear() === anioActual
        && ultima.getUTCMonth() + 1 === mesActual;
      mapa.set(fila.local_nombre, delMesEnCurso ? ultima.getUTCDate() : 0);
    });
    return mapa;
  }, [data]);

  // Mes en curso: ultimo dia con facturacion este año y lo facturado el año
  // pasado del dia 1 a ese mismo dia, por sede.
  const mismosDiasPorSede = useMemo(() => {
    const porSede = new Map();
    (data?.mesEnCurso || []).forEach((fila) => {
      const sede = porSede.get(fila.local_nombre) || { dias: [], ultimoDia: 0 };
      sede.dias.push({ anio: Number(fila.anio), dia: Number(fila.dia), facturado: Number(fila.facturado || 0) });
      if (Number(fila.anio) === anioActual) sede.ultimoDia = Math.max(sede.ultimoDia, Number(fila.dia));
      porSede.set(fila.local_nombre, sede);
    });
    const mapa = new Map();
    porSede.forEach(({ dias, ultimoDia }, sede) => {
      const anterior = dias
        .filter((d) => d.anio === anioActual - 1 && d.dia <= ultimoDia)
        .reduce((suma, d) => suma + d.facturado, 0);
      mapa.set(sede, { ultimoDia, anterior });
    });
    return mapa;
  }, [data]);

  const metas = data?.metas || {};
  const sedes = Object.keys(metas);

  return (
    <>
      <section className="mb-4">
        <Panel
          title="Proyección anual por sede"
          right={<span className="text-xs text-slate-500">Facturación oficial sin IGV vs. meta · 2025-2026</span>}
        >
          {error && <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div className="relative">
            <LoadingOverlay show={loading} />
            <div className="space-y-8">
              {sedes.map((sede) => (
                <SedeProyeccion
                  key={sede}
                  sede={sede}
                  metasPorAnio={metas[sede]}
                  facturadoPorCelda={facturadoPorCelda}
                  unidadesPorCelda={unidadesPorCelda}
                  diasCubiertos={diasCubiertosPorSede.get(sede) ?? 0}
                  mismosDias={mismosDiasPorSede.get(sede) || null}
                />
              ))}
              {!loading && !sedes.length && (
                <div className="grid h-40 place-items-center text-sm text-slate-500">Sin metas configuradas.</div>
              )}
            </div>
          </div>
        </Panel>
      </section>
      <ReprocesosAnualPanel filas={data?.filas || []} reprocesos={data?.reprocesos || []} loading={loading} />
    </>
  );
}

function SedeProyeccion({ sede, metasPorAnio, facturadoPorCelda, unidadesPorCelda, diasCubiertos, mismosDias }) {
  const anios = Object.keys(metasPorAnio).map(Number).sort((a, b) => a - b);

  const valor = (anio, mes) => facturadoPorCelda.get(`${sede}|${anio}|${mes}`) || 0;
  const unidades = (anio, mes) => unidadesPorCelda.get(`${sede}|${anio}|${mes}`) || 0;
  const esFuturo = (anio, mes) => anio > anioActual || (anio === anioActual && mes > mesActual);

  const chartOption = useMemo(() => buildChartOption({ anios, metasPorAnio, valor }), [anios, metasPorAnio, facturadoPorCelda]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-red-50 text-red-700"><Target size={15} /></span>
          {sede}
        </h3>
        <div className="flex flex-wrap gap-3 text-xs text-slate-500">
          {anios.map((anio) => (
            <span key={anio} className="rounded-full bg-slate-100 px-3 py-1">
              Meta {anio}: <span className="font-semibold text-slate-700">{resumenMeta(metasPorAnio[anio])}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mb-5 h-[220px] sm:h-[260px]">
        <ReactECharts option={chartOption} style={{ height: '100%' }} notMerge lazyUpdate />
      </div>

      <div className="space-y-5">
        {anios.map((anio, index) => {
          const anioAnterior = anios[index - 1];
          return (
            <TablaAnio
              key={anio}
              anio={anio}
              anioAnterior={anioAnterior}
              metaAnio={metasPorAnio[anio]}
              valor={valor}
              unidades={unidades}
              esFuturo={esFuturo}
              diasCubiertos={diasCubiertos}
              mismosDias={mismosDias}
            />
          );
        })}
      </div>
    </div>
  );
}

function TablaAnio({ anio, anioAnterior, metaAnio, valor, unidades, esFuturo, mismosDias }) {
  const meses = MONTH_NAMES.map((_, index) => index + 1);
  const alcanceAnual = meses.reduce((suma, mes) => suma + (esFuturo(anio, mes) ? 0 : valor(anio, mes)), 0);
  const unidadesAnuales = meses.reduce((suma, mes) => suma + (esFuturo(anio, mes) ? 0 : unidades(anio, mes)), 0);
  // El mes en curso no entra en la meta ni en el % de alcance del total hasta
  // que cierre: con pocos dias facturados hundiria el porcentaje del año.
  const esMesEnCurso = (mes) => anio === anioActual && mes === mesActual;
  const mesCerrado = (mes) => !esFuturo(anio, mes) && !esMesEnCurso(mes);
  const metaAnual = meses.reduce((suma, mes) => suma + (mesCerrado(mes) ? metaDelMes(metaAnio, mes) : 0), 0);
  const alcanceCerrado = meses.reduce((suma, mes) => suma + (mesCerrado(mes) ? valor(anio, mes) : 0), 0);
  const porcentajeAnual = metaAnual ? (alcanceCerrado / metaAnual) * 100 : null;
  // El ticket se calcula sobre las mismas unidades (placas unicas) que se
  // usan para la proyeccion. El volumen estimado sale del promedio reciente:
  // junio, julio, agosto y el mes actual proyectado por avance del mes.
  const ticketAcumulado = unidadesAnuales ? alcanceAnual / unidadesAnuales : null;
  const esAnioActual = anio === anioActual;
  // Los ultimos meses YA CERRADOS, retrocediendo desde el anterior al actual.
  // El mes en curso queda fuera a proposito: si entrara con su cifra parcial,
  // un mes recien empezado arrastraria tambien los meses siguientes.
  // Se cruza el cambio de año hacia atras, para que en enero la ventana siga
  // siendo octubre-noviembre-diciembre y no quede vacia.
  const ventanaPromedio = () => {
    if (!esAnioActual) return [];
    const recogidos = [];
    let mesCursor = mesActual - 1;
    let anioCursor = anio;
    while (recogidos.length < MESES_VENTANA_PROMEDIO) {
      if (mesCursor < 1) {
        mesCursor = 12;
        anioCursor -= 1;
      }
      const delMes = unidades(anioCursor, mesCursor);
      // Sin datos hacia atras no tiene sentido seguir: promediar ceros de meses
      // que nunca se cargaron hundiria la proyeccion.
      if (!delMes) break;
      recogidos.push({ unidades: delMes, venta: valor(anioCursor, mesCursor) });
      mesCursor -= 1;
    }
    return recogidos;
  };

  const mesesVentana = ventanaPromedio();
  const unidadesVentana = mesesVentana.reduce((suma, m) => suma + m.unidades, 0);
  const promedioUnidadesRecientes = mesesVentana.length ? Math.round(unidadesVentana / mesesVentana.length) : null;
  // Ticket con el que se proyecta: el de esos MISMOS 3 meses cerrados, para no
  // proyectar el volumen reciente con el precio promedio de todo el año.
  const ticketProyeccion = unidadesVentana
    ? mesesVentana.reduce((suma, m) => suma + m.venta, 0) / unidadesVentana
    : ticketAcumulado;

  // El mes en curso se proyecta igual que los futuros (promedio de los 3 meses
  // cerrados), como se proyecta al empezar el mes: la cifra no se mueve con
  // los dias que se van cargando.
  const unidadesEstimadas = (mes) => {
    if (!esAnioActual || mes < mesActual) return null;
    return promedioUnidadesRecientes;
  };
  const esMesProyectado = (mes) => esAnioActual && mes >= mesActual;

  // Proyeccion que se hizo al empezar cada mes ya cerrado, con el mismo
  // metodo: promedio de OT de los 3 meses cerrados anteriores × ticket
  // acumulado del año hasta el mes previo (en enero, el ticket del año
  // anterior). Devuelve tambien las OT y el ticket usados.
  const detalleRetroMes = (mes) => {
    if (!esAnioActual || mes >= mesActual) return null;
    const recogidos = [];
    let mesCursor = mes - 1;
    let anioCursor = anio;
    while (recogidos.length < MESES_VENTANA_PROMEDIO) {
      if (mesCursor < 1) {
        mesCursor = 12;
        anioCursor -= 1;
      }
      const delMes = unidades(anioCursor, mesCursor);
      if (!delMes) break;
      recogidos.push(delMes);
      mesCursor -= 1;
    }
    if (!recogidos.length) return null;
    const promedio = Math.round(recogidos.reduce((suma, valorMes) => suma + valorMes, 0) / recogidos.length);

    const anioTicket = mes === 1 ? anio - 1 : anio;
    const hastaMes = mes === 1 ? 12 : mes - 1;
    let ventas = 0;
    let unidadesTicket = 0;
    for (let m = 1; m <= hastaMes; m += 1) {
      ventas += valor(anioTicket, m);
      unidadesTicket += unidades(anioTicket, m);
    }
    if (!unidadesTicket) return null;
    const ticket = ventas / unidadesTicket;
    return { unidades: promedio, ticket, valor: promedio * ticket };
  };
  const proyeccionRetroMes = (mes) => detalleRetroMes(mes)?.valor ?? null;

  // Proyeccion base: en los meses cerrados, lo que se proyecto para ese mes
  // (para comparar contra el Alcance real); en el mes en curso y los futuros,
  // OT estimadas × ticket.
  const proyeccionBaseMes = (mes) => {
    if (esMesProyectado(mes)) return (unidadesEstimadas(mes) || 0) * (ticketProyeccion || 0);
    if (esFuturo(anio, mes)) return 0;
    const retro = proyeccionRetroMes(mes);
    return retro ?? valor(anio, mes);
  };
  // +5% sobre la proyeccion base: en los meses cerrados una sola vez; en el mes en curso
  // y los futuros (desde octubre) se acumula mes a mes (mes actual x1.05, siguiente x1.05^2...).
  const factorIncremento = (mes) => {
    if (!esAnioActual || esFuturo(anio, mes) && !esMesProyectado(mes)) return 1;
    if (esMesProyectado(mes)) {
      if (mes < MES_INICIO_INCREMENTO_PROYECCION) return 1;
      const pasos = mes - Math.max(mesActual, MES_INICIO_INCREMENTO_PROYECCION) + 1;
      return Math.pow(1 + INCREMENTO_TALLER_AUTOMOTRIZ, pasos);
    }
    return proyeccionRetroMes(mes) !== null ? 1 + INCREMENTO_TALLER_AUTOMOTRIZ : 1;
  };
  const proyeccionConIncrementoMes = (mes) => proyeccionBaseMes(mes) * factorIncremento(mes);
  const alcanceVsRetro = (mes) => {
    const proyectado = proyeccionRetroMes(mes);
    return proyectado ? (valor(anio, mes) / proyectado) * 100 : null;
  };
  const mesesConRetro = meses.filter((mes) => proyeccionRetroMes(mes));
  const proyeccionRetroAnual = mesesConRetro.reduce((suma, mes) => suma + proyeccionRetroMes(mes), 0);
  const alcanceRetroAnual = mesesConRetro.reduce((suma, mes) => suma + valor(anio, mes), 0);
  const porcentajeRetroAnual = proyeccionRetroAnual ? (alcanceRetroAnual / proyeccionRetroAnual) * 100 : null;

  const proyeccionBaseAnual = meses.reduce((suma, mes) => suma + proyeccionBaseMes(mes), 0);
  const proyeccionConIncrementoAnual = meses.reduce((suma, mes) => suma + proyeccionConIncrementoMes(mes), 0);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[820px] border-collapse text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-500">
            <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold">{anio}</th>
            {MONTH_NAMES.map((nombre) => (
              <th key={nombre} className="px-2 py-2 text-right font-semibold">{nombre}</th>
            ))}
            <th className="px-3 py-2 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-slate-100">
            <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">Meta</td>
            {meses.map((mes) => (
              <td key={mes} className="px-2 py-1.5 text-right text-slate-500">
                {esFuturo(anio, mes) ? '—' : money(metaDelMes(metaAnio, mes))}
              </td>
            ))}
            <td className="px-3 py-1.5 text-right font-semibold text-slate-600">{money(metaAnual)}</td>
          </tr>
          <tr className="border-t border-slate-100">
            <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">OT</td>
            {meses.map((mes) => (
              <td key={mes} className="px-2 py-1.5 text-right text-slate-900">
                {esFuturo(anio, mes) ? '\u2014' : Number(unidades(anio, mes)).toLocaleString('es-PE')}
              </td>
            ))}
            <td className="px-3 py-1.5 text-right font-semibold text-slate-900">{Number(unidadesAnuales).toLocaleString('es-PE')}</td>
          </tr>
          <tr className="border-t border-slate-100">
            <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">Ticket prom. por unidad</td>
            {meses.map((mes) => {
              const unidadesMes = unidades(anio, mes);
              const ticketMes = unidadesMes ? valor(anio, mes) / unidadesMes : null;
              return <td key={mes} className="px-2 py-1.5 text-right text-slate-900">{esFuturo(anio, mes) || ticketMes === null ? '\u2014' : money(ticketMes)}</td>;
            })}
            <td className="px-3 py-1.5 text-right font-semibold text-slate-900">{ticketAcumulado === null ? '\u2014' : money(ticketAcumulado)}</td>
          </tr>

          <tr className="border-t border-slate-100">
            <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">Alcance</td>
            {meses.map((mes) => (
              <td key={mes} className="px-2 py-1.5 text-right text-slate-900">
                {esFuturo(anio, mes) ? '—' : money(valor(anio, mes))}
              </td>
            ))}
            <td className="px-3 py-1.5 text-right font-semibold text-slate-900">{money(alcanceAnual)}</td>
          </tr>

          <tr className="border-t border-slate-100">
            <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">% Alcance</td>
            {meses.map((mes) => {
              const futuro = esFuturo(anio, mes);
              const metaMes = metaDelMes(metaAnio, mes);
              const porcentaje = futuro || !metaMes ? null : (valor(anio, mes) / metaMes) * 100;
              if (esMesEnCurso(mes)) {
                return (
                  <td key={mes} className="px-2 py-1.5 text-right text-xs italic text-slate-400" title={porcentaje === null ? undefined : `Avance parcial: ${pct(porcentaje)}`}>
                    En curso
                  </td>
                );
              }
              return (
                <td key={mes} className={`px-2 py-1.5 text-right ${toneAlcance(porcentaje)}`}>
                  {porcentaje === null ? '—' : pct(porcentaje)}
                </td>
              );
            })}
            <td className={`px-3 py-1.5 text-right ${toneAlcance(porcentajeAnual)}`}>
              {porcentajeAnual === null ? '—' : pct(porcentajeAnual)}
            </td>
          </tr>


           {anioAnterior && (
            <tr className="border-t border-slate-100 bg-slate-50/60">
              <td className="sticky left-0 z-10 bg-slate-50/60 px-3 py-1.5 text-left font-medium text-slate-600">
                Variación vs. {anioAnterior}
              </td>
              {meses.map((mes) => {
                // Mes en curso: contra los mismos dias del año anterior.
                const parcial = esMesEnCurso(mes) && mismosDias?.ultimoDia;
                const anterior = parcial ? mismosDias.anterior : valor(anioAnterior, mes);
                const actual = esFuturo(anio, mes) || (esMesEnCurso(mes) && !parcial) ? null : valor(anio, mes);
                const variacion = actual === null || !anterior ? null : ((actual - anterior) / anterior) * 100;
                return (
                  <td
                    key={mes}
                    className="px-2 py-1.5 text-right"
                    title={parcial ? `1 al ${mismosDias.ultimoDia}: ${money(actual)} vs. ${money(anterior)} en ${anioAnterior}` : undefined}
                  >
                    <VariationBadge value={variacion} />
                  </td>
                );
              })}
              <td className="px-3 py-1.5" />
            </tr>
          )}

          


          {esAnioActual && (
            <>
              <tr className="border-t border-slate-100 bg-indigo-50/50">
                <td className="sticky left-0 z-10 bg-indigo-50/50 px-3 py-1.5 text-left font-medium text-indigo-800">Unidades estimadas</td>
                {meses.map((mes) => {
                  const estimadas = esMesProyectado(mes) ? unidadesEstimadas(mes) : detalleRetroMes(mes)?.unidades;
                  return (
                    <td key={mes} className="px-2 py-1.5 text-right text-indigo-800">
                      {estimadas != null ? Number(estimadas).toLocaleString('es-PE') : DASH}
                    </td>
                  );
                })}
                <td className="px-3 py-1.5 text-right text-indigo-800">Prom. 3 meses previos</td>
              </tr>
              <tr className="border-t border-slate-100 bg-indigo-50/50">
                <td className="sticky left-0 z-10 bg-indigo-50/50 px-3 py-1.5 text-left font-medium text-indigo-800">Ticket estimado</td>
                {meses.map((mes) => {
                  const ticket = esMesProyectado(mes) ? ticketProyeccion : detalleRetroMes(mes)?.ticket;
                  return (
                    <td key={mes} className="px-2 py-1.5 text-right text-indigo-800">
                      {ticket != null ? money(ticket) : DASH}
                    </td>
                  );
                })}
                <td className="px-3 py-1.5 text-right font-semibold text-indigo-800">{ticketProyeccion === null ? DASH : money(ticketProyeccion)}</td>
              </tr>

              <tr className="border-t border-indigo-100 bg-indigo-50/50">
                <td className="sticky left-0 z-10 bg-indigo-50/50 px-3 py-1.5 text-left font-semibold text-indigo-900">Proyecci&oacute;n base</td>
                {meses.map((mes) => (
                  <td key={mes} className="px-2 py-1.5 text-right font-semibold text-indigo-900">{money(proyeccionBaseMes(mes))}</td>
                ))}
                <td className="px-3 py-1.5 text-right font-bold text-indigo-900">{money(proyeccionBaseAnual)}</td>
              </tr>
              <tr className="border-t border-indigo-100 bg-indigo-50/70">
                <td className="sticky left-0 z-10 bg-indigo-50/70 px-3 py-1.5 text-left font-semibold text-indigo-950">Proyecci&oacute;n + 5%</td>
                {meses.map((mes) => (
                  <td key={mes} className="px-2 py-1.5 text-right font-semibold text-indigo-950">{money(proyeccionConIncrementoMes(mes))}</td>
                ))}
                <td className="px-3 py-1.5 text-right font-bold text-indigo-950">{money(proyeccionConIncrementoAnual)}</td>
              </tr>

              <tr className="border-t border-slate-200">
                <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">Proyección meses pasados</td>
                {meses.map((mes) => {
                  const proyectado = proyeccionRetroMes(mes);
                  return (
                    <td key={mes} className="px-2 py-1.5 text-right text-slate-900">
                      {proyectado === null ? DASH : money(proyectado)}
                    </td>
                  );
                })}
                <td className="px-3 py-1.5 text-right font-semibold text-slate-900">{proyeccionRetroAnual ? money(proyeccionRetroAnual) : DASH}</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left font-medium text-slate-600">% Alcance vs. proyección</td>
                {meses.map((mes) => {
                  const porcentaje = alcanceVsRetro(mes);
                  return (
                    <td key={mes} className={`px-2 py-1.5 text-right ${toneAlcance(porcentaje)}`}>
                      {porcentaje === null ? DASH : pct(porcentaje)}
                    </td>
                  );
                })}
                <td className={`px-3 py-1.5 text-right ${toneAlcance(porcentajeRetroAnual)}`}>
                  {porcentajeRetroAnual === null ? DASH : pct(porcentajeRetroAnual)}
                </td>
              </tr>
            </>
          )}
          


        </tbody>
      </table>
      </div>
      {esAnioActual && (
        <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-900">
          <span className="font-semibold">¿Cómo se calcula la proyección?</span>{' '}
          En cada mes es OT estimadas × ticket estimado. En los meses cerrados muestra lo que se proyectó al
          empezar ese mes (promedio de OT de los 3 meses anteriores × ticket acumulado hasta el mes previo), para
          compararlo con el Alcance real. En el mes actual y los futuros usa el promedio de OT × ticket promedio de los
          3 últimos meses cerrados. La Proyección + 5% suma 5% a cada mes cerrado; en los meses proyectados se acumula (el mes actual +5%, el siguiente +5% sobre ese, etc.).
          <br />
          <span className="font-semibold">Proyección meses pasados:</span>{' '}
          lo que se habría proyectado al empezar cada mes ya cerrado (promedio de OT de los 3 meses
          anteriores × ticket acumulado hasta el mes previo). El % compara lo facturado contra esa proyección.
        </div>
      )}
    </div>
  );
}

// Barras de Alcance (año anterior en gris, año actual en azul) + una línea
// punteada de Meta como referencia. Una sola escala: mismo mes en el eje X,
// mismo eje Y (soles) para ambas series, para no caer en doble eje.
function buildChartOption({ anios, metasPorAnio, valor }) {
  const ultimoAnio = anios[anios.length - 1];
  const anioPrevio = anios[anios.length - 2];
  const meses = MONTH_NAMES.map((_, index) => index + 1);
  const metaUltimoAnio = metasPorAnio[ultimoAnio];

  const series = [];
  if (anioPrevio) {
    series.push({
      name: `Alcance ${anioPrevio}`,
      type: 'bar',
      barMaxWidth: 16,
      itemStyle: { color: '#cbd5e1', borderRadius: [3, 3, 0, 0] },
      data: meses.map((mes) => valor(anioPrevio, mes)),
    });
  }
  series.push({
    name: `Alcance ${ultimoAnio}`,
    type: 'bar',
    barMaxWidth: 16,
    itemStyle: { color: '#2563eb', borderRadius: [3, 3, 0, 0] },
    data: meses.map((mes) => (mes > mesActual && ultimoAnio === anioActual ? null : valor(ultimoAnio, mes))),
  });
  series.push({
    name: `Meta ${ultimoAnio}`,
    type: 'line',
    lineStyle: { type: 'dashed', width: 2, color: '#dc2626' },
    itemStyle: { color: '#dc2626' },
    symbol: 'none',
    data: meses.map((mes) => metaDelMes(metaUltimoAnio, mes)),
  });

  return {
    tooltip: { trigger: 'axis', valueFormatter: (value) => (value === null ? '—' : money(value)) },
    legend: { top: 0, right: 0, textStyle: { fontSize: 11 } },
    grid: { left: 55, right: 15, top: 35, bottom: 25 },
    xAxis: { type: 'category', data: MONTH_NAMES, axisLine: { lineStyle: { color: '#e2e8f0' } } },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { formatter: (value) => `${Math.round(value / 1000)}k` },
    },
    series,
  };
}
