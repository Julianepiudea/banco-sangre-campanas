import { useEffect, useState } from 'react'
import { useEstado } from '../App.jsx'
import { Campo, Contador, Etiqueta, Gota, Hoja, Icon, Segmentos, useAviso, Vacio } from '../ui.jsx'
import {
  avance, CALIFICACIONES, construirLectura, CRITERIOS, diferenciasEnvio, enRango, corregir, estadoCampana, estadoControl, etapas,
  fechaLarga, franjaDeHora, FRANJAS, hora12, horaAhora, horario, hoyISO, MAX_LECTURAS, rangoTransporte, RANGOS_TRANSPORTE,
  totalDonantes, transporteFueraDeRango, validarEvaluacion, validarLectura,
} from '../lib/rules.js'
import { INVENTARIO, inventarioFaltantes } from '../lib/catalogos.js'
import { FormularioCampana, SelectorPersonas } from './FormularioCampana.jsx'
import { Equipo } from './Calendario.jsx'

const PESTANAS = [
  { id: 'resumen', nombre: 'Resumen', icono: 'gota' },
  { id: 'inventario', nombre: 'Inventario', icono: 'caja' },
  { id: 'temperatura', nombre: 'Temperatura', icono: 'termo' },
  { id: 'envio', nombre: 'Envío', icono: 'camion' },
  { id: 'evaluacion', nombre: 'Evaluación', icono: 'estrella' },
  { id: 'historial', nombre: 'Historial', icono: 'historia' },
]

