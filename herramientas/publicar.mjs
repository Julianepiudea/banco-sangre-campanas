// Prueba, compila y publica dist/ en la rama gh-pages (npm run publicar).
import { execFileSync, execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const correr = (c, cwd) => execSync(c, { stdio: 'inherit', cwd })

correr('npm test')
correr('npm run build')
fs.writeFileSync('dist/.nojekyll', '')

const remoto = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim()
const version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const nombre = execFileSync('git', ['config', 'user.name'], { encoding: 'utf8' }).trim()
const correo = execFileSync('git', ['config', 'user.email'], { encoding: 'utf8' }).trim()

// Repositorio temporal: la rama solo contiene la última versión compilada.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publicar-'))
fs.cpSync('dist', tmp, { recursive: true })
const git = (...a) => execFileSync('git', a, { cwd: tmp, stdio: 'inherit' })
git('init', '-q', '-b', 'gh-pages')
git('config', 'user.name', nombre)
git('config', 'user.email', correo)
git('add', '-A')
git('commit', '-qm', `Publicar ${version}`)
git('-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', '-qf', remoto, 'gh-pages')
fs.rmSync(tmp, { recursive: true, force: true })
console.log(`Publicado ${version}`)
