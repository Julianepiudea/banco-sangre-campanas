// Estado de la aplicación y sincronización.
//
// Cada cambio se aplica de inmediato en pantalla y entra a una cola. La cola se
// envía a GitHub y sobrevive a la falta de internet. Los cambios son parches por
// ruta ("temperaturas.manana"), de modo que si dos personas editan a la vez
// partes distintas de una campaña, ninguna pisa a la otra.

import { ErrorAutorizacion, ErrorConflicto, ErrorRed } from './github.js'
import { permitido } from './catalogos.js'

export function aplicarParche(obj, sets) {
  const copia = structuredClone(obj)
  for (const [ruta, valor] of Object.entries(sets)) {
    const partes = ruta.split('.')
    let n = copia
    for (const p of partes.slice(0, -1)) {
      if (n[p] == null || typeof n[p] !== 'object') n[p] = {}
      n = n[p]
    }
    n[partes.at(-1)] = valor
  }
  return copia
}

const aplicarOp = (data, op) => {
  const r = aplicarParche(data, op.sets)
  r.historial = [...(r.historial ?? []), { at: op.at, por: op.por, accion: op.accion }]
  return r
}

export function rutaCampana(data) {
  return `campanas/${(data.fecha || '0000').slice(0, 4)}/${data.id}.json`
}

