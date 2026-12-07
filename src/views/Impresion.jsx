import { useEstado } from '../App.jsx'
import { Icon } from '../ui.jsx'
import { CRITERIOS, fechaDMA, fmtPesos, FRANJAS, hora12, horario, requisitosCierre, subtotalCosto, totalCostos, totalDonantes } from '../lib/rules.js'
import { COSTOS, INVENTARIO } from '../lib/catalogos.js'

const fh = (at) => (at ? new Date(at).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '')
const RESULTADO = { conforme: 'Conforme', observaciones: 'Con observaciones', 'no-conforme': 'No conforme' }

function InformeAuditoria({ c }) {
  const reqs = requisitosCierre(c)
  const auds = Object.values(c.auditorias ?? {}).sort((a, b) => a.at.localeCompare(b.at))
  return (
    <div className="hoja-imp">
      <Encabezado titulo="Informe de auditoría de campaña extramural" codigo={fechaDMA(c.fecha)} />
      <p><b>Campaña:</b> {c.nombre} &nbsp; <b>Fecha:</b> {fechaDMA(c.fecha)} &nbsp; <b>Horario:</b> {horario(c)}</p>
      <p><b>Dirección:</b> {[c.direccion, c.municipio].filter(Boolean).join(', ')} &nbsp; <b>Responsable en el sitio:</b> {c.contacto?.nombre}</p>
      <p><b>Estado:</b> {c.cancelada ? `Cancelada (${c.motivoCancelacion})` : c.cierre ? `Cerrada por ${c.cierre.por} el ${fh(c.cierre.at)}` : 'Abierta'}</p>
      <table className="imp-tabla imp-compacta">
        <thead><tr><th>Requisito</th><th>Cumple</th></tr></thead>
        <tbody>{reqs.map((r) => <tr key={r.id}><td>{r.nombre}</td><td className="c">{r.ok ? 'Sí' : 'No'}</td></tr>)}</tbody>
      </table>
      <table className="imp-tabla imp-compacta">
        <thead><tr><th>Donantes aceptados</th><th>Diferidos</th><th>Reacciones</th><th>Costo total</th><th>Agradecimiento</th></tr></thead>
        <tbody><tr><td className="c">{c.evaluacion?.aptos}</td><td className="c">{c.evaluacion?.diferidos}</td><td className="c">{c.evaluacion?.reacciones}</td>
          <td className="c">{c.costos?.registrado ? fmtPesos(totalCostos(c.costos)) : ''}</td><td>{c.agradecimiento ? `${c.agradecimiento.canal}, ${fh(c.agradecimiento.at)}` : 'Pendiente'}</td></tr></tbody>
      </table>
      {c.costos?.registrado && (
        <table className="imp-tabla imp-compacta">
          <thead><tr><th>Rubro</th><th>Cantidad</th><th>Valor unitario</th><th>Subtotal</th></tr></thead>
          <tbody>{COSTOS.filter((k) => subtotalCosto(c.costos.items?.[k.id])).map((k) => {
            const r = c.costos.items[k.id]
            return <tr key={k.id}><td>{k.nombre}</td><td className="c">{r.cantidad || 1}</td><td className="c">{fmtPesos(Number(r.valor))}</td><td className="c">{fmtPesos(subtotalCosto(r))}</td></tr>
          })}</tbody>
        </table>
      )}
      <h2 className="imp-sub">Auditorías</h2>
      {auds.length === 0 ? <p>Sin auditorías registradas.</p> : (
        <table className="imp-tabla imp-compacta">
          <thead><tr><th>Fecha</th><th>Auditor(a)</th><th>Resultado</th><th>Hallazgos</th><th>Acciones</th></tr></thead>
          <tbody>{auds.map((a) => <tr key={a.at}><td>{fh(a.at)}</td><td>{a.por}</td><td>{RESULTADO[a.resultado]}</td><td>{a.hallazgos}</td><td>{a.acciones}</td></tr>)}</tbody>
        </table>
      )}
      <h2 className="imp-sub">Trazabilidad</h2>
      <table className="imp-tabla imp-compacta">
        <thead><tr><th>Fecha</th><th>Persona</th><th>Acción</th></tr></thead>
        <tbody>{(c.historial ?? []).map((h, i) => <tr key={i}><td>{fh(h.at)}</td><td>{h.por}</td><td>{h.accion}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

const Encabezado = ({ codigo, version, titulo }) => (
  <>
    <div className="imp-cab">
      <div>Laboratorio Médico de Referencia<br />Sistema de Gestión de la Calidad</div>
      <div className="imp-der">{codigo}{version != null && <><br />Versión {version}</>}</div>
    </div>
    <h1 className="imp-titulo">{titulo}</h1>
  </>
)
const X = ({ v }) => <span className="imp-x">{v ? 'X' : ' '}</span>

function FO56({ campanas, anio }) {
  const lista = campanas.filter((c) => c.fecha.startsWith(anio) && !c.cancelada).sort((a, b) => a.fecha.localeCompare(b.fecha))
  return (
    <div className="hoja-imp apaisada">
      <Encabezado codigo="FO-BS-56" version="01" titulo={`Cronograma de campañas – Año ${anio}`} />
      <table className="imp-tabla">
        <thead><tr><th>Lugar de la campaña</th><th>Contacto</th><th>Teléfono</th><th>Dirección</th><th>Fecha</th><th>Observaciones</th></tr></thead>
        <tbody>{lista.map((c) => (
          <tr key={c.id}><td>{c.nombre}</td><td>{c.contacto?.nombre}</td><td>{c.contacto?.telefono}</td><td>{c.direccion}</td><td>{fechaDMA(c.fecha)}</td><td>{c.observaciones}</td></tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function FO58({ c, personal }) {
  const ev = c.evaluacion ?? {}
  const ids = Object.keys(ev.empleados ?? {})
  const nombre = (id) => personal.find((p) => p.id === id)?.nombre ?? id
  return (
    <div className="hoja-imp apaisada">
      <Encabezado codigo="FO-BS-58" version="01" titulo="Evaluación campaña" />
      <p><b>Fecha:</b> {fechaDMA(c.fecha)} &nbsp; <b>Lugar:</b> {c.nombre}</p>
      <table className="imp-tabla">
        <thead><tr><th># Donantes</th><th># Aptos</th><th># Excluidos</th><th># Reacciones</th><th>Clase de reacción</th><th>Tratamiento</th></tr></thead>
        <tbody><tr><td>{totalDonantes(ev)}</td><td>{ev.aptos}</td><td>{ev.diferidos}</td><td>{ev.reacciones}</td><td>{ev.claseReaccion}</td><td>{ev.tratamiento}</td></tr></tbody>
      </table>
      <table className="imp-tabla">
        <thead><tr><th>Empleados: nombre y apellidos</th>{CRITERIOS.map((k) => <th key={k.id}>{k.id}</th>)}</tr></thead>
        <tbody>{ids.map((id) => <tr key={id}><td>{nombre(id)}</td>{CRITERIOS.map((k) => <td key={k.id} className="c">{ev.empleados[id]?.[k.id]}</td>)}</tr>)}</tbody>
      </table>
      <p className="imp-leyenda">Evaluación: Buena B, Regular R, Mala M. V Valoración. VL Voluntariado: encuestas, refrigerio. F Flebotomía: comunicación, conocimiento, punción. AR Atención reacciones. TE Trabajo en equipo.</p>
      <p><b>Evaluación de sitio:</b> {ev.sitio}</p>
      <p><b>Evaluación de transporte:</b> {ev.transporte}</p>
      <p><b>Observaciones:</b> {ev.observaciones}</p>
      {ev.por && <p className="imp-firma">Registró: {ev.por}</p>}
    </div>
  )
}

function Tramo105({ titulo, t, recibido }) {
  const m = t?.medios ?? {}
  return (
    <section className="imp-tramo">
      <h2>{titulo}</h2>
      <table className="imp-tabla">
        <thead><tr><th>Hora</th><th>Temperatura</th><th>Número de unidades</th><th>Número de tubos</th><th>Encuestas aceptadas</th><th>Encuestas diferidas</th></tr></thead>
        <tbody><tr><td>{hora12(t?.hora)}</td><td>{t?.temperatura}{t?.temperatura !== '' && t?.temperatura != null && ' °C'}</td><td>{t?.unidades}</td><td>{t?.tubos}</td><td>{t?.aceptados}</td><td>{t?.diferidos}</td></tr></tbody>
      </table>
      <p>Unidades transportadas en nevera <X v={m.nevera} /> Compocool <X v={m.compocool} /> Con pilas <X v={m.pilas} /> Embalaje <X v={m.embalaje} /></p>
      <p><b>Responsable del {recibido ? 'recibido' : 'envío'}:</b> {t?.responsable}</p>
      <p><b>Observaciones:</b> {t?.observaciones}</p>
      {recibido && <p><b>Responsable del transporte:</b> {t?.transporte}</p>}
    </section>
  )
}

function FO105({ c }) {
  return (
    <div className="hoja-imp">
      <Encabezado codigo="FO-BS-105" version="02" titulo="Envío de unidades de campañas extramurales" />
      <p><b>Lugar de campaña:</b> {c.nombre} &nbsp; <b>Fecha de campaña:</b> {fechaDMA(c.fecha)}</p>
      <Tramo105 titulo="Datos de envío de unidades" t={c.envio?.salida} />
      <Tramo105 titulo="Datos de recibido de unidades" t={c.envio?.recibido} recibido />
      <p className="imp-leyenda"><b>Temperatura normal de transporte:</b> en nevera con pilas 1 a 10 °C; en nevera a temperatura ambiente 19 a 24 °C; Compocool 20 ± 2 °C.</p>
      <p className="imp-firma"><b>Revisado por:</b> {c.envio?.revisadoPor}</p>
    </div>
  )
}

function FO106({ c }) {
  const ls = FRANJAS.map((f) => c.temperaturas?.[f.id])
  const ref = ls.find(Boolean)
  const rt = ref?.rangoTemp, rh = ref?.rangoHum
  return (
    <div className="hoja-imp apaisada">
      <Encabezado codigo="FO-BS-106" version="00" titulo="Control de temperaturas banco de sangre campañas extramurales" />
      <p><b>Lugar de la campaña:</b> {c.nombre} &nbsp; Extramural dentro de institución o empresa <X v={c.tipoSitio !== 'carpa'} /> &nbsp; Extramural en carpa o exteriores <X v={c.tipoSitio === 'carpa'} /></p>
      <p><b>Fecha:</b> {fechaDMA(c.fecha)} &nbsp; <b>Horario:</b> {horario(c)}</p>
      <p><b>Rango de temperatura:</b> {rt ? `${rt.min} a ${rt.max} °C` : '—'} &nbsp; <b>Corrección:</b> {ref?.corrTemp ?? '—'} &nbsp; <b>Rango de humedad:</b> {rh?.min != null ? `${rh.min} a ${rh.max} %` : '—'} &nbsp; <b>Corrección:</b> {ref?.corrHum ?? '—'}</p>
      <table className="imp-tabla">
        <thead><tr><th>Franja</th><th>Hora</th><th>Temperatura</th><th>Temperatura corregida</th><th>Humedad</th><th>Humedad corregida</th><th>Firma</th><th>Observaciones</th></tr></thead>
        <tbody>{FRANJAS.map((f, i) => {
          const l = ls[i]
          return <tr key={f.id}><td>{f.nombre}</td><td>{hora12(l?.hora)}</td><td>{l?.temp}</td><td>{l?.tempCorr}</td><td>{l?.hum}</td><td>{l?.humCorr}</td><td>{l?.firma}</td><td>{l?.obs}</td></tr>
        })}</tbody>
      </table>
      <p className="imp-firma"><b>Revisado por:</b> {c.controlRevisadoPor}</p>
    </div>
  )
}

function FichaInventario({ c }) {
  const inv = c.inventario?.items ?? {}
  return (
    <div className="hoja-imp">
      <Encabezado titulo="Lista de chequeo, inventario de campañas" codigo={fechaDMA(c.fecha)} />
      <p><b>Campaña:</b> {c.nombre} &nbsp; <b>Responsable:</b> {c.inventario?.por}</p>
      <table className="imp-tabla imp-compacta">
        <thead><tr><th>Implementos</th><th>Habitual</th><th>Cantidad</th><th>Verificado</th></tr></thead>
        <tbody>{INVENTARIO.map((it) => <tr key={it.id}><td>{it.nombre}</td><td className="c">{it.std}</td><td className="c">{inv[it.id]?.cantidad}</td><td className="c">{inv[it.id]?.ok ? 'X' : ''}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

export function Impresion({ store, ruta }) {
  const { campanas, config } = useEstado(store)
  const [, formato, ref] = ruta
  const lista = Object.values(campanas).map((r) => r.data)
  const c = campanas[ref]?.data
  const personal = config.data.personal ?? []
  const volver = () => history.back()
  let doc = <p>No se encontró el registro.</p>
  if (formato === 'fo-56') doc = <FO56 campanas={lista} anio={ref} />
  else if (c && formato === 'fo-58') doc = <FO58 c={c} personal={personal} />
  else if (c && formato === 'fo-105') doc = <FO105 c={c} />
  else if (c && formato === 'fo-106') doc = <FO106 c={c} />
  else if (c && formato === 'inventario') doc = <FichaInventario c={c} />
  else if (c && formato === 'auditoria') doc = <InformeAuditoria c={c} />
  return (
    <div className="impresion">
      <div className="imp-barra no-imprimir">
        <button className="btn btn-sec" onClick={volver}><Icon n="atras" s={16} /> Volver</button>
        <button className="btn btn-pri" onClick={() => print()}><Icon n="imprimir" s={16} /> Imprimir o guardar PDF</button>
      </div>
      {doc}
    </div>
  )
}
