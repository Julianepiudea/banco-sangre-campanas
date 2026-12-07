import { test } from 'node:test'
import assert from 'node:assert/strict'
import { agregarUsuario, cambiarContrasena, crearBoveda, desbloquear, generarContrasenaTemporal, validarContrasena } from '../src/lib/crypto.js'
import { pendientes, construirLectura, cruces, corregir, diferenciasEnvio, enRango, estadoControl, etapas, franjaDeHora, rangoTransporte, transporteFueraDeRango, validarEvaluacion, validarLectura } from '../src/lib/rules.js'
import { indicadores, rankingSitios, seriePorMes } from '../src/lib/kpis.js'
import { aCSV, celda } from '../src/lib/export.js'
import { aplicarParche, crearStore } from '../src/lib/store.js'
import { ErrorConflicto, ErrorRed } from '../src/lib/github.js'
import { generarDemo } from '../src/lib/demo.js'

// ---------- Bóveda ----------
const crear = async () => {
  const { boveda, claves } = await crearBoveda({ tokenLectura: 'tok-r', tokenEscritura: 'tok-w' })
  boveda.iter = 1000 // solo para que las pruebas sean rápidas
  return { boveda, claves }
}

test('el rol consulta solo obtiene el token de lectura', async () => {
  const { boveda, claves } = await crear()
  await agregarUsuario(boveda, { usuario: 'ana', nombre: 'Ana', rol: 'registro', contrasena: 'una frase larga' }, claves)
  await agregarUsuario(boveda, { usuario: 'luis', nombre: 'Luis', rol: 'consulta', contrasena: 'otra frase larga' }, claves)
  const ana = await desbloquear(boveda, 'ANA ', 'una frase larga')
  assert.deepEqual(ana.tokens, { read: 'tok-r', write: 'tok-w' })
  const luis = await desbloquear(boveda, 'luis', 'otra frase larga')
  assert.deepEqual(luis.tokens, { read: 'tok-r' })
  assert.equal(luis.claves.write, undefined)
})

test('contraseña errada o usuario inexistente dan el mismo error', async () => {
  const { boveda, claves } = await crear()
  await agregarUsuario(boveda, { usuario: 'ana', nombre: 'Ana', rol: 'admin', contrasena: 'una frase larga' }, claves)
  await assert.rejects(desbloquear(boveda, 'ana', 'equivocada larga'), /credenciales/)
  await assert.rejects(desbloquear(boveda, 'nadie', 'equivocada larga'), /credenciales/)
})

test('la bóveda pública no expone tokens, usuarios ni nombres', async () => {
  const { boveda, claves } = await crear()
  await agregarUsuario(boveda, { usuario: 'ana.perez', nombre: 'Ana Pérez', rol: 'admin', contrasena: 'una frase larga' }, claves)
  const t = JSON.stringify(boveda)
  for (const secreto of ['tok-r', 'tok-w', 'ana.perez', 'Ana', 'admin']) assert.ok(!t.includes(secreto), secreto)
})

test('una entrada copiada a otro usuario no abre', async () => {
  const { boveda, claves } = await crear()
  const a = await agregarUsuario(boveda, { usuario: 'ana', nombre: 'A', rol: 'admin', contrasena: 'una frase larga' }, claves)
  const b = await agregarUsuario(boveda, { usuario: 'luis', nombre: 'L', rol: 'consulta', contrasena: 'otra frase larga' }, claves)
  boveda.usuarios[b] = boveda.usuarios[a]
  await assert.rejects(desbloquear(boveda, 'luis', 'una frase larga'), /credenciales/)
})

test('cambiar contraseña invalida la anterior y exige longitud', async () => {
  const { boveda, claves } = await crear()
  await agregarUsuario(boveda, { usuario: 'ana', nombre: 'A', rol: 'registro', contrasena: 'temporal temporal' }, claves)
  const s = await desbloquear(boveda, 'ana', 'temporal temporal')
  assert.equal(s.debeCambiar, true)
  await assert.rejects(cambiarContrasena(boveda, s, 'corta'))
  await cambiarContrasena(boveda, s, 'mi nueva frase secreta')
  await assert.rejects(desbloquear(boveda, 'ana', 'temporal temporal'), /credenciales/)
  const n = await desbloquear(boveda, 'ana', 'mi nueva frase secreta')
  assert.equal(n.debeCambiar, false)
  assert.equal(n.tokens.write, 'tok-w')
})

