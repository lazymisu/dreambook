# Dreambook

PWA de tableros de inspiración: guarda imágenes, GIFs, videos, sonidos, texto, código, colores y enlaces.

## Cómo agregar cosas
- Barra inferior: **Pegar** (lee el portapapeles) y **+** (escribir con detección en vivo, subir archivos o tomar foto)
- Ctrl+V / Cmd+V, arrastrar y soltar, o clic derecho en el fondo (escritorio)

Toca una tarjeta para verla completa: copiar, compartir, descargar, mover a otro tablero, borrar (con deshacer) y guardar colores de la paleta de una imagen. Desliza para pasar al siguiente.

## Diseño
"Vidrio nocturno": Tailwind v4 (tokens en `src/styles.css`), Geist, Motion para animaciones y Base UI para las hojas. Tema claro u oscuro según el sistema; respeta "reducir movimiento".

## Desarrollo
```bash
npm install
npm run dev      # servidor local
npm test         # tests de detección
npm run build    # producción en dist/
```

## Alcance del MVP
Los datos se guardan solo en el navegador (IndexedDB): sin cuentas, sin servidor y sin sincronización.
