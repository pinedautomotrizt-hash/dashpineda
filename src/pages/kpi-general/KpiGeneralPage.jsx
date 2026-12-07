import React from 'react';
import { RefreshCw } from 'lucide-react';
import ModulePageLayout from '../../components/layout/ModulePageLayout';
import { LoadingOverlay } from '../../components/dashboard/DashboardPrimitives';
import { APP_PATHS } from '../../config/appConfig';
import useKpiGeneral from './useKpiGeneral';
import TarjetasResumen from './componentes/TarjetasResumen';
import SatisfaccionPanel from './componentes/SatisfaccionPanel';
import TasaRespuestaPanel from './componentes/TasaRespuestaPanel';
import TicketPanel from './componentes/TicketPanel';
import LeadTimePanel from './componentes/LeadTimePanel';
import ClientesPanel from './componentes/ClientesPanel';
import PlanchadoPanel from './componentes/PlanchadoPanel';
import MttfPanel from './componentes/MttfPanel';

// Vista KPI: los indicadores generales del taller en un solo lugar. Cada panel
// es un componente propio en ./componentes; los datos los trae useKpiGeneral.

export default function KpiGeneralPage() {
  return (
    <ModulePageLayout activePath={APP_PATHS.kpiGeneral}>
      {(sidebarCollapsed) => <KpiGeneral sidebarCollapsed={sidebarCollapsed} />}
    </ModulePageLayout>
  );
}

function Filtros({ month, setMonth, local, setLocal, locales, loading, recargar }) {
  return (
    <div className="rounded-lg bg-white p-3 text-slate-900 shadow-sm">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[150px_170px_44px]">
        <label className="text-xs font-medium text-slate-500">
          Mes
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border border-slate-200 px-2 text-sm text-slate-950"
          />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Local
          <select value={local} onChange={(e) => setLocal(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-slate-950">
            <option>Todos</option>
            {locales.map((row) => <option key={row.local_nombre}>{row.local_nombre}</option>)}
          </select>
        </label>
        <button type="button" onClick={recargar} title="Actualizar" className="mt-5 grid h-10 place-items-center rounded-md bg-red-700 text-white hover:bg-red-800">
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  );
}

function KpiGeneral({ sidebarCollapsed }) {
  const kpi = useKpiGeneral();
  const { satisfaccion, ticket, leadTime, clientes, planchado, repuestos } = kpi.datos;
  const seleccionMes = { mesSeleccionado: kpi.month, onSeleccionarMes: kpi.setMonth };

  return (
    <div className={`mx-auto max-w-[1440px] px-4 pb-5 pt-[4.5rem] transition-all duration-200 sm:px-6 lg:px-8 lg:pt-5 ${sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
      <header className="mb-5 overflow-hidden rounded-xl bg-gradient-to-r from-red-950 via-red-800 to-red-600 p-5 text-white shadow-lg lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div className="mb-4 lg:mb-0">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-red-100">Indicadores del taller</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white">KPI</h1>
        </div>
        <Filtros
          month={kpi.month}
          setMonth={kpi.setMonth}
          local={kpi.local}
          setLocal={kpi.setLocal}
          locales={kpi.locales}
          loading={kpi.loading}
          recargar={kpi.recargar}
        />
      </header>

      <div className="relative space-y-4">
        <LoadingOverlay show={kpi.loading} />
        <TarjetasResumen satisfaccion={satisfaccion} ticket={ticket} leadTime={leadTime} clientes={clientes} planchado={planchado} />
        <SatisfaccionPanel data={satisfaccion} error={kpi.errores.satisfaccion} />
        <TasaRespuestaPanel data={satisfaccion} error={kpi.errores.satisfaccion} />
        <ClientesPanel data={clientes} error={kpi.errores.clientes} {...seleccionMes} />
        <LeadTimePanel data={leadTime} error={kpi.errores.leadTime} {...seleccionMes} />
        <TicketPanel data={ticket} error={kpi.errores.ticket} {...seleccionMes} />
        <section className="grid gap-4 xl:grid-cols-2">
          <PlanchadoPanel data={planchado} error={kpi.errores.planchado} />
          <MttfPanel data={repuestos} error={kpi.errores.repuestos} />
        </section>
      </div>
    </div>
  );
}