test('consulta no queda atrapada en el cambio obligatorio de contraseña', async () => {
  const { boveda, claves } = await crear()
  await agregarUsuario(boveda, { usuario: 'ext', nombre: 'E', rol: 'consulta', contrasena: 'temporal temporal', debeCambiar: true }, claves)
  assert.equal((await desbloquear(boveda, 'ext', 'temporal temporal')).debeCambiar, false)
})

test('validación de contraseñas', () => {
  assert.ok(validarContrasena('corta'))
  assert.ok(validarContrasena('aaaaaaaaaaaaaaaa'))
  assert.ok(validarContrasena('123456789012'))
  assert.equal(validarContrasena('gota de sangre roja'), null)
  assert.equal(generarContrasenaTemporal().length, 16)
})

// ---------- Regla: mínimo 1, máximo 3 lecturas ----------
const lectura = { hora: '09:00', temp: '20', hum: '50' }
const hoy = '2026-11-04'
const leida = construirLectura(lectura, { rangoTemp: { min: 15, max: 24 }, rangoHum: { min: null, max: null }, corrTemp: 0, corrHum: 0, firma: 'x', at: 'y' })

test('no se admite una cuarta lectura ni repetir franja', () => {
  const c = { fecha: hoy, temperaturas: { manana: leida, tarde: leida, noche: leida } }
  assert.equal(estadoControl(c).total, 3)
  assert.equal(estadoControl(c).completo, true)
  assert.ok(validarLectura(c, 'manana', lectura, { hoy }).general)
  assert.ok(validarLectura({ fecha: hoy, temperaturas: { manana: leida } }, 'manana', lectura, { hoy }).general)
  assert.deepEqual(validarLectura({ fecha: hoy, temperaturas: { manana: leida } }, 'tarde', lectura, { hoy }), {})
  assert.deepEqual(validarLectura(c, 'manana', lectura, { hoy, corrigiendo: true }), {})
})

test('no se registran lecturas en fecha futura ni valores imposibles', () => {
  assert.ok(validarLectura({ fecha: '2026-12-01' }, 'manana', lectura, { hoy }).general)
  assert.ok(validarLectura({ fecha: hoy }, 'manana', { ...lectura, hum: '140' }, { hoy }).hum)
  assert.ok(validarLectura({ fecha: hoy }, 'manana', { ...lectura, temp: '' }, { hoy }).temp)
})

test('sin lectura no se puede cerrar la evaluación; el histórico está exento', () => {
  const ev = { aptos: 10, diferidos: 2, reacciones: 0 }
  assert.equal(validarEvaluacion({ fecha: hoy }, ev, { hoy }).length, 1)
  assert.equal(validarEvaluacion({ fecha: hoy, temperaturas: { tarde: leida } }, ev, { hoy }).length, 0)
  assert.equal(validarEvaluacion({ fecha: hoy, historico: true }, ev, { hoy }).length, 0)
})

test('lo fuera de rango sale de pendientes cuando alguien lo revisa', () => {
  const fuera = { ...leida, tempOk: false }
  const base = { id: 'x', nombre: 'X', fecha: '2026-10-01', temperaturas: { manana: fuera }, evaluacion: { cerrada: true } }
  const textos = (c) => pendientes([c], hoy).map((p) => p.texto).join()
  assert.match(textos(base), /fuera de rango/)
  assert.doesNotMatch(textos({ ...base, controlRevisadoPor: 'Calidad' }), /fuera de rango/)
  const envio = { salida: { unidades: 5 }, recibido: { unidades: 4 } }
  assert.match(textos({ ...base, controlRevisadoPor: 'C', envio }), /Diferencias/)
  assert.doesNotMatch(textos({ ...base, controlRevisadoPor: 'C', envio: { ...envio, revisadoPor: 'C' } }), /Diferencias/)
})

test('corrección y rango', () => {
  assert.equal(corregir('24.5', '-0.6'), 23.9)
  assert.equal(corregir('', 1), null)
  assert.equal(enRango(24, { min: 15, max: 24 }), true)
  assert.equal(enRango(24.1, { min: 15, max: 24 }), false)
  assert.equal(enRango(50, { min: null, max: null }), null, 'sin rango no hay veredicto')
  const l = construirLectura({ hora: '13:00', temp: '24.5', hum: '50' }, { rangoTemp: { min: 15, max: 24 }, rangoHum: null, corrTemp: -1, corrHum: 0, firma: 'x', at: 'y' })
  assert.equal(l.tempCorr, 23.5)
  assert.equal(l.tempOk, true, 'se evalúa el valor corregido, no el leído')
  assert.equal(franjaDeHora('11:59'), 'manana')
  assert.equal(franjaDeHora('12:00'), 'tarde')
  assert.equal(franjaDeHora('18:00'), 'noche')
})

