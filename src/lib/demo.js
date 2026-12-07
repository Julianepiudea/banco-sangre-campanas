// Datos ficticios para explorar la herramienta sin tocar el repositorio real.
// Ni los nombres ni las cifras corresponden a personas o campañas reales.
import { CONFIG_INICIAL, INVENTARIO } from './catalogos.js'
import { aFecha, construirLectura, hoyISO } from './rules.js'

const PERSONAL = [
  { id: 'b1', nombre: 'Laura Demo', iniciales: 'LD', rol: 'bacteriologo' },
  { id: 'b2', nombre: 'Andrés Prueba', iniciales: 'AP', rol: 'bacteriologo' },
  { id: 'b3', nombre: 'Marta Ejemplo', iniciales: 'ME', rol: 'bacteriologo' },
  { id: 'a1', nombre: 'Sofía Muestra', iniciales: 'SM', rol: 'auxiliar' },
  { id: 'a2', nombre: 'Jorge Ficticio', iniciales: 'JF', rol: 'auxiliar' },
  { id: 'a3', nombre: 'Elena Modelo', iniciales: 'EM', rol: 'auxiliar' },
  { id: 'a4', nombre: 'Tomás Simulado', iniciales: 'TS', rol: 'auxiliar' },
]
const SITIOS = [
  ['C.C. Demo Plaza', 'carpa', 28], ['Universidad Ejemplo', 'institucion', 42], ['Clínica Modelo', 'institucion', 24],
  ['Parque Ficticio', 'carpa', 16], ['Empresa Prueba S.A.', 'institucion', 34], ['Colegio Muestra', 'institucion', 18],
  ['Centro Comercial Simulado', 'carpa', 22], ['Cooperativa Demo', 'institucion', 30], ['Institución Modelo', 'institucion', 14],
]

const rng = (s) => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
const sumar = (iso, d) => { const f = aFecha(iso); f.setDate(f.getDate() + d); return hoyISO(f) }

