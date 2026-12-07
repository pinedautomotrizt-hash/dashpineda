import { MONTH_NAMES } from '../../config/appConfig';
import { money, number } from '../../utils/formatters';

// Formatos de la vista KPI. Todos aceptan null y devuelven "—".

const VACIO = '—';
const esVacio = (valor) => valor === null || valor === undefined || Number.isNaN(valor);

export function etiquetaMes(yyyymm) {
  const [anio, mes] = String(yyyymm).split('-').map(Number);
  return `${MONTH_NAMES[mes - 1]} ${String(anio).slice(2)}`;
}

export const nombreSede = (sede) => String(sede || '').replace('Pineda ', '');

// Proporcion 0-1 a "12.3%".
export const porcentaje = (proporcion, decimales = 1) => (esVacio(proporcion) ? VACIO : `${(proporcion * 100).toFixed(decimales)}%`);

export const soles = (valor) => (esVacio(valor) ? VACIO : money(valor));

export const entero = (valor) => (esVacio(valor) ? VACIO : number.format(Math.round(valor)));

export const dias = (valor) => (esVacio(valor) ? VACIO : `${Number(valor).toFixed(1)} días`);

// Cambio contra el mes anterior, listo para el pie de una tarjeta.
//   relativo: "▲ 4.2% vs. mes anterior"   absoluto: "▼ 3 pts vs. mes anterior"
export function variacion(actual, anterior, { tipo = 'relativo', unidad = '' } = {}) {
  if (esVacio(actual) || esVacio(anterior) || (tipo === 'relativo' && !anterior)) return null;
  const delta = tipo === 'relativo' ? (actual / anterior - 1) * 100 : actual - anterior;
  const texto = tipo === 'relativo' ? `${Math.abs(delta).toFixed(1)}%` : `${Number(Math.abs(delta).toFixed(1))}${unidad}`;
  return { delta, texto: `${delta >= 0 ? '▲' : '▼'} ${texto} vs. mes anterior` };
}

export const ultimo = (lista) => lista?.[lista.length - 1];
export const penultimo = (lista) => lista?.[lista.length - 2];
