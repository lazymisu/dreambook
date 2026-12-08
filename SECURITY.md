# Seguridad

Si encuentras una vulnerabilidad en Dreambook, **no abras un issue público**. Repórtala en privado desde la pestaña [Security → Report a vulnerability](https://github.com/lazymisu/dreambook/security/advisories/new) del repositorio. Te responderé lo antes posible.

Se corrige solo la última versión publicada.

## Qué datos se envían

Tus tableros y todo lo que guardas se quedan en tu equipo (en el navegador o en la carpeta del vault). Dreambook solo se conecta a internet para:

- **Vistas previas de enlaces** (título e imagen de una página que guardaste). Se apagan en Ajustes → General.
- **Buscar actualizaciones** (app de escritorio, desde GitHub Releases). Se apaga en Ajustes → Acerca de.
- **Funciones remotas** (feature flags) con [PostHog](https://posthog.com) en la UE: la app pregunta qué funciones nuevas están activas para este dispositivo. Lo único que sale es un id aleatorio del dispositivo, que no te identifica; **no se envía ningún evento** ni se registra cómo usas la app, y no se guarda la IP. Se apagan en Ajustes → General, y no se envía nada antes de que la app te lo avise.

Nunca se envía el contenido que guardas, nombres de tableros, enlaces ni rutas de archivos.

---

*English:* if you find a security issue, please don't open a public issue. Report it privately via [Security → Report a vulnerability](https://github.com/lazymisu/dreambook/security/advisories/new). Only the latest release receives fixes. Besides link previews and update checks, Dreambook only asks PostHog (EU) which remote features are on, using a random device id. No usage events and never your content are sent; you can turn it off in Settings → General.