export function crearStore({ backend, sesion, persistir = null, configInicial = {} }) {
  let estado = {
    campanas: {},
    config: { sha: null, data: configInicial },
    cola: [],
    red: 'cargando', // cargando | listo | sincronizando | sin-conexion | error
    error: null,
    ultimaSync: null,
    cargado: false,
  }
  const oyentes = new Set()
  const set = (p) => {
    estado = { ...estado, ...p }
    oyentes.forEach((f) => f())
    if ('campanas' in p || 'cola' in p || 'config' in p) persistir?.guardar(instantanea())
  }
  const instantanea = () => ({ campanas: estado.campanas, config: estado.config, cola: estado.cola })
  let enviando = false

  const por = sesion?.nombre || sesion?.usuario || 'Sistema'

  const fusionarRemoto = ({ campanas, config }) => {
    const mapa = {}
    for (const c of campanas) mapa[c.data.id] = { path: c.path, sha: c.sha, data: c.data }
    // Lo que sigue en cola se vuelve a aplicar sobre lo recibido.
    for (const op of estado.cola) {
      if (op.tipo === 'crear') mapa[op.id] = mapa[op.id] ?? { path: op.path, sha: null, data: op.data }
      if (op.tipo === 'parche' && mapa[op.id]) mapa[op.id] = { ...mapa[op.id], data: aplicarOp(mapa[op.id].data, op) }
    }
    let cfg = config ? { sha: config.sha, data: { ...configInicial, ...config.data } } : estado.config
    for (const op of estado.cola) {
      if (op.tipo === 'config') cfg = { ...cfg, data: aplicarParche(cfg.data, op.sets) }
    }
    return { campanas: mapa, config: cfg }
  }

  const api = {
    subscribe: (f) => { oyentes.add(f); return () => oyentes.delete(f) },
    getState: () => estado,
    soloLectura: () => !!backend.soloLectura,
    // Lo que el perfil de la sesión puede hacer. Lo aplica la interfaz; GitHub solo distingue lectura de escritura.
    puede: (accion) => !backend.soloLectura && permitido(sesion?.rol, accion, estado.config.data.permisos),
    backend,
    sesion,

    restaurar(snap) {
      if (snap) set({ campanas: snap.campanas ?? {}, config: snap.config ?? estado.config, cola: snap.cola ?? [], cargado: true })
    },

    async cargar({ silencioso = false } = {}) {
      if (!silencioso) set({ red: estado.cargado ? 'sincronizando' : 'cargando' })
      try {
        const remoto = await backend.cargar()
        set({ ...fusionarRemoto(remoto), cargado: true, red: estado.cola.length ? 'sincronizando' : 'listo', error: null, ultimaSync: Date.now() })
        await api.enviar()
      } catch (e) {
        api._error(e)
      }
    },

    _error(e) {
      if (e instanceof ErrorRed) set({ red: 'sin-conexion', error: null })
      else if (e instanceof ErrorAutorizacion) set({ red: 'error', error: e.message })
      else { console.error(e); set({ red: 'error', error: 'No se pudo sincronizar. Sus cambios siguen guardados en este equipo.' }) }
    },

    crear(data, accion) {
      const at = new Date().toISOString()
      const completa = { ...data, creada: at, historial: [{ at, por, accion: accion || 'Campaña programada' }] }
      const path = rutaCampana(completa)
      const op = { tipo: 'crear', id: completa.id, path, data: completa, at, por, accion: accion || 'Campaña programada' }
      set({
        campanas: { ...estado.campanas, [completa.id]: { path, sha: null, data: completa } },
        cola: [...estado.cola, op],
      })
      api.enviar()
      return completa
    },

    parchar(id, sets, accion) {
      const reg = estado.campanas[id]
      if (!reg) return
      const op = { tipo: 'parche', id, sets, accion, at: new Date().toISOString(), por }
      set({
        campanas: { ...estado.campanas, [id]: { ...reg, data: aplicarOp(reg.data, op) } },
        cola: [...estado.cola, op],
      })
      api.enviar()
    },

    parcharConfig(sets, accion) {
      const op = { tipo: 'config', sets, accion, at: new Date().toISOString(), por }
      set({
        config: { ...estado.config, data: aplicarParche(estado.config.data, sets) },
        cola: [...estado.cola, op],
      })
      api.enviar()
    },

    async enviar() {
      if (enviando || !estado.cola.length || backend.soloLectura) return
      enviando = true
      set({ red: 'sincronizando' })
      try {
        while (estado.cola.length) {
          const op = estado.cola[0]
          if (op.tipo === 'config') await enviarConfig()
          else await enviarCampana(op.id)
        }
        set({ red: 'listo', error: null, ultimaSync: Date.now() })
      } catch (e) {
        api._error(e)
      } finally {
        enviando = false
      }
    },
  }

  // Envía todo lo pendiente de una campaña en una sola escritura.
  async function enviarCampana(id) {
    const ops = () => estado.cola.filter((o) => o.id === id && o.tipo !== 'config')
    const lote = ops()
    const mensaje = `${estado.campanas[id]?.data?.nombre ?? id}: ${lote.map((o) => o.accion).join('; ')}`.slice(0, 200)
    let reg = estado.campanas[id]
    let datos = reg.data
    let sha = reg.sha

    for (let intento = 0; intento < 4; intento++) {
      try {
        const r = await backend.escribir(reg.path, datos, sha, mensaje)
        const llegaron = new Set(lote)
        const resto = estado.cola.filter((o) => !llegaron.has(o))
        // Si entraron cambios durante la escritura, se conservan encima.
        let actual = datos
        for (const o of resto) if (o.id === id && o.tipo === 'parche') actual = aplicarOp(actual, o)
        set({
          cola: resto,
          campanas: { ...estado.campanas, [id]: { path: reg.path, sha: r.sha, data: actual } },
        })
        return
      } catch (e) {
        if (!(e instanceof ErrorConflicto)) throw e
        // Otra persona guardó primero: se toma su versión y se reaplican los parches.
        const fresco = await backend.leer(reg.path)
        if (!fresco) { sha = null; continue }
        sha = fresco.sha
        datos = fresco.data
        for (const o of lote) if (o.tipo === 'parche') datos = aplicarOp(datos, o)
      }
    }
    throw new Error('Demasiados conflictos seguidos al guardar.')
  }

  async function enviarConfig() {
    const lote = estado.cola.filter((o) => o.tipo === 'config')
    let datos = estado.config.data
    let sha = estado.config.sha
    const mensaje = `Ajustes: ${lote.map((o) => o.accion).join('; ')}`.slice(0, 200)
    for (let intento = 0; intento < 4; intento++) {
      try {
        const r = await backend.escribir('config.json', datos, sha, mensaje)
        const llegaron = new Set(lote)
        set({ cola: estado.cola.filter((o) => !llegaron.has(o)), config: { sha: r.sha, data: estado.config.data } })
        return
      } catch (e) {
        if (!(e instanceof ErrorConflicto)) throw e
        const fresco = await backend.leer('config.json')
        sha = fresco?.sha ?? null
        datos = fresco?.data ?? {}
        for (const o of lote) datos = aplicarParche(datos, o.sets)
      }
    }
    throw new Error('Demasiados conflictos seguidos al guardar los ajustes.')
  }

  return api
}

// ---- Copia local cifrada, para seguir trabajando sin internet ----
const DB = 'bs-campanas', TABLA = 'copia', CLAVE = 'estado'

function abrirDB() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(TABLA)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => mal(r.error)
  })
}

export function persistenciaCifrada(llave, { sellar, abrir }) {
  let temporizador = null
  return {
    guardar(snap) {
      clearTimeout(temporizador)
      temporizador = setTimeout(async () => {
        try {
          const caja = await sellar(llave, snap, 'copia-local')
          const db = await abrirDB()
          db.transaction(TABLA, 'readwrite').objectStore(TABLA).put(caja, CLAVE)
        } catch (e) { console.warn('No se pudo guardar la copia local', e) }
      }, 250)
    },
    async leer() {
      try {
        const db = await abrirDB()
        const caja = await new Promise((ok, mal) => {
          const q = db.transaction(TABLA).objectStore(TABLA).get(CLAVE)
          q.onsuccess = () => ok(q.result)
          q.onerror = () => mal(q.error)
        })
        return caja ? await abrir(llave, caja, 'copia-local') : null
      } catch {
        return null
      }
    },
  }
}
