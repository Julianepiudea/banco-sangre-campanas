import { useMemo, useState } from 'react'
import { useEstado } from '../App.jsx'
import { Etiqueta, Gota, Icon, Segmentos, useAviso, Vacio } from '../ui.jsx'
import { avance, estaCerrada, estadoCampana, fechaLarga, hora12, horario, hoyISO, nombreMes } from '../lib/rules.js'
import { csvSihevi, descargar } from '../lib/export.js'
import { FormularioCampana } from './FormularioCampana.jsx'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export function Equipo({ c, personal = [], claro }) {
  const ids = [...(c.bacteriologos ?? []), ...(c.auxiliares ?? [])]
  const faltan = Math.max(0, (c.auxiliaresRequeridos ?? 0) - (c.auxiliares?.length ?? 0))
  if (!ids.length && !faltan) return null
  return (
    <span className={`equipo ${claro ? 'equipo-claro' : ''}`}>
      {ids.map((id) => {
        const p = personal.find((x) => x.id === id)
        return <span key={id} className="equipo-ini" title={p?.nombre ?? id}>{p?.iniciales ?? id.slice(0, 2).toUpperCase()}</span>
      })}
      {faltan > 0 && <span className="equipo-falta" title={`${faltan} auxiliar(es) por asignar`}>+{faltan} aux</span>}
    </span>
  )
}

const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export function Calendario({ store }) {
  const { campanas, config } = useEstado(store)
  const avisar = useAviso()
  const hoy = hoyISO()
  const [mesVista, setMes] = useState(() => ({ a: Number(hoy.slice(0, 4)), m: Number(hoy.slice(5, 7)) - 1 }))
  const [modo, setModo] = useState(() => (matchMedia('(max-width: 760px)').matches ? 'agenda' : 'mes'))
  const [busqueda, setBusqueda] = useState('')
  const [form, setForm] = useState(null)
  const [arrastrando, setArrastrando] = useState(null)
  const [sobre, setSobre] = useState(null)
  const editable = store.puede('programar')
  const reprograma = store.puede('editar')
  const personal = config.data.personal ?? []

  const todas = useMemo(() => Object.values(campanas).map((r) => r.data).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '')), [campanas])
  const q = busqueda.trim().toLowerCase()
  const delMes = todas.filter((c) => c.fecha.startsWith(iso(mesVista.a, mesVista.m, 1).slice(0, 7)))
  const visibles = q ? todas.filter((c) => [c.nombre, c.direccion, c.municipio].join(' ').toLowerCase().includes(q)) : delMes

  const celdas = useMemo(() => {
    const primero = new Date(mesVista.a, mesVista.m, 1)
    const offset = (primero.getDay() + 6) % 7
    const total = new Date(mesVista.a, mesVista.m + 1, 0).getDate()
    const lista = Array.from({ length: offset }, () => null)
    for (let d = 1; d <= total; d++) lista.push(iso(mesVista.a, mesVista.m, d))
    while (lista.length % 7) lista.push(null)
    return lista
  }, [mesVista])

  const mover = (delta) => setMes(({ a, m }) => {
    const f = new Date(a, m + delta, 1)
    return { a: f.getFullYear(), m: f.getMonth() }
  })

  const soltar = (fecha) => {
    setSobre(null)
    const c = arrastrando
    setArrastrando(null)
    if (!c || c.fecha === fecha) return
    store.parchar(c.id, { fecha }, `Reprogramada del ${c.fecha} al ${fecha}`)
    avisar(c.sihevi?.registrada ? `Movida a ${fecha}. Recuerde actualizarla en SIHEVI-INS.` : `Movida a ${fecha}`, c.sihevi?.registrada ? 'alerta' : 'bien')
  }

  const anio = mesVista.a
  return (
    <>
      <header className="cab">
        <div>
          <p className="cab-sup">Cronograma · FO-BS-56</p>
          <h1 className="titulo-mes">{nombreMes(mesVista.m)} <span>{mesVista.a}</span></h1>
        </div>
        <div className="cab-acciones">
          <button className="btn btn-sec" onClick={() => descargar(`campanas-sihevi-${anio}.csv`, csvSihevi(todas.filter((c) => c.fecha >= hoy && !c.sihevi?.registrada)))} title="Campañas futuras aún sin reportar">
            <Icon n="descargar" s={17} /> Datos para SIHEVI
          </button>
          <a className="btn btn-sec" href={`#/imprimir/fo-56/${anio}`}><Icon n="imprimir" s={17} /> FO-BS-56</a>
          {editable && <button className="btn btn-pri" onClick={() => setForm({ fecha: hoy })}><Icon n="mas" s={18} /> Programar</button>}
        </div>
      </header>

      <div className="barra-filtros">
        <div className="nav-mes">
          <button className="btn-icono" onClick={() => mover(-1)} aria-label="Mes anterior"><Icon n="atras" /></button>
          <button className="btn btn-sec btn-peq" onClick={() => setMes({ a: Number(hoy.slice(0, 4)), m: Number(hoy.slice(5, 7)) - 1 })}>Hoy</button>
          <button className="btn-icono" onClick={() => mover(1)} aria-label="Mes siguiente"><Icon n="adelante" /></button>
        </div>
        <label className="buscador">
          <Icon n="buscar" s={17} />
          <input type="search" placeholder="Buscar en todos los meses" aria-label="Buscar campaña" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <Segmentos nombre="Vista" valor={q ? 'agenda' : modo} onChange={setModo} opciones={[{ id: 'mes', nombre: 'Mes' }, { id: 'agenda', nombre: 'Agenda' }]} />
      </div>

      {modo === 'mes' && !q
        ? (
          <div className="cal" role="grid" aria-label={`${nombreMes(mesVista.m)} ${mesVista.a}`}>
            {DIAS.map((d) => <div key={d} className="cal-dia-cab" role="columnheader">{d}</div>)}
            {celdas.map((fecha, i) => {
              if (!fecha) return <div key={i} className="cal-celda cal-vacia" />
              const delDia = delMes.filter((c) => c.fecha === fecha)
              return (
                <div key={fecha} role="gridcell" style={{ '--i': i }}
                  className={`cal-celda ${fecha === hoy ? 'cal-hoy' : ''} ${sobre === fecha ? 'cal-sobre' : ''} ${fecha < hoy ? 'cal-pasada' : ''}`}
                  onDragOver={(e) => { if (arrastrando) { e.preventDefault(); setSobre(fecha) } }}
                  onDragLeave={() => setSobre((s) => (s === fecha ? null : s))}
                  onDrop={(e) => { e.preventDefault(); soltar(fecha) }}>
                  <div className="cal-num">
                    <span>{Number(fecha.slice(8))}</span>
                    {editable && <button className="cal-mas" onClick={() => setForm({ fecha })} aria-label={`Programar el ${fechaLarga(fecha)}`}><Icon n="mas" s={14} /></button>}
                  </div>
                  {delDia.map((c) => <Ficha key={c.id} c={c} hoy={hoy} personal={personal} arrastrable={reprograma && !c.historico && !c.cancelada && !estaCerrada(c)} onDrag={setArrastrando} />)}
                </div>
              )
            })}
          </div>
        )
        : <Agenda lista={visibles} hoy={hoy} personal={personal} buscando={!!q} />}

      {form && <FormularioCampana store={store} fecha={form.fecha} onCerrar={() => setForm(null)} />}
    </>
  )
}

