// Lista de chequeo de inventario, tal como la maneja el banco de sangre.
// "std" es la cantidad habitual; en los consumibles no hay un número fijo.
const EQUIPOS = [
  ['Camillas', 6], ['Mesas pequeñas', 3], ['Mesas grandes', 1], ['Sillas azules', 8], ['Nevera azul, grande', 1],
  ['Neveras pequeñas', 3], ['Cajas de almacenamiento', 3], ['Canecas basura verde', 1], ['Canecas basura roja', 3],
  ['Pesa manual', 2], ['Tensiómetro digital', 1], ['Hemocontrol', 1], ['Báscula', 1], ['Tablas encuestas', 9],
  ['Guardián', 4], ['Pelotas relajantes', 6], ['Torniquetes', 6], ['Tijeras', 6], ['Pinzas', 6], ['Cosedora – ganchos', 3],
  ['Botiquín', 1], ['Pilas AA', 4], ['Compocool', 1], ['Placas Compocool', 4],
]
const CONSUMIBLES = [
  'Algodón', 'Tubos amarillos', 'Tubos morados', 'Lancetas', 'Microcubetas', 'Curas', 'Alcohol', 'Quirucidal', 'Guantes',
  'Pila de hielo', 'Vasos plásticos', 'Encuestas', 'Recomendación – autoexclusión', 'Constancia manual de donación',
  'Bolsas verdes y rojas', 'Bolsas flebotomía', 'Refrigerios', 'Gradillas', 'Extensión', 'Ventilador',
]
const clave = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')

export const INVENTARIO = [
  ...EQUIPOS.map(([nombre, std]) => ({ id: clave(nombre), nombre, std, grupo: 'Equipos e implementos' })),
  ...CONSUMIBLES.map((nombre) => ({ id: clave(nombre), nombre, std: null, grupo: 'Insumos' })),
]

export const inventarioFaltantes = (inv, items = INVENTARIO) =>
  items.filter((it) => {
    const r = inv?.items?.[it.id]
    if (!r?.ok) return true
    return it.std != null && r.cantidad !== '' && r.cantidad != null && Number(r.cantidad) < it.std
  })

export const MUNICIPIOS = ['Medellín', 'Bello', 'Itagüí', 'Envigado', 'Sabaneta', 'La Estrella', 'Caldas', 'Copacabana', 'Girardota', 'Barbosa', 'Rionegro', 'La Ceja', 'Marinilla', 'El Retiro', 'Guarne']

export const CONFIG_INICIAL = {
  rangos: {
    temp: { min: 15, max: 24 }, // Lineamiento INS 2019
    hum: { min: null, max: null }, // FO-BS-106 lo deja en blanco: lo define Calidad
    corrTemp: 0,
    corrHum: 0,
  },
  personal: [],
  usuarios: [],
  permisos: { registro: {} },
  mensajeAgradecimiento: '',
  mesesParaVolver: 6,
}

export const rolesPersonal = [
  { id: 'bacteriologo', nombre: 'Bacteriólogo(a)' },
  { id: 'auxiliar', nombre: 'Auxiliar' },
]
export const rolesUsuario = [
  { id: 'admin', nombre: 'Administración', detalle: 'Todo, incluidos usuarios y ajustes' },
  { id: 'registro', nombre: 'Registro', detalle: 'Programa y diligencia campañas' },
  { id: 'consulta', nombre: 'Consulta', detalle: 'Solo ve; GitHub rechaza cualquier escritura suya' },
]

// ---------- Costos por campaña ----------
export const COSTOS = [
  { id: 'carpa', nombre: 'Carpa' },
  { id: 'refrigerios', nombre: 'Refrigerios' },
  { id: 'almuerzos', nombre: 'Almuerzos del personal' },
  { id: 'transporte', nombre: 'Transporte' },
  { id: 'insumos', nombre: 'Insumos' },
  { id: 'repeticiones', nombre: 'Repeticiones' },
  { id: 'otros', nombre: 'Otros' },
]

// ---------- Permisos por perfil ----------
// Administración siempre puede todo. Consulta nunca escribe: su token es de solo lectura.
export const PERMISOS = [
  { id: 'programar', nombre: 'Programar campañas' },
  { id: 'editar', nombre: 'Editar o reprogramar campañas' },
  { id: 'cancelar', nombre: 'Cancelar campañas' },
  { id: 'diligenciar', nombre: 'Diligenciar inventario, temperatura, envío y evaluación' },
  { id: 'reabrir', nombre: 'Reabrir inventario o evaluación cerrados' },
  { id: 'costos', nombre: 'Registrar costos' },
  { id: 'adjuntar', nombre: 'Adjuntar archivos' },
  { id: 'quitarAdjuntos', nombre: 'Quitar archivos adjuntos' },
  { id: 'cerrar', nombre: 'Cerrar campañas' },
  { id: 'reabrirCampana', nombre: 'Reabrir campañas cerradas' },
  { id: 'agradecer', nombre: 'Enviar el agradecimiento al contacto' },
  { id: 'auditar', nombre: 'Registrar auditorías' },
]
export const PERMISOS_REGISTRO = {
  programar: true, editar: false, cancelar: false, diligenciar: true, reabrir: false, costos: true,
  adjuntar: true, quitarAdjuntos: false, cerrar: true, reabrirCampana: false, agradecer: true, auditar: false,
}

export const permitido = (rol, accion, permisos) => {
  if (rol === 'admin') return true
  if (rol !== 'registro') return false
  return permisos?.registro?.[accion] ?? PERMISOS_REGISTRO[accion] ?? false
}

// ---------- Agradecimiento al contacto ----------
// Marcadores: {responsable} {sitio} {fecha} {aceptados} {diferidos} {total}
export const PLANTILLA_AGRADECIMIENTO =
  'Hola, {responsable}. Gracias por recibir al Banco de Sangre Labmédico en {sitio} el {fecha}. ' +
  'En la jornada atendimos a {total} personas: {aceptados} donantes aceptados y {diferidos} diferidos. ' +
  'Su apoyo hace posible que la sangre llegue a quien la necesita. Esperamos volver pronto.'
