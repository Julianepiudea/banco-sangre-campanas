import { useMemo, useState } from 'react'
import { useEstado } from '../App.jsx'
import { fmtNum, Icon, useAncho, useSube, Vacio } from '../ui.jsx'
import { desempenoPersonal, filtrar, indicadores, rankingSitios, seriePorMes } from '../lib/kpis.js'
import { CRITERIOS, fmtPesos, hoyISO, nombreMes } from '../lib/rules.js'
import { csvIndicadores, descargar } from '../lib/export.js'

function Kpi({ etiqueta, valor, dec = 0, sufijo = '', detalle, grande, i = 0 }) {
  const v = useSube(valor)
  return (
    <div className={`kpi ${grande ? 'kpi-grande' : ''}`} style={{ '--i': i }}>
      <span className="kpi-et">{etiqueta}</span>
      <span className="kpi-val">{valor == null ? '—' : fmtNum(v, dec)}{valor != null && sufijo}</span>
      {detalle && <span className="kpi-det">{detalle}</span>}
    </div>
  )
}

function Medidor({ etiqueta, valor, detalle, meta = 100 }) {
  const tono = valor == null ? '' : valor >= 95 ? 'med-bien' : valor >= 80 ? 'med-aviso' : 'med-mal'
  const texto = valor == null ? 'Sin datos' : valor >= 95 ? 'Cumple' : valor >= 80 ? 'Revisar' : 'Bajo'
  return (
    <div className="medidor">
      <div className="medidor-cab">
        <span>{etiqueta}</span>
        <strong>{valor == null ? '—' : `${fmtNum(valor)} %`}</strong>
      </div>
      <div className={`medidor-pista ${tono}`} role="meter" aria-valuenow={valor ?? 0} aria-valuemin="0" aria-valuemax={meta} aria-label={etiqueta}>
        <div className="medidor-fill" style={{ transform: `scaleX(${(valor ?? 0) / 100})` }} />
      </div>
      <small>{detalle ? `${texto} · ${detalle}` : texto}</small>
    </div>
  )
}

