import { useState } from 'react'
import { useEstado } from '../App.jsx'
import { Campo, CampoClave, Hoja, Icon, Segmentos, useAviso } from '../ui.jsx'
import { PERMISOS, permitido, PLANTILLA_AGRADECIMIENTO, rolesPersonal, rolesUsuario } from '../lib/catalogos.js'
import { mensajeAgradecimiento } from '../lib/rules.js'
import { agregarUsuario, cambiarContrasena, generarContrasenaTemporal, idUsuario, MIN_CONTRASENA, sellarTokens, validarContrasena } from '../lib/crypto.js'
import { descargar } from '../lib/export.js'

const iniciales = (n) => n.trim().split(/\s+/).map((p) => p[0]?.toUpperCase()).join('').slice(0, 3)

export function Ajustes({ store }) {
  const { config, campanas } = useEstado(store)
  const rol = store.sesion?.rol
  const admin = rol === 'admin'
  const demo = !!store.backend.demo
  return (
    <>
      <header className="cab"><div><p className="cab-sup">Administración</p><h1>Ajustes</h1></div></header>
      <div className="pila-grande">
        {!demo && !store.soloLectura() && <MiContrasena store={store} />}
        <Rangos store={store} rangos={config.data.rangos} editable={admin} />
        <Personal store={store} personal={config.data.personal ?? []} editable={admin} />
        {admin && !demo && <Usuarios store={store} usuarios={config.data.usuarios ?? []} />}
        <Permisos store={store} permisos={config.data.permisos} editable={admin} />
        <Seguimiento store={store} config={config.data} editable={admin} />
        {admin && (
          <section className="tarjeta">
            <h2>Copia de seguridad</h2>
            <p className="suave">Descargue todos los datos. Trátelos como información confidencial: incluyen nombres y teléfonos.</p>
            <button className="btn btn-sec" onClick={() => descargar(`respaldo-campanas-${new Date().toISOString().slice(0, 10)}.json`,
              JSON.stringify({ config: config.data, campanas: Object.values(campanas).map((r) => r.data) }, null, 2), 'application/json')}>
              <Icon n="descargar" s={17} /> Descargar respaldo
            </button>
          </section>
        )}
        {admin && !demo && <RotarTokens store={store} />}
      </div>
    </>
  )
}

