import { useMemo, useState } from 'react'
import { useEstado } from '../App.jsx'
import { Campo, Contador, Hoja, Icon, ir, Segmentos, useAviso } from '../ui.jsx'
import { cruces, describirCambios, hoyISO, nuevoId, validarCampana } from '../lib/rules.js'
import { MUNICIPIOS } from '../lib/catalogos.js'

const VACIA = (fecha) => ({
  nombre: '', fecha: fecha ?? hoyISO(), horaInicio: '08:00', horaFin: '16:00', direccion: '',
  departamento: 'Antioquia', municipio: 'Medellín', contacto: { nombre: '', telefono: '', correo: '' },
  tipoSitio: 'institucion', bacteriologos: [], auxiliares: [], auxiliaresRequeridos: 1, observaciones: '', sihevi: { registrada: false },
})

export function SelectorPersonas({ personas, valor, onChange, etiqueta }) {
  const alternar = (id) => onChange(valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id])
  return (
    <fieldset className="selector">
      <legend className="campo-et">{etiqueta}</legend>
      {personas.length === 0
        ? <p className="suave">Agregue personal en Ajustes para poder asignarlo.</p>
        : (
          <div className="chips">
            {personas.map((p) => (
              <button key={p.id} type="button" aria-pressed={valor.includes(p.id)} className={`chip ${valor.includes(p.id) ? 'activo' : ''}`} onClick={() => alternar(p.id)}>
                <span className="chip-ini">{p.iniciales}</span> {p.nombre}
              </button>
            ))}
          </div>
        )}
    </fieldset>
  )
}

