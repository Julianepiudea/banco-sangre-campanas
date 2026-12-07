import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, useCallback } from 'react'

// ---------- Iconos ----------
const TRAZOS = {
  hoy: 'M12 3s7 8 7 12.5a7 7 0 0 1-14 0C5 11 12 3 12 3Z',
  calendario: 'M8 3v4M16 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  tablero: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  libro: 'M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5ZM4 20a2 2 0 0 0 2 2h13v-4',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  mas: 'M12 5v14M5 12h14',
  salir: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10',
  sol: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M6 6 4.5 4.5M19.5 19.5 18 18M18 6l1.5-1.5M4.5 19.5 6 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  luna: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  ok: 'M5 12.5 10 17.5 19.5 7',
  x: 'M6 6l12 12M18 6 6 18',
  alerta: 'M12 4 2.5 20h19L12 4ZM12 10v4M12 17.5v.01',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  atras: 'M15 18l-6-6 6-6',
  adelante: 'M9 18l6-6-6-6',
  termo: 'M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0Z',
  caja: 'M3 8l9-5 9 5v8l-9 5-9-5V8ZM3 8l9 5 9-5M12 13v8',
  camion: 'M2 6h12v10H2zM14 10h4l4 4v2h-8zM6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  estrella: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8L12 3Z',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  mapa: 'M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12ZM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  persona: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21a7.5 7.5 0 0 1 15 0',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20.5 20.5 16 16',
  imprimir: 'M7 8V3h10v5M7 17H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3M7 14h10v7H7z',
  descargar: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  nube: 'M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 11 3.5 3.5 0 0 1 18 18H7Z',
  nubeNo: 'M3 3l18 18M8.5 8.5A5 5 0 0 0 7 18h11M20 16a3.5 3.5 0 0 0-.5-5A6 6 0 0 0 10 7',
  candado: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1ZM8 11V7a4 4 0 1 1 8 0v4',
  telefono: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z',
  editar: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  menos: 'M5 12h14',
  historia: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4l3 2',
  gota: 'M12 3s7 8 7 12.5a7 7 0 0 1-14 0C5 11 12 3 12 3Z',
  lista: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  ojo: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  ojoNo: 'M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.6 6.7C3.9 8.5 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.4-.6 4.7-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2',
  clip: 'M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.8 16.9a1.7 1.7 0 0 1-2.4-2.4L15 7',
  moneda: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15 8.5c-.6-.9-1.7-1.5-3-1.5-1.9 0-3 1-3 2.3 0 3.2 6 1.9 6 5 0 1.4-1.2 2.4-3 2.4-1.4 0-2.6-.6-3.2-1.6M12 5.5V7M12 17v1.5',
  escudo: 'M12 3l8 3v6c0 4.6-3.4 8.3-8 9-4.6-.7-8-4.4-8-9V6l8-3ZM8.5 12l2.5 2.5 4.5-5',
  enviar: 'M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z',
  archivo: 'M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8l-5-5ZM14 3v5h5',
  copiar: 'M9 9h10.5v11.5H9zM15 9V4.5H4.5V15H9',
  abierto: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1ZM8 11V7a4 4 0 0 1 7.7-1.5',
}
export function Icon({ n, s = 20, ...p }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      <path d={TRAZOS[n]} />
    </svg>
  )
}

