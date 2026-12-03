# Dreambook

PWA de tableros de inspiración: guarda imágenes, GIFs, videos, sonidos, texto, código, colores y enlaces.

## Cómo agregar cosas
- Ctrl+V / Cmd+V dentro de un tablero
- Arrastrar y soltar
- Clic derecho en el fondo → Pegar
- Barra inferior: "Pegar" y "+" (escribir o subir archivo)

Toca una tarjeta para verla completa, copiarla o borrarla.

## Desarrollo
```bash
npm install
npm run dev      # servidor local
npm test         # tests de detección
npm run build    # producción en dist/
```

## Alcance del MVP
Los datos se guardan solo en el navegador (IndexedDB): sin cuentas, sin servidor y sin sincronización.
