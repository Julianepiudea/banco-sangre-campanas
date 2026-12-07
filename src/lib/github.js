// Backend sobre GitHub: un archivo JSON por campaña en un repositorio privado,
// más la bóveda de acceso en un repositorio público aparte.

const env = import.meta.env ?? {}
export const REPO = {
  owner: env.VITE_GH_OWNER || 'Julianepiudea',
  datos: env.VITE_GH_DATOS || 'banco-sangre-datos',
  acceso: env.VITE_GH_ACCESO || 'banco-sangre-acceso',
}

const API = 'https://api.github.com'
const rutaUrl = (p) => p.split('/').map(encodeURIComponent).join('/')

export class ErrorConflicto extends Error {}
export class ErrorAutorizacion extends Error {}
export class ErrorRed extends Error {}

const utf8b64 = (texto) => {
  let s = ''
  for (const b of new TextEncoder().encode(texto)) s += String.fromCharCode(b)
  return btoa(s)
}
const b64utf8 = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\n/g, '')), (c) => c.charCodeAt(0)))

async function llamar(url, token, init = {}) {
  let r
  try {
    r = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch (e) {
    throw new ErrorRed(e.message)
  }
  if (r.ok) return r.status === 204 ? null : r.json()
  if (r.status === 409 || r.status === 422) throw new ErrorConflicto(`Conflicto (${r.status})`)
  if (r.status === 401 || r.status === 403) {
    throw new ErrorAutorizacion(r.status === 401
      ? 'El token de GitHub venció o fue revocado. Avise a la persona administradora.'
      : 'GitHub rechazó la operación: el token no tiene permiso o se alcanzó el límite de uso.')
  }
  if (r.status === 404) return null
  throw new ErrorRed(`GitHub respondió ${r.status}`)
}

const CONSULTA = `query($o:String!,$r:String!){repository(owner:$o,name:$r){
  config:object(expression:"HEAD:config.json"){... on Blob{oid text}}
  campanas:object(expression:"HEAD:campanas"){... on Tree{entries{name object{... on Tree{entries{name oid object{... on Blob{text}}}}}}}}
}}`

export function backendGitHub(sesion) {
  const lector = sesion.tokens.read
  const escritor = sesion.tokens.write
  const autor = { name: sesion.nombre || sesion.usuario, email: `${sesion.usuario}@usuarios.banco-sangre.invalid` }

  return {
    soloLectura: !escritor,

    async cargar() {
      const res = await llamar(`${API}/graphql`, lector, {
        method: 'POST',
        body: JSON.stringify({ query: CONSULTA, variables: { o: REPO.owner, r: REPO.datos } }),
      })
      if (res?.errors?.length) throw new ErrorRed(res.errors[0].message)
      const repo = res?.data?.repository
      if (!repo) throw new ErrorAutorizacion('No se encontró el repositorio de datos o el token no tiene acceso.')
      const campanas = []
      for (const anio of repo.campanas?.entries ?? []) {
        for (const a of anio.object?.entries ?? []) {
          if (!a.name.endsWith('.json') || a.object?.text == null) continue
          try {
            campanas.push({ path: `campanas/${anio.name}/${a.name}`, sha: a.oid, data: JSON.parse(a.object.text) })
          } catch {
            console.warn('Archivo de campaña dañado, se omite:', a.name)
          }
        }
      }
      return {
        campanas,
        config: repo.config?.text ? { sha: repo.config.oid, data: JSON.parse(repo.config.text) } : null,
      }
    },

    async leer(path) {
      const r = await llamar(`${API}/repos/${REPO.owner}/${REPO.datos}/contents/${path}`, lector)
      return r ? { sha: r.sha, data: JSON.parse(b64utf8(r.content)) } : null
    },

    async escribir(path, data, sha, mensaje) {
      if (!escritor) throw new ErrorAutorizacion('Este usuario es de solo consulta.')
      const r = await llamar(`${API}/repos/${REPO.owner}/${REPO.datos}/contents/${path}`, escritor, {
        method: 'PUT',
        body: JSON.stringify({
          message: mensaje,
          content: utf8b64(JSON.stringify(data, null, 2) + '\n'),
          author: autor,
          ...(sha ? { sha } : {}),
        }),
      })
      if (!r) throw new ErrorAutorizacion('No se encontró el repositorio de datos o el token no tiene acceso.')
      return { sha: r.content.sha }
    },

    // Archivos adjuntos: viven en el mismo repositorio privado, fuera de la carpeta de campañas.
    async subirArchivo(path, base64, mensaje) {
      if (!escritor) throw new ErrorAutorizacion('Este usuario es de solo consulta.')
      const r = await llamar(`${API}/repos/${REPO.owner}/${REPO.datos}/contents/${rutaUrl(path)}`, escritor, {
        method: 'PUT',
        body: JSON.stringify({ message: mensaje, content: base64, author: autor }),
      })
      if (!r) throw new ErrorAutorizacion('No se encontró el repositorio de datos o el token no tiene acceso.')
      return { sha: r.content.sha }
    },

    async leerArchivo(path) {
      let r
      try {
        r = await fetch(`${API}/repos/${REPO.owner}/${REPO.datos}/contents/${rutaUrl(path)}`, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${lector}` },
        })
      } catch (e) { throw new ErrorRed(e.message) }
      if (r.status === 404) throw new Error('El archivo ya no está en el repositorio.')
      if (r.status === 401 || r.status === 403) throw new ErrorAutorizacion('GitHub rechazó la descarga: revise el token.')
      if (!r.ok) throw new ErrorRed(`GitHub respondió ${r.status}`)
      return r.blob()
    },

    async borrarArchivo(path, sha, mensaje) {
      if (!escritor) throw new ErrorAutorizacion('Este usuario es de solo consulta.')
      await llamar(`${API}/repos/${REPO.owner}/${REPO.datos}/contents/${rutaUrl(path)}`, escritor, {
        method: 'DELETE',
        body: JSON.stringify({ message: mensaje, sha, author: autor }),
      })
    },

    leerBoveda: () => leerBovedaAutenticada(lector),
    escribirBoveda: (boveda, sha, mensaje) => escribirBoveda(escritor, boveda, sha, mensaje, autor),
  }
}

async function leerBovedaAutenticada(token) {
  const r = await llamar(`${API}/repos/${REPO.owner}/${REPO.acceso}/contents/vault.json`, token)
  return r ? { sha: r.sha, data: JSON.parse(b64utf8(r.content)) } : null
}

export async function escribirBoveda(token, boveda, sha, mensaje, autor) {
  const r = await llamar(`${API}/repos/${REPO.owner}/${REPO.acceso}/contents/vault.json`, token, {
    method: 'PUT',
    body: JSON.stringify({
      message: mensaje,
      content: utf8b64(JSON.stringify(boveda) + '\n'),
      ...(autor ? { author: autor } : {}),
      ...(sha ? { sha } : {}),
    }),
  })
  if (!r) throw new ErrorAutorizacion('No se encontró el repositorio de acceso o el token no tiene permiso sobre él.')
  return { sha: r.content.sha }
}

// Lectura pública previa al inicio de sesión. La copia local permite entrar sin internet.
const COPIA = 'bs-boveda'
export async function leerBovedaPublica() {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${REPO.owner}/${REPO.acceso}/main/vault.json?t=${Date.now()}`)
    if (r.status === 404) return null
    if (!r.ok) throw new Error(String(r.status))
    const texto = await r.text()
    try { localStorage.setItem(COPIA, texto) } catch { /* almacenamiento bloqueado */ }
    return JSON.parse(texto)
  } catch (e) {
    let copia = null
    try { copia = localStorage.getItem(COPIA) } catch { /* almacenamiento bloqueado */ }
    if (copia) return JSON.parse(copia)
    throw new ErrorRed(e.message)
  }
}

export const leerBovedaConToken = leerBovedaAutenticada
export const leerBovedaAlDia = () => leerBovedaAutenticada(null).then((r) => r?.data ?? null).catch(() => null)
