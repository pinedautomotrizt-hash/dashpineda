import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, Building2, Car, Clock, Droplets, Gauge, Hammer, PaintBucket, ShieldAlert, Sparkles, TimerReset, Wrench, X } from 'lucide-react';
import DashboardFilterBar from '../../components/dashboard/DashboardFilterBar';
import { Card, Panel, LoadingOverlay } from '../../components/dashboard/DashboardPrimitives';
import Vehicle3DViewer from '../../components/Vehicle3DViewer';
import { auto3dDeReferencia } from '../../config/vehicleModels3d';
import { number, shortDate } from '../../utils/formatters';
import { APP_PATHS } from '../../config/appConfig';
import { MONTH_NAMES } from '../../config/appConfig';
import { friendlyGrupo, friendlyEstado, friendlyTipoOt, estadoBadgeClass, RANGO_DIAS_LABELS } from './empresasLabels';
import SatisfaccionPanel from '../kpi-general/componentes/SatisfaccionPanel';
import useSatisfaccionEmpresa from '../../hooks/useSatisfaccionEmpresa';
import EmpresaMttfPanel from './EmpresaMttfPanel';
import FlotaVehiculosPanel from './FlotaVehiculosPanel';

// Icono + tono de card por tipo de OT, por palabra clave (no por igualdad
// exacta, para no tener que mantener un mapa 1 a 1 con cada texto nuevo que
// pueda aparecer). El orden importa: la primera palabra clave que matchee gana.
const TIPO_OT_ICONOS = [
  { match: /MANTENIMIENTO/, icon: Wrench, tone: 'blue' },
  { match: /CORRECTIVO/, icon: Hammer, tone: 'amber' },
  { match: /RECLAMO|REPROCESO/, icon: ShieldAlert, tone: 'rose' },
  { match: /LAVADO/, icon: Droplets, tone: 'green' },
  { match: /PINTURA|CARROCERIA/, icon: PaintBucket, tone: 'violet' },
];
function iconoPorTipoOt(tipoOt) {
  const clave = (tipoOt || '').toUpperCase();
  const encontrado = TIPO_OT_ICONOS.find((item) => item.match.test(clave));
  return encontrado || { icon: Sparkles, tone: 'violet' };
}