export function generarDemo(hoy = hoyISO()) {
  const r = rng(20260)
  const pick = (a) => a[Math.floor(r() * a.length)]
  const rangos = { temp: { min: 15, max: 24 }, hum: { min: 30, max: 70 } }
  const out = []
  const inicio = `${hoy.slice(0, 4)}-01-12`
  for (let f = inicio, i = 0; f < sumar(hoy, 26); f = sumar(f, 3 + Math.floor(r() * 4)), i++) {
    if (aFecha(f).getDay() === 0) continue
    const [nombre, tipoSitio, base] = pick(SITIOS)
    const pasada = f < hoy
    const c = {
      id: `demo-${i}`, nombre, fecha: f, horaInicio: pick(['08:00', '09:00', '10:00']), horaFin: pick(['15:00', '16:00', '17:00']),
      direccion: `Carrera ${40 + Math.floor(r() * 40)} # ${10 + Math.floor(r() * 80)}-${10 + Math.floor(r() * 80)}`,
      departamento: 'Antioquia', municipio: pick(['Medellín', 'Medellín', 'Envigado', 'Bello', 'Itagüí']),
      contacto: { nombre: 'Contacto ficticio', telefono: '300 000 0000', correo: 'contacto@ejemplo.invalid' },
      tipoSitio, bacteriologos: [pick(['b1', 'b2', 'b3'])], auxiliares: [pick(['a1', 'a2']), pick(['a3', 'a4'])],
      observaciones: '', sihevi: { registrada: pasada || r() > 0.4 },
      historial: [{ at: `${f}T08:00:00.000Z`, por: 'Laura Demo', accion: 'Campaña programada' }],
    }
    if (pasada) {
      c.inventario = { cerrado: true, por: 'Sofía Muestra', items: Object.fromEntries(INVENTARIO.map((it) => [it.id, { ok: true, cantidad: it.std ?? '' }])) }
      const n = 1 + Math.floor(r() * 3)
      c.temperaturas = {}
      ;['manana', 'tarde', 'noche'].slice(0, n).forEach((franja, k) => {
        const t = 17 + r() * 7.5
        c.temperaturas[franja] = construirLectura(
          { hora: ['09:30', '13:45', '18:10'][k], temp: t.toFixed(1), hum: (40 + r() * 28).toFixed(0), obs: t > 24 ? 'Se activó ventilador adicional.' : '' },
          { rangoTemp: rangos.temp, rangoHum: rangos.hum, corrTemp: 0, corrHum: 0, firma: 'Sofía Muestra', at: `${f}T12:00:00.000Z` },
        )
      })
      c.controlRevisadoPor = 'Marta Ejemplo'
      const total = Math.max(4, Math.round(base * (0.65 + r() * 0.8)))
      const diferidos = Math.round(total * (0.06 + r() * 0.18))
      const aptos = total - diferidos
      const recibidas = r() > 0.94 ? aptos - 1 : aptos
      const medios = { nevera: true, pilas: true, embalaje: true }
      c.envio = {
        salida: { hora: '16:30', temperatura: (3 + r() * 4).toFixed(1), unidades: aptos, tubos: aptos * 2, aceptados: aptos, diferidos, medios, responsable: 'Sofía Muestra' },
        recibido: { hora: '17:20', temperatura: (3 + r() * 4).toFixed(1), unidades: recibidas, tubos: aptos * 2, aceptados: aptos, diferidos, medios, responsable: 'Marta Ejemplo', transporte: 'Conductor demo' },
        revisadoPor: 'Marta Ejemplo',
      }
      const reacciones = r() > 0.72 ? 1 + Math.floor(r() * 2) : 0
      const nota = () => { const x = r(); return x > 0.22 ? 'B' : x > 0.05 ? 'R' : 'M' }
      const notas = () => ({ V: nota(), VL: nota(), F: nota(), AR: nota(), TE: nota() })
      c.evaluacion = {
        aptos, diferidos, reacciones,
        claseReaccion: reacciones ? 'Leve' : '', tratamiento: reacciones ? 'Reposo e hidratación' : '',
        empleados: Object.fromEntries([...c.bacteriologos, ...c.auxiliares].map((id) => [id, notas()])),
        sitio: 'Espacio adecuado y ventilado.', transporte: 'Puntual.', observaciones: '',
        cerrada: true, por: 'Laura Demo', at: `${f}T20:00:00.000Z`,
      }
      const refrigerio = 2500 + Math.round(r() * 4) * 500
      c.costos = {
        registrado: true, por: 'Laura Demo', at: `${f}T20:30:00.000Z`,
        items: {
          carpa: tipoSitio === 'carpa' ? { cantidad: 1, valor: 180000 } : { cantidad: '', valor: '' },
          refrigerios: { cantidad: total, valor: refrigerio },
          almuerzos: { cantidad: 3, valor: 18000 },
          transporte: { cantidad: 1, valor: 120000 + Math.round(r() * 6) * 10000 },
          insumos: { cantidad: 1, valor: 60000 + Math.round(r() * 8) * 5000 },
          repeticiones: { cantidad: '', valor: '' },
          otros: { cantidad: '', valor: '' },
        },
      }
      c.cierre = { por: 'Laura Demo', at: `${f}T21:00:00.000Z` }
      c.agradecimiento = { canal: 'whatsapp', por: 'Laura Demo', at: `${f}T21:05:00.000Z` }
    }
    out.push(c)
  }
  // Campañas recientes que quedaron a medio camino, para ver los pendientes.
  const recientes = out.filter((c) => c.fecha < hoy).slice(-3)
  for (const c of recientes) { delete c.cierre; delete c.agradecimiento }
  if (recientes[0]) { delete recientes[0].evaluacion; delete recientes[0].envio; delete recientes[0].costos }
  if (recientes[1]) {
    delete recientes[1].evaluacion
    recientes[1].temperaturas = {}
    delete recientes[1].envio
    delete recientes[1].costos
  }
  // Sitios visitados hace más de seis meses, sin nueva jornada: deben aparecer como "para volver".
  for (const [k, [nombre, dias, total]] of [['Fundación Ejemplo', 214, 26], ['Alcaldía Demo – Piso 1', 263, 19]].entries()) {
    const fecha = sumar(hoy, -dias)
    out.push({
      id: `demo-volver-${k}`, nombre, fecha, horaInicio: '08:00', horaFin: '15:00', direccion: 'Calle 10 # 20-30', departamento: 'Antioquia', municipio: 'Medellín',
      contacto: { nombre: 'Contacto ficticio', telefono: '300 000 0000', correo: 'contacto@ejemplo.invalid' }, tipoSitio: 'institucion',
      bacteriologos: ['b2'], auxiliares: ['a2'], observaciones: '', historico: true,
      evaluacion: { aptos: total - 3, diferidos: 3, reacciones: 0, cerrada: true, por: 'Importación' },
      historial: [{ at: `${fecha}T08:00:00.000Z`, por: 'Importación', accion: 'Registro histórico importado' }],
    })
  }
  out.push({
    id: 'demo-hoy', nombre: 'Hospital Ejemplo – Auditorio', fecha: hoy, horaInicio: '08:00', horaFin: '16:00',
    direccion: 'Calle 50 # 40-20', departamento: 'Antioquia', municipio: 'Medellín',
    contacto: { nombre: 'Contacto ficticio', telefono: '300 000 0000', correo: 'contacto@ejemplo.invalid' },
    tipoSitio: 'institucion', bacteriologos: ['b1'], auxiliares: ['a1', 'a3'], observaciones: 'Ingreso por la portería 2.',
    sihevi: { registrada: true },
    inventario: { cerrado: true, por: 'Sofía Muestra', items: Object.fromEntries(INVENTARIO.map((it) => [it.id, { ok: true, cantidad: it.std ?? '' }])) },
    historial: [{ at: `${hoy}T07:00:00.000Z`, por: 'Laura Demo', accion: 'Campaña programada' }],
  })
  return { campanas: out, config: { ...CONFIG_INICIAL, rangos: { ...rangos, corrTemp: 0, corrHum: 0 }, personal: PERSONAL } }
}

export function backendDemo() {
  const { campanas, config } = generarDemo()
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  const archivos = new Map()
  return {
    soloLectura: false,
    demo: true,
    async cargar() {
      await espera(250)
      return {
        campanas: campanas.map((data) => ({ path: `campanas/${data.fecha.slice(0, 4)}/${data.id}.json`, sha: 'demo', data })),
        config: { sha: 'demo', data: config },
      }
    },
    async leer() { return null },
    async escribir() { await espera(280); return { sha: 'demo' + Math.random() } },
    async subirArchivo(path, base64) { await espera(500); archivos.set(path, base64); return { sha: 'demo' + Math.random() } },
    async leerArchivo(path) {
      const b = archivos.get(path)
      if (!b) throw new Error('En la demostración los archivos solo existen mientras la página siga abierta.')
      return new Blob([Uint8Array.from(atob(b), (x) => x.charCodeAt(0))])
    },
    async borrarArchivo(path) { await espera(300); archivos.delete(path) },
  }
}
