# Seguridad

Si encuentras una vulnerabilidad en Dreambook, **no abras un issue público**. Repórtala en privado desde la pestaña [Security → Report a vulnerability](https://github.com/lazymisu/dreambook/security/advisories/new) del repositorio. Te responderé lo antes posible.

Se corrige solo la última versión publicada.

## Qué datos se envían

Tus tableros y todo lo que guardas se quedan en tu equipo (en el navegador o en la carpeta del vault). Dreambook solo se conecta a internet para:

- **Vistas previas de enlaces** (título e imagen de una página que guardaste). Se apagan en Ajustes → General.
- **Buscar actualizaciones** (app de escritorio, desde GitHub Releases). Se apaga en Ajustes → Acerca de.
- **Estadísticas anónimas de uso** con [PostHog](https://posthog.com) en la UE. Se apagan en Ajustes → General, y no se envía nada antes de que la app te lo avise. Cada dispositivo tiene un id aleatorio que no te identifica; no se guarda la IP ni la URL de la página. Los únicos eventos son:

| Evento | Propiedades |
|---|---|
| `app_abierta` | plataforma y versión (van en todos los eventos) |
| `tablero_creado` | — |
| `elemento_guardado` | tipo (imagen, nota…), origen (pegar, soltar, subir, cámara, spotlight, color) y cantidad |
| `ajustes_abiertos` | — |
| `ajustes_seccion` | sección |
| `apariencia_cambiada` | qué ajuste y su valor (p. ej. tema = oscuro) |
| `bienvenida_completada` | cantidad de pasos |
| `$feature_flag_called` | qué variante de un experimento te tocó |

Nunca se envía el contenido que guardas, nombres de tableros, enlaces ni rutas de archivos.

---

*English:* if you find a security issue, please don't open a public issue. Report it privately via [Security → Report a vulnerability](https://github.com/lazymisu/dreambook/security/advisories/new). Only the latest release receives fixes. Dreambook only sends anonymous usage statistics (event names like `app_abierta`, never your content), which you can turn off in Settings → General.
