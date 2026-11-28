# Diseño: web de seguimiento del plan 125 → 100 kg

Fecha: 28 nov 2026 · Fuente: el doc "Plan 125 → 100 kg: web de seguimiento (para Claude Code)".
El doc es la especificación; aquí solo va **cómo** se construye y las decisiones que el doc deja abiertas.
Lo marcado *(decisión de Code)* se puede cambiar.

## Intención

Que marcar el día lleve menos de 30 segundos y anime a seguir durante 26 semanas (30 nov 2026 → 31 may 2027).
Fracaso aunque funcione: que sea lenta de abrir, que pierda datos, o que castigue (rojo, rachas rotas por lo opcional).

## Enfoques considerados

| Enfoque | A favor | En contra | |
|---|---|---|---|
| Web propia en GitHub Pages (PWA) | Icono en inicio, sin conexión, datos solo en el móvil | Hay que crear y conectar un repo público; no sincroniza | **Elegido** |
| Página en la cuenta de Claude | Lista ya, sincroniza móvil y ordenador | Requiere sesión, sin conexión no va, sin icono, más lenta | Descartado |

## Cómo se construye

- **Tecnología** *(decisión de Code)*: HTML, CSS y JavaScript con módulos, sin frameworks ni paso de compilación.
  Todo se sirve tal cual desde GitHub Pages. Nada se carga de otros dominios (funciona sin conexión).
- **Instalable**: `manifest.webmanifest`, iconos PNG (incluido `apple-touch-icon` para iPhone) y un service worker
  que guarda la app en caché. Se abre a pantalla completa desde el icono.
- **Datos**: IndexedDB, con `navigator.storage.persist()` para que el navegador no los borre.
  Nada personal en el código: peso, medidas y fotos se meten desde la app.
  Sí van en el código el plan (menú, rutina, running, hábitos, compra con precios iniciales) y las fechas
  y el objetivo por defecto (30 nov 2026, 26 semanas, 100 kg), editables en Ajustes.
- **Primer arranque**: pantalla de bienvenida que pide peso de partida, altura, medidas, banca máxima y carrera más larga.
- **Fotos**: `<input type="file" accept="image/*" capture="environment">`, reducidas a 1280 px JPEG antes de guardar.
- **Exportar**: un archivo JSON con todo, fotos incluidas (en base64). En el móvil se ofrece con "Compartir"
  (para guardarlo en Archivos/Drive); si no hay, se descarga. **Importar**: elegir el archivo, confirmar, reemplaza todo.
- **Gráficas**: SVG dibujado a mano (sin librerías).
- **Aspecto** *(decisión de Code)*: oscuro, botones de 56 px o más, barra de 5 pestañas abajo, animaciones de menos de 300 ms
  y desactivadas si el sistema pide menos movimiento. Confeti en canvas al completar el día.

## Reglas, tal como se programan

**Semanas.** La semana de entreno 1 es lun 30 nov – dom 6 dic. Semana del plan `n` = días desde el 30 nov ÷ 7 (redondeo hacia abajo) + 1.
Línea objetivo continua: `objetivo(fecha) = inicio − (inicio − meta) × días / 182` (182 días = 26 semanas; con 125 y 100 kg es la fórmula del doc).

**Hábitos por día** (obligatorios salvo que se diga):

| Hábito | L | M | X | J | V | S | D |
|---|---|---|---|---|---|---|---|
| Menú del día cumplido | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Beber 3 L de agua | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Dormir 7 h | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Entreno o cardio | ✓ | ✓ | ✓ | ✓ | ✓ | opcional | |
| Comida de mañana lista | ✓ | | | ✓ | ✓ | | |
| Pesarse en ayunas | ✓ | | ✓ | ✓ | | | |
| Cocinar tuppers | | | ✓ | | | | ✓ |

- **Dormir** *(decisión de Code)*: al tocarlo se apuntan las horas de la noche anterior; cuenta si son 7 o más.
- **Pesarse**: se marca solo al apuntar el peso de ese día.
- **Entreno**: en días de gym abre la sesión con los ejercicios del día ya puestos y los kg de la última vez;
  el jueves pide minutos y km; martes y sábado basta con marcar.
