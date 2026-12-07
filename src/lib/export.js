import { estaCerrada, fechaDMA, totalCostos, totalDonantes } from './rules.js'

// Neutraliza fórmulas: una dirección que empiece por "=" no debe ejecutarse al abrir en Excel.
export function celda(v) {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Punto y coma y BOM: es lo que Excel en español de Colombia abre sin asistente.
export const aCSV = (filas) => '﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n')

export function descargar(nombre, contenido, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Mismas variables del formulario de SIHEVI-INS (Instrucciones INS 2025, pág. 3).
export function csvSihevi(campanas) {
  return aCSV([
    ['Nombre de la campaña', 'Fecha inicio', 'Hora inicio', 'Fecha fin', 'Hora fin', 'Dirección', 'Departamento', 'Municipio', 'Responsable en el sitio', 'Teléfono', 'Correo'],
    ...campanas.filter((c) => !c.cancelada).map((c) => [
      c.nombre, fechaDMA(c.fecha), c.horaInicio, fechaDMA(c.fecha), c.horaFin, c.direccion, c.departamento, c.municipio,
      c.contacto?.nombre, c.contacto?.telefono, c.contacto?.correo,
    ]),
  ])
}

export function csvIndicadores(campanas, nombrePersona) {
  return aCSV([
    ['Fecha', 'Campaña', 'Bacteriólogo', 'Auxiliares', 'Donantes aptos', 'Diferidos', 'Total donantes', 'Reacciones', 'Clase de reacción', 'Lecturas T/H', 'Lecturas fuera de rango', 'Costo total', 'Estado'],
    ...campanas.map((c) => {
      const ls = Object.values(c.temperaturas ?? {})
      return [
        fechaDMA(c.fecha), c.nombre,
        (c.bacteriologos ?? []).map(nombrePersona).join(' - '),
        (c.auxiliares ?? []).map(nombrePersona).join(' - '),
        c.evaluacion?.aptos ?? '', c.evaluacion?.diferidos ?? '',
        c.evaluacion?.cerrada ? totalDonantes(c.evaluacion) : '',
        c.evaluacion?.reacciones ?? '', c.evaluacion?.claseReaccion ?? '',
        ls.length, ls.filter((l) => l.tempOk === false || l.humOk === false).length,
        c.costos?.registrado ? totalCostos(c.costos) : '',
        c.cancelada ? 'Cancelada' : estaCerrada(c) ? 'Cerrada' : c.evaluacion?.cerrada ? 'Evaluada' : 'Abierta',
      ]
    }),
  ])
}
