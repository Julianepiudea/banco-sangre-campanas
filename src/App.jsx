import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Gota, Icon, Logo, ProveedorAvisos, Campo, ir, useRuta, useTema } from './ui.jsx'
import { abrir, agregarUsuario, cambiarContrasena, crearBoveda, desbloquear, llaveDesdeBase64, sellar, validarContrasena, MIN_CONTRASENA } from './lib/crypto.js'
import { backendGitHub, escribirBoveda, leerBovedaAlDia, leerBovedaConToken, leerBovedaPublica, REPO } from './lib/github.js'
import { crearStore, persistenciaCifrada } from './lib/store.js'
import { backendDemo } from './lib/demo.js'
import { CONFIG_INICIAL } from './lib/catalogos.js'
import { Inicio } from './views/Inicio.jsx'
import { Calendario } from './views/Calendario.jsx'
import { Tablero } from './views/Tablero.jsx'
import { Expediente } from './views/Expediente.jsx'
import { Normativa } from './views/Normativa.jsx'
import { Ajustes } from './views/Ajustes.jsx'
import { Impresion } from './views/Impresion.jsx'

const BLOQUEO_MS = 20 * 60 * 1000

export function useEstado(store) {
  return useSyncExternalStore(store.subscribe, store.getState)
}

export function App() {
  const [tema, cambiarTema] = useTema()
  const [store, setStore] = useState(null)
  const [abriendo, setAbriendo] = useState(false)
  const [cambioForzado, setCambioForzado] = useState(null)

  const entrar = useCallback(async (nuevoStore, sesion) => {
    setAbriendo(true)
    if (sesion?.debeCambiar) setCambioForzado(sesion)
    setStore(nuevoStore)
    setTimeout(() => setAbriendo(false), 1100)
  }, [])

  const salir = useCallback(() => {
    setStore(null)
    setCambioForzado(null)
    ir('/')
  }, [])

  // Bloqueo por inactividad: los tokens solo viven en memoria y se descartan aquí.
  useEffect(() => {
    if (!store || store.backend.demo) return
    let t
    const reiniciar = () => { clearTimeout(t); t = setTimeout(salir, BLOQUEO_MS) }
    const evs = ['pointerdown', 'keydown']
    evs.forEach((e) => addEventListener(e, reiniciar, { passive: true }))
    reiniciar()
    return () => { clearTimeout(t); evs.forEach((e) => removeEventListener(e, reiniciar)) }
  }, [store, salir])

  return (
    <ProveedorAvisos>
      {store
        ? <Aplicacion store={store} tema={tema} cambiarTema={cambiarTema} salir={salir} />
        : <Acceso entrar={entrar} />}
      {cambioForzado && store && <CambioContrasena sesion={cambioForzado} store={store} alTerminar={() => setCambioForzado(null)} />}
      {abriendo && <div className="apertura" aria-hidden="true" />}
    </ProveedorAvisos>
  )
}

