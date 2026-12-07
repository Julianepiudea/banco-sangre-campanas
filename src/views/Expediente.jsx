import { useEffect, useRef, useState } from 'react'
import { useEstado } from '../App.jsx'
import { Campo, Contador, Etiqueta, Gota, Hoja, Icon, Segmentos, useAviso, Vacio } from '../ui.jsx'
import {
  avance, CALIFICACIONES, construirLectura, CRITERIOS, diferenciasEnvio, enRango, corregir, estaCerrada, estadoCampana, estadoControl, etapas,
  fechaCorta, fechaLarga, fmtPesos, franjaDeHora, FRANJAS, hora12, horaAhora, horario, hoyISO, MAX_LECTURAS, mensajeAgradecimiento, numeroWhatsApp,
  rangoTransporte, RANGOS_TRANSPORTE, requisitosCierre, subtotalCosto, totalCostos, totalDonantes, transporteFueraDeRango, validarEvaluacion, validarLectura,
} from '../lib/rules.js'
import { COSTOS, INVENTARIO, inventarioFaltantes } from '../lib/catalogos.js'
import { descargar } from '../lib/export.js'
import { ErrorRed } from '../lib/github.js'
import { FormularioCampana, SelectorPersonas } from './FormularioCampana.jsx'
import { Equipo } from './Calendario.jsx'

const PESTANAS = [
  { id: 'resumen', nombre: 'Resumen', icono: 'gota' },
  { id: 'inventario', nombre: 'Inventario', icono: 'caja' },
  { id: 'temperatura', nombre: 'Temperatura', icono: 'termo' },
  { id: 'envio', nombre: 'Envío', icono: 'camion' },
  { id: 'evaluacion', nombre: 'Evaluación', icono: 'estrella' },
  { id: 'costos', nombre: 'Costos', icono: 'moneda' },
  { id: 'archivos', nombre: 'Archivos', icono: 'clip' },
  { id: 'auditoria', nombre: 'Auditoría', icono: 'escudo' },
]
const fmtFechaHora = (at) => (at ? new Date(at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '')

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
  // Cancelada o cerrada, la campaña queda bloqueada. Cada acción depende además del perfil.
  const abierta = !c.cancelada && !estaCerrada(c)
  const puede = (accion) => abierta && store.puede(accion)
  const editable = puede('diligenciar')
  const es = etapas(c, hoy)
  const props = { c, store, config: config.data, editable, hoy, puede }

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
              {!c.cierre && <Etiqueta tono={est.tono}>{est.nombre}</Etiqueta>}
              {c.historico && <Etiqueta tono="neutro">Histórico importado</Etiqueta>}
              <Equipo c={c} personal={config.data.personal} />
            </div>
          </div>
          {c.cierre && (
            <div className="sello" role="status">
              <Icon n="candado" s={18} />
              <span><strong>Campaña cerrada</strong><small>{c.cierre.por} · {fechaCorta(c.cierre.at.slice(0, 10))}</small></span>
            </div>
          )}
          {puede('editar') && <button className="btn btn-sec exp-editar" onClick={() => setEditar(true)}><Icon n="editar" s={16} /> Editar</button>}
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
        {tab === 'costos' && <Costos {...props} />}
        {tab === 'archivos' && <Archivos {...props} />}
        {tab === 'auditoria' && <Auditoria {...props} />}
      </div>

      {editar && <FormularioCampana store={store} campana={c} onCerrar={() => setEditar(false)} />}
    </>
  )
}