export function Expediente({ store, ruta }) {
  const { campanas, config } = useEstado(store)
  const c = campanas[ruta[1]]?.data
  const tab = PESTANAS.some((p) => p.id === ruta[2]) ? ruta[2] : 'resumen'
  const [editar, setEditar] = useState(false)
  useEffect(() => {
    document.querySelector('.pestana.activa')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [tab])
  if (!c) return <Vacio titulo="Campaña no encontrada" accion={<a className="btn btn-sec" href="#/calendario">Volver al calendario</a>}>Puede haber sido eliminada o no tiene acceso.</Vacio>

  const hoy = hoyISO()
  const est = estadoCampana(c, hoy)
  const editable = !store.soloLectura() && !c.cancelada
  const es = etapas(c, hoy)
  const props = { c, store, config: config.data, editable, hoy }

  return (
    <>
      <header className="exp-cab">
        <a href="#/calendario" className="btn-enlace exp-volver"><Icon n="atras" s={15} /> Calendario</a>
        <div className="exp-titulo">
          <Gota nivel={avance(c, hoy)} size={64} etiqueta={`Avance de la campaña: ${Math.round(avance(c, hoy) * 100)} %`} />
          <div>
            <h1>{c.nombre}</h1>
            <p className="suave">{fechaLarga(c.fecha)} · {horario(c)}</p>
            <div className="exp-meta">
              <Etiqueta tono={est.tono}>{est.nombre}</Etiqueta>
              {c.historico && <Etiqueta tono="neutro">Histórico importado</Etiqueta>}
              <Equipo c={c} personal={config.data.personal} />
            </div>
          </div>
          {editable && <button className="btn btn-sec exp-editar" onClick={() => setEditar(true)}><Icon n="editar" s={16} /> Editar</button>}
        </div>
      </header>

      <nav className="pestanas" aria-label="Secciones de la campaña">
        {PESTANAS.map((p) => {
          const e = es.find((x) => x.id === p.id)
          return (
            <a key={p.id} href={`#/campana/${c.id}/${p.id}`} className={`pestana ${tab === p.id ? 'activa' : ''}`} aria-current={tab === p.id ? 'page' : undefined}>
              <Icon n={p.icono} s={17} /> {p.nombre}
              {e && !e.omitido && (e.hecho
                ? <span className="pest-ok"><Icon n="ok" s={13} /><span className="sr">Completo</span></span>
                : e.vencido ? <span className="pest-alerta"><Icon n="alerta" s={13} /><span className="sr">Pendiente</span></span> : null)}
            </a>
          )
        })}
      </nav>

      <div key={tab} className="pestana-cuerpo">
        {tab === 'resumen' && <Resumen {...props} />}
        {tab === 'inventario' && <Inventario {...props} />}
        {tab === 'temperatura' && <Temperatura {...props} />}
        {tab === 'envio' && <Envio {...props} />}
        {tab === 'evaluacion' && <Evaluacion {...props} />}
        {tab === 'historial' && <Historial c={c} />}
      </div>

      {editar && <FormularioCampana store={store} campana={c} onCerrar={() => setEditar(false)} />}
    </>
  )
}

// ==================== Resumen ====================
function Resumen({ c, store, config, editable, hoy }) {
  const avisar = useAviso()
  const es = etapas(c, hoy)
  const [cancelar, setCancelar] = useState(false)
  const [motivo, setMotivo] = useState('')
  const destino = { sihevi: 'resumen', inventario: 'inventario', temperatura: 'temperatura', envio: 'envio', evaluacion: 'evaluacion' }
  const nombre = (id) => config.personal?.find((p) => p.id === id)?.nombre ?? id
  return (
    <div className="rejilla-resumen">
      <section className="tarjeta">
        <h2>Avance</h2>
        <ol className="etapas">
          {es.map((e, i) => (
            <li key={e.id} className={e.hecho ? 'hecha' : e.vencido ? 'vencida' : ''} style={{ '--i': i }}>
              <span className="etapa-marca">{e.hecho ? <Icon n="ok" s={14} /> : e.vencido ? <Icon n="alerta" s={14} /> : i + 1}</span>
              <a href={`#/campana/${c.id}/${destino[e.id]}`}>
                <strong>{e.nombre}</strong>
                <small>{e.omitido ? 'No aplica al histórico' : e.hecho ? 'Completo' : e.vencido ? 'Pendiente y vencido' : 'Pendiente'}</small>
              </a>
            </li>
          ))}
        </ol>
        {!c.historico && (
          <label className="interruptor">
            <input type="checkbox" checked={!!c.sihevi?.registrada} disabled={!editable}
              onChange={(e) => store.parchar(c.id, { sihevi: { registrada: e.target.checked, at: new Date().toISOString() } }, e.target.checked ? 'Marcada como reportada en SIHEVI-INS' : 'Desmarcado el reporte en SIHEVI-INS')} />
            <span>Campaña reportada en SIHEVI-INS</span>
          </label>
        )}
      </section>

      <section className="tarjeta">
        <h2>Datos de la campaña</h2>
        <dl className="datos">
          <dt>Dirección</dt><dd>{c.direccion || '—'}</dd>
          <dt>Municipio</dt><dd>{[c.municipio, c.departamento].filter(Boolean).join(', ') || '—'}</dd>
          <dt>Tipo de sitio</dt><dd>{c.tipoSitio === 'carpa' ? 'En carpa o exteriores' : 'Dentro de institución o empresa'}</dd>
          <dt>Responsable</dt><dd>{c.contacto?.nombre || '—'}</dd>
          <dt>Teléfono</dt><dd>{c.contacto?.telefono ? <a href={`tel:${c.contacto.telefono.replace(/\s/g, '')}`}>{c.contacto.telefono}</a> : '—'}</dd>
          <dt>Correo</dt><dd>{c.contacto?.correo || '—'}</dd>
          <dt>Bacteriólogo(a)</dt><dd>{c.bacteriologos?.map(nombre).join(', ') || '—'}</dd>
          <dt>Auxiliares</dt><dd>{c.auxiliares?.map(nombre).join(', ') || (c.auxiliaresRequeridos ? `${c.auxiliaresRequeridos} por asignar` : '—')}</dd>
          {c.observaciones && <><dt>Observaciones</dt><dd>{c.observaciones}</dd></>}
        </dl>
        {c.cancelada && <p className="alerta alerta-aviso alerta-chica"><Icon n="alerta" s={16} /> Cancelada: {c.motivoCancelacion}</p>}
        {editable && !c.historico && (
          <button className="btn-enlace btn-peligro" onClick={() => setCancelar(true)}>Cancelar esta campaña</button>
        )}
      </section>

      <Hoja abierta={cancelar} titulo="Cancelar campaña" sub="Queda registrada; no se elimina" onCerrar={() => setCancelar(false)}
        pie={<>
          <button className="btn btn-sec" onClick={() => setCancelar(false)}>Volver</button>
          <button className="btn btn-pri" disabled={!motivo.trim()} onClick={() => {
            store.parchar(c.id, { cancelada: true, motivoCancelacion: motivo.trim() }, `Cancelada: ${motivo.trim()}`)
            avisar(c.sihevi?.registrada ? 'Cancelada. Recuerde cancelarla también en SIHEVI-INS.' : 'Campaña cancelada', c.sihevi?.registrada ? 'alerta' : 'bien')
            setCancelar(false)
          }}>Cancelar campaña</button>
        </>}>
        <Campo etiqueta="Motivo"><textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus /></Campo>
      </Hoja>
    </div>
  )
}

// ==================== Inventario ====================
function Inventario({ c, store, editable }) {
  const avisar = useAviso()
  const [inv, setInv] = useState(() => c.inventario ?? { items: {} })
  const cerrado = !!c.inventario?.cerrado
  const puede = editable && !cerrado
  const faltantes = inventarioFaltantes(inv)
  const marcados = INVENTARIO.filter((it) => inv.items?.[it.id]?.ok).length
  const setItem = (id, p) => setInv((x) => ({ ...x, items: { ...x.items, [id]: { ...x.items?.[id], ...p } } }))
  const grupos = ['Equipos e implementos', 'Insumos']

  const guardar = (cerrar) => {
    const datos = { ...inv, cerrado: cerrar, por: store.sesion?.nombre, at: new Date().toISOString() }
    store.parchar(c.id, { inventario: datos }, cerrar ? `Inventario de salida cerrado (${marcados}/${INVENTARIO.length}, ${faltantes.length} con novedad)` : 'Inventario guardado como borrador')
    avisar(cerrar ? 'Inventario cerrado' : 'Borrador guardado')
  }

  return (
    <section className="tarjeta">
      <div className="tarjeta-cab">
        <div>
          <h2>Lista de chequeo antes de salir</h2>
          <p className="suave">{marcados} de {INVENTARIO.length} verificados{cerrado ? ` · Cerrado por ${c.inventario.por}` : ''}</p>
        </div>
        <div className="cab-acciones">
          <a className="btn btn-sec btn-peq" href={`#/imprimir/inventario/${c.id}`}><Icon n="imprimir" s={15} /> Imprimir</a>
          {puede && <button className="btn btn-sec btn-peq" onClick={() => setInv((x) => ({
            ...x, items: Object.fromEntries(INVENTARIO.map((it) => [it.id, { ok: true, cantidad: x.items?.[it.id]?.cantidad ?? it.std ?? '' }])),
          }))}>Marcar todo</button>}
          {cerrado && editable && <button className="btn btn-sec btn-peq" onClick={() => store.parchar(c.id, { 'inventario.cerrado': false }, 'Inventario reabierto')}>Reabrir</button>}
        </div>
      </div>
      <div className="barra-avance" aria-hidden="true"><div style={{ transform: `scaleX(${marcados / INVENTARIO.length})` }} /></div>

      {grupos.map((g) => (
        <div key={g}>
          <h3 className="sub-grupo">{g}</h3>
          <ul className="inv">
            {INVENTARIO.filter((it) => it.grupo === g).map((it) => {
              const r = inv.items?.[it.id] ?? {}
              const corto = it.std != null && r.ok && r.cantidad !== '' && r.cantidad != null && Number(r.cantidad) < it.std
              return (
                <li key={it.id} className={`inv-fila ${r.ok ? 'inv-ok' : ''} ${corto ? 'inv-corto' : ''}`}>
                  <label className="inv-check">
                    <input type="checkbox" checked={!!r.ok} disabled={!puede} onChange={(e) => setItem(it.id, { ok: e.target.checked, cantidad: r.cantidad ?? it.std ?? '' })} />
                    <span>{it.nombre}</span>
                  </label>
                  {it.std != null && <small className="inv-std">{corto ? `Faltan ${it.std - Number(r.cantidad)} de ${it.std}` : `Habitual: ${it.std}`}</small>}
                  <input className="inv-cant" inputMode="numeric" aria-label={`Cantidad de ${it.nombre}`} disabled={!puede} placeholder="Cant."
                    value={r.cantidad ?? ''} onChange={(e) => setItem(it.id, { cantidad: e.target.value.replace(/\D/g, '') })} />
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {puede && (
        <div className="pie-acciones">
          <button className="btn btn-sec" onClick={() => guardar(false)}>Guardar borrador</button>
          <button className="btn btn-pri" onClick={() => guardar(true)}>
            {faltantes.length ? `Cerrar con ${faltantes.length} novedad(es)` : 'Cerrar inventario'}
          </button>
        </div>
      )}
    </section>
  )
}

// ==================== Temperatura y humedad (FO-BS-106) ====================
function Escala({ valor, rango, min, max, unidad }) {
  const p = (v) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))
  const ok = enRango(valor, rango)
  return (
    <div className="escala" aria-hidden="true">
      <div className="escala-pista">
        {rango?.min != null && rango?.max != null && <div className="escala-rango" style={{ left: `${p(rango.min)}%`, width: `${p(rango.max) - p(rango.min)}%` }} />}
        {valor != null && <div className={`escala-marca ${ok === false ? 'fuera' : ''}`} style={{ left: `${p(valor)}%` }} />}
      </div>
      <div className="escala-ejes">
        <span>{min}{unidad}</span>
        {rango?.min != null && <span className="escala-txt">Rango {rango.min}–{rango.max}{unidad}</span>}
        <span>{max}{unidad}</span>
      </div>
    </div>
  )
}

function Temperatura({ c, store, config, editable, hoy }) {
  const ctrl = estadoControl(c)
  const [form, setForm] = useState(null)
  const rangos = config.rangos ?? {}
  const humSinRango = rangos.hum?.min == null || rangos.hum?.max == null
  const sugerida = c.fecha === hoy ? franjaDeHora(horaAhora()) : null
  const puedeRegistrar = editable && c.fecha <= hoy

  return (
    <>
      <section className="reglas-t">
        <div className="regla-contador">
          <span className="regla-num">{ctrl.total}<small>/{MAX_LECTURAS}</small></span>
          <div>
            <strong>{ctrl.total === 0 ? 'Falta la lectura obligatoria' : ctrl.completo ? 'Control completo' : 'Mínimo cumplido'}</strong>
            <p className="suave">Mínimo una lectura por campaña, máximo tres: una por franja.</p>
          </div>
        </div>
        <div className="regla-acciones">
          <a className="btn btn-sec btn-peq" href={`#/imprimir/fo-106/${c.id}`}><Icon n="imprimir" s={15} /> FO-BS-106</a>
        </div>
      </section>

      {humSinRango && (
        <p className="alerta alerta-aviso"><Icon n="alerta" s={18} />
          <span><strong>Rango de humedad sin definir.</strong> FO-BS-106 lo deja en blanco y los documentos no indican un valor. Las lecturas de humedad se guardan, pero no se alertan hasta que Administración lo fije en Ajustes.</span>
        </p>
      )}
      {c.fecha > hoy && <p className="alerta alerta-info"><Icon n="reloj" s={18} /> Podrá registrar lecturas a partir del día de la campaña.</p>}

      <div className="franjas">
        {FRANJAS.map((f, i) => {
          const l = c.temperaturas?.[f.id]
          const fuera = l && (l.tempOk === false || l.humOk === false)
          return (
            <article key={f.id} className={`franja ${l ? 'franja-llena' : ''} ${fuera ? 'franja-fuera' : ''} ${sugerida === f.id && !l ? 'franja-sugerida' : ''}`} style={{ '--i': i }}>
              <header>
                <h3>{f.nombre}</h3>
                {l ? (fuera ? <Etiqueta tono="mal" icono="alerta">Fuera de rango</Etiqueta> : <Etiqueta tono="bien" icono="ok">{l.tempOk == null && l.humOk == null ? 'Registrada' : 'En rango'}</Etiqueta>)
                  : sugerida === f.id ? <Etiqueta tono="acento">Ahora</Etiqueta> : null}
              </header>
              {l
                ? (
                  <>
                    <div className="lectura-vals">
                      <div><span className="lectura-num">{l.tempCorr}<small>°C</small></span><small>Temperatura corregida · leída {l.temp}</small></div>
                      <div><span className="lectura-num">{l.humCorr}<small>%</small></span><small>Humedad corregida · leída {l.hum}</small></div>
                    </div>
                    <Escala valor={l.tempCorr} rango={l.rangoTemp} min={5} max={35} unidad="°" />
                    {l.obs && <p className="lectura-obs">{l.obs}</p>}
                    <footer>
                      <small>{hora12(l.hora)} · Firma: {l.firma}</small>
                      {editable && <button className="btn-enlace" onClick={() => setForm({ franja: f.id, corrigiendo: true })}>Corregir</button>}
                    </footer>
                  </>
                )
                : (
                  <div className="franja-vacia">
                    {puedeRegistrar
                      ? <button className="btn btn-sec" onClick={() => setForm({ franja: f.id })}><Icon n="termo" s={17} /> Registrar lectura</button>
                      : <p className="suave">Sin lectura</p>}
                  </div>
                )}
            </article>
          )
        })}
      </div>

      {ctrl.total > 0 && (
        <section className="tarjeta revisado">
          <Campo etiqueta="Revisado por (FO-BS-106)">
            <input defaultValue={c.controlRevisadoPor ?? ''} disabled={!editable} onBlur={(e) => {
              if (e.target.value.trim() !== (c.controlRevisadoPor ?? '')) store.parchar(c.id, { controlRevisadoPor: e.target.value.trim() }, `Control T/H revisado por ${e.target.value.trim()}`)
            }} />
          </Campo>
        </section>
      )}

      {form && <FormularioLectura c={c} store={store} rangos={rangos} {...form} hoy={hoy} onCerrar={() => setForm(null)} />}
    </>
  )
}

function FormularioLectura({ c, store, rangos, franja, corrigiendo, hoy, onCerrar }) {
  const avisar = useAviso()
  const previa = c.temperaturas?.[franja]
  const [f, setF] = useState(() => ({
    hora: previa?.hora ?? horaAhora(), temp: previa?.temp ?? '', hum: previa?.hum ?? '', obs: previa?.obs ?? '',
    corrTemp: previa?.corrTemp ?? rangos.corrTemp ?? 0, corrHum: previa?.corrHum ?? rangos.corrHum ?? 0, motivo: '',
  }))
  const [errores, setErrores] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const tc = corregir(f.temp, f.corrTemp), hc = corregir(f.hum, f.corrHum)
  const fueraT = enRango(tc, rangos.temp) === false
  const fueraH = enRango(hc, rangos.hum) === false
  const fuera = fueraT || fueraH
  const nombreFranja = FRANJAS.find((x) => x.id === franja).nombre

  const guardar = (e) => {
    e?.preventDefault()
    const err = validarLectura(c, franja, f, { hoy, corrigiendo })
    if (fuera && !f.obs.trim()) err.obs = 'Fuera de rango: registre la acción tomada.'
    if (corrigiendo && !f.motivo.trim()) err.motivo = 'Indique por qué se corrige este registro.'
    setErrores(err)
    if (Object.keys(err).length) return
    const lectura = construirLectura(f, {
      rangoTemp: rangos.temp, rangoHum: rangos.hum, corrTemp: f.corrTemp, corrHum: f.corrHum,
      firma: store.sesion?.nombre, at: new Date().toISOString(),
    })
    const accion = corrigiendo
      ? `Lectura de ${nombreFranja} corregida: ${previa.temp} °C / ${previa.hum} % → ${lectura.temp} °C / ${lectura.hum} %. Motivo: ${f.motivo.trim()}`
      : `Lectura de ${nombreFranja}: ${lectura.tempCorr} °C, ${lectura.humCorr} %${fuera ? ' (fuera de rango)' : ''}`
    store.parchar(c.id, { [`temperaturas.${franja}`]: lectura }, accion)
    avisar(fuera ? 'Lectura guardada con alerta de rango' : 'Lectura guardada', fuera ? 'alerta' : 'bien')
    onCerrar()
  }

  return (
    <Hoja abierta titulo={`${corrigiendo ? 'Corregir' : 'Registrar'} lectura · ${nombreFranja}`} sub={c.nombre} onCerrar={onCerrar}
      pie={<>
        <button className="btn btn-sec" onClick={onCerrar}>Cancelar</button>
        <button className="btn btn-pri" onClick={guardar}>Firmar y guardar</button>
      </>}>
      <form className="pila" onSubmit={guardar}>
        {errores.general && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {errores.general}</p>}
        <Campo etiqueta="Hora" error={errores.hora}><input type="time" value={f.hora} onChange={set('hora')} /></Campo>
        <div className="rejilla-2">
          <Campo etiqueta="Temperatura leída (°C)" error={errores.temp}><input inputMode="decimal" type="number" step="0.1" value={f.temp} onChange={set('temp')} autoFocus className="input-grande" /></Campo>
          <Campo etiqueta="Humedad leída (%)" error={errores.hum}><input inputMode="decimal" type="number" step="0.1" value={f.hum} onChange={set('hum')} className="input-grande" /></Campo>
          <Campo etiqueta="Corrección temp." ayuda="Se suma a lo leído; use negativo si resta."><input inputMode="decimal" type="number" step="0.1" value={f.corrTemp} onChange={set('corrTemp')} /></Campo>
          <Campo etiqueta="Corrección humedad" ayuda="Según el certificado del equipo."><input inputMode="decimal" type="number" step="0.1" value={f.corrHum} onChange={set('corrHum')} /></Campo>
        </div>
        <div className={`vivo ${tc == null ? '' : fueraT ? 'vivo-mal' : 'vivo-bien'}`}>
          <div className="vivo-cab"><span>Temperatura corregida</span><strong>{tc ?? '—'} °C</strong></div>
          <Escala valor={tc} rango={rangos.temp} min={5} max={35} unidad="°" />
        </div>
        <div className={`vivo ${hc == null || enRango(hc, rangos.hum) == null ? '' : fueraH ? 'vivo-mal' : 'vivo-bien'}`}>
          <div className="vivo-cab"><span>Humedad corregida</span><strong>{hc ?? '—'} %</strong></div>
          <Escala valor={hc} rango={rangos.hum} min={0} max={100} unidad="%" />
        </div>
        {fuera && <p className="alerta alerta-mal alerta-chica" role="status"><Icon n="alerta" s={16} /> Valor fuera de rango. El Lineamiento INS pide regular la temperatura ambiente para disminuir el riesgo de reacciones adversas.</p>}
        <Campo etiqueta={fuera ? 'Observaciones y acción tomada (obligatorio)' : 'Observaciones'} error={errores.obs}><textarea rows={2} value={f.obs} onChange={set('obs')} /></Campo>
        {corrigiendo && <Campo etiqueta="Motivo de la corrección" error={errores.motivo} ayuda="Queda en el historial junto al valor anterior."><input value={f.motivo} onChange={set('motivo')} /></Campo>}
        <button type="submit" hidden />
      </form>
    </Hoja>
  )
}

// ==================== Envío de unidades (FO-BS-105) ====================
const TRAMO_VACIO = { hora: '', temperatura: '', unidades: '', tubos: '', aceptados: '', diferidos: '', medios: {}, responsable: '', observaciones: '' }

function Tramo({ titulo, v, set, editable, extra }) {
  const rango = rangoTransporte(v.medios)
  const fuera = transporteFueraDeRango(v)
  const medio = (k) => (
    <label className="chip-check">
      <input type="checkbox" checked={!!v.medios?.[k]} disabled={!editable} onChange={(e) => set({ medios: { ...v.medios, [k]: e.target.checked } })} />
      <span>{{ nevera: 'Nevera', compocool: 'Compocool', pilas: 'Con pilas', embalaje: 'Embalaje' }[k]}</span>
    </label>
  )
  const num = (k, et) => (
    <div className="contador-campo">
      <span className="campo-et">{et}</span>
      <Contador etiqueta={et} valor={v[k]} onChange={(x) => set({ [k]: x })} deshabilitado={!editable} />
    </div>
  )
  return (
    <section className="tarjeta tramo">
      <h2>{titulo}</h2>
      <div className="rejilla-2">
        <Campo etiqueta="Hora"><input type="time" value={v.hora} disabled={!editable} onChange={(e) => set({ hora: e.target.value })} /></Campo>
        <Campo etiqueta="Temperatura (°C)"><input type="number" step="0.1" inputMode="decimal" value={v.temperatura} disabled={!editable} onChange={(e) => set({ temperatura: e.target.value })} /></Campo>
      </div>
      <div className="rejilla-contadores">
        {num('unidades', 'Unidades')}{num('tubos', 'Tubos')}{num('aceptados', 'Encuestas aceptadas')}{num('diferidos', 'Encuestas diferidas')}
      </div>
      <div>
        <span className="campo-et">Transporte</span>
        <div className="chips">{medio('nevera')}{medio('compocool')}{medio('pilas')}{medio('embalaje')}</div>
        {rango && <p className={`rango-nota ${fuera ? 'rango-mal' : ''}`}><Icon n={fuera ? 'alerta' : 'termo'} s={15} /> {rango.nombre}: {rango.detalle}{fuera ? `. ${v.temperatura} °C está fuera de rango.` : ''}</p>}
      </div>
      <Campo etiqueta={`Responsable del ${titulo.toLowerCase()}`}><input value={v.responsable} disabled={!editable} onChange={(e) => set({ responsable: e.target.value })} /></Campo>
      {extra}
      <Campo etiqueta="Observaciones"><textarea rows={2} value={v.observaciones} disabled={!editable} onChange={(e) => set({ observaciones: e.target.value })} /></Campo>
    </section>
  )
}

function Envio({ c, store, editable }) {
  const avisar = useAviso()
  const [salida, setS] = useState(() => ({ ...TRAMO_VACIO, responsable: store.sesion?.nombre ?? '', ...c.envio?.salida }))
  const [recibido, setR] = useState(() => ({ ...TRAMO_VACIO, ...c.envio?.recibido }))
  const [revisadoPor, setRev] = useState(c.envio?.revisadoPor ?? '')
  const difs = diferenciasEnvio({ envio: { salida, recibido } })
  const hayRecibido = recibido.hora || recibido.unidades !== ''
  const puedeR = editable

  const guardar = () => {
    const datos = { salida: salida.hora ? salida : null, recibido: hayRecibido ? recibido : null, revisadoPor }
    store.parchar(c.id, { envio: datos }, `FO-BS-105 actualizado${difs.length && hayRecibido ? ` con ${difs.length} diferencia(s)` : ''}`)
    avisar(difs.length && hayRecibido ? 'Guardado con diferencias por revisar' : 'Envío guardado', difs.length && hayRecibido ? 'alerta' : 'bien')
  }

  return (
    <>
      <div className="fila-der"><a className="btn btn-sec btn-peq" href={`#/imprimir/fo-105/${c.id}`}><Icon n="imprimir" s={15} /> FO-BS-105</a></div>
      <details className="nota-rangos" open>
        <summary>Temperatura normal de transporte</summary>
        <ul>{Object.values(RANGOS_TRANSPORTE).map((r) => <li key={r.nombre}><strong>{r.nombre}:</strong> {r.detalle}</li>)}</ul>
      </details>
      <div className="rejilla-2-ancha">
        <Tramo titulo="Envío" v={salida} set={(p) => setS({ ...salida, ...p })} editable={editable} />
        <Tramo titulo="Recibido" v={recibido} set={(p) => setR({ ...recibido, ...p })} editable={puedeR}
          extra={<Campo etiqueta="Responsable del transporte"><input value={recibido.transporte ?? ''} disabled={!puedeR} onChange={(e) => setR({ ...recibido, transporte: e.target.value })} /></Campo>} />
      </div>
      {difs.length > 0 && hayRecibido && (
        <div className="alerta alerta-mal" role="status"><Icon n="alerta" s={18} />
          <div><strong>Lo recibido no coincide con lo enviado</strong>
            <ul>{difs.map((d) => <li key={d.campo}>{d.campo}: enviadas {d.enviado}, recibidas {d.recibido}</li>)}</ul>
          </div>
        </div>
      )}
      <section className="tarjeta revisado">
        <Campo etiqueta="Revisado por"><input value={revisadoPor} disabled={!editable} onChange={(e) => setRev(e.target.value)} /></Campo>
      </section>
      {editable && <div className="pie-acciones"><button className="btn btn-pri" onClick={guardar}>Guardar envío</button></div>}
    </>
  )
}

// ==================== Evaluación (FO-BS-58) ====================
function Evaluacion({ c, store, config, editable, hoy }) {
  const avisar = useAviso()
  const [ev, setEv] = useState(() => ({
    aptos: '', diferidos: '', reacciones: 0, claseReaccion: '', tratamiento: '', empleados: {}, sitio: '', transporte: '', observaciones: '', ...c.evaluacion,
  }))
  const [errores, setErrores] = useState([])
  const [equipo, setEquipo] = useState(() => [...new Set([...(c.bacteriologos ?? []), ...(c.auxiliares ?? []), ...Object.keys(c.evaluacion?.empleados ?? {})])])
  const [agregar, setAgregar] = useState(false)
  const cerrada = !!c.evaluacion?.cerrada
  const puede = editable && !cerrada && c.fecha <= hoy
  const personal = config.personal ?? []
  const set = (k, v) => setEv((x) => ({ ...x, [k]: v }))
  const nota = (id, crit, v) => setEv((x) => ({ ...x, empleados: { ...x.empleados, [id]: { ...x.empleados?.[id], [crit]: v } } }))
  const total = totalDonantes(ev)
  const pctAptos = total ? Math.round((Number(ev.aptos || 0) / total) * 100) : 0

  const guardar = (cerrar) => {
    if (cerrar) {
      const err = validarEvaluacion(c, ev, { hoy })
      setErrores(err)
      if (err.length) return
    }
    store.parchar(c.id, {
      evaluacion: { ...ev, cerrada: cerrar, por: store.sesion?.nombre, at: new Date().toISOString() },
      bacteriologos: [...new Set([...(c.bacteriologos ?? []), ...equipo.filter((id) => personal.find((p) => p.id === id)?.rol === 'bacteriologo')])],
      auxiliares: [...new Set([...(c.auxiliares ?? []), ...equipo.filter((id) => personal.find((p) => p.id === id)?.rol === 'auxiliar')])],
    }, cerrar ? `Evaluación cerrada: ${total} donantes (${ev.aptos} aptos, ${ev.diferidos} diferidos), ${ev.reacciones || 0} reacciones` : 'Evaluación guardada como borrador')
    avisar(cerrar ? 'Evaluación cerrada' : 'Borrador guardado')
  }

  if (c.fecha > hoy) return <Vacio icono="estrella" titulo="Aún no se puede evaluar">La evaluación se habilita el día de la campaña.</Vacio>

  return (
    <div className="pila-grande">
      <div className="fila-der"><a className="btn btn-sec btn-peq" href={`#/imprimir/fo-58/${c.id}`}><Icon n="imprimir" s={15} /> FO-BS-58</a>
        {cerrada && editable && <button className="btn btn-sec btn-peq" onClick={() => store.parchar(c.id, { 'evaluacion.cerrada': false }, 'Evaluación reabierta')}>Reabrir</button>}
      </div>
      <section className="tarjeta">
        <h2>Donantes</h2>
        <div className="eval-numeros">
          <div className="contador-campo"><span className="campo-et">Aptos</span><Contador etiqueta="Donantes aptos" valor={ev.aptos} onChange={(v) => set('aptos', v)} deshabilitado={!puede} /></div>
          <div className="contador-campo"><span className="campo-et">Excluidos o diferidos</span><Contador etiqueta="Donantes excluidos" valor={ev.diferidos} onChange={(v) => set('diferidos', v)} deshabilitado={!puede} /></div>
          <div className="eval-total">
            <span className="campo-et">Total de donantes</span>
            <strong>{total}</strong>
            <div className="mini-seg" aria-hidden="true"><i className="serie-1-bg" style={{ flex: Number(ev.aptos || 0) }} /><i className="serie-2-bg" style={{ flex: Number(ev.diferidos || 0) }} /></div>
            {total > 0 && <small>{pctAptos} % aptos</small>}
          </div>
        </div>
        <div className="rejilla-reaccion">
          <div className="contador-campo"><span className="campo-et">Reacciones</span><Contador etiqueta="Número de reacciones" valor={ev.reacciones} onChange={(v) => set('reacciones', v)} deshabilitado={!puede} /></div>
          <Campo etiqueta="Clase de reacción"><input value={ev.claseReaccion} disabled={!puede || !Number(ev.reacciones)} onChange={(e) => set('claseReaccion', e.target.value)} /></Campo>
          <Campo etiqueta="Tratamiento"><input value={ev.tratamiento} disabled={!puede || !Number(ev.reacciones)} onChange={(e) => set('tratamiento', e.target.value)} /></Campo>
        </div>
      </section>

      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div><h2>Evaluación del equipo</h2><p className="suave">B Buena · R Regular · M Mala</p></div>
          {puede && <button className="btn btn-sec btn-peq" onClick={() => setAgregar(true)}><Icon n="mas" s={15} /> Persona</button>}
        </div>
        {equipo.length === 0
          ? <p className="suave">No hay personal asignado a esta campaña.</p>
          : (
            <div className="eval-equipo">
              {equipo.map((id) => {
                const p = personal.find((x) => x.id === id)
                return (
                  <article key={id} className="eval-persona">
                    <h3>{p?.nombre ?? id}</h3>
                    <div className="eval-criterios">
                      {CRITERIOS.map((k) => (
                        <div key={k.id} className="eval-crit">
                          <span title={k.detalle}>{k.nombre}</span>
                          <Segmentos compacto nombre={`${k.nombre} de ${p?.nombre ?? id}`} valor={ev.empleados?.[id]?.[k.id] ?? ''} deshabilitado={!puede}
                            onChange={(v) => nota(id, k.id, v)}
                            opciones={CALIFICACIONES.map((n) => ({ ...n, corto: n.id, clase: `nota-${n.id}` }))} />
                        </div>
                      ))}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
      </section>

      <section className="tarjeta pila">
        <h2>Sitio y transporte</h2>
        <Campo etiqueta="Evaluación del sitio"><textarea rows={2} value={ev.sitio} disabled={!puede} onChange={(e) => set('sitio', e.target.value)} /></Campo>
        <Campo etiqueta="Evaluación del transporte"><textarea rows={2} value={ev.transporte} disabled={!puede} onChange={(e) => set('transporte', e.target.value)} /></Campo>
        <Campo etiqueta="Observaciones"><textarea rows={2} value={ev.observaciones} disabled={!puede} onChange={(e) => set('observaciones', e.target.value)} /></Campo>
      </section>

      {errores.length > 0 && (
        <div className="alerta alerta-mal" role="alert"><Icon n="alerta" s={18} />
          <div><strong>Antes de cerrar</strong><ul>{errores.map((e) => <li key={e}>{e}</li>)}</ul></div>
        </div>
      )}
      {cerrada && <p className="alerta alerta-info"><Icon n="ok" s={18} /> Evaluación cerrada por {c.evaluacion.por ?? 'importación'}.</p>}
      {puede && (
        <div className="pie-acciones">
          <button className="btn btn-sec" onClick={() => guardar(false)}>Guardar borrador</button>
          <button className="btn btn-pri" onClick={() => guardar(true)}>Cerrar evaluación</button>
        </div>
      )}

      <Hoja abierta={agregar} titulo="Agregar persona evaluada" onCerrar={() => setAgregar(false)}
        pie={<button className="btn btn-pri" onClick={() => setAgregar(false)}>Listo</button>}>
        <SelectorPersonas etiqueta="Personal" personas={personal} valor={equipo} onChange={setEquipo} />
      </Hoja>
    </div>
  )
}

// ==================== Historial ====================
function Historial({ c }) {
  const lista = [...(c.historial ?? [])].reverse()
  const fmt = (at) => new Date(at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <section className="tarjeta">
      <h2>Trazabilidad de cambios</h2>
      <p className="suave">Cada cambio también queda como un registro permanente en el historial del repositorio.</p>
      {lista.length === 0
        ? <p className="suave">Sin registros.</p>
        : (
          <ol className="linea-tiempo">
            {lista.map((h, i) => (
              <li key={i} style={{ '--i': Math.min(i, 12) }}>
                <span className="lt-punto" aria-hidden="true" />
                <div><strong>{h.accion}</strong><small>{h.por} · {fmt(h.at)}</small></div>
              </li>
            ))}
          </ol>
        )}
    </section>
  )
}