// ==================== Inicio de sesión ====================
function Acceso({ entrar }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [estado, setEstado] = useState('inicial') // inicial | abriendo | ok
  const [error, setError] = useState(null)
  const [boveda, setBoveda] = useState(undefined) // undefined = cargando, null = sin instalar
  const [instalar, setInstalar] = useState(false)
  const fallos = useRef(0)
  const [esperaHasta, setEsperaHasta] = useState(0)

  useEffect(() => {
    leerBovedaPublica().then(setBoveda).catch(() => { setBoveda(undefined); setError('Sin conexión y sin copia local de acceso. Conéctese a internet la primera vez.') })
  }, [])

  const demo = async () => {
    setEstado('ok')
    const s = crearStore({ backend: backendDemo(), sesion: { nombre: 'Laura Demo', usuario: 'demo', rol: 'admin' }, configInicial: CONFIG_INICIAL })
    await s.cargar()
    entrar(s)
  }

  const enviar = async (e) => {
    e.preventDefault()
    if (Date.now() < esperaHasta) return
    setError(null)
    setEstado('abriendo')
    try {
      const b = boveda ?? await leerBovedaPublica()
      let sesion
      try {
        sesion = await desbloquear(b, usuario, clave)
      } catch (err) {
        const alDia = err.message === 'credenciales' ? await leerBovedaAlDia() : null
        if (!alDia) throw err
        sesion = await desbloquear(alDia, usuario, clave)
      }
      setClave('')
      setEstado('ok')
      const llave = await llaveDesdeBase64(sesion.claves.read)
      const persistir = persistenciaCifrada(llave, { sellar, abrir })
      const s = crearStore({ backend: backendGitHub(sesion), sesion, persistir, configInicial: CONFIG_INICIAL })
      s.restaurar(await persistir.leer())
      await s.cargar()
      entrar(s, sesion)
    } catch (err) {
      setEstado('inicial')
      if (err.message === 'credenciales') {
        fallos.current++
        if (fallos.current >= 5) { setEsperaHasta(Date.now() + 60000); fallos.current = 0; setError('Demasiados intentos. Espere un minuto.') }
        else setError('Usuario o contraseña incorrectos.')
      } else {
        setError('No se pudo abrir la sesión. Revise la conexión.')
      }
    }
  }

  if (instalar) return <Instalacion volver={() => setInstalar(false)} />

  const nivel = estado === 'inicial' ? 0.32 : estado === 'abriendo' ? 0.72 : 1
  return (
    <main className="acceso">
      <section className="acceso-arte" aria-hidden="true">
        <div className="acceso-gota"><Gota nivel={nivel} size={300} /></div>
        <p className="acceso-lema">Cada campaña,<br />trazada de la<br /><em>programación</em> a la<br /><em>última unidad.</em></p>
      </section>
      <section className="acceso-panel">
        <Logo className="logo-acceso" />
        <h1>Campañas extramurales</h1>
        <p className="suave">Programación, control de temperatura y humedad, evaluación e indicadores.</p>
        <form onSubmit={enviar} className="acceso-form">
          <Campo etiqueta="Usuario">
            <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck="false" required />
          </Campo>
          <Campo etiqueta="Contraseña">
            <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required />
          </Campo>
          {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
          <button className="btn btn-pri btn-grande" disabled={estado !== 'inicial' || boveda === null}>
            {estado === 'inicial' ? 'Entrar' : 'Abriendo…'}
          </button>
        </form>
        {boveda === null && (
          <div className="acceso-aviso">
            <p><strong>La herramienta aún no está instalada.</strong> Falta crear el primer acceso.</p>
            <button className="btn btn-sec" onClick={() => setInstalar(true)}>Instalar</button>
          </div>
        )}
        <button className="btn-enlace" onClick={demo}>Explorar con datos de demostración <Icon n="flecha" s={15} /></button>
        <p className="acceso-pie"><Icon n="candado" s={14} /> Sus credenciales se procesan solo en este dispositivo. La sesión se cierra tras 20 minutos sin uso.</p>
      </section>
    </main>
  )
}

// ==================== Primera instalación ====================
function Instalacion({ volver }) {
  const [f, setF] = useState({ lectura: '', escritura: '', usuario: '', nombre: '', clave: '', clave2: '' })
  const [error, setError] = useState(null)
  const [estado, setEstado] = useState('form')
  const c = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })

  const instalar = async (e) => {
    e.preventDefault()
    setError(null)
    const fallo = validarContrasena(f.clave)
    if (fallo) return setError(fallo)
    if (f.clave !== f.clave2) return setError('Las contraseñas no coinciden.')
    setEstado('trabajando')
    try {
      const previa = await leerBovedaConToken(f.escritura.trim())
      if (previa) { setEstado('form'); return setError('Ya existe una instalación. Por seguridad no se sobrescribe.') }
      const { boveda, claves } = await crearBoveda({ tokenLectura: f.lectura.trim(), tokenEscritura: f.escritura.trim() })
      await agregarUsuario(boveda, { usuario: f.usuario, nombre: f.nombre, rol: 'admin', contrasena: f.clave, debeCambiar: false }, claves)
      await escribirBoveda(f.escritura.trim(), boveda, null, 'Crear bóveda de acceso')
      setEstado('listo')
    } catch (err) {
      setEstado('form')
      setError(err.message)
    }
  }

  if (estado === 'listo') {
    return (
      <main className="instalar">
        <h1>Instalación lista</h1>
        <p>Ya puede entrar con su usuario. GitHub puede tardar hasta 5 minutos en publicar el acceso.</p>
        <button className="btn btn-pri" onClick={() => location.reload()}>Ir al inicio de sesión</button>
      </main>
    )
  }
  return (
    <main className="instalar">
      <button className="btn-enlace" onClick={volver}><Icon n="atras" s={15} /> Volver</button>
      <h1>Primera instalación</h1>
      <p className="suave">Los tokens se cifran aquí mismo con su contraseña antes de guardarse. Nunca se almacenan en claro. Datos: <code>{REPO.owner}/{REPO.datos}</code>. Acceso: <code>{REPO.owner}/{REPO.acceso}</code>.</p>
      <form onSubmit={instalar} className="pila">
        <Campo etiqueta="Token de solo lectura" ayuda="Fine-grained, Contents: Read-only, solo en el repositorio de datos.">
          <input type="password" autoComplete="off" required {...c('lectura')} />
        </Campo>
        <Campo etiqueta="Token de escritura" ayuda="Fine-grained, Contents: Read and write, solo en los repositorios de datos y de acceso.">
          <input type="password" autoComplete="off" required {...c('escritura')} />
        </Campo>
        <div className="rejilla-2">
          <Campo etiqueta="Su usuario"><input required autoCapitalize="none" autoComplete="off" {...c('usuario')} /></Campo>
          <Campo etiqueta="Su nombre"><input required {...c('nombre')} /></Campo>
          <Campo etiqueta="Contraseña" ayuda={`Mínimo ${MIN_CONTRASENA} caracteres. Una frase larga es lo mejor.`}><input type="password" autoComplete="new-password" required {...c('clave')} /></Campo>
          <Campo etiqueta="Repita la contraseña"><input type="password" autoComplete="new-password" required {...c('clave2')} /></Campo>
        </div>
        {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
        <button className="btn btn-pri" disabled={estado !== 'form'}>{estado === 'form' ? 'Instalar' : 'Cifrando…'}</button>
      </form>
    </main>
  )
}

