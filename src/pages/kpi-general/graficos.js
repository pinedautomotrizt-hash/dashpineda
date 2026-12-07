import { etiquetaMes } from './formato';

// Piezas comunes de los graficos ECharts de la vista KPI.

export const COLORES = Object.freeze({
  marca: '#b91c1c',
  azul: '#2563eb',
  ambar: '#f59e0b',
  verde: '#059669',
  violeta: '#7c3aed',
  rosa: '#e11d48',
  gris: '#cbd5e1',
  texto: '#475569',
  rejilla: '#eef2f7',
});

export const ejeCategorias = (datos) => ({
  type: 'category',
  data: datos,
  axisLabel: { color: COLORES.texto },
  axisTick: { show: false },
  axisLine: { lineStyle: { color: COLORES.gris } },
});

export const ejeValores = (extra = {}) => ({
  type: 'value',
  axisLabel: { color: COLORES.texto },
  splitLine: { lineStyle: { color: COLORES.rejilla } },
  ...extra,
});

export const leyenda = { bottom: 0, icon: 'roundRect', textStyle: { color: COLORES.texto } };

export const ejeMeses = (meses) => ejeCategorias(meses.map((m) => etiquetaMes(m.mes)));

// Atenua los meses que no son el elegido, para que el seleccionado resalte.
export function resaltarMes(meses, mesSeleccionado, valor) {
  return meses.map((m) => ({
    value: valor(m),
    itemStyle: { opacity: m.mes === mesSeleccionado ? 1 : 0.45 },
  }));
}

// Clic en un mes de cualquier grafico de 12 meses: cambia el filtro de mes.
export const eventosSeleccionMes = (meses, onSeleccionarMes) => ({
  click: ({ dataIndex }) => {
    const mes = meses[dataIndex]?.mes;
    if (mes) onSeleccionarMes(mes);
  },
});

// Medidor semicircular para un solo indicador (NPS, CSI, tasa de respuesta).
export function medidor({ valor, min = 0, max = 100, sufijo = '', color }) {
  return {
    series: [{
      type: 'gauge',
      startAngle: 200,
      endAngle: -20,
      min,
      max,
      radius: '100%',
      center: ['50%', '62%'],
      progress: { show: true, width: 14, itemStyle: { color } },
      axisLine: { lineStyle: { width: 14, color: [[1, COLORES.rejilla]] } },
      pointer: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      anchor: { show: false },
      title: { show: false },
      detail: {
        valueAnimation: true,
        offsetCenter: [0, '-5%'],
        fontSize: 26,
        fontWeight: 800,
        color: '#0f172a',
        formatter: (v) => (valor === null || valor === undefined ? '—' : `${Number(v.toFixed(1))}${sufijo}`),
      },
      data: [{ value: valor ?? 0 }],
    }],
  };
}
