# Plan 100 kg

Web para seguir un plan de 26 semanas (30 nov 2026 → 31 may 2027), pensada para el móvil. Su pieza principal es un habit tracker: se abre en la pantalla **Hoy** y el día se marca en unos segundos.

- **Hoy**: hábitos del día, anillo de progreso, racha con comodín semanal, comida libre, peso, entreno y aviso de mareo.
- **Progreso**: semáforo del ritmo, gráfica de peso (media semanal y línea objetivo), calendario, medallas, medidas, fotos, fuerza, carrera y sueño.
- **Plan**: menú del día (con los ajustes del semáforo), cocina, rutina y running.
- **Compra**: lista marcable con cantidades y precios editables, y el total.
- **Ajustes**: datos de partida, copia de seguridad (exportar e importar, fotos incluidas), instalar y borrar.

No hay cuentas ni servidor. Los datos (peso, medidas, fotos…) se guardan solo en el navegador del móvil, en IndexedDB, y no están en este repositorio. Haz una copia desde Ajustes de vez en cuando.

## Instalar en el móvil

Abre la dirección de GitHub Pages en el móvil:

- **iPhone (Safari):** botón Compartir → «Añadir a pantalla de inicio».
- **Android (Chrome):** menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».

Después se abre a pantalla completa y funciona sin conexión.

## Desarrollo

Son archivos estáticos, sin dependencias ni compilación.

```bash
python3 -m http.server 8000
```

```bash
npm test
```

```bash
node tests/e2e.mjs
```

`npm test` comprueba las reglas (racha, semáforo, menú, fechas) y la copia de seguridad. `tests/e2e.mjs` abre la app en Chromium con pantalla de móvil y la recorre entera.

Antes de publicar un cambio, actualiza la versión del service worker; si no, los móviles seguirán con la versión anterior en caché:

```bash
node tools/bump-sw.mjs
```

`npm test` falla si se te olvida. Si cambias `icons/icon.svg`, regenera los PNG con `node tools/make-icons.mjs`.

## Estructura

| Archivo | Qué hace |
| --- | --- |
| `js/plan-data.js` | El plan: hábitos, menú, rutinas, running, cocina y compra |
| `js/rules.js` | Reglas puras: día cumplido, racha, semáforo, menú, medallas |
| `js/dates.js` | Fechas y semanas del plan |
| `js/db.js`, `js/state.js` | Guardado en IndexedDB y estado en memoria |
| `js/backup.js` | Exportar e importar |
| `js/ui/*.js` | Una pantalla por archivo, más gráficas, hojas y confeti |
| `sw.js` | Caché para usarla sin conexión |
| `docs/superpowers/` | Diseño y plan de construcción |
