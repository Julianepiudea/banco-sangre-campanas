// Reglas del proceso, tomadas de los formatos FO-BS y del Lineamiento INS. Sin dependencias de la interfaz.
import { COSTOS, PLANTILLA_AGRADECIMIENTO } from './catalogos.js'

export const FRANJAS = [
  { id: 'manana', nombre: 'Mañana' },
  { id: 'tarde', nombre: 'Tarde' },
  { id: 'noche', nombre: 'Noche' },
]
export const MIN_LECTURAS = 1
export const MAX_LECTURAS = 3

// Lineamiento INS 2019, pág. 6 y 9: temperatura ambiente del puesto móvil, 15 °C a 24 °C.
export const RANGO_TEMP_INS = { min: 15, max: 24 }

// FO-BS-105 v02: temperatura normal de transporte.
export const RANGOS_TRANSPORTE = {
  compocool: { min: 18, max: 22, nombre: 'Compocool', detalle: '20 ± 2 °C' },
  pilas: { min: 1, max: 10, nombre: 'Nevera con pilas', detalle: '1 a 10 °C' },
  ambiente: { min: 19, max: 24, nombre: 'Nevera a temperatura ambiente', detalle: '19 a 24 °C' },
}

export const CRITERIOS = [
  { id: 'V', nombre: 'Valoración', detalle: '' },
  { id: 'VL', nombre: 'Voluntariado', detalle: 'Encuestas, refrigerio' },
  { id: 'F', nombre: 'Flebotomía', detalle: 'Comunicación, conocimiento, punción' },
  { id: 'AR', nombre: 'Atención de reacciones', detalle: '' },
  { id: 'TE', nombre: 'Trabajo en equipo', detalle: '' },
]
export const CALIFICACIONES = [
  { id: 'B', nombre: 'Buena' },
  { id: 'R', nombre: 'Regular' },
  { id: 'M', nombre: 'Mala' },
]

// ---------- Fechas (siempre locales, nunca UTC) ----------
export const hoyISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const horaAhora = (d = new Date()) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
export const aFecha = (iso) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const nombreMes = (m) => MESES[m]
export const fechaLarga = (iso) => {
  if (!iso) return '—'
  const f = aFecha(iso)
  return `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`
}
export const fechaCorta = (iso) => {
  if (!iso) return '—'
  const f = aFecha(iso)
  return `${f.getDate()} ${MESES[f.getMonth()].slice(0, 3)} ${f.getFullYear()}`
}
export const fechaDMA = (iso) => (iso ? iso.split('-').reverse().join('/') : '')
export const hora12 = (h) => {
  if (!h) return ''
  const [H, M] = h.split(':').map(Number)
  return `${H % 12 || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'a. m.' : 'p. m.'}`
}
export const horario = (c) => (c.horaInicio ? `${hora12(c.horaInicio)} – ${hora12(c.horaFin)}` : 'Horario por definir')

// ---------- Control de temperatura y humedad (FO-BS-106) ----------
export const franjaDeHora = (hora) => {
  const h = Number((hora || '').split(':')[0])
  return h < 12 ? 'manana' : h < 18 ? 'tarde' : 'noche'
}

export function corregir(valor, correccion) {
  if (valor === '' || valor == null || Number.isNaN(Number(valor))) return null
  return Math.round((Number(valor) + Number(correccion || 0)) * 100) / 100
}

export function enRango(valor, rango) {
  if (valor == null) return null
  if (!rango || rango.min == null || rango.max == null) return null // rango sin definir
  return valor >= rango.min && valor <= rango.max
}

export const lecturas = (c) => FRANJAS.map((f) => c.temperaturas?.[f.id]).filter(Boolean)

export function estadoControl(c) {
  const ls = lecturas(c)
  const fuera = ls.filter((l) => l.tempOk === false || l.humOk === false)
  return {
    total: ls.length,
    cumpleMinimo: ls.length >= MIN_LECTURAS,
    completo: ls.length >= MAX_LECTURAS,
    fuera: fuera.length,
    restantes: Math.max(0, MAX_LECTURAS - ls.length),
  }
}