// Columnas apiladas, una sola escala. Aptos abajo, diferidos arriba.
function GraficoMeses({ serie }) {
  const [ref, ancho] = useAncho()
  const [foco, setFoco] = useState(null)
  const alto = 260, mIzq = 34, mDer = 8, mSup = 22, mInf = 26
  const max = Math.max(...serie.map((m) => m.aptos + m.diferidos), 1)
  const paso = max <= 10 ? 2 : max <= 50 ? 10 : max <= 100 ? 20 : max <= 250 ? 50 : max <= 500 ? 100 : max <= 1000 ? 200 : 500
  const tope = Math.ceil(max / paso) * paso
  const y = (v) => mSup + (alto - mSup - mInf) * (1 - v / tope)
  const banda = ancho > 0 ? (ancho - mIzq - mDer) / 12 : 0
  const anchoBarra = Math.min(24, banda * 0.62)
  const mayor = serie.reduce((a, b) => (b.aptos + b.diferidos > a.aptos + a.diferidos ? b : a), serie[0])
  const redondeada = (x, top, w, h, r = 4) => {
    const rr = Math.min(r, h)
    return `M${x} ${top + h}V${top + rr}Q${x} ${top} ${x + rr} ${top}H${x + w - rr}Q${x + w} ${top} ${x + w} ${top + rr}V${top + h}Z`
  }
  return (
    <div ref={ref} className="grafico" onMouseLeave={() => setFoco(null)}>
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label="Donantes por mes, aptos y diferidos. Los valores están en la tabla.">
          {Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso).map((t) => (
            <g key={t}>
              <line x1={mIzq} x2={ancho - mDer} y1={y(t)} y2={y(t)} className="rejilla-linea" />
              <text x={mIzq - 8} y={y(t) + 4} textAnchor="end" className="eje">{t}</text>
            </g>
          ))}
          {serie.map((m, i) => {
            const x = mIzq + banda * i + (banda - anchoBarra) / 2
            const total = m.aptos + m.diferidos
            const yA = y(m.aptos), yT = y(total)
            const hA = y(0) - yA
            const hD = Math.max(0, yA - yT - (m.diferidos > 0 && m.aptos > 0 ? 2 : 0))
            return (
              <g key={i} className="columna" style={{ '--i': i }} tabIndex={total ? 0 : -1} aria-label={`${nombreMes(m.mes)}: ${m.aptos} aptos, ${m.diferidos} diferidos`}
                onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}>
                <rect x={mIzq + banda * i} y={mSup} width={banda} height={alto - mSup - mInf} fill="transparent" />
                {m.aptos > 0 && <path d={m.diferidos > 0 ? `M${x} ${yA + hA}V${yA}H${x + anchoBarra}V${yA + hA}Z` : redondeada(x, yA, anchoBarra, hA)} className="serie-1" />}
                {m.diferidos > 0 && <path d={redondeada(x, yT, anchoBarra, hD)} className="serie-2" />}
                {m === mayor && total > 0 && <text x={x + anchoBarra / 2} y={yT - 7} textAnchor="middle" className="eje-valor">{total}</text>}
                <text x={x + anchoBarra / 2} y={alto - 8} textAnchor="middle" className="eje">{nombreMes(m.mes).slice(0, 3)}</text>
              </g>
            )
          })}
        </svg>
      )}
      {foco != null && (serie[foco].aptos + serie[foco].diferidos > 0) && (
        <div className="tooltip" style={{ left: Math.min(ancho - 170, Math.max(0, mIzq + banda * foco + banda / 2 - 80)), top: 4 }}>
          <strong>{nombreMes(serie[foco].mes)}</strong>
          <span><i className="clave serie-1-bg" /> Aptos <b>{serie[foco].aptos}</b></span>
          <span><i className="clave serie-2-bg" /> Diferidos <b>{serie[foco].diferidos}</b></span>
          <span className="tooltip-pie">{serie[foco].campanas} campaña(s)</span>
        </div>
      )}
    </div>
  )
}

