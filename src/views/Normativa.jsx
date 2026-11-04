import { useMemo, useState } from 'react'
import { Icon, Segmentos, Vacio } from '../ui.jsx'
import { FASES, FORMATOS, LINEAMIENTO, PASOS_SIHEVI, REFERENCIAS, SIHEVI } from '../lib/normativa.js'
import { RANGOS_TRANSPORTE, RANGO_TEMP_INS } from '../lib/rules.js'

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Resaltar({ texto, q }) {
  if (!q) return texto
  const i = norm(texto).indexOf(q)
  if (i < 0) return texto
  return <>{texto.slice(0, i)}<mark>{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>
}

const Fuente = ({ doc, pagina }) => (
  <a className="fuente" href={`./${doc.pdf}#page=${pagina}`} target="_blank" rel="noopener noreferrer">{doc.sigla}, pág. {pagina}</a>
)

export function Normativa() {
  const [busqueda, setBusqueda] = useState('')
  const [fase, setFase] = useState('antes')
  const q = norm(busqueda.trim())

  const resultados = useMemo(() => {
    if (!q) return null
    const salida = []
    for (const f of FASES) {
      for (const fi of f.fichas) {
        const puntos = fi.puntos.filter((p) => norm(p).includes(q) || norm(fi.titulo).includes(q))
        if (puntos.length) salida.push({ id: `${f.id}${fi.titulo}`, fase: f.nombre, titulo: fi.titulo, pagina: fi.pagina, puntos, doc: LINEAMIENTO })
      }
    }
    for (const p of PASOS_SIHEVI) {
      if (norm(p.texto).includes(q) || norm(p.titulo).includes(q)) salida.push({ id: p.titulo, fase: 'SIHEVI-INS', titulo: p.titulo, pagina: p.pagina, puntos: [p.texto], doc: SIHEVI })
    }
    for (const r of REFERENCIAS) {
      if (norm(r.nombre + r.detalle).includes(q)) salida.push({ id: r.nombre, fase: 'Referencia', titulo: r.nombre, pagina: r.pagina, puntos: [r.detalle], doc: LINEAMIENTO })
    }
    return salida
  }, [q])

  const actual = FASES.find((f) => f.id === fase)
  return (
    <>
      <header className="cab">
        <div>
          <p className="cab-sup">Consulta</p>
          <h1>Instrucciones y normativa</h1>
        </div>
      </header>
      <label className="buscador buscador-grande">
        <Icon n="buscar" s={20} />
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar: temperatura, carpa, reacciones, SIHEVI, privacidad…" aria-label="Buscar en la normativa" />
      </label>

      {resultados
        ? (
          resultados.length === 0
            ? <Vacio icono="buscar" titulo="Sin resultados">Pruebe con otra palabra o abra los documentos completos abajo.</Vacio>
            : (
              <div className="fichas" aria-live="polite">
                {resultados.map((r, i) => (
                  <article key={r.id} className="ficha-norma" style={{ '--i': Math.min(i, 8) }}>
                    <small className="ficha-fase">{r.fase}</small>
                    <h3><Resaltar texto={r.titulo} q={q} /></h3>
                    <ul>{r.puntos.map((p) => <li key={p}><Resaltar texto={p} q={q} /></li>)}</ul>
                    <Fuente doc={r.doc} pagina={r.pagina} />
                  </article>
                ))}
              </div>
            )
        )
        : (
          <>
            <section className="rangos-clave" aria-label="Rangos de referencia">
              <div className="rango-tarj rango-princ">
                <Icon n="termo" s={22} />
                <strong>{RANGO_TEMP_INS.min} a {RANGO_TEMP_INS.max} °C</strong>
                <span>Temperatura ambiente del puesto móvil</span>
                <Fuente doc={LINEAMIENTO} pagina={6} />
              </div>
              {Object.values(RANGOS_TRANSPORTE).map((r) => (
                <div key={r.nombre} className="rango-tarj">
                  <Icon n="camion" s={22} />
                  <strong>{r.detalle}</strong>
                  <span>{r.nombre}</span>
                  <small className="fuente-txt">FO-BS-105 v02</small>
                </div>
              ))}
            </section>

            <div className="fases">
              <Segmentos nombre="Momento de la colecta" valor={fase} onChange={setFase} opciones={FASES.map((f) => ({ id: f.id, nombre: f.nombre }))} />
              <p className="suave">{actual.resumen}</p>
            </div>
            <div className="fichas" key={fase}>
              {actual.fichas.map((fi, i) => (
                <article key={fi.titulo} className="ficha-norma" style={{ '--i': i }}>
                  <h3>{fi.titulo}</h3>
                  <ul>{fi.puntos.map((p) => <li key={p}>{p}</li>)}</ul>
                  <Fuente doc={LINEAMIENTO} pagina={fi.pagina} />
                </article>
              ))}
            </div>

            <section className="seccion-norma">
              <h2>Reporte en SIHEVI-INS, paso a paso</h2>
              <ol className="pasos">
                {PASOS_SIHEVI.map((p, i) => (
                  <li key={p.titulo} style={{ '--i': i }}>
                    <span className="paso-num">{i + 1}</span>
                    <div><h3>{p.titulo}</h3><p>{p.texto}</p><Fuente doc={SIHEVI} pagina={p.pagina} /></div>
                  </li>
                ))}
              </ol>
            </section>

            <div className="rejilla-2-ancha">
              <section className="tarjeta">
                <h2>Normas citadas por el lineamiento</h2>
                <ul className="refs">{REFERENCIAS.map((r) => <li key={r.nombre}><strong>{r.nombre}</strong><p>{r.detalle}</p></li>)}</ul>
                <p className="suave nota-vig">Se transcriben tal como las cita el INS en 2019. Calidad debe confirmar su vigencia.</p>
              </section>
              <div className="pila">
                <section className="tarjeta">
                  <h2>Documentos completos</h2>
                  <ul className="docs">
                    {[LINEAMIENTO, SIHEVI].map((d) => (
                      <li key={d.pdf}><a href={`./${d.pdf}`} target="_blank" rel="noopener noreferrer"><Icon n="descargar" s={18} /><span><strong>{d.titulo}</strong><small>{d.detalle}</small></span></a></li>
                    ))}
                  </ul>
                </section>
                <section className="tarjeta">
                  <h2>Formatos del SGC en la herramienta</h2>
                  <ul className="formatos">
                    {FORMATOS.map((f) => <li key={f.codigo}><code>{f.codigo}</code><span><strong>{f.nombre}</strong><small>Versión {f.version} · {f.donde}</small></span></li>)}
                  </ul>
                </section>
              </div>
            </div>
          </>
        )}
    </>
  )
}