export function FormularioCampana({ store, onCerrar, fecha, campana, nombre: nombreInicial }) {
  const { campanas, config } = useEstado(store)
  const avisar = useAviso()
  const [f, setF] = useState(() => {
    if (campana) return structuredClone(campana)
    const base = VACIA(fecha)
    // Al volver a un sitio, se proponen los datos de la última jornada.
    const previa = nombreInicial && Object.values(campanas).map((r) => r.data)
      .filter((c) => c.nombre.trim().toLowerCase() === nombreInicial.trim().toLowerCase())
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
    return previa
      ? { ...base, nombre: previa.nombre, direccion: previa.direccion ?? '', municipio: previa.municipio ?? base.municipio, departamento: previa.departamento ?? base.departamento,
        contacto: { ...base.contacto, ...previa.contacto }, tipoSitio: previa.tipoSitio ?? base.tipoSitio }
      : base
  })
  const [errores, setErrores] = useState({})
  const personal = (config.data.personal ?? []).filter((p) => p.activo !== false || [...f.bacteriologos, ...f.auxiliares].includes(p.id))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const setC = (k, v) => setF((x) => ({ ...x, contacto: { ...x.contacto, [k]: v } }))

  const conflictos = useMemo(
    () => cruces(f, Object.values(campanas).map((r) => r.data)),
    [f.fecha, f.horaInicio, f.horaFin, f.bacteriologos, f.auxiliares, campanas], // eslint-disable-line
  )
  const nombrePersona = (id) => personal.find((p) => p.id === id)?.nombre ?? id
  const sitiosPrevios = useMemo(() => [...new Set(Object.values(campanas).map((r) => r.data.nombre))].sort(), [campanas])

  // Al repetir un lugar, se proponen los datos de la vez anterior.
  const elegirNombre = (nombre) => {
    set('nombre', nombre)
    if (campana) return
    const previa = Object.values(campanas).map((r) => r.data)
      .filter((c) => c.nombre.toLowerCase() === nombre.toLowerCase())
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
    if (previa && !f.direccion) {
      setF((x) => ({
        ...x, nombre, direccion: previa.direccion ?? '', municipio: previa.municipio ?? x.municipio,
        departamento: previa.departamento ?? x.departamento, contacto: { ...x.contacto, ...previa.contacto }, tipoSitio: previa.tipoSitio ?? x.tipoSitio,
      }))
    }
  }

  const guardar = (e) => {
    e?.preventDefault()
    const err = validarCampana(f)
    setErrores(err)
    if (Object.keys(err).length) return
    if (campana) {
      const cambios = {}
      for (const k of ['nombre', 'fecha', 'horaInicio', 'horaFin', 'direccion', 'departamento', 'municipio', 'contacto', 'tipoSitio', 'bacteriologos', 'auxiliares', 'auxiliaresRequeridos', 'observaciones']) {
        if (JSON.stringify(f[k]) !== JSON.stringify(campana[k])) cambios[k] = f[k]
      }
      if (!Object.keys(cambios).length) return onCerrar()
      const partes = describirCambios(campana, f, (id) => (config.data.personal ?? []).find((p) => p.id === id)?.nombre ?? id)
      const detalle = `${cambios.fecha ? 'Reprogramada. ' : 'Datos actualizados. '}${partes.join('; ')}`.slice(0, 600)
      store.parchar(campana.id, cambios, detalle)
      avisar(campana.sihevi?.registrada && (cambios.fecha || cambios.horaInicio || cambios.horaFin || cambios.direccion)
        ? 'Guardado. Recuerde actualizar este cambio en SIHEVI-INS.' : 'Cambios guardados', campana.sihevi?.registrada && cambios.fecha ? 'alerta' : 'bien')
      onCerrar()
    } else {
      const nueva = store.crear({ ...f, id: nuevoId(f.fecha, f.nombre) })
      avisar('Campaña programada')
      onCerrar()
      ir(`/campana/${nueva.id}`)
    }
  }

  return (
    <Hoja abierta titulo={campana ? 'Editar campaña' : 'Programar campaña'} sub="FO-BS-56 y variables de SIHEVI-INS" onCerrar={onCerrar}
      pie={<>
        <button className="btn btn-sec" onClick={onCerrar}>Cancelar</button>
        <button className="btn btn-pri" onClick={guardar}>{campana ? 'Guardar cambios' : 'Programar'}</button>
      </>}>
      <form className="pila" onSubmit={guardar}>
        <Campo etiqueta="Lugar o nombre de la campaña" error={errores.nombre}>
          <input list="sitios" value={f.nombre} onChange={(e) => elegirNombre(e.target.value)} autoFocus maxLength={120} />
          <datalist id="sitios">{sitiosPrevios.map((s) => <option key={s} value={s} />)}</datalist>
        </Campo>
        <div className="rejilla-3">
          <Campo etiqueta="Fecha" error={errores.fecha}><input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} /></Campo>
          <Campo etiqueta="Inicio"><input type="time" value={f.horaInicio} onChange={(e) => set('horaInicio', e.target.value)} /></Campo>
          <Campo etiqueta="Fin" error={errores.horaFin}><input type="time" value={f.horaFin} onChange={(e) => set('horaFin', e.target.value)} /></Campo>
        </div>
        <div>
          <span className="campo-et">Tipo de sitio (FO-BS-106)</span>
          <Segmentos nombre="Tipo de sitio" valor={f.tipoSitio} onChange={(v) => set('tipoSitio', v)}
            opciones={[{ id: 'institucion', nombre: 'Dentro de institución o empresa' }, { id: 'carpa', nombre: 'En carpa o exteriores' }]} />
        </div>
        <Campo etiqueta="Dirección"><input value={f.direccion} onChange={(e) => set('direccion', e.target.value)} maxLength={160} /></Campo>
        <div className="rejilla-2">
          <Campo etiqueta="Departamento"><input value={f.departamento} onChange={(e) => set('departamento', e.target.value)} /></Campo>
          <Campo etiqueta="Municipio">
            <input list="municipios" value={f.municipio} onChange={(e) => set('municipio', e.target.value)} />
            <datalist id="municipios">{MUNICIPIOS.map((m) => <option key={m} value={m} />)}</datalist>
          </Campo>
        </div>
        <fieldset className="grupo">
          <legend>Responsable en el sitio</legend>
          <Campo etiqueta="Nombre"><input value={f.contacto.nombre} onChange={(e) => setC('nombre', e.target.value)} autoComplete="off" /></Campo>
          <div className="rejilla-2">
            <Campo etiqueta="Teléfono" error={errores.telefono}><input type="tel" value={f.contacto.telefono} onChange={(e) => setC('telefono', e.target.value)} autoComplete="off" /></Campo>
            <Campo etiqueta="Correo" error={errores.correo}><input type="email" value={f.contacto.correo} onChange={(e) => setC('correo', e.target.value)} autoComplete="off" /></Campo>
          </div>
        </fieldset>
        <SelectorPersonas etiqueta="Bacteriólogo(a)" personas={personal.filter((p) => p.rol === 'bacteriologo')} valor={f.bacteriologos} onChange={(v) => set('bacteriologos', v)} />
        <SelectorPersonas etiqueta="Auxiliares" personas={personal.filter((p) => p.rol === 'auxiliar')} valor={f.auxiliares} onChange={(v) => set('auxiliares', v)} />
        <div className="fila-contador">
          <span className="campo-et">Auxiliares requeridos</span>
          <Contador etiqueta="Auxiliares requeridos" valor={f.auxiliaresRequeridos ?? 1} onChange={(v) => set('auxiliaresRequeridos', v)} max={20} />
        </div>
        {conflictos.length > 0 && (
          <div className="alerta alerta-aviso" role="status">
            <Icon n="alerta" s={18} />
            <div>
              <strong>Cruce de horario</strong>
              <ul>{conflictos.map((x, i) => <li key={i}>{nombrePersona(x.persona)} ya está en {x.campana}.</li>)}</ul>
            </div>
          </div>
        )}
        <Campo etiqueta="Observaciones"><textarea rows={3} value={f.observaciones} onChange={(e) => set('observaciones', e.target.value)} /></Campo>
        <button type="submit" hidden />
      </form>
    </Hoja>
  )
}