export function Tablero({ store }) {
  const { campanas, config } = useEstado(store)
  const todas = useMemo(() => Object.values(campanas).map((r) => r.data), [campanas])
  const hoy = hoyISO()
  const anios = useMemo(() => {
    const s = [...new Set(todas.map((c) => c.fecha.slice(0, 4)))].sort().reverse()
    return s.length ? s : [hoy.slice(0, 4)]
  }, [todas, hoy])
  const [anio, setAnio] = useState(() => (anios.includes(hoy.slice(0, 4)) ? hoy.slice(0, 4) : anios[0]))
  const [mes, setMes] = useState('')
  const [tabla, setTabla] = useState(false)

  const delAnio = useMemo(() => filtrar(todas, { anio }), [todas, anio])
  const vista = useMemo(() => filtrar(delAnio, { mes }), [delAnio, mes])
  const k = useMemo(() => indicadores(vista, hoy), [vista, hoy])
  const serie = useMemo(() => seriePorMes(delAnio), [delAnio])
  const sitios = useMemo(() => rankingSitios(vista), [vista])
  const personal = useMemo(() => desempenoPersonal(vista, config.data.personal), [vista, config])
  const maxSitio = Math.max(...sitios.map((s) => s.donantes), 1)
  const nombrePersona = (id) => config.data.personal?.find((p) => p.id === id)?.nombre ?? id

  return (
    <>
      <header className="cab">
        <div>
          <p className="cab-sup">Tablero</p>
          <h1>Indicadores de campañas</h1>
        </div>
        <button className="btn btn-sec" onClick={() => descargar(`indicadores-campanas-${anio}.csv`, csvIndicadores(vista, nombrePersona))}>
          <Icon n="descargar" s={17} /> Exportar a Excel
        </button>
      </header>

      <div className="barra-filtros">
        <label className="filtro">Año
          <select value={anio} onChange={(e) => setAnio(e.target.value)}>{anios.map((a) => <option key={a}>{a}</option>)}</select>
        </label>
        <label className="filtro">Periodo
          <select value={mes} onChange={(e) => setMes(e.target.value)}>
            <option value="">Todo el año</option>
            {Array.from({ length: 12 }, (_, m) => <option key={m} value={m}>{nombreMes(m)[0].toUpperCase() + nombreMes(m).slice(1)}</option>)}
          </select>
        </label>
      </div>

      {vista.length === 0
        ? <Vacio icono="tablero" titulo="Sin campañas en este periodo">Elija otro año o periodo.</Vacio>
        : (
          <>
            <div className="rejilla-kpi">
              <Kpi i={0} grande etiqueta="Donantes atendidos" valor={k.donantes} detalle={`${fmtNum(k.aptos)} aptos · ${fmtNum(k.diferidos)} diferidos`} />
              <Kpi i={1} etiqueta="Campañas realizadas" valor={k.realizadas} detalle={`${k.proximas} por venir${k.canceladas ? ` · ${k.canceladas} canceladas` : ''}`} />
              <Kpi i={2} etiqueta="Donantes por campaña" valor={k.donantesPorCampana} dec={1} detalle={`Sobre ${k.evaluadas} evaluadas`} />
              <Kpi i={3} etiqueta="Diferidos" valor={k.pctDiferidos} dec={1} sufijo=" %" detalle="Del total de donantes" />
              <Kpi i={4} etiqueta="Reacciones adversas" valor={k.reaccionesPor100} dec={1} sufijo=" por 100" detalle={`${k.reacciones} reacciones registradas`} />
            </div>

            <div className="rejilla-tablero">
              <section className="tarjeta t-ancha">
                <div className="tarjeta-cab">
                  <div>
                    <h2>Donantes por mes, {anio}</h2>
                    <div className="leyenda">
                      <span><i className="clave serie-1-bg" /> Aptos</span>
                      <span><i className="clave serie-2-bg" /> Diferidos</span>
                    </div>
                  </div>
                  <button className="btn-enlace" onClick={() => setTabla(!tabla)} aria-expanded={tabla}><Icon n="lista" s={15} /> {tabla ? 'Ver gráfico' : 'Ver tabla'}</button>
                </div>
                {tabla
                  ? (
                    <div className="tabla-marco">
                      <table className="tabla">
                        <thead><tr><th>Mes</th><th className="num">Campañas</th><th className="num">Aptos</th><th className="num">Diferidos</th><th className="num">Total</th></tr></thead>
                        <tbody>{serie.filter((m) => m.campanas).map((m) => (
                          <tr key={m.mes}><td>{nombreMes(m.mes)}</td><td className="num">{m.campanas}</td><td className="num">{m.aptos}</td><td className="num">{m.diferidos}</td><td className="num">{m.aptos + m.diferidos}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )
                  : <GraficoMeses serie={serie} />}
              </section>

              <section className="tarjeta">
                <h2>Cumplimiento del proceso</h2>
                <div className="pila">
                  <Medidor etiqueta="Control de temperatura y humedad" valor={k.pctControl} detalle={`${k.conControl} de ${k.gestionadas} campañas`} />
                  <Medidor etiqueta="Lecturas dentro de rango" valor={k.pctLecturasEnRango} detalle={`${k.lecturasFuera} de ${k.lecturas} fuera de rango`} />
                  <Medidor etiqueta="Evaluaciones cerradas" valor={k.pctEvaluadas} detalle={`${k.evaluacionesPendientes} pendientes`} />
                  <Medidor etiqueta="Inventario de salida" valor={k.pctInventario} />
                  <Medidor etiqueta="Reporte en SIHEVI-INS" valor={k.pctSihevi} />
                  <Medidor etiqueta="Campañas cerradas" valor={k.pctCerradas} />
                </div>
                {k.enviosConDiferencia > 0 && (
                  <p className="alerta alerta-mal alerta-chica"><Icon n="alerta" s={16} /> {k.enviosConDiferencia} envío(s) con diferencias entre lo enviado y lo recibido.</p>
                )}
              </section>

              <section className="tarjeta">
                <h2>Costos</h2>
                {k.costoTotal == null
                  ? <p className="suave">Aún no hay campañas con costos registrados en este periodo.</p>
                  : (
                    <>
                      <div className="costo-cifras">
                        <div><span>Total</span><strong>{fmtPesos(k.costoTotal)}</strong><small>{k.campanasConCostos} {k.campanasConCostos === 1 ? 'campaña' : 'campañas'}</small></div>
                        <div><span>Por donante aceptado</span><strong>{fmtPesos(k.costoPorAceptado)}</strong><small>Por campaña: {fmtPesos(k.costoPorCampana)}</small></div>
                      </div>
                      <ul className="ranking">
                        {k.costosPorRubro.filter((r) => r.valor > 0).sort((a, b) => b.valor - a.valor).map((r, i) => (
                          <li key={r.id} style={{ '--i': i }}>
                            <div className="ranking-txt"><span>{r.nombre}</span><strong>{fmtPesos(r.valor)}</strong></div>
                            <div className="ranking-pista"><div className="ranking-barra" style={{ transform: `scaleX(${r.valor / k.costoTotal})` }} /></div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
              </section>

              <section className="tarjeta">
                <h2>Sitios con más donantes</h2>
                {sitios.length === 0
                  ? <p className="suave">Aún no hay campañas evaluadas.</p>
                  : (
                    <ol className="ranking">
                      {sitios.map((s, i) => (
                        <li key={s.nombre} style={{ '--i': i }}>
                          <div className="ranking-txt"><span>{s.nombre}</span><strong>{fmtNum(s.donantes)}</strong></div>
                          <div className="ranking-pista"><div className="ranking-barra" style={{ transform: `scaleX(${s.donantes / maxSitio})` }} /></div>
                          <small>{s.jornadas} {s.jornadas === 1 ? 'jornada' : 'jornadas'} · {fmtNum(s.promedio, 1)} por jornada</small>
                        </li>
                      ))}
                    </ol>
                  )}
              </section>

              <section className="tarjeta t-ancha">
                <h2>Desempeño del equipo</h2>
                <p className="suave">Calificaciones de FO-BS-58. Cada celda muestra Buena / Regular / Mala.</p>
                {personal.length === 0
                  ? <p className="suave">Aún no hay personal asignado en este periodo.</p>
                  : (
                    <div className="tabla-marco">
                      <table className="tabla">
                        <thead>
                          <tr>
                            <th>Persona</th><th className="num">Campañas</th>
                            {CRITERIOS.map((c) => <th key={c.id} className="num" title={c.nombre}>{c.id}</th>)}
                            <th className="num">% Buena</th>
                          </tr>
                        </thead>
                        <tbody>
                          {personal.map((p) => (
                            <tr key={p.id}>
                              <td>{p.nombre}</td>
                              <td className="num">{p.campanas}</td>
                              {CRITERIOS.map((c) => {
                                const n = p.criterios[c.id]
                                return <td key={c.id} className="num nota">{n.B + n.R + n.M ? <><b>{n.B}</b>/{n.R}/<span className={n.M ? 'nota-mala' : ''}>{n.M}</span></> : '—'}</td>
                              })}
                              <td className="num"><strong>{p.pctBuena == null ? '—' : `${fmtNum(p.pctBuena)} %`}</strong></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                <p className="leyenda-criterios">{CRITERIOS.map((c) => <span key={c.id}><b>{c.id}</b> {c.nombre}</span>)}</p>
              </section>
            </div>
          </>
        )}
    </>
  )
}