function Ficha({ c, hoy, personal, arrastrable, onDrag }) {
  const est = estadoCampana(c, hoy)
  return (
    <a href={`#/campana/${c.id}`} className={`ficha ficha-${est.id}`} draggable={arrastrable}
      onDragStart={() => onDrag(c)} onDragEnd={() => onDrag(null)}>
      <strong>{c.nombre}</strong>
      <span className="ficha-pie">
        {c.horaInicio && <small>{hora12(c.horaInicio)}</small>}
        <Equipo c={c} personal={personal} />
      </span>
    </a>
  )
}

function Agenda({ lista, hoy, personal, buscando }) {
  if (!lista.length) {
    return <Vacio icono="calendario" titulo={buscando ? 'Sin resultados' : 'Sin campañas este mes'}>{buscando ? 'Pruebe con otro nombre o dirección.' : 'Use "Programar" para crear una.'}</Vacio>
  }
  const dias = new Map()
  for (const c of lista) dias.set(c.fecha, [...(dias.get(c.fecha) ?? []), c])
  return (
    <div className="agenda">
      {[...dias.entries()].map(([fecha, cs]) => (
        <section key={fecha} className={fecha === hoy ? 'agenda-hoy' : ''}>
          <h3 className="agenda-dia">{fechaLarga(fecha)}</h3>
          <ul>
            {cs.map((c) => {
              const est = estadoCampana(c, hoy)
              return (
                <li key={c.id}>
                  <a href={`#/campana/${c.id}`} className="agenda-fila">
                    <Gota nivel={avance(c, hoy)} size={30} activa={false} />
                    <span className="agenda-txt">
                      <strong>{c.nombre}</strong>
                      <small>{horario(c)}{c.direccion ? ` · ${c.direccion}` : ''}</small>
                    </span>
                    <Equipo c={c} personal={personal} />
                    <Etiqueta tono={est.tono}>{est.nombre}</Etiqueta>
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