- **Día cumplido**: falta como mucho un obligatorio. Lo opcional nunca cuenta en contra.
- **Comida libre**: una por semana del plan; marca el menú como cumplido.
- **Racha** *(decisión de Code)*: días cumplidos seguidos hasta hoy. Hoy no rompe la racha mientras no acabe.
  El comodín (uno por semana del plan, lunes a domingo) se gasta solo en el primer día fallado de esa semana:
  ese día no rompe la racha pero tampoco la suma. Los días antes del 30 nov no cuentan.
- **Días pasados** *(decisión de Code)*: se pueden corregir días anteriores con las flechas de la pantalla Hoy.
- **Calendario**: cuadraditos de las 26 semanas; cumplido en verde por intensidad, comodín marcado, fallado en gris.

**Semáforo** (desde la semana 3):
- Media semanal = media de los pesos apuntados en esa semana del plan. Se evalúa la última semana con algún peso.
- `ritmo = (media de hace 2 semanas − media actual) / 2`.
- Verde: ritmo de 0,5 a 1,2 kg. Una sola semana por encima de 1,2 sigue en verde.
- Gris: ritmo menor de 0,5 → "Revisar que se cumple el menú".
- Amarillo: ritmo mayor de 1,2 dos evaluaciones seguidas → "Añadir 50 g de pasta en seco al día", con botón Aplicar
  que suma 50 g a la comida del menú.
- Rojo *(decisión de Code sobre "sin bajar")*: la media actual no es menor que la de hace 3 semanas
  y el menú se cumplió al menos el 80 % de los días de esas 3 semanas → "Quitar 40 g de pasta y 5 g de aceite al día",
  con botón Aplicar. Si coinciden gris y rojo, rojo.
- El recorte del rojo se aplica **una sola vez** en todo el plan. Si vuelve a darse rojo después: "Consulta a un profesional".
- Al llegar a 100 kg (media semanal): modo mantenimiento, "Sube 200 kcal" cada 2 semanas hasta que la media se estabilice.

**Seguridad**: botón "Mareo o flojera" en Hoy con el aviso del doc; si se pulsa 2 veces en 14 días, "Ve al médico".
Tarjeta "Chequeo médico" en Hoy hasta que se marque como hecho.

**Recordatorios en Hoy** *(decisión de Code)*: el lunes de las semanas impares, "Toca medir cintura y cadera";
el lunes de las semanas 1, 5, 9…, además pecho, barriga, muslo y foto. En las semanas 4 y 5 (Navidad), la nota del doc:
no se compensa, se vuelve al menú en la siguiente comida.

**Varios pesos el mismo día**: cuenta el último.

**Medallas**: primer peso a 120, 115, 110, 105 y 100 kg o menos, y primera carrera de 5 km o más.

## Pantallas

1. **Hoy**: fecha, semana, racha, anillo, lista de hábitos de un toque, Comida libre, Apuntar peso, Mareo, tira L–D de la semana.
2. **Progreso**: semáforo arriba; gráfica de peso (puntos, media semanal, línea objetivo); medidas; fotos en comparación;
   fuerza (banca y prensa); carrera; calendario de cuadraditos; medallas.
3. **Plan**: menú del día (con extra los días de trabajo y ajustes del semáforo aplicados), cocina, rutina del día y running de la semana.
4. **Compra**: lista marcable, cantidades y precios editables, total; botón "Nueva compra" que desmarca todo.
5. **Ajustes**: datos de partida, fechas y objetivo, exportar e importar, borrar todo.

## Pruebas

- Lógica pura (semanas, hábitos del día, día cumplido, racha y comodín, semáforo, línea objetivo, medallas) en módulos
  sin DOM, con pruebas `node --test`.
- Navegador (Playwright, pantalla de móvil): marcar el día completo en 6 toques o menos, datos tras recargar,
  exportar → borrar → importar recupera todo, fotos incluidas.

## Publicación

Repositorio público del usuario (nombre a elegir, p. ej. `plan-100kg`), rama `main`, GitHub Pages desde la raíz.
Dirección resultante: `https://<usuario>.github.io/plan-100kg/`. El código y el plan serán públicos; los datos no.

## No entra

Cuentas, servidor, sincronización entre dispositivos, notificaciones push, contar calorías a mano.
