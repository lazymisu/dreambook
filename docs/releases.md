# Releases del escritorio

Los instaladores se construyen en GitHub Actions (`.github/workflows/release.yml`) con `tauri-action` y se publican en [GitHub Releases](https://github.com/lazymisu/dreambook/releases). La web no cambia: Vercel despliega `master` como siempre.

| Sistema | Paquetes | Se actualiza solo |
|---|---|---|
| macOS (universal: Apple Silicon e Intel) | `.dmg`, `.app.tar.gz` | Sí |
| Windows | instalador `.exe` (NSIS) y `.msi` | Sí |
| Linux | `.AppImage`, `.deb`, `.rpm` | Solo el AppImage |

## Ramas

- `develop`: aquí se trabaja. Cada fase o arreglo va en su rama y entra a `develop` por PR.
- `master`: lo publicado. `develop` entra a `master` por PR cuando hay una versión lista; Vercel despliega desde `master`.
- Los tags `vX.Y.Z` se crean sobre `master`.

## Publicar una versión

1. En `develop`, sube la versión en `package.json` (es la única fuente: `tauri.conf.json` la lee de ahí) y, por orden, en `src-tauri/Cargo.toml`:
   ```bash
   npm version 0.2.0 --no-git-tag-version
   ```
   Haz commit ("Versión 0.2.0") y abre el PR `develop` → `master`.
2. Con el PR fusionado, crea el tag sobre `master` y súbelo:
   ```bash
   git switch master && git pull && git tag v0.2.0 && git push origin v0.2.0
   ```
3. El workflow **Release** arma los tres sistemas (unos 15–20 min) y deja un **borrador** de release con los instaladores y `latest.json`. Si el tag no coincide con `package.json`, falla al principio.
4. Revisa el borrador, escribe las notas y publícalo. Recién ahí las apps instaladas ven la versión nueva: el updater lee `releases/latest/download/latest.json`, que solo apunta a releases publicados.

También se puede lanzar a mano desde Actions → Release → *Run workflow* (usa la versión de `package.json`).

## Secretos de Actions

Se cargan en GitHub → Settings → Secrets and variables → Actions, o con `gh secret set NOMBRE`.

### Updater (obligatorio)

Las apps solo instalan paquetes firmados con esta llave; la pública está en `tauri.conf.json` (`plugins.updater.pubkey`).

| Secreto | Valor |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | contenido de `~/.tauri/dreambook.key` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | vacío (la llave se generó sin contraseña); no hace falta crearlo |

```bash
gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/dreambook.key
```

**Guarda una copia de `~/.tauri/dreambook.key` fuera del equipo** (gestor de contraseñas). Si se pierde, las apps ya instaladas no podrán actualizarse y habrá que reinstalarlas a mano.

### Firma y notarización en macOS (opcional)

Sin estos secretos la app sale sin firmar: al abrirla por primera vez, macOS pide clic derecho → **Abrir** (o Ajustes del Sistema → Privacidad y seguridad → **Abrir igualmente**). Requiere el [Apple Developer Program](https://developer.apple.com/programs/) y un certificado **Developer ID Application** (los "Apple Development" no sirven para distribuir).

| Secreto | Valor |
|---|---|
| `APPLE_CERTIFICATE` | el `.p12` exportado desde Acceso a Llaveros, en base64: `base64 -i certificado.p12 \| pbcopy` |
| `APPLE_CERTIFICATE_PASSWORD` | la contraseña con la que exportaste el `.p12` |
| `APPLE_SIGNING_IDENTITY` | p. ej. `Developer ID Application: Tu Nombre (TEAMID)` (`security find-identity -v -p codesigning`) |
| `APPLE_ID` | el correo de tu cuenta de Apple Developer |
| `APPLE_PASSWORD` | una [contraseña de app](https://account.apple.com) generada para la notarización |
| `APPLE_TEAM_ID` | el Team ID de 10 caracteres |

### Firma en Windows (opcional)

Sin firma, SmartScreen muestra "Windows protegió tu PC" y hay que pulsar **Más información → Ejecutar de todas formas**.

| Secreto | Valor |
|---|---|
| `WINDOWS_CERTIFICATE` | el certificado de firma de código `.pfx` en base64 |
| `WINDOWS_CERTIFICATE_PASSWORD` | su contraseña |

## Probar el updater en local

Un build local no genera los paquetes del updater. Para generarlos (por ejemplo, para revisar la firma):

```bash
TAURI_SIGNING_PRIVATE_KEY=~/.tauri/dreambook.key TAURI_SIGNING_PRIVATE_KEY_PASSWORD= \
  npx tauri build --config src-tauri/tauri.release.conf.json
```

En la app, Ajustes → Acerca de → **Buscar ahora**. Las búsquedas y sus errores quedan en el registro (Ajustes → Desarrollador → Abrir carpeta de registros).