test('rangos de transporte FO-BS-105', () => {
  assert.deepEqual([rangoTransporte({ compocool: true }).min, rangoTransporte({ compocool: true }).max], [18, 22])
  assert.equal(rangoTransporte({ nevera: true, pilas: true }).max, 10)
  assert.equal(rangoTransporte({ nevera: true }).min, 19)
  assert.equal(rangoTransporte({}), null)
  assert.equal(transporteFueraDeRango({ temperatura: '12', medios: { nevera: true, pilas: true } }), true)
  assert.equal(transporteFueraDeRango({ temperatura: '6', medios: { nevera: true, pilas: true } }), false)
})

test('detecta diferencias entre envío y recibido', () => {
  const salida = { unidades: 20, tubos: 40, aceptados: 20, diferidos: 3 }
  assert.deepEqual(diferenciasEnvio({ envio: { salida, recibido: { ...salida } } }), [])
  const d = diferenciasEnvio({ envio: { salida, recibido: { ...salida, unidades: 19 } } })
  assert.deepEqual(d, [{ campo: 'unidades', enviado: 20, recibido: 19 }])
})

test('detecta cruces de personal solo si los horarios se solapan', () => {
  const a = { id: 'a', fecha: hoy, horaInicio: '08:00', horaFin: '12:00', bacteriologos: ['p1'], auxiliares: [] }
  const b = { id: 'b', nombre: 'B', fecha: hoy, horaInicio: '11:00', horaFin: '15:00', bacteriologos: ['p1'], auxiliares: [] }
  const tarde = { ...b, horaInicio: '13:00', horaFin: '15:00' }
  assert.equal(cruces(a, [a, b]).length, 1)
  assert.equal(cruces(a, [a, tarde]).length, 0)
  assert.equal(cruces(a, [a, { ...b, cancelada: true }]).length, 0)
})

// ---------- Indicadores ----------
test('indicadores: no cuenta canceladas y excluye el histórico del cumplimiento', () => {
  const base = { fecha: '2026-03-01', nombre: 'X' }
  const k = indicadores([
    { ...base, id: 1, evaluacion: { cerrada: true, aptos: 8, diferidos: 2, reacciones: 1 }, temperaturas: { manana: leida } },
    { ...base, id: 2, nombre: 'x ', evaluacion: { cerrada: true, aptos: 10, diferidos: 0, reacciones: 0 }, historico: true },
    { ...base, id: 3 },
    { ...base, id: 4, cancelada: true, evaluacion: { cerrada: true, aptos: 99, diferidos: 99 } },
    { ...base, id: 5, fecha: '2027-01-01' },
  ], hoy)
  assert.equal(k.donantes, 20)
  assert.equal(k.aptos, 18)
  assert.equal(k.pctDiferidos, 10)
  assert.equal(k.reaccionesPor100, 5)
  assert.equal(k.realizadas, 3)
  assert.equal(k.proximas, 1)
  assert.equal(k.canceladas, 1)
  assert.equal(k.gestionadas, 2)
  assert.equal(k.pctControl, 50)
  assert.equal(k.evaluacionesPendientes, 1)
})

test('sin datos los indicadores quedan vacíos, no en cero ni NaN', () => {
  const k = indicadores([], hoy)
  assert.equal(k.pctAptos, null)
  assert.equal(k.pctControl, null)
  assert.equal(k.donantesPorCampana, null)
})

test('ranking agrupa el mismo sitio aunque cambien mayúsculas y serie suma por mes', () => {
  const r = rankingSitios([
    { nombre: 'Coltejer', fecha: '2026-01-02', evaluacion: { cerrada: true, aptos: 5, diferidos: 1 } },
    { nombre: 'COLTEJER ', fecha: '2026-02-02', evaluacion: { cerrada: true, aptos: 3, diferidos: 1 } },
  ])
  assert.equal(r.length, 1)
  assert.equal(r[0].donantes, 10)
  assert.equal(r[0].promedio, 5)
  const s = seriePorMes([{ fecha: '2026-02-02', evaluacion: { cerrada: true, aptos: 3, diferidos: 1 } }])
  assert.equal(s[1].aptos, 3)
  assert.equal(s[0].campanas, 0)
})

