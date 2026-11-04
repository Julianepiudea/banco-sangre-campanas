import { useState } from 'react'
import { useEstado } from '../App.jsx'
import { Etiqueta, Gota, Icon, ir, Vacio } from '../ui.jsx'
import { avance, estadoCampana, estadoControl, fechaLarga, horario, hoyISO, pendientes, fechaCorta } from '../lib/rules.js'
import { FormularioCampana } from './FormularioCampana.jsx'
import { Equipo } from './Calendario.jsx'

export function saludo() {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 18 ? 'Buenas tardes' : 'Buenas noches'
}

export function Inicio({ store }) {
  const { campanas, config } = useEstado(store)
  const [nueva, setNueva] = useState(false)
  const lista = Object.values(campanas).map((r) => r.data).filter((c) => !c.cancelada)
  const hoy = hoyISO()
  const deHoy = lista.filter((c) => c.fecha === hoy)
  const proximas = lista.filter((c) => c.fecha > hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const foco = deHoy[0] ?? proximas[0]
  const tareas = pendientes(lista, hoy)
  const nombre = (store.sesion?.nombre ?? '').split(' ')[0]

  return (
    <>
      <header className="cab">
        <div>
          <p className="cab-sup">{fechaLarga(hoy)}</p>
          <h1>{saludo()}, {nombre}</h1>
        </div>
        {!store.soloLectura() && (
          <button className="btn btn-pri" onClick={() => setNueva(true)}><Icon n="mas" s={18} /> Programar campaña</button>
        )}
      </header>

      <div className="rejilla-hoy">
        {foco
          ? <Foco c={foco} esHoy={foco.fecha === hoy} personal={config.data.personal} extra={deHoy.length - 1} />
          : (
            <section className="tarjeta foco-vacio">
              <Vacio titulo="No hay campañas programadas">Programe la primera para empezar a llenar la gota.</Vacio>
            </section>
          )}

        <section className="tarjeta tareas" aria-labelledby="t-pend">
          <div className="tarjeta-cab">
            <h2 id="t-pend">Por atender</h2>
            {tareas.length > 0 && <span className="conteo">{tareas.length}</span>}
          </div>
          {tareas.length === 0
            ? <Vacio icono="ok" titulo="Todo al día">No hay registros pendientes.</Vacio>
            : (
              <ul className="tareas-lista">
                {tareas.slice(0, 7).map((t, i) => (
                  <li key={i} style={{ '--i': i }}>
                    <a href={`#/campana/${t.c.id}/${t.tab}`}>
                      <span className={`punto punto-${t.peso}`} aria-hidden="true" />
                      <span><strong>{t.c.nombre}</strong><small>{t.texto} · {fechaCorta(t.c.fecha)}</small></span>
                      <Icon n="adelante" s={16} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          {tareas.length > 7 && <p className="suave tareas-mas">y {tareas.length - 7} más. Las más urgentes aparecen primero.</p>}
        </section>

        <section className="tarjeta proximas" aria-labelledby="t-prox">
          <div className="tarjeta-cab">
            <h2 id="t-prox">Próximas campañas</h2>
            <a className="btn-enlace" href="#/calendario">Ver calendario <Icon n="flecha" s={15} /></a>
          </div>
          {proximas.length === 0
            ? <p className="suave">Sin campañas futuras.</p>
            : (
              <ol className="prox-lista">
                {proximas.slice(0, 6).map((c, i) => (
                  <li key={c.id} style={{ '--i': i }}>
                    <a href={`#/campana/${c.id}`}>
                      <time dateTime={c.fecha} className="fecha-bloque">
                        <b>{Number(c.fecha.slice(8))}</b>
                        <span>{fechaCorta(c.fecha).split(' ')[1]}</span>
                      </time>
                      <span className="prox-txt">
                        <strong>{c.nombre}</strong>
                        <small>{horario(c)}{c.municipio ? ` · ${c.municipio}` : ''}</small>
                      </span>
                      <Equipo c={c} personal={config.data.personal} />
                      <Gota nivel={avance(c, hoy)} size={26} activa={false} />
                    </a>
                  </li>
                ))}
              </ol>
            )}
        </section>
      </div>

      {nueva && <FormularioCampana store={store} onCerrar={() => setNueva(false)} />}
    </>
  )
}

function Foco({ c, esHoy, personal, extra }) {
  const control = estadoControl(c)
  const est = estadoCampana(c)
  return (
    <section className="foco">
      <div className="foco-texto">
        <p className="foco-sup">{esHoy ? 'En campaña hoy' : 'Siguiente campaña'}{esHoy && extra > 0 ? ` · y ${extra} más` : ''}</p>
        <h2>{c.nombre}</h2>
        <ul className="foco-datos">
          {!esHoy && <li><Icon n="calendario" s={16} /> {fechaLarga(c.fecha)}</li>}
          <li><Icon n="reloj" s={16} /> {horario(c)}</li>
          {(c.direccion || c.municipio) && <li><Icon n="mapa" s={16} /> {[c.direccion, c.municipio].filter(Boolean).join(', ')}</li>}
          {c.contacto?.telefono && <li><Icon n="telefono" s={16} /> <a href={`tel:${c.contacto.telefono.replace(/\s/g, '')}`}>{c.contacto.nombre || c.contacto.telefono}</a></li>}
        </ul>
        <div className="foco-acciones">
          {esHoy
            ? (
              <button className="btn btn-claro" onClick={() => ir(`/campana/${c.id}/temperatura`)}>
                <Icon n="termo" s={18} /> Registrar temperatura ({control.total}/3)
              </button>
            )
            : <button className="btn btn-claro" onClick={() => ir(`/campana/${c.id}/inventario`)}><Icon n="caja" s={18} /> Preparar inventario</button>}
          <button className="btn btn-fantasma" onClick={() => ir(`/campana/${c.id}`)}>Abrir campaña</button>
        </div>
        <div className="foco-equipo"><Equipo c={c} personal={personal} claro /> {est.id === 'hoy' && <Etiqueta tono="claro">Hoy</Etiqueta>}</div>
      </div>
      <div className="foco-gota">
        <Gota nivel={avance(c)} size={168} />
        <span className="foco-pct">{Math.round(avance(c) * 100)} %</span>
        <small>del proceso</small>
      </div>
    </section>
  )
}