const OTROS_SERVICIO = 'Otros';
const TOP_SERVICIOS = 9;
const TOP_TIPO_OT = 5;
const TIPO_OT_COLORS = ['#155eef', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#64748b'];

// Ocultas temporalmente a pedido del usuario (se van a reutilizar mas
// adelante, por eso quedan como flag y no se borra el codigo que las arma).
const MOSTRAR_CARD_REPROCESOS = false;
const MOSTRAR_CARDS_TIEMPO_EXTREMO = false;

// Tooltip compartido para los comparativos mensuales. La variación se calcula
// contra el mismo mes del año anterior, no contra el mes previo.
function tooltipVariacionMensual({ anterior, actual, etiqueta, anioAnterior, anioActual }) {
  const valorAnterior = Number(anterior) || 0;
  const valorActual = Number(actual) || 0;

  if (valorAnterior === 0) {
    if (valorActual === 0) return 'Sin movimientos en ambos años';
    return `Nuevo registro en ${anioActual} (sin base en ${anioAnterior})`;
  }

  const variacion = ((valorActual - valorAnterior) / valorAnterior) * 100;
  if (variacion === 0) return 'Sin variación frente al año anterior';

  const subio = variacion > 0;
  return `${subio ? '▲' : '▼'} ${Math.abs(variacion).toFixed(1)}%: ${etiqueta} ${subio ? 'subieron' : 'bajaron'} frente a ${anioAnterior}`;
}

// Mismo patron de modal que ya usa DashboardPage.jsx (fondo oscuro + tarjeta
// blanca centrada) para no introducir un segundo estilo de modal en el proyecto.
// Solo el "cascaron" (fondo, tarjeta, encabezado, boton cerrar) es compartido;
// cada uso decide que tabla mostrar adentro via children.
function DetalleModal({ titulo, subtitulo, onClose, children, ancho = 'max-w-2xl' }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${ancho} rounded-xl bg-white p-6 shadow-2xl`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-slate-950">{titulo}</h3>
            <p className="text-sm text-slate-500">{subtitulo}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const DIAS_LUNES_A_SABADO = ['L', 'M', 'X', 'J', 'V', 'S'];

// Celdas [semana, dia de la semana (0 = lunes), vehiculos, dia del mes] del mes,
// sin domingos. Los dias sin dato quedan sin celda, igual que en el calendario.
function celdasLunesASabado(month, porDia) {
  const [anio, mes] = month.split('-').map(Number);
  const diasDelMes = new Date(anio, mes, 0).getDate();
  const desfase = (new Date(anio, mes - 1, 1).getDay() + 6) % 7;
  const placasPorDia = new Map(porDia.map((row) => [Number(row.dia), row.placas]));
  const celdas = [];
  for (let dia = 1; dia <= diasDelMes; dia += 1) {
    const posicion = dia - 1 + desfase;
    const diaSemana = posicion % 7;
    if (diaSemana !== 6 && placasPorDia.has(dia)) {
      celdas.push([Math.floor(posicion / 7), diaSemana, placasPorDia.get(dia), dia]);
    }
  }
  return { celdas, semanas: Math.ceil((diasDelMes + desfase) / 7) };
}

function OtTiempoTable({ filas }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-slate-100 text-xs text-slate-500">
          <th className="py-2 pr-3 font-semibold">Placa</th>
          <th className="px-3 py-2 font-semibold">Entrada</th>
          <th className="px-3 py-2 font-semibold">Salida</th>
          <th className="px-3 py-2 font-semibold">Estado</th>
          <th className="py-2 pl-3 text-right font-semibold">Días</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((row) => (
          <tr key={row.nro_orden} className="border-b border-slate-100">
            <td className="py-2 pr-3 text-slate-700">{row.placa || 'Sin placa'}</td>
            <td className="px-3 py-2 text-slate-600">{shortDate(row.fecha_apertura) || '—'}</td>
            <td className="px-3 py-2 text-slate-600">{shortDate(row.fecha_cierre) || 'En taller'}</td>
            <td className="px-3 py-2">
              <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${estadoBadgeClass(row.estado)}`}>
                {friendlyEstado(row.estado)}
              </span>
            </td>
            <td className="py-2 pl-3 text-right font-semibold text-slate-950">
              {row.dias === null ? 'En taller' : `${row.dias} d`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OtReprocesoTable({ filas }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-slate-100 text-xs text-slate-500">
          <th className="py-2 pr-3 font-semibold">Placa</th>
          <th className="px-3 py-2 font-semibold">Entrada</th>
          <th className="px-3 py-2 font-semibold">Tipo</th>
          <th className="py-2 pl-3 font-semibold">Estado</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((row) => (
          <tr key={row.nro_orden} className="border-b border-slate-100">
            <td className="py-2 pr-3 text-slate-700">{row.placa || 'Sin placa'}</td>
            <td className="px-3 py-2 text-slate-600">{shortDate(row.fecha_apertura) || '—'}</td>
            <td className="px-3 py-2">
              <span className="inline-block rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                {row.tipo_ot || 'Sin clasificar'}
              </span>
            </td>
            <td className="py-2 pl-3">
              <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${estadoBadgeClass(row.estado)}`}>
                {friendlyEstado(row.estado)}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Detalle de los reprocesos de un mes del grafico "Evolución mensual": que
// vehiculo volvio, que se le hizo en el reproceso y cual fue la OT anterior
// (el trabajo que probablemente se esta reprocesando), con quien la atendio.
function ReprocesosMesTable({ filas }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="sticky top-0 bg-white">
        <tr className="border-b border-slate-200 text-xs text-slate-500">
          <th className="py-2 pr-3 font-semibold">Vehículo</th>
          <th className="px-3 py-2 font-semibold">Reproceso</th>
          <th className="px-3 py-2 font-semibold">Trabajo del reproceso</th>
          <th className="px-3 py-2 font-semibold">OT anterior</th>
          <th className="py-2 pl-3 font-semibold">Estado</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((row) => {
          const anterior = row.ot_anterior;
          return (
            <tr key={row.nro_orden} className="border-b border-slate-100 align-top">
              <td className="py-2.5 pr-3">
                <p className="font-semibold text-slate-900">{row.placa || 'Sin placa'}</p>
                <p className="text-xs text-slate-500">{[row.marca, row.modelo].filter(Boolean).join(' ') || '—'}</p>
                {row.kilometraje && <p className="text-xs text-slate-400">{number.format(Number(row.kilometraje) || 0)} km</p>}
              </td>
              <td className="px-3 py-2.5">
                <p className="font-medium text-slate-800">OT {row.nro_orden}</p>
                <p className="text-xs text-slate-500">
                  {shortDate(row.fecha_apertura) || '—'} → {shortDate(row.fecha_cierre) || 'En taller'}
                </p>
                <p className="text-xs text-slate-500" title="Asesor / técnico">
                  {[row.asesor, row.tecnico].filter(Boolean).join(' · ') || '—'}
                </p>
              </td>
              <td className="max-w-[16rem] px-3 py-2.5 text-xs text-slate-700">{row.trabajos || 'Sin detalle de mano de obra'}</td>
              <td className="px-3 py-2.5">
                {anterior ? (
                  <>
                    <p className="font-medium text-slate-800">OT {anterior.nro_orden}</p>
                    <p className="text-xs text-slate-500">
                      {friendlyTipoOt(anterior.tipo_ot)} · {shortDate(anterior.fecha_apertura)}
                    </p>
                    <p className="text-xs font-semibold text-rose-600">
                      Volvió a los {anterior.dias} día{anterior.dias === 1 ? '' : 's'}
                    </p>
                    {anterior.tecnico && <p className="text-xs text-slate-500" title="Técnico de la OT anterior">{anterior.tecnico}</p>}
                  </>
                ) : (
                  <span className="text-xs text-slate-400">Sin OT previa registrada</span>
                )}
              </td>
              <td className="py-2.5 pl-3">
                <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${estadoBadgeClass(row.estado)}`}>
                  {friendlyEstado(row.estado)}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function EmpresaDetalle({ nombreEmpresa, data, filters, error }) {
  const satisfaccion = useSatisfaccionEmpresa(nombreEmpresa, filters.month, filters.local);
  const resumen = data?.resumen || { unidades_ot: 0, unidades_vehiculos: 0, reprocesos: 0, grupo_cliente: null };
  const evolucionMensual = data?.evolucionMensual || [];
  const evolucionMensualPlacas = data?.evolucionMensualPlacas || [];
  // Merge campo por campo (no solo el objeto completo) para que la pagina no
  // truene si el backend todavia responde con la forma vieja de tiempoTaller
  // (por ejemplo, mientras termina de desplegar un cambio reciente).
  const tiempoTaller = {
    promedioDias: null,
    minDias: null,
    maxDias: null,
    otConCierre: 0,
    otParaPromedio: 0,
    distribucion: [],
    porTipoOt: [],
    detalle: [],
    masRapidas: [],
    masLentas: [],
    ...(data?.tiempoTaller || {}),
  };
  const porEstado = data?.porEstado || [];
  const porServicio = data?.porServicio || [];
  const porTipoOt = data?.porTipoOt || [];
  const porVehiculo = data?.porVehiculo || [];
  const porSede = data?.porSede || [];
  const reprocesosDetalle = data?.reprocesosDetalle || [];
  const reprocesosAnio = data?.reprocesosAnio || [];
  const manoObraTop = data?.manoObraTop || [];
  const repuestosCorrectivos = data?.repuestosCorrectivos || [];
  const porDia = data?.porDia || [];

  const categoria = resumen.grupo_cliente ? friendlyGrupo(resumen.grupo_cliente) : null;




  
  // 'rapida' | 'lenta' | null: controla el modal de detalle de tiempo en taller.
  const [modalTiempo, setModalTiempo] = useState(null);
  const [modalReprocesos, setModalReprocesos] = useState(false);
  // Mes (1-12) cuyo detalle de reprocesos se muestra en modal, o null.
  const [mesReprocesos, setMesReprocesos] = useState(null);
  const reprocesosDelMes = useMemo(
    () => reprocesosAnio.filter((row) => row.mes === mesReprocesos),
    [reprocesosAnio, mesReprocesos],
  );
  const abrirReprocesosMes = (mes) => {
    if (reprocesosAnio.some((row) => row.mes === mes)) setMesReprocesos(mes);
  };
  const masRapidas = tiempoTaller.masRapidas || [];
  const masLentas = tiempoTaller.masLentas || [];
  const tiposTiempoVisibles = tiempoTaller.porTipoOt.filter((row) => (
    [
      'MANTENIMIENTO PERIODICO',
      'CORRECTIVO Y REPARACIONES GENERALES',
    ].includes(String(row.tipoOt || '').toUpperCase().trim())
  ));

  const porServicioAgrupado = useMemo(() => {
    if (porServicio.length <= TOP_SERVICIOS) return porServicio;
    const top = porServicio.slice(0, TOP_SERVICIOS);
    const restoUnidades = porServicio.slice(TOP_SERVICIOS).reduce((sum, row) => sum + Number(row.unidades || 0), 0);
    return [...top, { grupo_servicio: OTROS_SERVICIO, unidades: restoUnidades }];
  }, [porServicio]);

  const porTipoOtAgrupado = useMemo(() => {
    if (porTipoOt.length <= TOP_TIPO_OT) return porTipoOt;
    const top = porTipoOt.slice(0, TOP_TIPO_OT);
    const restoUnidades = porTipoOt.slice(TOP_TIPO_OT).reduce((sum, row) => sum + Number(row.unidades || 0), 0);
    return [...top, { tipo_ot: OTROS_SERVICIO, unidades: restoUnidades }];
  }, [porTipoOt]);

  const anioActual = data?.anioActual || new Date().getFullYear();
  const anioAnterior = data?.anioAnterior || anioActual - 1;
  // El filtro entrega el mes como YYYY-MM. Se usan sus días reales para el
  // promedio diario, incluyendo febrero y los años bisiestos.
  const [anioFiltro, mesFiltro] = (filters.month || '').split('-').map(Number);
  const diasDelMesFiltrado = anioFiltro && mesFiltro
    ? new Date(anioFiltro, mesFiltro, 0).getDate()
    : 0;
  const promedioDiarioUnidadesUnicas = diasDelMesFiltrado
    ? Number(resumen.unidades_vehiculos || 0) / diasDelMesFiltrado
    : 0;
  // Solo tiene sentido comparar si algun mes del año anterior trae data; si el
  // cliente es nuevo o no se cargo historico, se cae de vuelta al grafico
  // simple (barras + reprocesos) para no mostrar una serie de puros ceros.
  const hayAnioAnterior = evolucionMensual.some((row) => row.unidadesAnioAnterior > 0);

  const evolucionOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params) => {
        const mes = params[0]?.axisValue;
        const indice = params[0]?.dataIndex;
        const row = evolucionMensual[indice] || {};
        const anterior = Number(row.unidadesAnioAnterior) || 0;
        const actual = Number(row.unidades) || 0;
        const reprocesos = Number(row.reprocesos) || 0;
        const variacion = tooltipVariacionMensual({
          anterior,
          actual,
          etiqueta: 'las unidades',
          anioAnterior,
          anioActual,
        });

        return [
          `<strong>${mes}</strong>`,
          `${anioAnterior}: ${number.format(anterior)} unidades`,
          `${anioActual}: ${number.format(actual)} unidades`,
          `Reprocesos: ${number.format(reprocesos)}`,
          `<span style="color:${actual >= anterior ? '#15803d' : '#dc2626'}">Variación: ${variacion}</span>`,
        ].join('<br/>');
      },
    },
    legend: { top: 0 },
    grid: { left: 45, right: 45, top: 40, bottom: 25 },
    xAxis: { type: 'category', data: MONTH_NAMES },
    yAxis: [
      { type: 'value', name: 'Unidades' },
      { type: 'value', name: 'Reprocesos', splitLine: { show: false }, minInterval: 1 },
    ],
    series: [
      ...(hayAnioAnterior ? [{
        name: `Unidades ${anioAnterior}`,
        type: 'bar',
        data: evolucionMensual.map((row) => row.unidadesAnioAnterior),
        itemStyle: { color: '#cbd5e1', borderRadius: [4, 4, 0, 0] },
      }] : []),
      {
        name: `Unidades ${anioActual}`,
        type: 'bar',
        data: evolucionMensual.map((row) => row.unidades),
        itemStyle: { color: '#155eef', borderRadius: [4, 4, 0, 0] },
      },
      {
        name: 'Reprocesos',
        type: 'line',
        yAxisIndex: 1,
        symbol: 'circle',
        symbolSize: 7,
        data: evolucionMensual.map((row) => row.reprocesos),
        itemStyle: { color: '#e11d48' },
      },
    ],
  };

  // Mismo comparativo año actual vs. año anterior, pero contando vehiculos
  // distintos (placas) en vez de OT: si el mismo carro volvio 2 veces en el
  // mes, aca suma 1, no 2 (a diferencia de "Evolución mensual" de arriba).
  const hayAnioAnteriorPlacas = evolucionMensualPlacas.some((row) => row.placasAnioAnterior > 0);
  const evolucionPlacasOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params) => {
        const mes = params[0]?.axisValue;
        const indice = params[0]?.dataIndex;
        const row = evolucionMensualPlacas[indice] || {};
        const anterior = Number(row.placasAnioAnterior) || 0;
        const actual = Number(row.placas) || 0;
        const variacion = tooltipVariacionMensual({
          anterior,
          actual,
          etiqueta: 'los vehículos únicos',
          anioAnterior,
          anioActual,
        });

        return [
          `<strong>${mes}</strong>`,
          `${anioAnterior}: ${number.format(anterior)} vehículos únicos`,
          `${anioActual}: ${number.format(actual)} vehículos únicos`,
          `<span style="color:${actual >= anterior ? '#15803d' : '#dc2626'}">Variación: ${variacion}</span>`,
        ].join('<br/>');
      },
    },
    legend: { top: 0 },
    grid: { left: 45, right: 45, top: 40, bottom: 25 },
    xAxis: { type: 'category', data: MONTH_NAMES },
    yAxis: { type: 'value', name: 'Vehículos' },
    series: [
      ...(hayAnioAnteriorPlacas ? [{
        name: `Vehículos ${anioAnterior}`,
        type: 'bar',
        data: evolucionMensualPlacas.map((row) => row.placasAnioAnterior),
        itemStyle: { color: '#cbd5e1', borderRadius: [4, 4, 0, 0] },
      }] : []),
      {
        name: `Vehículos ${anioActual}`,
        type: 'bar',
        data: evolucionMensualPlacas.map((row) => row.placas),
        itemStyle: { color: '#7c3aed', borderRadius: [4, 4, 0, 0] },
      },
    ],
  };

  // Vehiculos distintos por dia, dentro del mes/sede ya filtrados — drill-down
  // diario de "Evolución mensual · Vehículos únicos" de arriba. Calendario de
  // calor en vez de otra barra mas (ya hay varios graficos de barras en esta
  // pagina): de un vistazo se ven los dias fuertes/flojos del mes, formato
  // mas cómodo para una presentación ejecutiva.
  const totalPorDia = porDia.reduce((sum, row) => sum + row.placas, 0);
  // Los domingos no se atiende: la grilla va de lunes a sabado (no se usa el
  // calendario de ECharts porque no permite ocultar un dia de la semana).
  const celdasPorDia = celdasLunesASabado(filters.month, porDia);
  const porDiaOption = {
    tooltip: {
      formatter: (params) => {
        const [, , valor, dia] = params.value;
        return `<strong>${String(dia).padStart(2, '0')}/${filters.month.slice(5)}</strong><br/>${number.format(valor)} vehículo${valor === 1 ? '' : 's'}`;
      },
    },
    // Texto del total del mes, al lado de la leyenda de colores.
    graphic: [{
      type: 'text',
      right: 20,
      top: 12,
      style: {
        // Cada placa cuenta una sola vez (el dia de su primer ingreso del
        // mes), asi este total cuadra exacto con "Vehiculos unicos" de
        // arriba — mismo numero, solo que aqui repartido dia a dia.
        text: `Total del mes: ${number.format(totalPorDia)} vehículos`,
        fill: '#334155',
        fontSize: 12,
        fontWeight: 600,
      },
    }],
    visualMap: {
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      top: 0,
      // En modo por categorías, los indicadores deben ser pequeños. La
      // altura anterior era para una escala continua y generaba barras altas.
      itemWidth: 14,
      itemHeight: 14,
      itemGap: 18,
      pieces: [
        { value: 0, label: 'Sin unidades', color: '#dc2626' },
        { gt: 0, label: 'Con unidades', color: '#22c55e' },
      ],
      textStyle: { color: '#64748b', fontSize: 11 },
      dimension: 2,
    },
    grid: { top: 55, left: 30, right: 20, bottom: 4 },
    xAxis: {
      type: 'category',
      data: Array.from({ length: celdasPorDia.semanas }, (_, i) => i),
      show: false,
    },
    yAxis: {
      type: 'category',
      data: DIAS_LUNES_A_SABADO,
      inverse: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#94a3b8', fontSize: 11 },
    },
    series: [{
      type: 'heatmap',
      data: celdasPorDia.celdas,
      itemStyle: { borderWidth: 3, borderColor: '#fff' },
      label: {
        show: true,
        formatter: (params) => String(params.value[3]).padStart(2, '0'),
        color: '#0f172a',
        // Halo blanco alrededor del texto en vez de calcular claro/oscuro
        // segun el color de fondo: se lee igual de bien en verde, rojo,
        // naranja o gris sin tener que adivinar el contraste celda por celda.
        textBorderColor: '#ffffff',
        textBorderWidth: 3,
        fontSize: 11,
        fontWeight: 600,
      },
    }],
  };

  const estadoOption = {
    tooltip: { trigger: 'item', valueFormatter: (value) => number.format(value) },
    legend: { bottom: 0 },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      label: { formatter: '{b}\n{d}%' },
      data: porEstado.map((row) => ({ name: friendlyEstado(row.estado), value: Number(row.unidades || 0) })),
    }],
  };

  const distribucionOption = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (value) => number.format(value) },
    grid: { left: 45, right: 20, top: 15, bottom: 25 },
    xAxis: { type: 'category', data: tiempoTaller.distribucion.map((row) => RANGO_DIAS_LABELS[row.rango] || row.rango) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [{
      type: 'bar',
      barMaxWidth: 44,
      itemStyle: { color: '#f59e0b', borderRadius: [5, 5, 0, 0] },
      data: tiempoTaller.distribucion.map((row) => row.cantidad),
    }],
  };

  // Barras polares (radiales) en vez de barras horizontales: ya hay varias
  // barras Cartesianas en esta pagina, esto se ve como un tipo de grafico
  // distinto aunque tecnicamente siga siendo "bar" por dentro.
  const servicioOption = {
    tooltip: {
      trigger: 'item',
      formatter: (params) => `<strong>${params.name}</strong><br/>${number.format(params.value)} OT`,
    },
    grid: { left: 150, right: 20, top: 10, bottom: 10 },
    xAxis: { type: 'value', axisLabel: { color: '#64748b' }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: porServicioAgrupado.map((row) => row.grupo_servicio),
      axisLabel: { fontSize: 11, color: '#475569', width: 140, overflow: 'truncate' },
    },
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color: '#7c3aed', borderRadius: [0, 4, 4, 0] },
      data: porServicioAgrupado.map((row) => Number(row.unidades || 0)),
    }],
  };

  // Correctivo vs Mantenimiento Periodico: grafico "rosa" (variante de dona
  // donde el radio tambien varia), para no repetir el mismo tipo de dona que
  // ya usa "Estado actual".
  const tipoOtOption = {
    tooltip: {
      trigger: 'item',
      formatter: ({ name, value, percent }) => `${name}<br/>${number.format(value)} OT (${percent}%)`,
    },
    legend: { bottom: 0, type: 'scroll' },
    series: [{
      type: 'pie',
      radius: ['20%', '75%'],
      center: ['50%', '46%'],
      roseType: 'radius',
      itemStyle: { borderRadius: 6 },
      label: { formatter: '{b}\n{d}%' },
      data: porTipoOtAgrupado.map((row, index) => ({
        name: row.tipo_ot,
        value: Number(row.unidades || 0),
        itemStyle: { color: TIPO_OT_COLORS[index % TIPO_OT_COLORS.length] },
      })),
    }],
  };

  // porVehiculo ya viene ordenado desc por vehiculos desde el backend, asi que
  // el primero es "el modelo que mas viene" de esta empresa. El visor muestra
  // ese modelo si lo tenemos en 3D; si no, uno de su marca; si tampoco, la
  // camioneta generica.
  const modeloTop = porVehiculo[0] || null;
  const auto3dTop = auto3dDeReferencia(modeloTop?.marca, modeloTop?.modelo);
  const serviciosModeloTop = data?.serviciosModeloTop || [];
  const serviciosModeloTopAgrupado = useMemo(() => {
    const TOP = 6;
    if (serviciosModeloTop.length <= TOP) return serviciosModeloTop;
    const top = serviciosModeloTop.slice(0, TOP);
    const restoUnidades = serviciosModeloTop.slice(TOP).reduce((sum, row) => sum + Number(row.unidades || 0), 0);
    return [...top, { grupo_servicio: OTROS_SERVICIO, unidades: restoUnidades }];
  }, [serviciosModeloTop]);
  const serviciosModeloTopOption = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (value) => number.format(value) },
    grid: { left: 130, right: 20, top: 10, bottom: 20 },
    xAxis: { type: 'value', axisLabel: { formatter: (value) => number.format(value) } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: serviciosModeloTopAgrupado.map((row) => row.grupo_servicio),
      axisLabel: { width: 110, overflow: 'truncate' },
    },
    series: [{
      type: 'bar',
      barMaxWidth: 16,
      itemStyle: { color: '#0891b2', borderRadius: [0, 4, 4, 0] },
      data: serviciosModeloTopAgrupado.map((row) => Number(row.unidades || 0)),
    }],
  };
  // Treemap en vez de barras: ya hay varios graficos de barras en esta pagina,
  // y un treemap muestra bien muchas categorias de valores chicos (1-3
  // vehiculos) sin que se vea una lista larga de barras casi iguales.
  const manoObraOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (items) => {
        const item = items[0];
        const row = manoObraTop[item.dataIndex];
        if (!row) return '';
        return `<strong>${row.servicio}</strong><br/>Cantidad: ${number.format(row.cantidad)}<br/>En ${number.format(row.veces)} línea(s) de OT`;
      },
    },
    grid: { left: 190, right: 25, top: 15, bottom: 25 },
    xAxis: { type: 'value', axisLabel: { formatter: (value) => number.format(value) } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: manoObraTop.map((row) => row.servicio),
      axisLabel: { width: 170, overflow: 'truncate' },
    },
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color: '#059669', borderRadius: [0, 5, 5, 0] },
      data: manoObraTop.map((row) => Number(row.cantidad || 0)),
    }],
  };

  // Mismo grafico que repuestosOption, pero solo con lineas de OT tipo
  // Correctivo: al ser menos comunes, verlas aparte evita que el volumen de
  // aceite/filtros de mantenimiento rutinario tape lo que realmente se les
  // rompe a estos clientes.
  const repuestosCorrectivosOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (items) => {
        const item = items[0];
        const row = repuestosCorrectivos[item.dataIndex];
        if (!row) return '';
        return `<strong>${row.repuesto}</strong><br/>Cantidad: ${number.format(row.cantidad)}<br/>En ${number.format(row.veces)} línea(s) de OT`;
      },
    },
    grid: { left: 190, right: 25, top: 15, bottom: 25 },
    xAxis: { type: 'value', axisLabel: { formatter: (value) => number.format(value) } },
    yAxis: {
      type: 'category',
      inverse: true,
      data: repuestosCorrectivos.map((row) => row.repuesto),
      axisLabel: { width: 170, overflow: 'truncate' },
    },
    series: [{
      type: 'bar',
      barMaxWidth: 18,
      itemStyle: { color: '#d97706', borderRadius: [0, 5, 5, 0] },
      data: repuestosCorrectivos.map((row) => Number(row.cantidad || 0)),
    }],
  };

  return (
    <div
      className={`mx-auto max-w-[1440px] px-4 pb-5 pt-[4.5rem] transition-all duration-200 sm:px-6 lg:px-8 lg:pt-5 ${filters.sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}
    >
      <Link
        to={APP_PATHS.empresas}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-red-700"
      >
        <ArrowLeft size={16} />
        Volver a Empresas
      </Link>
      <header className="mb-5 overflow-hidden rounded-xl bg-gradient-to-r from-red-950 via-red-800 to-red-600 p-5 text-white shadow-lg lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div className="mb-4 min-w-0 lg:mb-0">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-100">
            {categoria || 'Cliente'}
          </p>
          {/* Titulo generico a pedido del usuario: el nombre real de la empresa
              se muestra abajo, no como titulo grande. Para Rentaequipos, a pedido
              especifico del usuario, se oculta tambien el nombre de abajo. */}
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white">
            Dashboard General
          </h1>
          {nombreEmpresa?.trim().toUpperCase() !== 'RENTAEQUIPOS LEASING PERU S.A.' && (
            <p className="mt-2 truncate text-sm text-red-50" title={nombreEmpresa}>
              {nombreEmpresa}
            </p>
          )}
        </div>
        <div className="rounded-lg bg-white p-2 text-slate-900 shadow-sm">
          <DashboardFilterBar {...filters} showMeta={false} />
        </div>
      </header>
      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      <div className="relative space-y-4">
        <LoadingOverlay show={filters.loading} />

        {!filters.loading && !resumen.unidades_ot && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
            Esta empresa no tuvo unidades atendidas en el mes y sede filtrados.
          </div>
        )}



        {/* 1. Resumen */}
        <section className={`grid gap-3 sm:grid-cols-2 ${MOSTRAR_CARD_REPROCESOS ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          <Card
            label="OT Atendidas"
            value={number.format(resumen.unidades_ot)}
            hint="Órdenes de trabajo únicas en el periodo"
            icon={Building2}
            tone="blue"
          />
          <Card
            label="Unidades únicas"
            value={number.format(resumen.unidades_vehiculos)}
            hint="Placas únicas atendidas en el periodo"
            icon={Car}
            tone="violet"
          />
          <Card
            label="Promedio diario"
            value={promedioDiarioUnidadesUnicas.toFixed(1)}
            hint={`Unidades únicas por día de ${diasDelMesFiltrado || 0} días`}
            icon={Gauge}
            tone="green"
          />
          {MOSTRAR_CARD_REPROCESOS && (
            <button
              type="button"
              onClick={() => reprocesosDetalle.length && setModalReprocesos(true)}
              disabled={!reprocesosDetalle.length}
              className="rounded-lg text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
            >
              <Card
                label="Reprocesos / garantías"
                value={number.format(resumen.reprocesos)}
                hint={reprocesosDetalle.length ? 'Toca para ver el detalle' : 'OT con reproceso o reclamo de garantía'}
                icon={ShieldAlert}
                tone="rose"
              />
            </button>
          )}
        </section>

        {/* 1b. Satisfaccion de sus clientes (encuestas CSI / NPS) */}
        <SatisfaccionPanel
          titulo="Satisfacción · CSI y NPS de la empresa"
          data={satisfaccion.data}
          error={satisfaccion.error}
        />

        {/* 2. Evolución mensual */}
        <Panel
          title="Evolución mensual"
          right={(
            <span className="text-xs text-slate-500">
              {hayAnioAnterior
                ? `Unidades atendidas ${anioActual} vs. ${anioAnterior}, y reprocesos`
                : `Unidades atendidas y reprocesos, ${anioActual}`}
            </span>
          )}
        >
          <div className="h-[300px] sm:h-[340px]">
            <ReactECharts
              option={evolucionOption}
              style={{ height: '100%', cursor: 'pointer' }}
              notMerge
              lazyUpdate
              onEvents={{ click: (params) => abrirReprocesosMes((params.dataIndex ?? -1) + 1) }}
            />
          </div>
          {evolucionMensual.some((row) => row.reprocesos > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="flex items-center gap-1 text-xs font-semibold text-rose-600">
                <ShieldAlert size={14} />
                Ver reprocesos:
              </span>
              {evolucionMensual.filter((row) => row.reprocesos > 0).map((row) => (
                <button
                  key={row.mes}
                  type="button"
                  onClick={() => abrirReprocesosMes(row.mes)}
                  disabled={!reprocesosAnio.some((r) => r.mes === row.mes)}
                  className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {MONTH_NAMES[row.mes - 1]} · {number.format(row.reprocesos)}
                </button>
              ))}
              <span className="text-xs text-slate-400">o haz clic en un mes del gráfico</span>
            </div>
          )}
        </Panel>

        {/* 2b. Evolución mensual, pero por vehículos (placas) únicos */}
        <Panel
          title="Evolución mensual · Vehículos únicos"
          right={(
            <span className="text-xs text-slate-500">
              {hayAnioAnteriorPlacas
                ? `Placas distintas ${anioActual} vs. ${anioAnterior}`
                : `Placas distintas atendidas por mes, ${anioActual}`}
            </span>
          )}
        >
          <div className="h-[300px] sm:h-[340px]">
            <ReactECharts option={evolucionPlacasOption} style={{ height: '100%' }} notMerge lazyUpdate />
          </div>
        </Panel>

        {/* 2c. Ingreso de vehículos por día, dentro del mes filtrado */}
        <Panel
          title="Ingreso de vehículos por día"
          right={<span className="text-xs text-slate-500">Cada vehículo, el día de su primer ingreso del mes</span>}
        >
          {porDia.length ? (
            <div className="h-[230px]">
              <ReactECharts option={porDiaOption} style={{ height: '100%' }} notMerge lazyUpdate />
            </div>
          ) : (
            <div className="grid h-32 place-items-center text-sm text-slate-500">Sin datos.</div>
          )}
        </Panel>

        {/* 3. Tiempo en taller */}
        <Panel
          title="Tiempo en taller"
          right={<span className="text-xs text-slate-500">Días entre entrada y salida de cada OT</span>}
        >
          <div className={MOSTRAR_CARDS_TIEMPO_EXTREMO ? 'mb-4 grid gap-3 sm:grid-cols-3' : 'mb-4 grid gap-3'}>
            <Card
              label="Días promedio en taller"
              value={tiempoTaller.promedioDias !== null ? `${tiempoTaller.promedioDias} días` : 'Sin datos'}
              //hint={`Sobre ${number.format(tiempoTaller.otParaPromedio)} OT de máximo 1 día`}
              icon={Clock}
              tone="amber"
            />
            {MOSTRAR_CARDS_TIEMPO_EXTREMO && (
              <>
                <button
                  type="button"
                  onClick={() => masRapidas.length && setModalTiempo('rapida')}
                  disabled={!masRapidas.length}
                  className="rounded-lg text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  <Card
                    label="Más rápida"
                    value={tiempoTaller.minDias !== null ? `${tiempoTaller.minDias} días` : 'Sin datos'}
                    hint={masRapidas.length ? 'Toca para ver cuáles' : 'La OT que menos tardó en el periodo'}
                    icon={Gauge}
                    tone="green"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => masLentas.length && setModalTiempo('lenta')}
                  disabled={!masLentas.length}
                  className="rounded-lg text-left transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  <Card
                    label="Más lenta"
                    value={tiempoTaller.maxDias !== null ? `${tiempoTaller.maxDias} días` : 'Sin datos'}
                    hint={masLentas.length ? 'Toca para ver cuáles' : 'La OT que más tardó en el periodo'}
                    icon={TimerReset}
                    tone="rose"
                  />
                </button>
              </>
            )}
          </div>

          {tiempoTaller.otConCierre > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Distribución: cuántas OT cayeron en cada rango de días
              </p>
              <div className="h-[220px]">
                <ReactECharts option={distribucionOption} style={{ height: '100%' }} notMerge lazyUpdate />
              </div>
            </div>
          )}

          {tiposTiempoVisibles.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Días promedio por tipo de servicio
              </p>
              <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
                {tiposTiempoVisibles.map((row) => {
                  const { icon, tone } = iconoPorTipoOt(row.tipoOt);
                  return (
                    <Card
                      key={row.tipoOt}
                      label={friendlyTipoOt(row.tipoOt)}
                      value={row.promedioDias !== null ? `${row.promedioDias} días` : 'Sin datos'}
                      //hint={`${number.format(row.otConCierre)} OT cerradas`}
                      icon={icon}
                      tone={tone}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </Panel>

        {/* 4 y 5: Estado actual + Composición del trabajo */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Estado actual de sus unidades">
            {porEstado.length ? (
              <div className="h-[280px]">
                <ReactECharts option={estadoOption} style={{ height: '100%' }} notMerge lazyUpdate />
              </div>
            ) : (
              <div className="grid h-52 place-items-center text-sm text-slate-500">Sin datos.</div>
            )}
          </Panel>
          <Panel
            title="Composición del trabajo"
            right={<span className="text-xs text-slate-500">Por grupo de servicio</span>}
          >
            {porServicioAgrupado.length ? (
              <ReactECharts
                option={servicioOption}
                style={{ height: Math.max(260, porServicioAgrupado.length * 30) }}
                notMerge
                lazyUpdate
              />
            ) : (
              <div className="grid h-52 place-items-center text-sm text-slate-500">Sin datos.</div>
            )}
          </Panel>
        </div>

        {/* Correctivo vs Mantenimiento Periódico */}
        <Panel
          title="Correctivo vs. Mantenimiento Periódico"
          right={<span className="text-xs text-slate-500">Por tipo de OT</span>}
        >
          {porTipoOtAgrupado.length ? (
            <div className="h-[320px] sm:h-[360px]">
              <ReactECharts option={tipoOtOption} style={{ height: '100%' }} notMerge lazyUpdate />
            </div>
          ) : (
            <div className="grid h-52 place-items-center text-sm text-slate-500">Sin datos.</div>
          )}
        </Panel>

        {/* 6. Vehículos de la flota + modelo que más viene */}
        <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
          <FlotaVehiculosPanel porVehiculo={porVehiculo} />

          <Panel
            title="Modelo que más viene"
            right={<span className="text-xs font-medium text-cyan-700">{modeloTop ? `${modeloTop.marca} ${modeloTop.modelo}` : 'Sin datos'}</span>}
          >
            {modeloTop ? (
              <>
                <Vehicle3DViewer
                  modelUrl={auto3dTop.url}
                  heightClass="h-56"
                  loadingLabel="Cargando modelo 3D..."
                />
                <p className="mt-1.5 text-right text-[11px] text-slate-400">
                  {auto3dTop.coincidencia === 'modelo' && `Modelo 3D: ${auto3dTop.nombre}`}
                  {auto3dTop.coincidencia === 'marca' && `Modelo 3D de referencia de la marca: ${auto3dTop.nombre}`}
                  {auto3dTop.coincidencia === 'generico' && 'Modelo 3D genérico (marca sin modelo 3D)'}
                  {auto3dTop.autor && ` · ${auto3dTop.autor} (CC-BY)`}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-slate-500">Vehículos</p>
                    <p className="mt-1 text-lg font-bold text-slate-950">{number.format(modeloTop.vehiculos || 0)}</p>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-slate-500">OT atendidas</p>
                    <p className="mt-1 text-lg font-bold text-slate-950">{number.format(modeloTop.unidades || 0)}</p>
                  </div>
                </div>
                {serviciosModeloTopAgrupado.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Servicios que le dieron a este modelo
                    </p>
                    <ReactECharts
                      option={serviciosModeloTopOption}
                      style={{ height: Math.max(160, serviciosModeloTopAgrupado.length * 30) }}
                      notMerge
                      lazyUpdate
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="grid h-56 place-items-center text-sm text-slate-500">Sin datos.</div>
            )}
          </Panel>
        </div>

        {/* Top de mano de obra */}
        <Panel
          title="Mano de obra: top de servicios"
          right={<span className="text-xs text-slate-500">Top 10 por cantidad registrada en el periodo</span>}
        >
          {manoObraTop.length ? (
            <ReactECharts
              option={manoObraOption}
              style={{ height: Math.max(260, manoObraTop.length * 32) }}
              notMerge
              lazyUpdate
            />
          ) : (
            <div className="grid h-52 place-items-center text-sm text-slate-500">
              Sin líneas de mano de obra en este periodo.
            </div>
          )}
        </Panel>

        {/* Repuestos más usados, solo en OT de tipo Correctivo */}
        <Panel
          title="Repuestos más usados en Correctivos"
          right={<span className="text-xs text-slate-500">Top 10, solo OT tipo Correctivo — menos comunes que mantenimiento</span>}
        >
          {repuestosCorrectivos.length ? (
            <ReactECharts
              option={repuestosCorrectivosOption}
              style={{ height: Math.max(260, repuestosCorrectivos.length * 32) }}
              notMerge
              lazyUpdate
            />
          ) : (
            <div className="grid h-52 place-items-center text-sm text-slate-500">
              Sin líneas de repuestos de Correctivos en este periodo.
            </div>
          )}
        </Panel>

        {/* 7. Por sede (condicional) */}
        {porSede.length > 1 && (
          <Panel title="Distribución por sede">
            <div className="grid gap-3 sm:grid-cols-2">
              {porSede.map((row) => (
                <div key={row.local_nombre} className="rounded-md bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{row.local_nombre}</p>
                  <p className="mt-1 text-xl font-bold text-slate-950">{number.format(row.unidades)}</p>
                  <p className="text-xs text-slate-500">unidades atendidas</p>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* MTTF de repuestos con sus vehiculos, en el modelo que mas viene */}
        <EmpresaMttfPanel
          nombreEmpresa={nombreEmpresa}
          local={filters.local}
          vehiculoInicial={auto3dTop.despieceId}
        />
      </div>

      {modalTiempo === 'rapida' && (
        <DetalleModal
          titulo="OT más rápidas"
          subtitulo={`${masRapidas.length} OT empatadas en ${tiempoTaller.minDias} día${tiempoTaller.minDias === 1 ? '' : 's'}`}
          onClose={() => setModalTiempo(null)}
        >
          <OtTiempoTable filas={masRapidas} />
        </DetalleModal>
      )}
      {modalTiempo === 'lenta' && (
        <DetalleModal
          titulo="OT más lentas"
          subtitulo={`${masLentas.length} OT empatadas en ${tiempoTaller.maxDias} día${tiempoTaller.maxDias === 1 ? '' : 's'}`}
          onClose={() => setModalTiempo(null)}
        >
          <OtTiempoTable filas={masLentas} />
        </DetalleModal>
      )}
      {modalReprocesos && (
        <DetalleModal
          titulo="Reprocesos / garantías"
          subtitulo={`${reprocesosDetalle.length} OT con reproceso o reclamo de garantía en el periodo`}
          onClose={() => setModalReprocesos(false)}
        >
          <OtReprocesoTable filas={reprocesosDetalle} />
        </DetalleModal>
      )}
      {mesReprocesos && (
        <DetalleModal
          titulo={`Reprocesos de ${MONTH_NAMES[mesReprocesos - 1]} ${anioActual}`}
          subtitulo={`${reprocesosDelMes.length} OT de reproceso de taller mecánica${filters.local && filters.local !== 'Todos' ? ` · ${filters.local}` : ''}`}
          onClose={() => setMesReprocesos(null)}
          ancho="max-w-5xl"
        >
          <ReprocesosMesTable filas={reprocesosDelMes} />
        </DetalleModal>
      )}
    </div>
  );
}