// ---------- Exportación ----------
test('CSV neutraliza fórmulas y escapa separadores', () => {
  assert.equal(celda('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
  assert.equal(celda('+57 300'), "'+57 300")
  assert.equal(celda('Calle 1; piso 2'), '"Calle 1; piso 2"')
  assert.ok(aCSV([['a', 'b']]).startsWith('﻿a;b'))
})

// ---------- Sincronización ----------
function backendFalso(inicial = {}) {
  const archivos = new Map(Object.entries(inicial))
  let n = 0
  const b = {
    fallosRed: 0,
    escrituras: 0,
    archivos,
    async cargar() { return { campanas: [...archivos].filter(([p]) => p !== 'config.json').map(([path, v]) => ({ path, ...structuredClone(v) })), config: null } },
    async leer(p) { return archivos.has(p) ? structuredClone(archivos.get(p)) : null },
    async escribir(p, data, sha) {
      if (b.fallosRed > 0) { b.fallosRed--; throw new ErrorRed('sin red') }
      if ((archivos.get(p)?.sha ?? null) !== (sha ?? null)) throw new ErrorConflicto('x')
      const nuevo = `s${++n}`
      archivos.set(p, { sha: nuevo, data: structuredClone(data) })
      b.escrituras++
      return { sha: nuevo }
    },
  }
  return b
}
const camp = { id: 'c1', nombre: 'C', fecha: '2026-03-01' }
const RUTA = 'campanas/2026/c1.json'

test('dos personas editan partes distintas y ninguna pisa a la otra', async () => {
  const b = backendFalso({ [RUTA]: { sha: 's0', data: { ...camp, historial: [] } } })
  const s = crearStore({ backend: b, sesion: { nombre: 'Yo' } })
  await s.cargar()
  // Otra persona guarda primero, sin que este equipo lo sepa.
  b.archivos.set(RUTA, { sha: 'ajeno', data: { ...camp, historial: [], temperaturas: { manana: { temp: 20 } } } })
  s.parchar('c1', { 'temperaturas.tarde': { temp: 21 } }, 'Lectura tarde')
  await new Promise((r) => setTimeout(r, 5))
  const final = b.archivos.get(RUTA).data
  assert.equal(final.temperaturas.manana.temp, 20)
  assert.equal(final.temperaturas.tarde.temp, 21)
  assert.equal(final.historial.length, 1)
  assert.equal(s.getState().cola.length, 0)
})

test('sin internet la cola se conserva y se envía al volver', async () => {
  const b = backendFalso({ [RUTA]: { sha: 's0', data: { ...camp, historial: [] } } })
  const s = crearStore({ backend: b, sesion: { nombre: 'Yo' } })
  await s.cargar()
  b.fallosRed = 1
  s.parchar('c1', { observaciones: 'uno' }, 'Cambio')
  await new Promise((r) => setTimeout(r, 5))
  assert.equal(s.getState().red, 'sin-conexion')
  assert.equal(s.getState().cola.length, 1)
  assert.equal(s.getState().campanas.c1.data.observaciones, 'uno', 'se ve de inmediato')
  await s.enviar()
  assert.equal(s.getState().cola.length, 0)
  assert.equal(b.archivos.get(RUTA).data.observaciones, 'uno')
})

test('un cambio creado sin red llega al repositorio y conserva su historial', async () => {
  const b = backendFalso()
  const s = crearStore({ backend: b, sesion: { nombre: 'Yo' } })
  await s.cargar()
  b.fallosRed = 1
  s.crear({ ...camp }, 'Programada')
  s.parchar('c1', { observaciones: 'x' }, 'Nota')
  await new Promise((r) => setTimeout(r, 5))
  await s.enviar()
  const f = b.archivos.get(RUTA).data
  assert.equal(f.observaciones, 'x')
  assert.deepEqual(f.historial.map((h) => h.accion), ['Programada', 'Nota'])
  assert.equal(s.getState().cola.length, 0)
})

test('recargar no pierde lo que sigue en cola', async () => {
  const b = backendFalso({ [RUTA]: { sha: 's0', data: { ...camp, historial: [] } } })
  const s = crearStore({ backend: b, sesion: { nombre: 'Yo' } })
  await s.cargar()
  b.fallosRed = 99
  s.parchar('c1', { observaciones: 'pendiente' }, 'Nota')
  await new Promise((r) => setTimeout(r, 5))
  await s.cargar({ silencioso: true })
  assert.equal(s.getState().campanas.c1.data.observaciones, 'pendiente')
})

test('parche por ruta no altera el original', () => {
  const o = { a: { b: 1 } }
  const r = aplicarParche(o, { 'a.c': 2, 'x.y.z': 3 })
  assert.deepEqual(r, { a: { b: 1, c: 2 }, x: { y: { z: 3 } } })
  assert.deepEqual(o, { a: { b: 1 } })
})

test('la demostración genera datos válidos y sin correos ni teléfonos reales', () => {
  const { campanas } = generarDemo('2026-11-04')
  assert.ok(campanas.length > 30)
  assert.ok(campanas.some((c) => c.fecha === '2026-11-04'))
  for (const c of campanas) {
    assert.match(c.contacto.correo, /\.invalid$/)
    assert.equal(c.contacto.telefono, '300 000 0000')
    if (c.fecha === '2026-11-04') continue
    assert.ok(Object.keys(c.temperaturas ?? {}).length <= 3)
  }
})

test('etapas: lo vencido solo aparece después de la fecha', () => {
  const c = { fecha: '2026-11-03' }
  const e = etapas(c, '2026-11-04')
  assert.equal(e.find((x) => x.id === 'evaluacion').vencido, true)
  assert.equal(etapas({ fecha: '2026-11-10' }, '2026-11-04').some((x) => x.vencido), false)
})

// ---------- Solicitudes de diciembre 2026 ----------
import { describirCambios, estadoCampana, estaCerrada, faltantesCierre, mensajeAgradecimiento, numeroWhatsApp, requisitosCierre, sitiosParaVolver, sumarMeses, totalCostos } from '../src/lib/rules.js'
import { permitido } from '../src/lib/catalogos.js'
import { costos } from '../src/lib/kpis.js'

const completa = (extra = {}) => ({
  id: 'c', nombre: 'Sitio', fecha: '2026-11-01', sihevi: { registrada: true }, contacto: { nombre: 'Ana Ruiz', telefono: '300 123 4567' },
  inventario: { cerrado: true }, temperaturas: { manana: { tempOk: true, humOk: null } },
  envio: { salida: { unidades: 5 }, recibido: { unidades: 5 } }, evaluacion: { cerrada: true, aptos: 20, diferidos: 4 },
  costos: { registrado: true, items: { refrigerios: { cantidad: '24', valor: '3000' }, transporte: { cantidad: '', valor: '100000' } } }, ...extra,
})

test('no se puede cerrar si falta algún dato', () => {
  assert.deepEqual(faltantesCierre(completa(), '2026-11-04'), [])
  assert.deepEqual(faltantesCierre(completa({ costos: undefined }), '2026-11-04').map((r) => r.id), ['costos'])
  assert.deepEqual(faltantesCierre(completa({ contacto: { nombre: 'Ana' } }), '2026-11-04').map((r) => r.id), ['contacto'])
  assert.ok(faltantesCierre(completa(), '2026-10-30').some((r) => r.id === 'fecha'), 'no se cierra antes de realizarse')
  const fuera = completa({ temperaturas: { manana: { tempOk: false } } })
  assert.deepEqual(faltantesCierre(fuera, '2026-11-04').map((r) => r.id), ['temperaturaRev'])
  const difs = completa({ envio: { salida: { unidades: 5 }, recibido: { unidades: 4 } } })
  assert.deepEqual(faltantesCierre(difs, '2026-11-04').map((r) => r.id), ['envioRev'])
})

test('solo el cierre explícito cierra la campaña; el histórico sigue cerrando con su evaluación', () => {
  assert.equal(estadoCampana(completa(), '2026-11-04').id, 'lista')
  assert.equal(estadoCampana(completa({ cierre: { at: 'x', por: 'y' } }), '2026-11-04').id, 'cerrada')
  assert.equal(estadoCampana(completa({ cierre: null }), '2026-11-04').id, 'lista', 'reabierta')
  assert.equal(estaCerrada({ historico: true, evaluacion: { cerrada: true } }), true)
  assert.equal(requisitosCierre({ historico: true, evaluacion: {} }).length, 1)
})

test('permisos: Administración todo, Consulta nada, Registro según la configuración', () => {
  assert.equal(permitido('admin', 'cancelar', { registro: {} }), true)
  assert.equal(permitido('consulta', 'programar', { registro: {} }), false)
  assert.equal(permitido('registro', 'cancelar', { registro: {} }), false, 'por defecto Registro no cancela')
  assert.equal(permitido('registro', 'editar', undefined), false, 'por defecto Registro no edita')
  assert.equal(permitido('registro', 'programar', undefined), true)
  assert.equal(permitido('registro', 'cancelar', { registro: { cancelar: true } }), true)
  assert.equal(permitido('registro', 'diligenciar', { registro: { diligenciar: false } }), false)
})

test('el store no concede permisos a quien solo lee', async () => {
  const s = crearStore({ backend: { soloLectura: true, cargar: async () => ({ campanas: [], config: null }) }, sesion: { rol: 'admin' }, configInicial: {} })
  assert.equal(s.puede('programar'), false)
  const r = crearStore({ backend: { cargar: async () => ({ campanas: [], config: null }) }, sesion: { rol: 'registro' }, configInicial: { permisos: { registro: { cancelar: true } } } })
  assert.equal(r.puede('cancelar'), true)
  assert.equal(r.puede('auditar'), false)
})

test('sitios para volver: seis meses sin jornada y sin otra programada', () => {
  assert.equal(sumarMeses('2026-08-31', 6), '2027-02-28')
  assert.equal(sumarMeses('2026-05-15', 6), '2026-11-15')
  const c = (id, nombre, fecha, extra) => ({ id, nombre, fecha, ...extra })
  const lista = sitiosParaVolver([
    c(1, 'Colegio A', '2026-05-01'),
    c(2, 'colegio  a', '2026-02-01'),
    c(3, 'Empresa B', '2026-05-01'), c(4, 'Empresa B', '2027-01-10'),
    c(5, 'Clínica C', '2026-08-01'),
    c(6, 'Parque D', '2026-04-01'), c(7, 'Parque D', '2026-12-20', { cancelada: true }),
  ], '2026-12-07')
  assert.deepEqual(lista.map((x) => x.c.id), [6, 1], 'sin B (programada), sin C (reciente); D aunque su próxima esté cancelada')
  assert.equal(sitiosParaVolver([c(1, 'X', '2026-06-07')], '2026-12-07').length, 1, 'el día exacto ya cuenta')
  assert.equal(sitiosParaVolver([c(1, 'X', '2026-06-08')], '2026-12-07').length, 0)
})

test('costos: subtotales, total y costo por donante aceptado', () => {
  assert.equal(totalCostos(completa().costos), 24 * 3000 + 100000)
  const k = costos([completa(), completa({ cancelada: true }), completa({ evaluacion: undefined })])
  assert.equal(k.campanasConCostos, 2)
  assert.equal(k.costoTotal, 2 * 172000)
  assert.equal(k.costoPorAceptado, 172000 / 20, 'solo campañas con evaluación entran al costo por donante')
  assert.equal(costos([]).costoTotal, null)
})

test('agradecimiento: cifras del contacto y número de WhatsApp colombiano', () => {
  const m = mensajeAgradecimiento(completa(), '')
  assert.match(m, /Hola, Ana\./)
  assert.match(m, /20 donantes aceptados y 4 diferidos/)
  assert.match(m, /24 personas/)
  assert.equal(mensajeAgradecimiento(completa(), '{sitio}: {aceptados}/{diferidos} {otro}'), 'Sitio: 20/4 {otro}')
  assert.equal(numeroWhatsApp('300 123 4567'), '573001234567')
  assert.equal(numeroWhatsApp('+57 300 123 4567'), '573001234567')
  assert.equal(numeroWhatsApp('604 444 1234'), null, 'un fijo no sirve para WhatsApp')
})

test('la auditoría registra qué cambió, con valor anterior y nuevo', () => {
  const p = describirCambios(
    { direccion: 'Calle 1', contacto: { telefono: '1' }, auxiliares: ['a1'] },
    { direccion: 'Calle 2', contacto: { telefono: '2' }, auxiliares: ['a2'] },
    (id) => ({ a1: 'Sofía', a2: 'Jorge' })[id],
  )
  assert.deepEqual(p, ['Dirección: «Calle 1» → «Calle 2»', 'Teléfono del responsable: «1» → «2»', 'Auxiliares: entra Jorge; sale Sofía'])
})