function Rangos({ store, rangos, editable }) {
  const avisar = useAviso()
  const [f, setF] = useState(() => ({
    tMin: rangos?.temp?.min ?? '', tMax: rangos?.temp?.max ?? '', hMin: rangos?.hum?.min ?? '', hMax: rangos?.hum?.max ?? '',
    corrTemp: rangos?.corrTemp ?? 0, corrHum: rangos?.corrHum ?? 0,
  }))
  const [error, setError] = useState(null)
  const c = (k) => ({ type: 'number', step: '0.1', value: f[k], disabled: !editable, onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const guardar = () => {
    const n = (v) => (v === '' ? null : Number(v))
    const r = { temp: { min: n(f.tMin), max: n(f.tMax) }, hum: { min: n(f.hMin), max: n(f.hMax) }, corrTemp: Number(f.corrTemp || 0), corrHum: Number(f.corrHum || 0) }
    if (r.temp.min == null || r.temp.max == null || r.temp.min >= r.temp.max) return setError('Revise el rango de temperatura.')
    if ((r.hum.min == null) !== (r.hum.max == null) || (r.hum.min != null && r.hum.min >= r.hum.max)) return setError('Revise el rango de humedad: complete ambos valores.')
    setError(null)
    store.parcharConfig({ rangos: r }, 'Rangos de temperatura y humedad')
    avisar('Rangos guardados. Se aplican a las lecturas nuevas.')
  }
  return (
    <section className="tarjeta pila">
      <div>
        <h2>Rangos de control ambiental</h2>
        <p className="suave">Temperatura: 15 a 24 °C según el Lineamiento INS 2019. Humedad: los documentos no indican un valor; debe definirlo Calidad. Las lecturas ya firmadas conservan el rango con que se tomaron.</p>
      </div>
      <div className="rejilla-4">
        <Campo etiqueta="Temp. mínima (°C)"><input {...c('tMin')} /></Campo>
        <Campo etiqueta="Temp. máxima (°C)"><input {...c('tMax')} /></Campo>
        <Campo etiqueta="Humedad mínima (%)"><input {...c('hMin')} /></Campo>
        <Campo etiqueta="Humedad máxima (%)"><input {...c('hMax')} /></Campo>
        <Campo etiqueta="Corrección temp." ayuda="Valor por defecto del equipo"><input {...c('corrTemp')} /></Campo>
        <Campo etiqueta="Corrección humedad" ayuda="Valor por defecto del equipo"><input {...c('corrHum')} /></Campo>
      </div>
      {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
      {editable && <div><button className="btn btn-pri" onClick={guardar}>Guardar rangos</button></div>}
    </section>
  )
}

function Personal({ store, personal, editable }) {
  const [nuevo, setNuevo] = useState({ nombre: '', rol: 'auxiliar' })
  const agregar = (e) => {
    e.preventDefault()
    const nombre = nuevo.nombre.trim()
    if (!nombre) return
    const id = crypto.randomUUID().slice(0, 8)
    store.parcharConfig({ personal: [...personal, { id, nombre, iniciales: iniciales(nombre), rol: nuevo.rol, activo: true }] }, `Personal: agregada ${nombre}`)
    setNuevo({ ...nuevo, nombre: '' })
  }
  const actualizar = (id, p, accion) => store.parcharConfig({ personal: personal.map((x) => (x.id === id ? { ...x, ...p } : x)) }, accion)
  return (
    <section className="tarjeta pila">
      <div><h2>Personal de campañas</h2><p className="suave">Las iniciales son las que aparecen en el calendario.</p></div>
      <ul className="lista-personal">
        {personal.filter((p) => p.activo !== false).map((p) => (
          <li key={p.id}>
            <span className="equipo-ini">{p.iniciales}</span>
            <span className="lp-nombre"><strong>{p.nombre}</strong><small>{rolesPersonal.find((r) => r.id === p.rol)?.nombre}</small></span>
            {editable && (
              <input className="lp-ini" aria-label={`Iniciales de ${p.nombre}`} defaultValue={p.iniciales} maxLength={3}
                onBlur={(e) => { const v = e.target.value.trim().toUpperCase(); if (v && v !== p.iniciales) actualizar(p.id, { iniciales: v }, `Iniciales de ${p.nombre}: ${v}`) }} />
            )}
            {editable && (
              <button className="btn-icono" aria-label={`Quitar a ${p.nombre}`} title="Quitar (su histórico se conserva)"
                onClick={() => actualizar(p.id, { activo: false }, `Personal: retirada ${p.nombre}`)}><Icon n="x" s={16} /></button>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <form className="fila-form" onSubmit={agregar}>
          <Campo etiqueta="Nombre completo"><input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></Campo>
          <div><span className="campo-et">Rol</span><Segmentos nombre="Rol" valor={nuevo.rol} onChange={(v) => setNuevo({ ...nuevo, rol: v })} opciones={rolesPersonal} /></div>
          <button className="btn btn-sec" disabled={!nuevo.nombre.trim()}><Icon n="mas" s={16} /> Agregar</button>
        </form>
      )}
    </section>
  )
}

function MiContrasena({ store }) {
  const avisar = useAviso()
  const [abierta, setAbierta] = useState(false)
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const guardar = async () => {
    const fallo = validarContrasena(a)
    if (fallo) return setError(fallo)
    if (a !== b) return setError('Las contraseñas no coinciden.')
    setOcupado(true)
    try {
      const { sha, data } = await store.backend.leerBoveda()
      await cambiarContrasena(data, store.sesion, a)
      await store.backend.escribirBoveda(data, sha, 'Cambio de contraseña')
      avisar('Contraseña actualizada')
      setAbierta(false); setA(''); setB(''); setError(null)
    } catch (e) { setError(e.message) } finally { setOcupado(false) }
  }
  return (
    <section className="tarjeta">
      <h2>Mi contraseña</h2>
      <p className="suave">Nadie puede recuperarla si se pierde; solo Administración puede crear una temporal.</p>
      <button className="btn btn-sec" onClick={() => setAbierta(true)}><Icon n="candado" s={16} /> Cambiar contraseña</button>
      <Hoja abierta={abierta} titulo="Cambiar contraseña" onCerrar={() => setAbierta(false)}
        pie={<button className="btn btn-pri" disabled={ocupado} onClick={guardar}>{ocupado ? 'Cifrando…' : 'Guardar'}</button>}>
        <div className="pila">
          <CampoClave etiqueta="Nueva contraseña" ayuda={`Mínimo ${MIN_CONTRASENA} caracteres.`} autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
          <CampoClave etiqueta="Repítala" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
          {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
        </div>
      </Hoja>
    </section>
  )
}

function Usuarios({ store, usuarios }) {
  const avisar = useAviso()
  const [f, setF] = useState(null)
  const [temporal, setTemporal] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState(null)

  const crear = async () => {
    const usuario = f.usuario.trim().toLowerCase()
    if (!/^[a-z0-9._-]{3,}$/.test(usuario)) return setError('Usuario: mínimo 3 caracteres, sin espacios.')
    if (!f.nombre.trim()) return setError('Indique el nombre.')
    setOcupado(true); setError(null)
    try {
      const { sha, data } = await store.backend.leerBoveda()
      const contrasena = generarContrasenaTemporal()
      const id = await agregarUsuario(data, { usuario, nombre: f.nombre.trim(), rol: f.rol, contrasena, debeCambiar: true }, store.sesion.claves)
      await store.backend.escribirBoveda(data, sha, 'Alta o restablecimiento de usuario')
      const lista = usuarios.filter((u) => u.id !== id)
      store.parcharConfig({ usuarios: [...lista, { id, usuario, nombre: f.nombre.trim(), rol: f.rol }] }, `Usuario: ${usuario} (${f.rol})`)
      setTemporal({ usuario, contrasena, rol: f.rol })
      setF(null)
    } catch (e) { setError(e.message) } finally { setOcupado(false) }
  }

  const retirar = async (u) => {
    if (u.id === store.sesion.id) return avisar('No puede retirar su propio usuario.', 'alerta')
    if (!confirm(`¿Retirar el acceso de ${u.nombre}?`)) return
    try {
      const { sha, data } = await store.backend.leerBoveda()
      const id = await idUsuario(u.usuario)
      delete data.usuarios[id]
      await store.backend.escribirBoveda(data, sha, 'Baja de usuario')
      store.parcharConfig({ usuarios: usuarios.filter((x) => x.id !== u.id) }, `Usuario retirado: ${u.usuario}`)
      avisar('Acceso retirado. Si sospecha que copió información de acceso, cambie los tokens.', 'alerta')
    } catch (e) { avisar(e.message, 'alerta') }
  }

  return (
    <section className="tarjeta pila">
      <div className="tarjeta-cab">
        <div><h2>Usuarios y permisos</h2><p className="suave">Quienes tienen rol Consulta usan un token de solo lectura: GitHub rechaza cualquier escritura suya.</p></div>
        <button className="btn btn-sec btn-peq" onClick={() => { setError(null); setF({ usuario: '', nombre: '', rol: 'registro' }) }}><Icon n="mas" s={15} /> Usuario</button>
      </div>
      <ul className="lista-personal">
        {usuarios.map((u) => (
          <li key={u.id}>
            <span className="equipo-ini">{u.nombre.slice(0, 1)}</span>
            <span className="lp-nombre"><strong>{u.nombre}</strong><small>{u.usuario} · {rolesUsuario.find((r) => r.id === u.rol)?.nombre}</small></span>
            <button className="btn-enlace" onClick={() => { setError(null); setF({ ...u }) }}>Restablecer</button>
            <button className="btn-icono" aria-label={`Retirar a ${u.nombre}`} onClick={() => retirar(u)}><Icon n="x" s={16} /></button>
          </li>
        ))}
        {usuarios.length === 0 && <li className="suave">Solo existe la cuenta con la que se instaló. Cree una para cada persona; no comparta contraseñas.</li>}
      </ul>

      <Hoja abierta={!!f} titulo="Usuario" sub="Se genera una contraseña temporal" onCerrar={() => setF(null)}
        pie={<button className="btn btn-pri" disabled={ocupado} onClick={crear}>{ocupado ? 'Cifrando…' : 'Generar acceso'}</button>}>
        {f && (
          <div className="pila">
            <Campo etiqueta="Usuario"><input value={f.usuario} autoCapitalize="none" onChange={(e) => setF({ ...f, usuario: e.target.value })} /></Campo>
            <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
            <div>
              <span className="campo-et">Rol</span>
              <Segmentos nombre="Rol" valor={f.rol} onChange={(v) => setF({ ...f, rol: v })} opciones={rolesUsuario} />
              <p className="campo-ayuda">{rolesUsuario.find((r) => r.id === f.rol)?.detalle}</p>
            </div>
            {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
          </div>
        )}
      </Hoja>

      <Hoja abierta={!!temporal} titulo="Acceso generado" sub="Se muestra una sola vez" onCerrar={() => setTemporal(null)}
        pie={<button className="btn btn-pri" onClick={() => setTemporal(null)}>Ya la entregué</button>}>
        {temporal && (
          <div className="pila">
            <p>Entregue estos datos de forma personal. {temporal.rol === 'consulta' ? 'Este rol no puede cambiar su contraseña: si la pierde, restablézcala aquí.' : 'La persona deberá cambiar la contraseña al entrar.'}</p>
            <dl className="datos"><dt>Usuario</dt><dd><code>{temporal.usuario}</code></dd><dt>Contraseña temporal</dt><dd><code className="codigo-grande">{temporal.contrasena}</code></dd></dl>
          </div>
        )}
      </Hoja>
    </section>
  )
}

function RotarTokens({ store }) {
  const avisar = useAviso()
  const [f, setF] = useState(null)
  const [error, setError] = useState(null)
  const guardar = async () => {
    try {
      const { sha, data } = await store.backend.leerBoveda()
      await sellarTokens(data, store.sesion.claves, { tokenLectura: f.lectura.trim(), tokenEscritura: f.escritura.trim() })
      await store.backend.escribirBoveda(data, sha, 'Rotación de tokens')
      avisar('Tokens actualizados. Revoque los anteriores en GitHub.')
      setF(null)
    } catch (e) { setError(e.message) }
  }
  return (
    <section className="tarjeta">
      <h2>Tokens de GitHub</h2>
      <p className="suave">Los tokens vencen. Cámbielos aquí antes de su vencimiento; nadie tiene que volver a crear su contraseña.</p>
      <button className="btn btn-sec" onClick={() => setF({ lectura: '', escritura: '' })}><Icon n="candado" s={16} /> Cambiar tokens</button>
      <Hoja abierta={!!f} titulo="Cambiar tokens" onCerrar={() => setF(null)}
        pie={<button className="btn btn-pri" disabled={!f?.lectura || !f?.escritura} onClick={guardar}>Cifrar y guardar</button>}>
        {f && (
          <div className="pila">
            <CampoClave etiqueta="Nuevo token de lectura" que="token" autoComplete="off" value={f.lectura} onChange={(e) => setF({ ...f, lectura: e.target.value })} />
            <CampoClave etiqueta="Nuevo token de escritura" que="token" autoComplete="off" value={f.escritura} onChange={(e) => setF({ ...f, escritura: e.target.value })} />
            {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
          </div>
        )}
      </Hoja>
    </section>
  )
}

function Permisos({ store, permisos, editable }) {
  const avisar = useAviso()
  const cambiar = (accion, valor) => {
    store.parcharConfig({ [`permisos.registro.${accion}`]: valor }, `Permiso de Registro: ${PERMISOS.find((p) => p.id === accion).nombre}, ${valor ? 'sí' : 'no'}`)
    avisar('Permiso actualizado. Rige desde el próximo cambio de pantalla de cada persona.')
  }
  return (
    <section className="tarjeta pila">
      <div>
        <h2>Permisos por perfil</h2>
        <p className="suave">Administración puede todo. Consulta solo ve. Lo que puede hacer Registro lo decide Administración aquí.</p>
      </div>
      <div className="tabla-marco">
        <table className="tabla permisos">
          <thead><tr><th>Acción</th><th className="c">Administración</th><th className="c">Registro</th><th className="c">Consulta</th></tr></thead>
          <tbody>
            {PERMISOS.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.nombre}</th>
                <td className="c"><input type="checkbox" checked disabled aria-label={`${p.nombre}: Administración`} /></td>
                <td className="c"><input type="checkbox" checked={permitido('registro', p.id, permisos)} disabled={!editable}
                  aria-label={`${p.nombre}: Registro`} onChange={(e) => cambiar(p.id, e.target.checked)} /></td>
                <td className="c"><input type="checkbox" checked={false} disabled aria-label={`${p.nombre}: Consulta`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="campo-ayuda">Estos permisos los aplica la herramienta. GitHub solo distingue entre leer y escribir: Administración y Registro comparten el token de escritura.</p>
    </section>
  )
}

const EJEMPLO = { nombre: 'Universidad Ejemplo', fecha: '2026-03-14', contacto: { nombre: 'Ana Ruiz' }, evaluacion: { aptos: 32, diferidos: 6 } }

function Seguimiento({ store, config, editable }) {
  const avisar = useAviso()
  const [meses, setMeses] = useState(String(config.mesesParaVolver ?? 6))
  const [plantilla, setPlantilla] = useState(config.mensajeAgradecimiento?.trim() || PLANTILLA_AGRADECIMIENTO)
  const guardar = () => {
    const m = Number(meses)
    if (!Number.isInteger(m) || m < 1 || m > 36) return avisar('Los meses deben ser un número entre 1 y 36.', 'alerta')
    const p = plantilla.trim() === PLANTILLA_AGRADECIMIENTO ? '' : plantilla.trim()
    store.parcharConfig({ mesesParaVolver: m, mensajeAgradecimiento: p }, 'Seguimiento a sitios y mensaje de agradecimiento')
    avisar('Guardado')
  }
  return (
    <section className="tarjeta pila">
      <div>
        <h2>Seguimiento a sitios y agradecimiento</h2>
        <p className="suave">Inicio avisa qué sitios ya pueden recibir otra campaña. Al cerrar una campaña se propone este mensaje para el responsable del sitio.</p>
      </div>
      <Campo etiqueta="Meses para volver a un sitio" className="campo-corto">
        <input inputMode="numeric" value={meses} disabled={!editable} onChange={(e) => setMeses(e.target.value.replace(/D/g, '').slice(0, 2))} />
      </Campo>
      <Campo etiqueta="Mensaje de agradecimiento" ayuda="Marcadores: {responsable} {sitio} {fecha} {aceptados} {diferidos} {total}">
        <textarea rows={5} value={plantilla} disabled={!editable} onChange={(e) => setPlantilla(e.target.value)} />
      </Campo>
      <div className="vista-previa">
        <span className="campo-et">Así se verá</span>
        <p>{mensajeAgradecimiento(EJEMPLO, plantilla)}</p>
      </div>
      {editable && (
        <div className="cab-acciones">
          <button className="btn btn-pri" onClick={guardar}>Guardar</button>
          <button className="btn btn-sec" onClick={() => setPlantilla(PLANTILLA_AGRADECIMIENTO)}>Restaurar mensaje original</button>
        </div>
      )}
    </section>
  )
}