// Regla: máximo 3 lecturas por campaña, una por franja, nunca en una fecha futura.
export function validarLectura(c, franja, l, { hoy = hoyISO(), corrigiendo = false } = {}) {
  const errores = {}
  if (c.fecha > hoy) errores.general = 'La campaña aún no ha ocurrido; no se pueden registrar lecturas.'
  if (!FRANJAS.some((f) => f.id === franja)) errores.general = 'Franja no válida.'
  if (!corrigiendo && c.temperaturas?.[franja]) errores.general = 'Esta franja ya tiene lectura.'
  if (!corrigiendo && lecturas(c).length >= MAX_LECTURAS) errores.general = `Máximo ${MAX_LECTURAS} lecturas por campaña.`
  if (!l.hora) errores.hora = 'Indique la hora.'
  const t = Number(l.temp), h = Number(l.hum)
  if (l.temp === '' || l.temp == null || Number.isNaN(t)) errores.temp = 'Indique la temperatura.'
  else if (t < -10 || t > 60) errores.temp = 'Valor fuera de lo posible; revise el termómetro.'
  if (l.hum === '' || l.hum == null || Number.isNaN(h)) errores.hum = 'Indique la humedad.'
  else if (h < 0 || h > 100) errores.hum = 'La humedad debe estar entre 0 y 100 %.'
  return errores
}

export function construirLectura(l, { rangoTemp, rangoHum, corrTemp, corrHum, firma, at }) {
  const tempCorr = corregir(l.temp, corrTemp)
  const humCorr = corregir(l.hum, corrHum)
  return {
    hora: l.hora,
    temp: Number(l.temp),
    hum: Number(l.hum),
    tempCorr,
    humCorr,
    corrTemp: Number(corrTemp || 0),
    corrHum: Number(corrHum || 0),
    rangoTemp: rangoTemp ?? null,
    rangoHum: rangoHum ?? null,
    tempOk: enRango(tempCorr, rangoTemp),
    humOk: enRango(humCorr, rangoHum),
    obs: l.obs?.trim() || '',
    firma,
    at,
  }
}

// ---------- Envío de unidades (FO-BS-105) ----------
export function rangoTransporte(medios = {}) {
  if (medios.compocool) return RANGOS_TRANSPORTE.compocool
  if (medios.nevera && medios.pilas) return RANGOS_TRANSPORTE.pilas
  if (medios.nevera) return RANGOS_TRANSPORTE.ambiente
  return null
}

export function diferenciasEnvio(c) {
  const e = c.envio?.salida, r = c.envio?.recibido
  if (!e || !r) return []
  const campos = [['unidades', 'unidades'], ['tubos', 'tubos'], ['aceptados', 'encuestas aceptadas'], ['diferidos', 'encuestas diferidas']]
  return campos
    .filter(([k]) => Number(e[k] ?? 0) !== Number(r[k] ?? 0))
    .map(([k, n]) => ({ campo: n, enviado: Number(e[k] ?? 0), recibido: Number(r[k] ?? 0) }))
}

export const transporteFueraDeRango = (t) => {
  if (!t || t.temperatura === '' || t.temperatura == null) return false
  const rango = rangoTransporte(t.medios)
  return rango ? enRango(Number(t.temperatura), rango) === false : false
}

// ---------- Evaluación (FO-BS-58) ----------
export const totalDonantes = (ev) => Number(ev?.aptos || 0) + Number(ev?.diferidos || 0)

export function validarEvaluacion(c, ev, { hoy = hoyISO() } = {}) {
  const errores = []
  if (c.fecha > hoy) errores.push('La campaña aún no ha ocurrido.')
  if (!c.historico && !estadoControl(c).cumpleMinimo) {
    errores.push('Falta el control de temperatura y humedad: se exige mínimo una lectura por campaña.')
  }
  if (ev.aptos === '' || ev.aptos == null) errores.push('Indique el número de donantes aptos.')
  if (ev.diferidos === '' || ev.diferidos == null) errores.push('Indique el número de donantes excluidos o diferidos.')
  if (Number(ev.reacciones) > 0 && !ev.claseReaccion?.trim()) errores.push('Hay reacciones registradas: indique la clase de reacción.')
  if (Number(ev.reacciones) > 0 && !ev.tratamiento?.trim()) errores.push('Hay reacciones registradas: indique el tratamiento.')
  if (Number(ev.reacciones) > totalDonantes(ev)) errores.push('Hay más reacciones que donantes; revise los números.')
  return errores
}

// ---------- Costos ----------
const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v))
export const subtotalCosto = (r) => (num(r?.valor) == null ? 0 : num(r.valor) * (num(r.cantidad) ?? 1))
export const totalCostos = (costos) => COSTOS.reduce((s, k) => s + subtotalCosto(costos?.items?.[k.id]), 0)
export const fmtPesos = (n) => (n == null ? '—' : `$ ${Math.round(n).toLocaleString('es-CO')}`)