// ==================== Cambio obligatorio de contraseña ====================
function CambioContrasena({ sesion, store, alTerminar }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [error, setError] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    const fallo = validarContrasena(a)
    if (fallo) return setError(fallo)
    if (a !== b) return setError('Las contraseñas no coinciden.')
    setOcupado(true)
    try {
      const { sha, data } = await store.backend.leerBoveda()
      await cambiarContrasena(data, sesion, a)
      await store.backend.escribirBoveda(data, sha, 'Cambio de contraseña')
      alTerminar()
    } catch (err) { setError(err.message); setOcupado(false) }
  }
  return (
    <div className="velo">
      <form className="tarjeta velo-caja pila" onSubmit={enviar}>
        <h2>Cree su contraseña</h2>
        <p className="suave">La contraseña temporal solo sirve para este primer ingreso.</p>
        <Campo etiqueta="Nueva contraseña" ayuda={`Mínimo ${MIN_CONTRASENA} caracteres.`}><input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} autoFocus required /></Campo>
        <Campo etiqueta="Repítala"><input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required /></Campo>
        {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
        <button className="btn btn-pri" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>
  )
}

// ==================== Marco de la aplicación ====================
const NAV = [
  { id: '', nombre: 'Hoy', icono: 'hoy' },
  { id: 'calendario', nombre: 'Calendario', icono: 'calendario' },
  { id: 'tablero', nombre: 'Indicadores', icono: 'tablero' },
  { id: 'normativa', nombre: 'Normativa', icono: 'libro' },
  { id: 'ajustes', nombre: 'Ajustes', icono: 'ajustes' },
]

function Sincro({ store }) {
  const { red, cola, error } = useEstado(store)
  if (store.backend.demo) return <span className="sync sync-demo" title="Los cambios no se guardan"><Icon n="gota" s={15} /> Demostración</span>
  const v = {
    cargando: ['nube', 'Cargando…', ''],
    sincronizando: ['nube', 'Guardando…', 'sync-activa'],
    listo: ['ok', 'Guardado', 'sync-ok'],
    'sin-conexion': ['nubeNo', cola.length ? `Sin internet · ${cola.length} por enviar` : 'Sin internet', 'sync-off'],
    error: ['alerta', 'Error al guardar', 'sync-err'],
  }[red]
  return <span className={`sync ${v[2]}`} title={error ?? ''}><Icon n={v[0]} s={15} /> {v[1]}</span>
}

