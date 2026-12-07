import { useEffect, useState } from 'react';
import { api } from '../api';

// MTTF de los repuestos de desgaste con los vehiculos de una empresa. Es un
// dato historico: no depende del mes, solo de la sede.
export default function useMttfEmpresa(nombreEmpresa, local) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!nombreEmpresa) return undefined;
    let vigente = true;
    setLoading(true);
    setError('');
    api.get(`/dashboard/empresas/${encodeURIComponent(nombreEmpresa)}/mttf`, { params: { local } })
      .then((res) => { if (vigente) setData(res.data); })
      .catch((err) => {
        if (!vigente) return;
        setData(null);
        setError(err.response?.data?.message || err.message || 'No se pudo cargar el MTTF');
      })
      .finally(() => { if (vigente) setLoading(false); });
    return () => { vigente = false; };
  }, [nombreEmpresa, local]);

  return { data, loading, error };
}