// ---------- La gota: se llena según el avance ----------
const FORMA = 'M50 4C50 4 88 48 88 72a38 38 0 0 1-76 0C12 48 50 4 50 4Z'
export function Gota({ nivel = 0, size = 120, etiqueta, activa = true, className = '' }) {
  const id = useId().replace(/:/g, '')
  const y = 112 - 110 * Math.max(0, Math.min(1, nivel))
  return (
    <svg className={`gota ${activa ? 'gota-viva' : ''} ${className}`} width={size} height={size * 1.12} viewBox="0 0 100 112"
      role="img" aria-label={etiqueta ?? `Avance ${Math.round(nivel * 100)} %`}>
      <defs>
        <clipPath id={id}><path d={FORMA} /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--vino-claro)" />
          <stop offset="1" stopColor="var(--vino)" />
        </linearGradient>
      </defs>
      <path d={FORMA} className="gota-fondo" />
      <g clipPath={`url(#${id})`}>
        <g className="gota-nivel" style={{ transform: `translateY(${y}px)` }}>
          <path className="ola ola2" d="M-100 4c17-8 33-8 50 0s33 8 50 0 33-8 50 0 33 8 50 0 33-8 50 0V130H-100Z" fill="var(--vino-claro)" opacity=".45" />
          <path className="ola ola1" d="M-100 6c17 7 33 7 50 0s33-7 50 0 33 7 50 0 33-7 50 0 33 7 50 0V130H-100Z" fill={`url(#${id}g)`} />
        </g>
      </g>
      <path d={FORMA} className="gota-borde" />
    </svg>
  )
}

// ---------- Logo: el JPG trae fondo blanco, siempre va sobre su placa ----------
export function Logo({ className = '' }) {
  return (
    <div className={`logo-placa ${className}`}>
      <img src="./logo.jpg" alt="Banco de Sangre Labmédico, Laboratorio Médico de Referencia" />
    </div>
  )
}

// ---------- Avisos flotantes ----------
const CtxAviso = createContext(() => {})
export const useAviso = () => useContext(CtxAviso)
export function ProveedorAvisos({ children }) {
  const [lista, setLista] = useState([])
  const avisar = useCallback((texto, tono = 'bien') => {
    const id = Math.random()
    setLista((l) => [...l, { id, texto, tono }])
    setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), 4200)
  }, [])
  return (
    <CtxAviso.Provider value={avisar}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {lista.map((a) => (
          <div key={a.id} className={`aviso t-${a.tono}`}>
            <Icon n={a.tono === 'bien' ? 'ok' : 'alerta'} s={18} /> <span>{a.texto}</span>
          </div>
        ))}
      </div>
    </CtxAviso.Provider>
  )
}

// ---------- Panel lateral / hoja inferior ----------
export function Hoja({ abierta, titulo, sub, onCerrar, children, pie, ancho }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierta && !d.open) d.showModal()
    if (!abierta && d.open) d.close()
  }, [abierta])
  if (!abierta) return null
  return (
    <dialog ref={ref} className={`hoja ${ancho ? 'hoja-ancha' : ''}`} onCancel={(e) => { e.preventDefault(); onCerrar() }}
      onMouseDown={(e) => { if (e.target === ref.current) onCerrar() }}>
      <div className="hoja-marco">
        <header className="hoja-cab">
          <div>
            <h2>{titulo}</h2>
            {sub && <p className="suave">{sub}</p>}
          </div>
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar"><Icon n="x" /></button>
        </header>
        <div className="hoja-cuerpo">{children}</div>
        {pie && <footer className="hoja-pie">{pie}</footer>}
      </div>
    </dialog>
  )
}

// ---------- Campos ----------
export function Campo({ etiqueta, error, ayuda, children, className = '' }) {
  return (
    <label className={`campo ${error ? 'campo-error' : ''} ${className}`}>
      <span className="campo-et">{etiqueta}</span>
      {children}
      {error ? <span className="campo-msg" role="alert">{error}</span> : ayuda ? <span className="campo-ayuda">{ayuda}</span> : null}
    </label>
  )
}

// Contraseñas y tokens: el botón permite ver lo escrito para corregir errores de digitación.
export function CampoClave({ etiqueta, ayuda, error, que = 'contraseña', ...input }) {
  const [ver, setVer] = useState(false)
  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <span className="clave-marco">
        <input {...input} type={ver ? 'text' : 'password'} spellCheck="false" autoCapitalize="none" />
        <button type="button" className="clave-ver" aria-pressed={ver} aria-label={ver ? `Ocultar ${que}` : `Mostrar ${que}`}
          title={ver ? `Ocultar ${que}` : `Mostrar ${que}`} onClick={() => setVer((v) => !v)}>
          <Icon n={ver ? 'ojoNo' : 'ojo'} s={19} />
        </button>
      </span>
    </Campo>
  )
}

