import React from 'react';
import { Car, Clock, Gauge, MailCheck, Smile, Target, ThumbsUp, UserPlus } from 'lucide-react';
import { Card } from '../../../components/dashboard/DashboardPrimitives';
import { dias, entero, porcentaje, penultimo, soles, ultimo, variacion } from '../formato';

// Fila de indicadores del mes elegido, cada uno contra el mes anterior.

const pie = (cambio, respaldo) => cambio?.texto || respaldo;

// Para indicadores donde subir es malo (lead time), el tono se invierte.
const tono = (cambio, { malo = 'rose', bueno = 'green', subirEsBueno = true } = {}) => {
  if (!cambio) return bueno;
  return (cambio.delta >= 0) === subirEsBueno ? bueno : malo;
};

export default function TarjetasResumen({ satisfaccion, ticket, leadTime, clientes, planchado }) {
  const encuestas = satisfaccion?.actual;
  const anterior = satisfaccion?.anterior;
  const nps = encuestas?.total ? encuestas.nps?.valor : null;
  const csi = encuestas?.total ? encuestas.satisfaccion?.pctSatisfechos : null;
  const tasaAnterior = anterior?.total && anterior.ots ? anterior.total / anterior.ots : null;

  const ticketMes = ultimo(ticket?.meses);
  const ticketPrevio = penultimo(ticket?.meses);
  const leadMes = ultimo(leadTime?.meses);
  const leadPrevio = penultimo(leadTime?.meses);
  const clientesMes = ultimo(clientes?.meses);
  const clientesPrevio = penultimo(clientes?.meses);
  const pctTarget = planchado?.resumen?.pctTarget ?? null;

  const cambios = {
    nps: variacion(nps, anterior?.total ? anterior.nps?.valor : null, { tipo: 'absoluto', unidad: ' pts' }),
    csi: variacion(csi, anterior?.total ? anterior.satisfaccion?.pctSatisfechos : null, { tipo: 'absoluto', unidad: ' pts' }),
    tasa: variacion(encuestas?.tasa != null ? encuestas.tasa * 100 : null, tasaAnterior != null ? tasaAnterior * 100 : null, { tipo: 'absoluto', unidad: ' pts' }),
    ticketUnidad: variacion(ticketMes?.ticketUnidad, ticketPrevio?.ticketUnidad),
    ticketOt: variacion(ticketMes?.ticketOt, ticketPrevio?.ticketOt),
    leadTime: variacion(leadMes?.promedio, leadPrevio?.promedio, { tipo: 'absoluto', unidad: ' días' }),
    nuevas: variacion(clientesMes?.nuevas, clientesPrevio?.nuevas),
  };

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Card label="NPS" value={nps ?? '—'} hint={pie(cambios.nps, 'Promotores − detractores')} icon={ThumbsUp} tone={nps !== null && nps < 50 ? 'rose' : 'green'} />
      <Card label="CSI · satisfacción" value={csi === null ? '—' : `${csi.toFixed(1)}%`} hint={pie(cambios.csi, 'Clientes satisfechos')} icon={Smile} tone={csi !== null && csi < 85 ? 'rose' : 'green'} />
      <Card
        label="Tasa de respuesta de encuestas"
        value={porcentaje(encuestas?.tasa)}
        hint={pie(cambios.tasa, `${entero(encuestas?.total)} encuestas de ${entero(encuestas?.ots)} OT cerradas`)}
        icon={MailCheck}
        tone={tono(cambios.tasa, { bueno: 'violet' })}
      />
      <Card
        label="Clientes nuevos"
        value={clientesMes ? `${entero(clientesMes.nuevas)} · ${porcentaje(clientesMes.pctNuevas, 0)}` : '—'}
        hint={pie(cambios.nuevas, 'Primera visita a la sede')}
        icon={UserPlus}
        tone={tono(cambios.nuevas, { bueno: 'blue' })}
      />
      <Card label="Ticket por unidad atendida" value={soles(ticketMes?.ticketUnidad)} hint={pie(cambios.ticketUnidad, `${entero(ticketMes?.unidades)} unidades`)} icon={Car} tone={tono(cambios.ticketUnidad, { bueno: 'blue' })} />
      <Card label="Ticket por OT" value={soles(ticketMes?.ticketOt)} hint={pie(cambios.ticketOt, `${entero(ticketMes?.ots)} OT`)} icon={Gauge} tone={tono(cambios.ticketOt, { bueno: 'amber' })} />
      <Card
        label="Lead time del taller"
        value={dias(leadMes?.promedio)}
        hint={pie(cambios.leadTime, 'Apertura → cierre de OT')}
        icon={Clock}
        tone={tono(cambios.leadTime, { subirEsBueno: false })}
      />
      <Card
        label="Planchado y pintura en target"
        value={porcentaje(pctTarget, 0)}
        hint="Ligero 4 · Mediano 8 · Pesado 16 días"
        icon={Target}
        tone={pctTarget !== null && pctTarget < 0.6 ? 'rose' : 'violet'}
      />
    </section>
  );
}