// ---------- Cierre de campaña ----------
export const estaCerrada = (c) => !!c.cierre || (!!c.historico && !!c.evaluacion?.cerrada)
const contactoCompleto = (c) => !!(c.contacto?.nombre?.trim() && (c.contacto?.telefono?.trim() || c.contacto?.correo?.trim()))

// Lo que debe estar completo para poder cerrar. "tab" lleva a donde se corrige.
export function requisitosCierre(c, hoy = hoyISO()) {
  if (c.historico) return [{ id: 'evaluacion', nombre: 'Evaluación cerrada', ok: !!c.evaluacion?.cerrada, tab: 'evaluacion' }]
  const ctrl = estadoControl(c)
  const lista = [
    { id: 'fecha', nombre: 'La jornada ya se realizó', ok: c.fecha <= hoy, tab: 'resumen' },
    { id: 'sihevi', nombre: 'Reportada en SIHEVI-INS', ok: !!c.sihevi?.registrada, tab: 'resumen' },
    { id: 'contacto', nombre: 'Responsable en el sitio con teléfono o correo', ok: contactoCompleto(c), tab: 'resumen' },
    { id: 'inventario', nombre: 'Inventario de salida cerrado', ok: !!c.inventario?.cerrado, tab: 'inventario' },
    { id: 'temperatura', nombre: 'Mínimo una lectura de temperatura y humedad', ok: ctrl.cumpleMinimo, tab: 'temperatura' },
  ]
  if (ctrl.fuera > 0) lista.push({ id: 'temperaturaRev', nombre: 'Lecturas fuera de rango revisadas', ok: !!c.controlRevisadoPor, tab: 'temperatura' })
  lista.push({ id: 'envio', nombre: 'Envío y recibido de unidades (FO-BS-105)', ok: !!(c.envio?.salida && c.envio?.recibido), tab: 'envio' })
  if (diferenciasEnvio(c).length) lista.push({ id: 'envioRev', nombre: 'Diferencias del envío revisadas', ok: !!c.envio?.revisadoPor, tab: 'envio' })
  lista.push(
    { id: 'evaluacion', nombre: 'Evaluación cerrada (FO-BS-58)', ok: !!c.evaluacion?.cerrada, tab: 'evaluacion' },
    { id: 'costos', nombre: 'Costos registrados', ok: !!c.costos?.registrado, tab: 'costos' },
  )
  return lista
}
export const faltantesCierre = (c, hoy) => requisitosCierre(c, hoy).filter((r) => !r.ok)

// ---------- Avance de la campaña ----------
export function etapas(c, hoy = hoyISO()) {
  const paso = c.fecha < hoy
  const dia = c.fecha <= hoy
  const envio = c.envio?.salida && c.envio?.recibido
  const lista = [
    { id: 'sihevi', nombre: 'Reporte SIHEVI', hecho: !!c.sihevi?.registrada, vencido: dia && !c.sihevi?.registrada },
    { id: 'inventario', nombre: 'Inventario', hecho: !!c.inventario?.cerrado, vencido: dia && !c.inventario?.cerrado },
    { id: 'temperatura', nombre: 'Temperatura', hecho: estadoControl(c).cumpleMinimo, vencido: paso && !estadoControl(c).cumpleMinimo },
    { id: 'envio', nombre: 'Envío de unidades', hecho: !!envio, vencido: paso && !envio },
    { id: 'evaluacion', nombre: 'Evaluación', hecho: !!c.evaluacion?.cerrada, vencido: paso && !c.evaluacion?.cerrada },
    { id: 'costos', nombre: 'Costos', hecho: !!c.costos?.registrado, vencido: paso && !c.costos?.registrado },
    { id: 'cierre', nombre: 'Cierre de la campaña', hecho: !!c.cierre, vencido: paso && !c.cierre },
  ]
  // Los registros históricos solo traen la estadística de donantes.
  if (c.historico) return lista.map((e) => ({ ...e, hecho: e.id === 'evaluacion' ? e.hecho : true, vencido: false, omitido: e.id !== 'evaluacion' }))
  return lista
}

export function avance(c, hoy) {
  const es = etapas(c, hoy)
  return es.filter((e) => e.hecho).length / es.length
}