export function Segmentos({ opciones, valor, onChange, nombre, compacto, deshabilitado }) {
  return (
    <div className={`seg ${compacto ? 'seg-compacto' : ''}`} role="radiogroup" aria-label={nombre}>
      {opciones.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} disabled={deshabilitado}
          title={o.titulo ?? o.nombre} className={`seg-op ${valor === o.id ? 'activo' : ''} ${o.clase ?? ''}`}
          onClick={() => onChange(valor === o.id && compacto ? '' : o.id)}>
          {o.corto ?? o.nombre}
        </button>
      ))}
    </div>
  )
}

export function Contador({ valor, onChange, min = 0, max = 99999, etiqueta, deshabilitado }) {
  const n = valor === '' || valor == null ? '' : Number(valor)
  const fijar = (v) => onChange(Math.max(min, Math.min(max, v)))
  return (
    <div className="contador" role="group" aria-label={etiqueta}>
      <button type="button" className="btn-icono" aria-label={`Restar a ${etiqueta}`} disabled={deshabilitado || !n} onClick={() => fijar((n || 0) - 1)}><Icon n="menos" s={16} /></button>
      <input inputMode="numeric" value={n} aria-label={etiqueta} disabled={deshabilitado} placeholder="0"
        onChange={(e) => { const t = e.target.value.replace(/\D/g, ''); onChange(t === '' ? '' : Math.min(max, Number(t))) }} />
      <button type="button" className="btn-icono" aria-label={`Sumar a ${etiqueta}`} disabled={deshabilitado} onClick={() => fijar((n || 0) + 1)}><Icon n="mas" s={16} /></button>
    </div>
  )
}

export const Etiqueta = ({ tono = 'neutro', icono, children }) => (
  <span className={`etq etq-${tono}`}>{icono && <Icon n={icono} s={13} />}{children}</span>
)

export function Vacio({ icono = 'gota', titulo, children, accion }) {
  return (
    <div className="vacio">
      <div className="vacio-ico"><Icon n={icono} s={26} /></div>
      <strong>{titulo}</strong>
      {children && <p className="suave">{children}</p>}
      {accion}
    </div>
  )
}

// ---------- Número que sube ----------
const sinMovimiento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export function useSube(destino, ms = 900) {
  const [v, setV] = useState(sinMovimiento() ? destino : 0)
  const previo = useRef(0)
  useEffect(() => {
    if (destino == null || sinMovimiento()) { setV(destino); previo.current = destino ?? 0; return }
    const desde = previo.current
    let raf, t0
    const paso = (t) => {
      t0 ??= t
      const k = Math.min(1, (t - t0) / ms)
      setV(desde + (destino - desde) * (1 - Math.pow(1 - k, 4)))
      if (k < 1) raf = requestAnimationFrame(paso)
      else previo.current = destino
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [destino, ms])
  return v
}

export const fmtNum = (n, dec = 0) =>
  n == null ? '—' : Number(n).toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec })

// ---------- Navegación por hash, con transición de vista ----------
const leerHash = () => (location.hash.replace(/^#\/?/, '') || '').split('?')[0]
const subsHash = (f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRuta = () => useSyncExternalStore(subsHash, leerHash).split('/').filter(Boolean)
export const ir = (ruta) => { location.hash = ruta }

// Tema
export function useTema() {
  const [tema, setTema] = useState(() => {
    try { return localStorage.getItem('bs-tema') || 'claro' } catch { return 'claro' }
  })
  useEffect(() => {
    document.documentElement.dataset.tema = tema
    try { localStorage.setItem('bs-tema', tema) } catch { /* almacenamiento bloqueado */ }
  }, [tema])
  return [tema, () => setTema((t) => (t === 'claro' ? 'oscuro' : 'claro'))]
}

export const useAncho = () => {
  const ref = useRef(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho]
}
