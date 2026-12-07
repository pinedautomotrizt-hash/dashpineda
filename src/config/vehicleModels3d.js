import { vehiculoPorId } from './vehiculosDespiece';

// Mapa marca/modelo -> archivo .glb disponible. Solo las combinaciones
// listadas aca muestran visor 3D (DashboardPage y EmpresaDetalle comparten
// este catalogo para no tener dos listas de assets desincronizadas).
export const MODEL_3D_ASSETS = {
  'FORD|RANGER': '/assets/ford_ranger_2023.glb',
};

const normalizar = (texto) => String(texto || '').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function modelo3dPara(marca, modelo) {
  return MODEL_3D_ASSETS[`${normalizar(marca)}|${normalizar(modelo)}`] || null;
}

// ---------------------------------------------------------------------------
// Auto 3D de referencia para cualquier marca/modelo (panel "Modelo que mas
// viene" de Empresas). Orden de busqueda:
//   1. el modelo exacto, si lo tenemos en 3D;
//   2. otro modelo de la misma marca;
//   3. la camioneta generica.

// despieceId: id del mismo vehiculo en el catalogo de vista explosionada
// (config/vehiculosDespiece.js), o null si no tiene version despiezable.
const AUTO_GENERICO = Object.freeze({ url: '/assets/chevrolet_camioneta_2003.glb', nombre: 'Camioneta genérica', autor: null, despieceId: null });

const FORD_RANGER = Object.freeze({ url: MODEL_3D_ASSETS['FORD|RANGER'], nombre: 'Ford Ranger', autor: null, despieceId: 'ranger' });

const desdeDespiece = (id) => {
  const { url, nombre, autor } = vehiculoPorId(id);
  return { url, nombre, autor, despieceId: id };
};

// Patrones sobre el texto del modelo, por marca. El primero que coincide gana.
const POR_MODELO = [
  { marca: 'TOYOTA', patron: /HILUX/, auto: () => desdeDespiece('hilux') },
  { marca: 'NISSAN', patron: /FRONTIER|NAVARA/, auto: () => desdeDespiece('navara') },
  { marca: 'MITSUBISHI', patron: /TRITON/, auto: () => desdeDespiece('triton') },
  { marca: 'MITSUBISHI', patron: /L200|L-200/, auto: () => desdeDespiece('l200') },
  { marca: 'FORD', patron: /BRONCO/, auto: () => desdeDespiece('bronco') },
  { marca: 'FORD', patron: /RANGER/, auto: () => FORD_RANGER },
  { marca: 'PEUGEOT', patron: /PARTNER/, auto: () => desdeDespiece('partner') },
  { marca: 'FIAT', patron: /DOBLO/, auto: () => desdeDespiece('doblo') },
  { marca: 'RAM', patron: /V700|DOBLO/, auto: () => desdeDespiece('doblo') },
  { marca: 'KIA', patron: /SPORTAGE/, auto: () => desdeDespiece('kia') },
];

// Auto representativo de cada marca cuando el modelo exacto no esta en 3D.
const POR_MARCA = {
  TOYOTA: () => desdeDespiece('hilux'),
  NISSAN: () => desdeDespiece('navara'),
  MITSUBISHI: () => desdeDespiece('l200'),
  FORD: () => FORD_RANGER,
  PEUGEOT: () => desdeDespiece('partner'),
  FIAT: () => desdeDespiece('doblo'),
  RAM: () => desdeDespiece('doblo'),
  KIA: () => desdeDespiece('kia'),
  // La camioneta generica es una Chevrolet.
  CHEVROLET: () => ({ ...AUTO_GENERICO, nombre: 'Chevrolet (camioneta)' }),
};

// Devuelve { url, nombre, autor, despieceId, coincidencia: 'modelo' | 'marca' | 'generico' }.
export function auto3dDeReferencia(marca, modelo) {
  const marcaNormalizada = normalizar(marca);
  const modeloNormalizado = normalizar(modelo);

  const exacto = POR_MODELO.find((regla) => regla.marca === marcaNormalizada && regla.patron.test(modeloNormalizado));
  if (exacto) return { ...exacto.auto(), coincidencia: 'modelo' };

  const deLaMarca = POR_MARCA[marcaNormalizada];
  if (deLaMarca) return { ...deLaMarca(), coincidencia: 'marca' };

  return { ...AUTO_GENERICO, coincidencia: 'generico' };
}