export function estadoCampana(c, hoy = hoyISO()) {
  if (c.cancelada) return { id: 'cancelada', nombre: 'Cancelada', tono: 'neutro' }
  if (estaCerrada(c)) return { id: 'cerrada', nombre: 'Cerrada', tono: 'bien' }
  if (c.fecha === hoy) return { id: 'hoy', nombre: 'Hoy', tono: 'acento' }
  if (c.fecha > hoy) return { id: 'programada', nombre: 'Programada', tono: 'info' }
  if (!faltantesCierre(c, hoy).length) return { id: 'lista', nombre: 'Lista para cerrar', tono: 'info' }
  return { id: 'pendiente', nombre: 'Por cerrar', tono: 'alerta' }
}

// ---------- Volver al sitio ----------
export function sumarMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number)
  const ultimo = new Date(a, m - 1 + n + 1, 0).getDate()
  return hoyISO(new Date(a, m - 1 + n, Math.min(d, ultimo)))
}
const claveSitio = (n) => (n ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')

// Sitios donde la última jornada fue hace "meses" o más y no hay otra programada.
export function sitiosParaVolver(campanas, hoy = hoyISO(), meses = 6) {
  const sitios = new Map()
  for (const c of campanas) {
    if (c.cancelada || !c.nombre) continue
    const k = claveSitio(c.nombre)
    const s = sitios.get(k) ?? { ultima: null, programada: false }
    if (c.fecha > hoy) s.programada = true
    else if (!s.ultima || c.fecha > s.ultima.fecha) s.ultima = c
    sitios.set(k, s)
  }
  return [...sitios.values()]
    .filter((s) => s.ultima && !s.programada && sumarMeses(s.ultima.fecha, meses) <= hoy)
    .map((s) => ({ c: s.ultima, desde: sumarMeses(s.ultima.fecha, meses), dias: Math.round((aFecha(hoy) - aFecha(s.ultima.fecha)) / 86400000) }))
    .sort((a, b) => a.c.fecha.localeCompare(b.c.fecha))
}

// ---------- Agradecimiento al contacto ----------
export function mensajeAgradecimiento(c, plantilla) {
  const ev = c.evaluacion ?? {}
  const v = {
    responsable: c.contacto?.nombre?.trim().split(/\s+/)[0] || 'equipo',
    sitio: c.nombre,
    fecha: fechaLarga(c.fecha).replace(/^\S+ /, ''),
    aceptados: Number(ev.aptos || 0),
    diferidos: Number(ev.diferidos || 0),
    total: totalDonantes(ev),
  }
  return (plantilla?.trim() || PLANTILLA_AGRADECIMIENTO).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m))
}

// Celulares colombianos: 10 dígitos que empiezan por 3. Se antepone el indicativo 57.
export function numeroWhatsApp(tel) {
  const d = (tel ?? '').replace(/\D/g, '')
  if (d.length === 10 && d.startsWith('3')) return `57${d}`
  if (d.length === 12 && d.startsWith('573')) return d
  return null
}

// ---------- Validación y cruces de programación ----------
export function validarCampana(c) {
  const e = {}
  if (!c.nombre?.trim()) e.nombre = 'Indique el lugar o nombre de la campaña.'
  if (!c.fecha) e.fecha = 'Indique la fecha.'
  if (c.horaInicio && c.horaFin && c.horaFin <= c.horaInicio) e.horaFin = 'La hora final debe ser posterior a la inicial.'
  if (c.contacto?.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contacto.correo)) e.correo = 'Correo no válido.'
  if (c.contacto?.telefono && !/^[\d\s()+-]{7,}$/.test(c.contacto.telefono)) e.telefono = 'Teléfono no válido.'
  return e
}

const seCruzan = (a, b) => {
  if (!a.horaInicio || !a.horaFin || !b.horaInicio || !b.horaFin) return true
  return a.horaInicio < b.horaFin && b.horaInicio < a.horaFin
}

export function cruces(c, campanas) {
  const personas = new Set([...(c.bacteriologos ?? []), ...(c.auxiliares ?? [])])
  const salida = []
  for (const o of campanas) {
    if (o.id === c.id || o.cancelada || o.fecha !== c.fecha || !seCruzan(c, o)) continue
    for (const p of [...(o.bacteriologos ?? []), ...(o.auxiliares ?? [])]) {
      if (personas.has(p)) salida.push({ persona: p, campana: o.nombre })
    }
  }
  return salida
}

