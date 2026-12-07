# Campañas extramurales · Banco de Sangre Labmédico

Programación, inventario, control de temperatura y humedad (FO-BS-106), envío de unidades (FO-BS-105), evaluación (FO-BS-58), costos, archivos adjuntos, cierre y auditoría de cada campaña, agradecimiento al contacto, aviso de sitios a los que ya se puede volver (6 meses), cronograma (FO-BS-56), indicadores y consulta de normativa.

## Arquitectura

No hay servidor. Son tres repositorios:

| Repositorio | Visibilidad | Contiene |
|---|---|---|
| `banco-sangre-campanas` | Público | Código de la aplicación, publicado en GitHub Pages. **Sin datos.** |
| `banco-sangre-acceso` | Público | `vault.json`: la bóveda de acceso cifrada. |
| `banco-sangre-datos` | **Privado** | Un JSON por campaña, `config.json` y `adjuntos/` con los archivos de cada campaña. Cada cambio es un commit. |

## Seguridad

**Lo que protege**

- Los tokens de GitHub se guardan cifrados (AES-256-GCM, llave derivada con PBKDF2-SHA256 de 600 000 iteraciones). En la sesión solo existen en memoria y se descartan a los 20 minutos sin uso.
- La bóveda pública no revela nombres de usuario, roles ni tokens.
- El rol **Consulta** recibe un token de solo lectura: GitHub rechaza sus escrituras, sin importar lo que se haga en el navegador.
- Sin scripts ni fuentes de terceros, con política CSP. La copia local para trabajar sin internet también va cifrada.
- Las exportaciones CSV neutralizan fórmulas.

**Lo que no protege** (límites de usar GitHub como base de datos)

- La bóveda es pública, así que una contraseña débil puede atacarse fuera de línea. El mínimo de 12 caracteres es la verdadera defensa; el bloqueo por intentos es solo una ayuda.
- Administración y Registro comparten un token de escritura. Los permisos por perfil (Ajustes → Permisos por perfil) los aplica la interfaz, no GitHub: alguien con conocimientos técnicos y rol Registro podría saltárselos.
- Quitar un archivo adjunto lo borra de la versión actual, pero el historial del repositorio conserva una copia. No adjunte documentos con datos de donantes.
- El agradecimiento al contacto se envía desde el WhatsApp, teléfono o correo del dispositivo: no hay servidor que envíe mensajes automáticos.
- El autor de cada cambio es declarado por la aplicación, no verificado criptográficamente. El historial permite detectar y revertir cambios, pero no es una firma electrónica.
- Retirar a un usuario borra su entrada. Si pudo haber copiado sus llaves, también hay que crear tokens y bóveda nuevos.

**No registre aquí datos de donantes**: ni nombres, ni documentos, ni resultados. Solo cifras agregadas por campaña. El repositorio contiene nombres y teléfonos de personal y contactos, sujetos a la Ley 1581 de 2012.

## Instalación

1. Crear los repositorios `banco-sangre-datos` (privado) y `banco-sangre-acceso` (público), ambos con rama `main`.
2. Publicar con `npm run publicar` y activar Pages desde la rama `gh-pages`.
3. En GitHub → Settings → Developer settings → Fine-grained tokens, crear:
   - **Lectura:** solo `banco-sangre-datos`, Contents: *Read-only*.
   - **Escritura:** `banco-sangre-datos` y `banco-sangre-acceso`, Contents: *Read and write*.
4. Abrir la aplicación → **Instalar** → pegar los tokens y crear la cuenta de Administración.

Cuando un token esté por vencer: Ajustes → Tokens de GitHub. Nadie debe cambiar su contraseña por ello.

Para usar otros nombres de cuenta o repositorio, defina `VITE_GH_OWNER`, `VITE_GH_DATOS` y `VITE_GH_ACCESO` al compilar.

## Desarrollo

```bash
npm ci
npm run dev    # "Explorar con datos de demostración" no requiere GitHub
npm test
npm run build
npm run publicar   # pruebas + compilación + rama gh-pages
```

Para publicar automáticamente con cada cambio: ejecute `gh auth refresh -h github.com -s workflow`, mueva `herramientas/deploy.yml` a `.github/workflows/` y cambie el origen de Pages a **GitHub Actions**.

La lógica vive en `src/lib/` y no depende de la interfaz; las reglas del proceso están en `src/lib/rules.js`.

## Regla de control ambiental

Mínimo 1 y máximo 3 lecturas por campaña, una por franja. Sin lectura no se puede cerrar la evaluación. La temperatura se evalúa contra 15–24 °C (Lineamiento INS 2019) sobre el valor corregido. El rango de humedad no aparece en los documentos fuente y debe definirlo Calidad en Ajustes; hasta entonces la humedad se registra sin alertas.