// ==================== Resumen ====================
function Resumen({ c, store, config, editable, hoy, puede }) {
  const avisar = useAviso()
  const es = etapas(c, hoy)
  const [cancelar, setCancelar] = useState(false)
  const [motivo, setMotivo] = useState('')
  const destino = { sihevi: 'resumen', inventario: 'inventario', temperatura: 'temperatura', envio: 'envio', evaluacion: 'evaluacion', costos: 'costos', cierre: 'resumen' }
  const nombre = (id) => config.personal?.find((p) => p.id === id)?.nombre ?? id
  return (
    <div className="rejilla-resumen">
      <section className="tarjeta">
        <h2>Avance</h2>
        <ol className="etapas">
          {es.map((e, i) => (
            <li key={e.id} className={e.hecho ? 'hecha' : e.vencido ? 'vencida' : ''} style={{ '--i': i }}>
              <span className="etapa-marca">{e.hecho ? <Icon n="ok" s={14} /> : e.vencido ? <Icon n="alerta" s={14} /> : i + 1}</span>
              <a href={`#/campana/${c.id}/${destino[e.id]}`} onClick={e.id === 'cierre' ? (ev) => { ev.preventDefault(); document.getElementById('cierre')?.scrollIntoView({ behavior: 'smooth' }) } : undefined}>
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
        {puede('cancelar') && !c.historico && (
          <button className="btn-enlace btn-peligro" onClick={() => setCancelar(true)}>Cancelar esta campaña</button>
        )}
      </section>

      {!c.cancelada && <Cierre c={c} store={store} config={config} hoy={hoy} />}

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
function Inventario({ c, store, editable, puede: permite }) {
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
          {cerrado && permite('reabrir') && <button className="btn btn-sec btn-peq" onClick={() => store.parchar(c.id, { 'inventario.cerrado': false }, 'Inventario reabierto')}>Reabrir</button>}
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
function Evaluacion({ c, store, config, editable, hoy, puede: permite }) {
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
        {cerrada && permite('reabrir') && <button className="btn btn-sec btn-peq" onClick={() => store.parchar(c.id, { 'evaluacion.cerrada': false }, 'Evaluación reabierta')}>Reabrir</button>}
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

// ==================== Cierre de la campaña ====================
function Cierre({ c, store, config, hoy }) {
  const avisar = useAviso()
  const [reabrir, setReabrir] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [agradecer, setAgradecer] = useState(false)
  const reqs = requisitosCierre(c, hoy)
  const faltan = reqs.filter((r) => !r.ok)
  const listos = reqs.length - faltan.length
  const puedeCerrar = store.puede('cerrar')

  if (c.historico) {
    return (
      <section className="tarjeta cierre" id="cierre">
        <h2>Cierre de la campaña</h2>
        <p className="suave">{c.evaluacion?.cerrada ? 'Registro histórico importado con su evaluación. No requiere cierre.' : 'Registro histórico: se cierra al cerrar su evaluación.'}</p>
      </section>
    )
  }

  const cerrar = () => {
    if (faltantesActuales(store, c.id, hoy).length) return avisar('Aún faltan datos para cerrar.', 'alerta')
    store.parchar(c.id, { cierre: { at: new Date().toISOString(), por: store.sesion?.nombre } }, 'Campaña cerrada')
    avisar('Campaña cerrada. Los registros quedan bloqueados.')
    if (store.puede('agradecer') && !c.agradecimiento) setAgradecer(true)
  }

  if (c.cierre) {
    return (
      <section className="tarjeta cierre cierre-hecho" id="cierre">
        <div className="tarjeta-cab">
          <div>
            <h2>Campaña cerrada</h2>
            <p className="suave">Por {c.cierre.por} el {fmtFechaHora(c.cierre.at)}. Para corregir algo hay que reabrirla; queda registrado en la auditoría.</p>
          </div>
          {store.puede('reabrirCampana') && <button className="btn btn-sec btn-peq" onClick={() => setReabrir(true)}><Icon n="abierto" s={15} /> Reabrir</button>}
        </div>
        <div className="agradecer">
          <div>
            <strong>Agradecimiento al contacto</strong>
            <small>{c.agradecimiento
              ? `Enviado por ${CANALES[c.agradecimiento.canal] ?? c.agradecimiento.canal} · ${c.agradecimiento.por} · ${fmtFechaHora(c.agradecimiento.at)}`
              : c.contacto?.nombre ? `Pendiente para ${c.contacto.nombre}` : 'Falta el responsable en el sitio'}</small>
          </div>
          {store.puede('agradecer') && (c.contacto?.telefono || c.contacto?.correo) && (
            <button className={`btn ${c.agradecimiento ? 'btn-sec' : 'btn-pri'} btn-peq`} onClick={() => setAgradecer(true)}>
              <Icon n="enviar" s={15} /> {c.agradecimiento ? 'Enviar de nuevo' : 'Enviar agradecimiento'}
            </button>
          )}
        </div>

        <Hoja abierta={reabrir} titulo="Reabrir campaña" sub="Queda en la auditoría con el motivo" onCerrar={() => setReabrir(false)}
          pie={<>
            <button className="btn btn-sec" onClick={() => setReabrir(false)}>Volver</button>
            <button className="btn btn-pri" disabled={!motivo.trim()} onClick={() => {
              store.parchar(c.id, { cierre: null, [`reaperturas.${Date.now().toString(36)}`]: { at: new Date().toISOString(), por: store.sesion?.nombre, motivo: motivo.trim() } }, `Campaña reabierta. Motivo: ${motivo.trim()}`)
              avisar('Campaña reabierta', 'alerta')
              setReabrir(false); setMotivo('')
            }}>Reabrir campaña</button>
          </>}>
          <Campo etiqueta="Motivo"><textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus /></Campo>
        </Hoja>
        {agradecer && <Agradecimiento c={c} store={store} config={config} onCerrar={() => setAgradecer(false)} />}
      </section>
    )
  }

  return (
    <section className="tarjeta cierre" id="cierre">
      <div className="tarjeta-cab">
        <div>
          <h2>Cierre de la campaña</h2>
          <p className="suave">Al cerrarla se bloquean todos sus registros. Solo se puede cerrar con todo completo.</p>
        </div>
        <span className="cierre-cuenta"><b>{listos}</b>/{reqs.length}</span>
      </div>
      <ul className="requisitos">
        {reqs.map((r) => (
          <li key={r.id} className={r.ok ? 'req-ok' : ''}>
            <span className="req-marca">{r.ok ? <Icon n="ok" s={13} /> : null}</span>
            {r.ok || r.tab === 'resumen'
              ? <span>{r.nombre}</span>
              : <a href={`#/campana/${c.id}/${r.tab}`}>{r.nombre}</a>}
          </li>
        ))}
      </ul>
      <div className="pie-acciones">
        {puedeCerrar
          ? <button className="btn btn-pri" disabled={faltan.length > 0} onClick={cerrar}><Icon n="candado" s={16} />
            {faltan.length ? `Faltan ${faltan.length} ${faltan.length === 1 ? 'dato' : 'datos'} para cerrar` : 'Cerrar campaña'}</button>
          : <p className="suave">Su perfil no puede cerrar campañas.</p>}
      </div>
      {agradecer && <Agradecimiento c={c} store={store} config={config} onCerrar={() => setAgradecer(false)} />}
    </section>
  )
}

// Se vuelve a validar con el estado más reciente, por si otra persona cambió algo.
const faltantesActuales = (store, id, hoy) => {
  const c = store.getState().campanas[id]?.data
  return c ? requisitosCierre(c, hoy).filter((r) => !r.ok) : ['sin campaña']
}

// ==================== Agradecimiento al contacto ====================
const CANALES = { whatsapp: 'WhatsApp', sms: 'mensaje de texto', correo: 'correo', copiado: 'mensaje copiado' }

function Agradecimiento({ c, store, config, onCerrar }) {
  const avisar = useAviso()
  const [texto, setTexto] = useState(() => mensajeAgradecimiento(c, config.mensajeAgradecimiento))
  const tel = (c.contacto?.telefono ?? '').replace(/[^\d+]/g, '')
  const wa = numeroWhatsApp(c.contacto?.telefono)
  const correo = c.contacto?.correo?.trim()
  const t = encodeURIComponent(texto)
  const registrar = (canal) => {
    store.parchar(c.id, { agradecimiento: { canal, at: new Date().toISOString(), por: store.sesion?.nombre } },
      `Agradecimiento enviado por ${CANALES[canal]} a ${c.contacto?.nombre || 'el contacto'}`)
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); registrar('copiado'); avisar('Mensaje copiado') } catch { avisar('No se pudo copiar. Seleccione el texto y cópielo.', 'alerta') }
  }
  return (
    <Hoja abierta titulo="Agradecer al contacto" sub={`${c.contacto?.nombre ?? ''}${c.contacto?.telefono ? ` · ${c.contacto.telefono}` : ''}`} onCerrar={onCerrar}
      pie={<button className="btn btn-sec" onClick={onCerrar}>Listo</button>}>
      <div className="pila">
        <div className="cifras-agradecer">
          <div><b>{Number(c.evaluacion?.aptos || 0)}</b><span>aceptados</span></div>
          <div><b>{Number(c.evaluacion?.diferidos || 0)}</b><span>diferidos</span></div>
        </div>
        <Campo etiqueta="Mensaje" ayuda="Puede ajustarlo antes de enviarlo. Solo lleva cifras totales, nunca datos de donantes.">
          <textarea rows={7} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </Campo>
        <div className="canales">
          {wa && <a className="btn btn-pri" href={`https://wa.me/${wa}?text=${t}`} target="_blank" rel="noopener noreferrer" onClick={() => registrar('whatsapp')}><Icon n="enviar" s={16} /> Enviar por WhatsApp</a>}
          {tel.length >= 7 && <a className="btn btn-sec" href={`sms:${tel}?body=${t}`} onClick={() => registrar('sms')}><Icon n="telefono" s={16} /> Mensaje de texto</a>}
          {correo && <a className="btn btn-sec" href={`mailto:${correo}?subject=${encodeURIComponent(`Gracias por la campaña de donación en ${c.nombre}`)}&body=${t}`} onClick={() => registrar('correo')}><Icon n="enviar" s={16} /> Enviar por correo</a>}
          <button className="btn btn-sec" onClick={copiar}><Icon n="copiar" s={16} /> Copiar</button>
        </div>
        <p className="campo-ayuda">El mensaje sale desde el WhatsApp, el teléfono o el correo de este dispositivo. La herramienta registra el canal elegido.</p>
      </div>
    </Hoja>
  )
}

// ==================== Costos ====================
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '')
const conMiles = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('es-CO'))

function Costos({ c, store, puede }) {
  const avisar = useAviso()
  const [items, setItems] = useState(() => structuredClone(c.costos?.items ?? {}))
  const [nota, setNota] = useState(c.costos?.nota ?? '')
  const puedeEditar = puede('costos')
  const set = (id, k, v) => setItems((x) => ({ ...x, [id]: { ...x[id], [k]: v } }))
  const total = totalCostos({ items })
  const aptos = Number(c.evaluacion?.aptos || 0)
  const atendidos = totalDonantes(c.evaluacion)

  const guardar = () => {
    store.parchar(c.id, { costos: { items, nota: nota.trim(), registrado: true, por: store.sesion?.nombre, at: new Date().toISOString() } },
      `Costos registrados: ${fmtPesos(total)}`)
    avisar('Costos guardados')
  }

  return (
    <div className="pila-grande">
      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div>
            <h2>Costos de la jornada</h2>
            <p className="suave">{c.costos?.registrado ? `Registrados por ${c.costos.por} · ${fmtFechaHora(c.costos.at)}` : 'Deje en blanco lo que no tuvo costo.'}</p>
          </div>
        </div>
        <div className="tabla-marco">
          <table className="tabla costos">
            <thead><tr><th>Rubro</th><th className="num">Cantidad</th><th className="num">Valor unitario</th><th className="num">Subtotal</th></tr></thead>
            <tbody>
              {COSTOS.map((k) => {
                const r = items[k.id] ?? {}
                const sub = subtotalCosto(r)
                return (
                  <tr key={k.id}>
                    <th scope="row">{k.nombre}</th>
                    <td className="num"><input className="costo-cant" inputMode="numeric" aria-label={`Cantidad de ${k.nombre}`} placeholder="1" disabled={!puedeEditar}
                      value={r.cantidad ?? ''} onChange={(e) => set(k.id, 'cantidad', soloDigitos(e.target.value))} /></td>
                    <td className="num"><span className="pesos"><span aria-hidden="true">$</span><input inputMode="numeric" aria-label={`Valor unitario de ${k.nombre}, en pesos`} disabled={!puedeEditar}
                      value={conMiles(r.valor)} onChange={(e) => set(k.id, 'valor', soloDigitos(e.target.value))} /></span></td>
                    <td className="num">{sub ? fmtPesos(sub) : <span className="nota">—</span>}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot><tr><th scope="row" colSpan={3}>Total</th><td className="num costo-total">{fmtPesos(total)}</td></tr></tfoot>
          </table>
        </div>
        <div className="costo-razon">
          <div><span>Por donante aceptado</span><strong>{aptos ? fmtPesos(total / aptos) : '—'}</strong></div>
          <div><span>Por persona atendida</span><strong>{atendidos ? fmtPesos(total / atendidos) : '—'}</strong></div>
          {!c.evaluacion?.cerrada && <small className="suave">Se calcula con las cifras de la evaluación.</small>}
        </div>
        <Campo etiqueta="Observaciones" className="costo-nota"><textarea rows={2} value={nota} disabled={!puedeEditar} onChange={(e) => setNota(e.target.value)} placeholder="Facturas, proveedores, aclaraciones" /></Campo>
      </section>
      {puedeEditar && <div className="pie-acciones"><button className="btn btn-pri" onClick={guardar}>Guardar costos</button></div>}
    </div>
  )
}

// ==================== Archivos adjuntos ====================
const MAX_MB = 10
const EXTENSIONES = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt']
const extension = (n) => (n.split('.').pop() ?? '').toLowerCase()
const pesoLegible = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`)
const nombreSeguro = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80)
const aBase64 = (archivo) => new Promise((ok, mal) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] ?? '')
  r.onerror = () => mal(r.error)
  r.readAsDataURL(archivo)
})

function Archivos({ c, store, puede }) {
  const avisar = useAviso()
  const entrada = useRef(null)
  const [subiendo, setSubiendo] = useState([])
  const [encima, setEncima] = useState(false)
  const [error, setError] = useState(null)
  const todos = Object.entries(c.adjuntos ?? {}).map(([id, a]) => ({ id, ...a })).sort((a, b) => b.at.localeCompare(a.at))
  const vigentes = todos.filter((a) => !a.quitado)
  const quitados = todos.filter((a) => a.quitado)
  const puedeSubir = puede('adjuntar')

  const subir = async (lista) => {
    setError(null)
    const archivos = [...lista]
    const malos = archivos.filter((a) => !EXTENSIONES.includes(extension(a.name)) || a.size > MAX_MB * 1024 * 1024 || a.size === 0)
    if (malos.length) setError(`No se subieron: ${malos.map((a) => a.name).join(', ')}. Se admiten PDF, imágenes, Word, Excel y texto de hasta ${MAX_MB} MB.`)
    for (const a of archivos.filter((x) => !malos.includes(x))) {
      setSubiendo((s) => [...s, a.name])
      try {
        const id = `${Date.now().toString(36)}${crypto.getRandomValues(new Uint8Array(2)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '')}`
        const path = `adjuntos/${c.fecha.slice(0, 4)}/${c.id}/${id}-${nombreSeguro(a.name)}`
        const { sha } = await store.backend.subirArchivo(path, await aBase64(a), `${c.nombre}: archivo adjunto ${a.name}`.slice(0, 200))
        store.parchar(c.id, { [`adjuntos.${id}`]: { nombre: a.name, tipo: a.type, tamano: a.size, path, sha, at: new Date().toISOString(), por: store.sesion?.nombre } }, `Archivo adjunto: ${a.name}`)
        avisar(`Adjuntado: ${a.name}`)
      } catch (e) {
        setError(e instanceof ErrorRed ? `Sin conexión: ${a.name} no se subió. Los archivos necesitan internet.` : `${a.name}: ${e.message}`)
      } finally {
        setSubiendo((s) => s.filter((n) => n !== a.name))
      }
    }
  }

  const bajar = async (a) => {
    try { descargar(a.nombre, await store.backend.leerArchivo(a.path), a.tipo || 'application/octet-stream') } catch (e) {
      avisar(e instanceof ErrorRed ? 'Sin conexión: no se pudo descargar.' : e.message, 'alerta')
    }
  }

  const quitar = async (a) => {
    if (!confirm(`¿Quitar "${a.nombre}"? El historial del repositorio conserva una copia.`)) return
    try {
      await store.backend.borrarArchivo(a.path, a.sha, `${c.nombre}: archivo quitado ${a.nombre}`.slice(0, 200))
      store.parchar(c.id, { [`adjuntos.${a.id}.quitado`]: { at: new Date().toISOString(), por: store.sesion?.nombre } }, `Archivo quitado: ${a.nombre}`)
      avisar('Archivo quitado')
    } catch (e) { avisar(e instanceof ErrorRed ? 'Sin conexión: no se pudo quitar.' : e.message, 'alerta') }
  }

  return (
    <div className="pila-grande">
      {puedeSubir && (
        <div className={`soltar ${encima ? 'soltar-encima' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setEncima(true) }} onDragLeave={() => setEncima(false)}
          onDrop={(e) => { e.preventDefault(); setEncima(false); subir(e.dataTransfer.files) }}>
          <Icon n="clip" s={22} />
          <div>
            <strong>Arrastre archivos aquí o</strong>{' '}
            <button className="btn-enlace" onClick={() => entrada.current?.click()}>elíjalos del equipo</button>
            <small>Actas, permisos, fotos, facturas. Hasta {MAX_MB} MB cada uno. No adjunte documentos con datos de donantes.</small>
          </div>
          <input ref={entrada} type="file" multiple hidden accept={EXTENSIONES.map((x) => `.${x}`).join(',')}
            onChange={(e) => { subir(e.target.files); e.target.value = '' }} />
        </div>
      )}
      {error && <p className="alerta alerta-mal alerta-chica" role="alert"><Icon n="alerta" s={16} /> {error}</p>}

      <section className="tarjeta">
        <h2>Archivos de la campaña</h2>
        {vigentes.length === 0 && subiendo.length === 0
          ? <p className="suave">{puedeSubir ? 'Aún no hay archivos. Use el recuadro de arriba para adjuntar el primero.' : 'Esta campaña no tiene archivos.'}</p>
          : (
            <ul className="adjuntos">
              {subiendo.map((n) => (
                <li key={`s-${n}`} className="adj-subiendo">
                  <span className="adj-tipo">{extension(n)}</span>
                  <span className="adj-txt"><strong>{n}</strong><small>Subiendo…</small></span>
                </li>
              ))}
              {vigentes.map((a) => (
                <li key={a.id}>
                  <span className="adj-tipo">{extension(a.nombre)}</span>
                  <span className="adj-txt"><strong>{a.nombre}</strong><small>{pesoLegible(a.tamano)} · {a.por} · {fmtFechaHora(a.at)}</small></span>
                  <button className="btn btn-sec btn-peq" onClick={() => bajar(a)}><Icon n="descargar" s={15} /> Descargar</button>
                  {puede('quitarAdjuntos') && <button className="btn-icono" aria-label={`Quitar ${a.nombre}`} onClick={() => quitar(a)}><Icon n="x" s={16} /></button>}
                </li>
              ))}
            </ul>
          )}
        {quitados.length > 0 && (
          <details className="quitados">
            <summary>{quitados.length} {quitados.length === 1 ? 'archivo quitado' : 'archivos quitados'}</summary>
            <ul>{quitados.map((a) => <li key={a.id}>{a.nombre} · quitado por {a.quitado.por}, {fmtFechaHora(a.quitado.at)}</li>)}</ul>
          </details>
        )}
      </section>
    </div>
  )
}

// ==================== Auditoría ====================
const RESULTADOS = [
  { id: 'conforme', nombre: 'Conforme', tono: 'bien' },
  { id: 'observaciones', nombre: 'Con observaciones', tono: 'alerta' },
  { id: 'no-conforme', nombre: 'No conforme', tono: 'mal' },
]

function evidencia(c, id) {
  const ls = FRANJAS.map((f) => c.temperaturas?.[f.id]).filter(Boolean)
  return {
    sihevi: c.sihevi?.at && fmtFechaHora(c.sihevi.at),
    contacto: [c.contacto?.nombre, c.contacto?.telefono, c.contacto?.correo].filter(Boolean).join(' · '),
    inventario: c.inventario?.cerrado && `Cerrado por ${c.inventario.por}`,
    temperatura: ls.length && `${ls.length} ${ls.length === 1 ? 'lectura' : 'lecturas'}, firmadas por ${[...new Set(ls.map((l) => l.firma))].join(', ')}`,
    temperaturaRev: c.controlRevisadoPor && `Revisó ${c.controlRevisadoPor}`,
    envio: c.envio?.salida && c.envio?.recibido && `Envío ${c.envio.salida.responsable || '—'}, recibido ${c.envio.recibido.responsable || '—'}`,
    envioRev: c.envio?.revisadoPor && `Revisó ${c.envio.revisadoPor}`,
    evaluacion: c.evaluacion?.cerrada && `${totalDonantes(c.evaluacion)} donantes · cerró ${c.evaluacion.por ?? 'importación'}`,
    costos: c.costos?.registrado && `${fmtPesos(totalCostos(c.costos))} · ${c.costos.por}`,
  }[id]
}

function Auditoria({ c, store, config, hoy }) {
  const avisar = useAviso()
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const [persona, setPersona] = useState('')
  const reqs = requisitosCierre(c, hoy)
  const auditorias = Object.entries(c.auditorias ?? {}).map(([id, a]) => ({ id, ...a })).sort((a, b) => b.at.localeCompare(a.at))
  const historial = [...(c.historial ?? [])].reverse()
  const personas = [...new Set(historial.map((h) => h.por))].sort()
  const lista = persona ? historial.filter((h) => h.por === persona) : historial
  const puedeAuditar = !store.soloLectura() && store.puede('auditar')

  const guardar = () => {
    if (!form.resultado) return setError('Elija el resultado.')
    if (form.resultado !== 'conforme' && !form.hallazgos.trim()) return setError('Describa los hallazgos.')
    const id = Date.now().toString(36)
    const nombre = RESULTADOS.find((r) => r.id === form.resultado).nombre
    store.parchar(c.id, { [`auditorias.${id}`]: { resultado: form.resultado, hallazgos: form.hallazgos.trim(), acciones: form.acciones.trim(), por: store.sesion?.nombre, at: new Date().toISOString() } },
      `Auditoría registrada: ${nombre}`)
    avisar('Auditoría registrada', form.resultado === 'conforme' ? 'bien' : 'alerta')
    setForm(null)
  }

  return (
    <div className="pila-grande">
      <div className="fila-der"><a className="btn btn-sec btn-peq" href={`#/imprimir/auditoria/${c.id}`}><Icon n="imprimir" s={15} /> Informe de auditoría</a></div>
      <div className="rejilla-resumen">
        <section className="tarjeta">
          <h2>Verificación del proceso</h2>
          <ul className="requisitos requisitos-evidencia">
            {reqs.map((r) => (
              <li key={r.id} className={r.ok ? 'req-ok' : 'req-falta'}>
                <span className="req-marca">{r.ok ? <Icon n="ok" s={13} /> : <Icon n="x" s={12} />}</span>
                <span><span>{r.nombre}</span>{r.ok && evidencia(c, r.id) && <small>{evidencia(c, r.id)}</small>}</span>
              </li>
            ))}
            <li className={c.cierre ? 'req-ok' : 'req-falta'}>
              <span className="req-marca">{c.cierre ? <Icon n="ok" s={13} /> : <Icon n="x" s={12} />}</span>
              <span><span>Campaña cerrada</span>{c.cierre && <small>{c.cierre.por} · {fmtFechaHora(c.cierre.at)}</small>}</span>
            </li>
            <li className={c.agradecimiento ? 'req-ok' : 'req-falta'}>
              <span className="req-marca">{c.agradecimiento ? <Icon n="ok" s={13} /> : <Icon n="x" s={12} />}</span>
              <span><span>Agradecimiento al contacto</span>{c.agradecimiento && <small>{CANALES[c.agradecimiento.canal]} · {c.agradecimiento.por}</small>}</span>
            </li>
          </ul>
        </section>

        <section className="tarjeta">
          <div className="tarjeta-cab">
            <h2>Auditorías</h2>
            {puedeAuditar && <button className="btn btn-sec btn-peq" onClick={() => { setError(null); setForm({ resultado: '', hallazgos: '', acciones: '' }) }}><Icon n="mas" s={15} /> Registrar</button>}
          </div>
          {auditorias.length === 0
            ? <p className="suave">Esta campaña aún no ha sido auditada.</p>
            : (
              <ul className="auditorias">
                {auditorias.map((a) => {
                  const r = RESULTADOS.find((x) => x.id === a.resultado)
                  return (
                    <li key={a.id}>
                      <div className="aud-cab"><Etiqueta tono={r?.tono}>{r?.nombre}</Etiqueta><small>{a.por} · {fmtFechaHora(a.at)}</small></div>
                      {a.hallazgos && <p><b>Hallazgos.</b> {a.hallazgos}</p>}
                      {a.acciones && <p><b>Acciones.</b> {a.acciones}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          {Object.values(c.reaperturas ?? {}).length > 0 && (
            <p className="alerta alerta-aviso alerta-chica"><Icon n="abierto" s={16} /> Reabierta {Object.values(c.reaperturas).length} {Object.values(c.reaperturas).length === 1 ? 'vez' : 'veces'} después de cerrada. Los motivos están en la trazabilidad.</p>
          )}
        </section>
      </div>

      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div>
            <h2>Trazabilidad de cambios</h2>
            <p className="suave">Quién hizo qué y cuándo. Cada cambio también queda como registro permanente en el repositorio.</p>
          </div>
          {personas.length > 1 && (
            <label className="filtro">Persona
              <select value={persona} onChange={(e) => setPersona(e.target.value)}>
                <option value="">Todas</option>
                {personas.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          )}
        </div>
        {lista.length === 0
          ? <p className="suave">Sin registros.</p>
          : (
            <ol className="linea-tiempo">
              {lista.map((h, i) => (
                <li key={i} style={{ '--i': Math.min(i, 12) }}>
                  <span className="lt-punto" aria-hidden="true" />
                  <div><strong>{h.accion}</strong><small>{h.por} · {fmtFechaHora(h.at)}</small></div>
                </li>
              ))}
            </ol>
          )}
      </section>

      <Hoja abierta={!!form} titulo="Registrar auditoría" sub={c.nombre} onCerrar={() => setForm(null)}
        pie={<>
          <button className="btn btn-sec" onClick={() => setForm(null)}>Cancelar</button>
          <button className="btn btn-pri" onClick={guardar}>Registrar auditoría</button>
        </>}>
        {form && (
          <div className="pila">
            <div>
              <span className="campo-et">Resultado</span>
              <Segmentos nombre="Resultado" valor={form.resultado} onChange={(v) => setForm({ ...form, resultado: v })} opciones={RESULTADOS} />
            </div>
            <Campo etiqueta={form.resultado && form.resultado !== 'conforme' ? 'Hallazgos (obligatorio)' : 'Hallazgos'}>
              <textarea rows={4} value={form.hallazgos} onChange={(e) => setForm({ ...form, hallazgos: e.target.value })} />
            </Campo>
            <Campo etiqueta="Acciones correctivas o de mejora"><textarea rows={3} value={form.acciones} onChange={(e) => setForm({ ...form, acciones: e.target.value })} /></Campo>
            {error && <p className="msg-error" role="alert"><Icon n="alerta" s={16} /> {error}</p>}
          </div>
        )}
      </Hoja>
    </div>
  )
}