// Lo que requiere atención, para el inicio.
export function pendientes(campanas, hoy = hoyISO()) {
  const salida = []
  for (const c of campanas) {
    if (c.cancelada || c.historico) continue
    if (c.cierre) {
      if (!c.agradecimiento && contactoCompleto(c)) salida.push({ c, tab: 'resumen', peso: 1, texto: 'Falta enviar el agradecimiento al contacto' })
      continue
    }
    const dias = Math.round((aFecha(c.fecha) - aFecha(hoy)) / 86400000)
    if (dias >= 0 && dias <= 7 && !c.sihevi?.registrada) salida.push({ c, tab: 'resumen', peso: 2, texto: 'Falta reportar en SIHEVI-INS' })
    if (dias >= 0 && dias <= 2 && !c.inventario?.cerrado) salida.push({ c, tab: 'inventario', peso: 2, texto: 'Falta el inventario de salida' })
    if (dias <= 0 && !estadoControl(c).cumpleMinimo) salida.push({ c, tab: 'temperatura', peso: 3, texto: 'Sin control de temperatura y humedad' })
    if (estadoControl(c).fuera > 0 && !c.controlRevisadoPor) salida.push({ c, tab: 'temperatura', peso: 3, texto: 'Lectura fuera de rango, sin revisar' })
    if (diferenciasEnvio(c).length && !c.envio?.revisadoPor) salida.push({ c, tab: 'envio', peso: 3, texto: 'Diferencias entre envío y recibido, sin revisar' })
    if (dias < 0 && !c.evaluacion?.cerrada) salida.push({ c, tab: 'evaluacion', peso: 1, texto: 'Falta la evaluación de la campaña' })
    if (dias < 0 && !c.costos?.registrado) salida.push({ c, tab: 'costos', peso: 1, texto: 'Faltan los costos de la campaña' })
    if (dias <= 0 && !faltantesCierre(c, hoy).length) salida.push({ c, tab: 'resumen', peso: 2, texto: 'Lista para cerrar' })
  }
  return salida.sort((a, b) => b.peso - a.peso || b.c.fecha.localeCompare(a.c.fecha))
}

// ---------- Auditoría de ediciones ----------
// Nombres legibles de cada campo, para que la auditoría diga qué cambió.
const CAMPOS = {
  nombre: 'Lugar', fecha: 'Fecha', horaInicio: 'Hora de inicio', horaFin: 'Hora final', direccion: 'Dirección', departamento: 'Departamento',
  municipio: 'Municipio', tipoSitio: 'Tipo de sitio', auxiliaresRequeridos: 'Auxiliares requeridos', observaciones: 'Observaciones',
}
const CONTACTO = { nombre: 'Responsable', telefono: 'Teléfono del responsable', correo: 'Correo del responsable' }
const texto = (v) => (v === '' || v == null ? 'vacío' : `«${String(v).slice(0, 60)}»`)

export function describirCambios(antes, despues, nombrePersona = (id) => id) {
  const partes = []
  for (const [k, n] of Object.entries(CAMPOS)) {
    if (JSON.stringify(antes[k] ?? '') !== JSON.stringify(despues[k] ?? '')) partes.push(`${n}: ${texto(antes[k])} → ${texto(despues[k])}`)
  }
  for (const [k, n] of Object.entries(CONTACTO)) {
    if ((antes.contacto?.[k] ?? '') !== (despues.contacto?.[k] ?? '')) partes.push(`${n}: ${texto(antes.contacto?.[k])} → ${texto(despues.contacto?.[k])}`)
  }
  for (const [k, n] of [['bacteriologos', 'Bacteriólogo(a)'], ['auxiliares', 'Auxiliares']]) {
    const a = antes[k] ?? [], d = despues[k] ?? []
    const entra = d.filter((x) => !a.includes(x)).map(nombrePersona), sale = a.filter((x) => !d.includes(x)).map(nombrePersona)
    if (entra.length || sale.length) partes.push(`${n}: ${[entra.length && `entra ${entra.join(', ')}`, sale.length && `sale ${sale.join(', ')}`].filter(Boolean).join('; ')}`)
  }
  return partes
}

export const nuevoId = (fecha, nombre) => {
  const slug = (nombre || 'campana').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)
  const azar = crypto.getRandomValues(new Uint8Array(3)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '')
  return `${fecha}-${slug}-${azar}`
}
