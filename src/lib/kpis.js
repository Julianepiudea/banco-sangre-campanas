import { CRITERIOS, diferenciasEnvio, estaCerrada, estadoControl, hoyISO, lecturas, subtotalCosto, totalCostos, totalDonantes } from './rules.js'
import { COSTOS } from './catalogos.js'

const pct = (n, d) => (d ? (n / d) * 100 : null)

export function filtrar(campanas, { anio, mes } = {}) {
  return campanas.filter((c) => {
    if (anio && !c.fecha.startsWith(String(anio))) return false
    if (mes != null && mes !== '' && Number(c.fecha.slice(5, 7)) - 1 !== Number(mes)) return false
    return true
  })
}

export function indicadores(campanas, hoy = hoyISO()) {
  const vigentes = campanas.filter((c) => !c.cancelada)
  const realizadas = vigentes.filter((c) => c.fecha <= hoy)
  const proximas = vigentes.filter((c) => c.fecha > hoy)
  const evaluadas = realizadas.filter((c) => c.evaluacion?.cerrada)
  // El control y el envío solo se exigen a campañas gestionadas aquí, no a las importadas del histórico.
  const gestionadas = realizadas.filter((c) => !c.historico)

  let aptos = 0, diferidos = 0, reacciones = 0
  for (const c of evaluadas) {
    aptos += Number(c.evaluacion.aptos || 0)
    diferidos += Number(c.evaluacion.diferidos || 0)
    reacciones += Number(c.evaluacion.reacciones || 0)
  }
  const donantes = aptos + diferidos

  const conControl = gestionadas.filter((c) => estadoControl(c).cumpleMinimo).length
  const todasLecturas = gestionadas.flatMap(lecturas)
  const lecturasFuera = todasLecturas.filter((l) => l.tempOk === false || l.humOk === false).length
  const conEnvio = gestionadas.filter((c) => c.envio?.salida && c.envio?.recibido)

  return {
    programadas: vigentes.length,
    realizadas: realizadas.length,
    proximas: proximas.length,
    canceladas: campanas.length - vigentes.length,
    evaluadas: evaluadas.length,
    evaluacionesPendientes: realizadas.length - evaluadas.length,
    donantes, aptos, diferidos, reacciones,
    pctAptos: pct(aptos, donantes),
    pctDiferidos: pct(diferidos, donantes),
    reaccionesPor100: pct(reacciones, donantes),
    donantesPorCampana: evaluadas.length ? donantes / evaluadas.length : null,
    gestionadas: gestionadas.length,
    pctControl: pct(conControl, gestionadas.length),
    conControl,
    lecturas: todasLecturas.length,
    lecturasFuera,
    pctLecturasEnRango: pct(todasLecturas.length - lecturasFuera, todasLecturas.length),
    pctInventario: pct(gestionadas.filter((c) => c.inventario?.cerrado).length, gestionadas.length),
    pctSihevi: pct(vigentes.filter((c) => !c.historico && c.sihevi?.registrada).length, vigentes.filter((c) => !c.historico).length),
    pctEvaluadas: pct(evaluadas.length, realizadas.length),
    enviosConDiferencia: conEnvio.filter((c) => diferenciasEnvio(c).length).length,
    envios: conEnvio.length,
    pctCerradas: pct(gestionadas.filter(estaCerrada).length, gestionadas.length),
    ...costos(vigentes),
  }
}

// El costo por donante solo usa campañas que tienen a la vez costos y evaluación.
export function costos(campanas) {
  const con = campanas.filter((c) => !c.cancelada && c.costos?.registrado)
  const porRubro = COSTOS.map((k) => ({ ...k, valor: con.reduce((s, c) => s + subtotalCosto(c.costos.items?.[k.id]), 0) }))
  const total = porRubro.reduce((s, r) => s + r.valor, 0)
  const ambas = con.filter((c) => c.evaluacion?.cerrada)
  const aptos = ambas.reduce((s, c) => s + Number(c.evaluacion.aptos || 0), 0)
  const costoAmbas = ambas.reduce((s, c) => s + totalCostos(c.costos), 0)
  return {
    costoTotal: con.length ? total : null,
    campanasConCostos: con.length,
    costoPorCampana: con.length ? total / con.length : null,
    costoPorAceptado: aptos ? costoAmbas / aptos : null,
    costosPorRubro: porRubro,
  }
}

export function seriePorMes(campanas) {
  const meses = Array.from({ length: 12 }, (_, m) => ({ mes: m, aptos: 0, diferidos: 0, campanas: 0 }))
  for (const c of campanas) {
    if (c.cancelada) continue
    const m = meses[Number(c.fecha.slice(5, 7)) - 1]
    m.campanas++
    if (c.evaluacion?.cerrada) {
      m.aptos += Number(c.evaluacion.aptos || 0)
      m.diferidos += Number(c.evaluacion.diferidos || 0)
    }
  }
  return meses
}

export function rankingSitios(campanas, n = 8) {
  const mapa = new Map()
  for (const c of campanas) {
    if (c.cancelada || !c.evaluacion?.cerrada) continue
    const clave = c.nombre.trim().toUpperCase()
    const r = mapa.get(clave) ?? { nombre: c.nombre.trim(), jornadas: 0, donantes: 0, aptos: 0 }
    r.jornadas++
    r.donantes += totalDonantes(c.evaluacion)
    r.aptos += Number(c.evaluacion.aptos || 0)
    mapa.set(clave, r)
  }
  return [...mapa.values()]
    .map((r) => ({ ...r, promedio: r.donantes / r.jornadas }))
    .sort((a, b) => b.donantes - a.donantes)
    .slice(0, n)
}

export function desempenoPersonal(campanas, personal = []) {
  const mapa = new Map()
  const fila = (id) => {
    if (!mapa.has(id)) {
      const p = personal.find((x) => x.id === id)
      mapa.set(id, { id, nombre: p?.nombre ?? id, rol: p?.rol ?? '', campanas: 0, criterios: Object.fromEntries(CRITERIOS.map((k) => [k.id, { B: 0, R: 0, M: 0 }])) })
    }
    return mapa.get(id)
  }
  for (const c of campanas) {
    if (c.cancelada) continue
    for (const id of [...(c.bacteriologos ?? []), ...(c.auxiliares ?? [])]) fila(id).campanas++
    for (const [id, notas] of Object.entries(c.evaluacion?.empleados ?? {})) {
      for (const [crit, v] of Object.entries(notas)) {
        const destino = fila(id).criterios[crit]
        if (destino && v in destino) destino[v]++
      }
    }
  }
  return [...mapa.values()]
    .map((f) => {
      let total = 0, buenas = 0
      for (const k of Object.values(f.criterios)) { total += k.B + k.R + k.M; buenas += k.B }
      return { ...f, calificaciones: total, pctBuena: pct(buenas, total) }
    })
    .sort((a, b) => b.campanas - a.campanas)
}