function Aplicacion({ store, tema, cambiarTema, salir }) {
  const ruta = useRuta()
  const { cargado, error, cola } = useEstado(store)
  const principal = useRef(null)

  // Mantiene la información al día entre equipos y reintenta al recuperar internet.
  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState !== 'visible') return
      const s = store.getState()
      if (s.cola.length) store.enviar()
      else store.cargar({ silencioso: true })
    }
    const t = setInterval(refrescar, 90000)
    addEventListener('online', refrescar)
    document.addEventListener('visibilitychange', refrescar)
    return () => { clearInterval(t); removeEventListener('online', refrescar); document.removeEventListener('visibilitychange', refrescar) }
  }, [store])

  useEffect(() => { principal.current?.scrollTo?.(0, 0); scrollTo(0, 0) }, [ruta.join('/')])

  const cerrarSesion = () => {
    if (cola.length && !confirm(`Hay ${cola.length} cambio(s) sin enviar. Quedan cifrados en este equipo y se enviarán en su próximo ingreso. ¿Salir?`)) return
    salir()
  }

  if (ruta[0] === 'imprimir') return <Impresion store={store} ruta={ruta} />

  const seccion = ruta[0] === 'campana' ? 'calendario' : ruta[0] ?? ''
  return (
    <div className="marco">
      <aside className="riel">
        <a href="#/" aria-label="Inicio"><Logo className="logo-riel" /></a>
        <nav aria-label="Principal">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id}`} className={`riel-item ${seccion === n.id ? 'activo' : ''}`} aria-current={seccion === n.id ? 'page' : undefined}>
              <Icon n={n.icono} /> <span>{n.nombre}</span>
            </a>
          ))}
        </nav>
        <div className="riel-pie">
          <Sincro store={store} />
          <div className="riel-usuario">
            <div className="avatar">{(store.sesion?.nombre ?? '?').slice(0, 1)}</div>
            <div className="riel-nombre"><strong>{store.sesion?.nombre}</strong><span>{{ admin: 'Administración', registro: 'Registro', consulta: 'Consulta' }[store.sesion?.rol]}</span></div>
            <button className="btn-icono" onClick={cambiarTema} aria-label={tema === 'claro' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}><Icon n={tema === 'claro' ? 'luna' : 'sol'} s={18} /></button>
            <button className="btn-icono" onClick={cerrarSesion} aria-label="Cerrar sesión"><Icon n="salir" s={18} /></button>
          </div>
        </div>
      </aside>

      <main className="principal" ref={principal}>
        <div className="movil-cab">
          <Sincro store={store} />
          <div>
            <button className="btn-icono" onClick={cambiarTema} aria-label="Cambiar tema"><Icon n={tema === 'claro' ? 'luna' : 'sol'} s={18} /></button>
            <button className="btn-icono" onClick={cerrarSesion} aria-label="Cerrar sesión"><Icon n="salir" s={18} /></button>
          </div>
        </div>
        {store.backend.demo && <div className="banda-demo"><Icon n="alerta" s={16} /> Datos ficticios de demostración. Nada de lo que haga aquí se guarda.</div>}
        {error && <div className="banda-error" role="alert"><Icon n="alerta" s={16} /> {error}</div>}
        {!cargado ? <Esqueleto /> : <Vista key={ruta.slice(0, 2).join('/')} store={store} ruta={ruta} />}
      </main>

      <nav className="barra-movil" aria-label="Principal">
        {NAV.map((n) => (
          <a key={n.id} href={`#/${n.id}`} className={seccion === n.id ? 'activo' : ''} aria-current={seccion === n.id ? 'page' : undefined}>
            <Icon n={n.icono} /> <span>{n.nombre}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}

function Vista({ store, ruta }) {
  const Comp = { calendario: Calendario, tablero: Tablero, normativa: Normativa, ajustes: Ajustes, campana: Expediente }[ruta[0]] ?? Inicio
  return <div className="vista"><Comp store={store} ruta={ruta} /></div>
}

function Esqueleto() {
  return (
    <div className="vista" aria-busy="true" aria-label="Cargando">
      <div className="esq" style={{ height: 44, width: 280, marginBottom: 24 }} />
      <div className="rejilla-kpi">{[0, 1, 2, 3].map((i) => <div key={i} className="esq" style={{ height: 120 }} />)}</div>
      <div className="esq" style={{ height: 320, marginTop: 16 }} />
    </div>
  )
}
