import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Panel } from '../../../components/dashboard/DashboardPrimitives';
import { entero, etiquetaMes, soles } from '../formato';
import { COLORES, ejeMeses, ejeValores, eventosSeleccionMes, leyenda, resaltarMes } from '../graficos';
import { Aviso, AyudaClicMes, Nota, Segmentado, TablaSimple } from './comunes';

// Ticket por unidad atendida y por OT, 12 meses. Ticket por unidad = facturado
// del mes / unidades atendidas; ticket por OT = facturado / OT abiertas.

const SERIES = Object.freeze({
  ticketUnidad: { nombre: 'Ticket por unidad atendida', color: COLORES.azul },
  ticketOt: { nombre: 'Ticket por OT', color: COLORES.ambar },
});

const VISTAS = [
  { valor: 'ambos', etiqueta: 'Ambos' },
  { valor: 'ticketUnidad', etiqueta: 'Por unidad' },
  { valor: 'ticketOt', etiqueta: 'Por OT' },
];

function opcionTicket(meses, mesSeleccionado, vista) {
  const claves = vista === 'ambos' ? Object.keys(SERIES) : [vista];
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => (v === null || v === undefined ? '—' : soles(v)) },
    legend: leyenda,
    grid: { left: 64, right: 16, top: 24, bottom: 40 },
    xAxis: ejeMeses(meses),
    yAxis: ejeValores({ axisLabel: { color: COLORES.texto, formatter: (v) => `S/ ${entero(v)}` } }),
    series: claves.map((clave) => ({
      name: SERIES[clave].nombre,
      type: 'bar',
      barMaxWidth: 26,
      itemStyle: { color: SERIES[clave].color, borderRadius: [4, 4, 0, 0] },
      data: resaltarMes(meses, mesSeleccionado, (m) => (m[clave] === null ? null : Math.round(m[clave]))),
      markLine: vista === 'ambos' ? undefined : {
        symbol: 'none',
        lineStyle: { type: 'dashed', color: SERIES[clave].color },
        label: { formatter: ({ value }) => `Promedio ${soles(value)}`, color: COLORES.texto },
        data: [{ type: 'average' }],
      },
    })),
  };
}

export default function TicketPanel({ data, error, mesSeleccionado, onSeleccionarMes }) {
  const [vista, setVista] = useState('ambos');
  const meses = useMemo(() => data?.meses || [], [data]);
  const opcion = useMemo(() => opcionTicket(meses, mesSeleccionado, vista), [meses, mesSeleccionado, vista]);
  const eventos = useMemo(() => eventosSeleccionMes(meses, onSeleccionarMes), [meses, onSeleccionarMes]);
  const recientes = [...meses].reverse().slice(0, 6);

  return (
    <Panel
      title="Ticket promedio · por unidad atendida y por OT"
      right={<div className="flex items-center gap-3"><AyudaClicMes /><Segmentado opciones={VISTAS} valor={vista} onCambiar={setVista} /></div>}
    >
      {error && <Aviso>Ticket: {error}</Aviso>}
      {meses.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <ReactECharts option={opcion} onEvents={eventos} style={{ height: 300, cursor: 'pointer' }} notMerge />
          <div>
            <TablaSimple
              columnas={['Mes', 'Unidades', 'OT', 'Ticket unidad', 'Ticket OT']}
              filas={recientes.map((m) => [etiquetaMes(m.mes), entero(m.unidades), entero(m.ots), soles(m.ticketUnidad), soles(m.ticketOt)])}
            />
            <Nota>
              Ticket por unidad = facturado del mes ÷ unidades atendidas (placas distintas con OT abierta).
              Ticket por OT = facturado ÷ OT abiertas. Sin IGV. El mes en curso va parcial.
            </Nota>
          </div>
        </div>
      )}
    </Panel>
  );
}
