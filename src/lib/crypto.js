// Bóveda de acceso. Funciona sin servidor:
//
//   contraseña ──PBKDF2──▶ KEK ──▶ descifra la entrada del usuario
//                                  └─ contiene las llaves maestras (lectura / escritura)
//   llave maestra ───────────────▶ descifra el token de GitHub correspondiente
//
// Las llaves maestras permiten cambiar el token sin pedir la contraseña de nadie.
// Las personas con rol "consulta" solo reciben la llave de lectura, y GitHub
// rechaza cualquier escritura que intenten con ese token.

export const ITERACIONES = 600_000
export const MIN_CONTRASENA = 12

const enc = new TextEncoder()
const dec = new TextDecoder()

export const b64 = (bytes) => {
  let s = ''
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b)
  return btoa(s)
}
export const deb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
const azar = (n) => crypto.getRandomValues(new Uint8Array(n))

async function derivar(contrasena, sal, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(contrasena), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export const llaveDesdeBase64 = (t) =>
  crypto.subtle.importKey('raw', deb64(t), 'AES-GCM', false, ['encrypt', 'decrypt'])

export async function sellar(llave, obj, aad = '') {
  const iv = azar(12)
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(aad) },
    llave,
    enc.encode(JSON.stringify(obj)),
  )
  return { iv: b64(iv), ct: b64(ct) }
}

export async function abrir(llave, caja, aad = '') {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: deb64(caja.iv), additionalData: enc.encode(aad) },
    llave,
    deb64(caja.ct),
  )
  return JSON.parse(dec.decode(pt))
}

// El nombre de usuario nunca queda en claro en la bóveda, que es pública.
export async function idUsuario(usuario) {
  const norm = usuario.trim().toLowerCase()
  const h = await crypto.subtle.digest('SHA-256', enc.encode('bs-labmedico:' + norm))
  return b64(h).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c])
}

export function validarContrasena(p) {
  if (!p || p.length < MIN_CONTRASENA) return `Debe tener al menos ${MIN_CONTRASENA} caracteres.`
  if (/^(.)\1+$/.test(p)) return 'No puede ser un solo carácter repetido.'
  if (/^(?:0123456789|123456789|abcdefghij|qwertyuiop|contrase[nñ]a|password)/i.test(p)) {
    return 'Es demasiado fácil de adivinar.'
  }
  return null
}

export function generarContrasenaTemporal() {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  // Muestreo por rechazo para no sesgar los caracteres.
  const salida = []
  while (salida.length < 16) {
    for (const b of azar(32)) {
      if (b < 256 - (256 % alfabeto.length) && salida.length < 16) salida.push(alfabeto[b % alfabeto.length])
    }
  }
  return salida.join('')
}

export async function crearBoveda({ tokenLectura, tokenEscritura }) {
  const claves = { read: b64(azar(32)), write: b64(azar(32)) }
  const boveda = { v: 1, iter: ITERACIONES, usuarios: {}, tokens: {} }
  await sellarTokens(boveda, claves, { tokenLectura, tokenEscritura })
  return { boveda, claves }
}

export async function sellarTokens(boveda, claves, { tokenLectura, tokenEscritura }) {
  boveda.tokens = {
    read: await sellar(await llaveDesdeBase64(claves.read), { token: tokenLectura }, 'tokens:read'),
    write: await sellar(await llaveDesdeBase64(claves.write), { token: tokenEscritura }, 'tokens:write'),
  }
  return boveda
}

export async function agregarUsuario(boveda, { usuario, nombre, rol, contrasena, debeCambiar = true }, claves) {
  const id = await idUsuario(usuario)
  const llavesRol = rol === 'consulta' ? { read: claves.read } : { read: claves.read, write: claves.write }
  const carga = { usuario: usuario.trim().toLowerCase(), nombre, rol, debeCambiar: debeCambiar && rol !== 'consulta', claves: llavesRol }
  const sal = azar(16)
  const kek = await derivar(contrasena, sal, boveda.iter)
  boveda.usuarios[id] = { sal: b64(sal), ...(await sellar(kek, carga, id)) }
  return id
}

export async function desbloquear(boveda, usuario, contrasena) {
  const id = await idUsuario(usuario)
  const entrada = boveda.usuarios?.[id]
  // Sin este trabajo falso, el tiempo de respuesta revelaría qué usuarios existen.
  const sal = entrada ? deb64(entrada.sal) : azar(16)
  const kek = await derivar(contrasena, sal, boveda.iter)
  if (!entrada) throw new Error('credenciales')
  let carga
  try {
    carga = await abrir(kek, entrada, id)
  } catch {
    throw new Error('credenciales')
  }
  const tokens = {
    read: (await abrir(await llaveDesdeBase64(carga.claves.read), boveda.tokens.read, 'tokens:read')).token,
  }
  if (carga.claves.write) {
    tokens.write = (await abrir(await llaveDesdeBase64(carga.claves.write), boveda.tokens.write, 'tokens:write')).token
  }
  return { id, ...carga, tokens }
}

export async function cambiarContrasena(boveda, sesion, nueva) {
  const error = validarContrasena(nueva)
  if (error) throw new Error(error)
  const carga = {
    usuario: sesion.usuario, nombre: sesion.nombre, rol: sesion.rol, debeCambiar: false, claves: sesion.claves,
  }
  const sal = azar(16)
  const kek = await derivar(nueva, sal, boveda.iter)
  boveda.usuarios[sesion.id] = { sal: b64(sal), ...(await sellar(kek, carga, sesion.id)) }
  return boveda
}
