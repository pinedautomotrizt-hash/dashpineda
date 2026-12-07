import { useEffect, useState } from 'react';
import { api } from '../api';

// CSI y NPS de una empresa para el mes y sede filtrados. Carga aparte del
// reporte de la empresa: si la API de encuestas falla, el resto se ve igual.
export default function useSatisfaccionEmpresa(nombreEmpresa, month, local) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!nombreEmpresa) return undefined;
    let vigente = true;
    setError('');
    api.get(`/dashboard/empresas/${encodeURIComponent(nombreEmpresa)}/satisfaccion`, { params: { month, local } })
      .then((res) => { if (vigente) setData(res.data); })
      .catch((err) => {
        if (!vigente) return;
        setData(null);
        setError(err.response?.data?.message || err.message || 'No se pudieron cargar las encuestas');
      });
    return () => { vigente = false; };
  }, [nombreEmpresa, month, local]);

  return { data, error };
}
