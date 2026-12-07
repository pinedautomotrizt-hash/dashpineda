import { useEffect, useState } from 'react';
import { api } from '../../api';
import { currentMonth } from '../../utils/formatters';

// Cada bloque de la vista tiene su propio endpoint y carga por separado: si uno
// falla (por ejemplo la API de encuestas), el resto se sigue viendo.
const BLOQUES = Object.freeze({
  satisfaccion: ({ month, local }) => api.get('/dashboard/kpi/satisfaccion', { params: { month, local } }),
  ticket: ({ month, local }) => api.get('/dashboard/kpi/ticket', { params: { month, local } }),
  leadTime: ({ month, local }) => api.get('/dashboard/kpi/lead-time', { params: { month, local } }),
  clientes: ({ month, local }) => api.get('/dashboard/kpi/clientes', { params: { month, local } }),
  planchado: ({ month, local }) => api.get('/dashboard/planchado-pintura', { params: { month, local } }),
  repuestos: ({ local }) => api.get('/dashboard/kpi/repuestos', { params: { local } }),
});

const mensajeError = (error) => error?.response?.data?.message || error?.message || 'No se pudo cargar';

export default function useKpiGeneral() {
  const [month, setMonth] = useState(currentMonth());
  const [local, setLocal] = useState('Todos');
  const [locales, setLocales] = useState([]);
  const [recarga, setRecarga] = useState(0);
  const [datos, setDatos] = useState({});
  const [errores, setErrores] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/locales').then((res) => setLocales(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let vigente = true;
    const claves = Object.keys(BLOQUES);
    setLoading(true);

    Promise.allSettled(claves.map((clave) => BLOQUES[clave]({ month, local }))).then((resultados) => {
      if (!vigente) return;
      const nuevos = {};
      const fallas = {};
      resultados.forEach((resultado, i) => {
        if (resultado.status === 'fulfilled') nuevos[claves[i]] = resultado.value.data;
        else fallas[claves[i]] = mensajeError(resultado.reason);
      });
      setDatos(nuevos);
      setErrores(fallas);
      setLoading(false);
    });

    return () => { vigente = false; };
  }, [month, local, recarga]);

  return {
    month,
    setMonth,
    local,
    setLocal,
    locales,
    datos,
    errores,
    loading,
    recargar: () => setRecarga((n) => n + 1),
  };
}
