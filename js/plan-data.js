// El plan: lo que se repite cada semana. Aquí no va ningún dato personal
// (peso, medidas y fotos se introducen desde la app).

export const DEFAULTS = { startDate: '2026-11-30', weeks: 26, goal: 100 };

// days / optionalDays: 0 = lunes … 6 = domingo
export const HABITS = [
  { id: 'menu', label: 'Menú del día cumplido', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'agua', label: 'Beber 3 L de agua', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'creatina', label: 'Tomar creatina (3–5 g)', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'sueno', label: 'Dormir 7 h', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'entreno', label: 'Entreno o cardio', days: [0, 1, 2, 3, 4], optionalDays: [5] },
  { id: 'tupper', label: 'Comida de mañana lista', days: [0, 3, 4] },
  { id: 'peso', label: 'Pesarse en ayunas', days: [0, 2, 3] },
  { id: 'cocinar', label: 'Cocinar tuppers', days: [2, 6] },
];

// Martes, viernes y sábado: días de trabajo, con extra de comida.
export const WORKDAYS = [1, 4, 5];

// Valores por gramo para recalcular cuando el semáforo cambia la pasta o el aceite.
export const PER_GRAM = {
  pasta: { kcal: 3.6, p: 0.13, c: 0.72, g: 0.015 },
  aceite: { kcal: 9, p: 0, c: 0, g: 1 },
};

export const MENU = [
  {
    id: 'desayuno', name: 'Desayuno', kcal: 610, p: 36, c: 95, g: 10,
    items: [
      { qty: 80, unit: 'g', name: 'avena' },
      { qty: 250, unit: 'ml', name: 'leche semidesnatada' },
      { qty: 200, unit: 'g', name: 'queso fresco batido 0 %' },
      { qty: 1, unit: '', name: 'plátano' },
    ],
  },
  {
    id: 'comida', name: 'Comida (tupper frío)', kcal: 768, p: 62, c: 82, g: 20,
    items: [
      { qty: 100, unit: 'g', name: 'pasta en seco', key: 'pasta' },
      { qty: 200, unit: 'g', name: 'pechuga en crudo' },
      { qty: 200, unit: 'g', name: 'verdura asada' },
      { qty: 15, unit: 'g', name: 'aceite de oliva', key: 'aceite' },
    ],
  },
  {
    id: 'merienda', name: 'Merienda', kcal: 359, p: 26, c: 36, g: 14,
    items: [
      { qty: 250, unit: 'g', name: 'queso fresco batido' },
      { qty: 1, unit: '', name: 'manzana' },
      { qty: 25, unit: 'g', name: 'almendras' },
    ],
  },
  {
    id: 'cena', name: 'Cena', kcal: 761, p: 64, c: 70, g: 24,
    items: [
      { qty: 200, unit: 'g', name: 'pechuga' },
      { qty: 1, unit: '', name: 'huevo' },
      { qty: 350, unit: 'g', name: 'patata' },
      { qty: 200, unit: 'g', name: 'verdura' },
      { qty: 15, unit: 'g', name: 'aceite' },
    ],
  },
];

export const WORKDAY_EXTRA = {
  id: 'extra', name: 'Extra día de trabajo', kcal: 500, p: 15, c: 74, g: 17,
  items: [
    { qty: 60, unit: 'g', name: 'más de pasta' },
    { qty: 1, unit: '', name: 'plátano' },
    { qty: 30, unit: 'g', name: 'almendras' },
  ],
};

// Qué toca cada día de la semana.
export const DAY_PLAN = [
  { busy: 'Clase 19:00–21:45', train: 'Por la mañana: pierna, 1 h 30', short: 'Entreno: pierna', kind: 'gym' },
  { busy: 'Trabajo 5:30–19:00; a veces compromiso 20:30', train: '19:15–20:15: bici o elíptica suave, 45 min', short: 'Cardio: bici o elíptica, 45 min', kind: 'cardio' },
  { busy: 'Clase 19:00–21:45', train: 'Por la mañana: pecho y espalda, 1 h 30', short: 'Entreno: pecho y espalda', kind: 'gym' },
  { busy: 'Clase 16:00–21:45', train: 'Por la mañana: running, 1 h', short: 'Running', kind: 'run' },
  { busy: 'Trabajo 5:30–19:00; compromiso 21:00', train: '19:15–20:15: hombro y brazos', short: 'Entreno: hombro y brazos', kind: 'gym' },
  { busy: 'Trabajo 5:30–19:00', train: 'Opcional: caminata rápida, 45 min', short: 'Caminata rápida, 45 min (opcional)', kind: 'walk' },
  { busy: 'Libre de entreno', train: 'Descanso y tuppers', short: 'Descanso', kind: 'rest' },
];

export const ROUTINES = {
  0: {
    title: 'Pierna',
    exercises: [
      { name: 'Prensa', sets: 4, reps: 8, key: true },
      { name: 'Extensión de cuádriceps', sets: 4, reps: 12 },
      { name: 'Curl femoral', sets: 3, reps: 12 },
      { name: 'Gemelo', sets: 4, reps: 12 },
      { name: 'Plancha', sets: 3, reps: 40, unit: 's' },
    ],
  },
  2: {
    title: 'Pecho y espalda',
    exercises: [
      { name: 'Press banca', sets: 4, reps: 6, kg: 70, key: true },
      { name: 'Remo con barra', sets: 4, reps: 8 },
      { name: 'Press inclinado con mancuernas', sets: 3, reps: 10 },
      { name: 'Jalón al pecho', sets: 3, reps: 10 },
      { name: 'Face pull', sets: 3, reps: 15 },
    ],
  },
  4: {
    title: 'Hombro y brazos',
    exercises: [
      { name: 'Press militar', sets: 4, reps: 8 },
      { name: 'Press banca', sets: 3, reps: 10, kg: 60, key: true },
      { name: 'Remo en polea', sets: 3, reps: 10 },
      { name: 'Elevaciones laterales', sets: 3, reps: 15 },
      { name: 'Curl de bíceps', sets: 3, reps: 12 },
      { name: 'Tríceps en polea', sets: 3, reps: 12 },
    ],
  },
};

export const GYM_NOTES = [
  'Sin sentadilla (falta espacio), sin peso muerto y sin hip thrust.',
  'Prensa: pies en la parte media-baja y talones apoyados. Empezar dejando 2–3 repeticiones en reserva.',
  'Subir 2,5 kg cuando salgan todas las series pudiendo hacer 2 repeticiones más.',
  'Usar seguros o pedir ayuda en banca.',
];

// run / walk en minutos; reps = repeticiones. La última fila es carrera continua (25–35 min, guiada a 30).
export const RUN_PLAN = [
  { from: 1, to: 4, text: '1 min trote + 2 andando, 8 veces', run: 1, walk: 2, reps: 8 },
  { from: 5, to: 8, text: '2 min trote + 2 andando, 7 veces', run: 2, walk: 2, reps: 7 },
  { from: 9, to: 12, text: '3 min trote + 1,5 andando, 6 veces', run: 3, walk: 1.5, reps: 6 },
  { from: 13, to: 18, text: '5 min trote + 1 andando, 5 veces', run: 5, walk: 1, reps: 5 },
  { from: 19, to: 26, text: '25–35 min seguidos', run: 30, walk: 0, reps: 1 },
];

export const RUN_NOTES = [
  'Antes, 5–10 min andando.',
  'Meta: 5 km seguidos sin sufrir.',
  'Si duelen rodillas o espinillas, bajar un escalón o cambiar a bici.',
];

export const COOKING = [
  'La verdura es pimiento, calabacín y zanahoria. Sin tomate crudo ni pescado.',
  'Horno a 200 °C: pechugas 25–30 min (sin partes rosadas), patata troceada 40 min, verdura 25 min.',
  'Se cocina el domingo (hasta el miércoles) y el miércoles por la mañana (jueves a sábado).',
  'El pollo de jueves a sábado se congela el domingo y pasa a la nevera el martes por la noche.',
  'Sin microondas: la comida se toma fría y viaja en bolsa isotérmica con acumuladores.',
  'Para variar sabor: pimentón, curry, o ajo y limón.',
  'Una comida libre por semana. En Navidad (semanas 4 y 5) no se compensa: se vuelve al menú en la siguiente comida.',
];

export const CREATINE = 'Creatina monohidrato: 3–5 g al día con agua, todos los días (también los de descanso), a la hora que quieras. Sin fase de carga. Coméntalo en el chequeo médico.';

export const SAFETY = {
  medical: 'Antes de empezar fuerte: chequeo médico (tensión, azúcar, colesterol y corazón).',
  dizzy: 'Come algo ahora y no te subas a estructuras hasta estar bien.',
  dizzyRepeat: 'Es la segunda vez en dos semanas: pide cita con el médico.',
  professional: 'Ya se aplicó el recorte una vez y sigues estancado: consulta a un profesional.',
};

// Precios orientativos de octubre y noviembre de 2026 (Mercadona). Editables en la app.
export const SHOPPING = [
  { id: 'pollo', name: 'Pechuga de pollo, bandeja familiar', qty: 2.8, unit: 'kg', price: 6.20 },
  { id: 'queso', name: 'Queso fresco batido 0 %, 500 g', qty: 7, unit: 'ud', price: 1.10 },
  { id: 'platano', name: 'Plátano de Canarias', qty: 10, unit: 'ud', price: 0.54 },
  { id: 'patatas', name: 'Patatas, malla 3 kg', qty: 1, unit: 'ud', price: 4.65 },
  { id: 'almendra', name: 'Almendra natural, 200 g', qty: 2, unit: 'ud', price: 2.30 },
  { id: 'aceite', name: 'Aceite de oliva virgen extra, 1 L', qty: 1, unit: 'ud', price: 4.10 },
  { id: 'huevos', name: 'Huevos L, docena', qty: 1, unit: 'ud', price: 3.05 },
  { id: 'manzanas', name: 'Manzanas Golden, 1,55 kg', qty: 1, unit: 'ud', price: 2.79 },
  { id: 'calabacin', name: 'Calabacín', qty: 1.2, unit: 'kg', price: 1.90 },
  { id: 'pimiento', name: 'Pimiento rojo', qty: 0.6, unit: 'kg', price: 2.90 },
  { id: 'leche', name: 'Leche semidesnatada, 1 L', qty: 2, unit: 'ud', price: 0.83 },
  { id: 'avena', name: 'Copos de avena, 800 g', qty: 1, unit: 'ud', price: 1.30 },
  { id: 'macarrones', name: 'Macarrones, 1 kg', qty: 1, unit: 'ud', price: 1.20 },
  { id: 'zanahorias', name: 'Zanahorias, 1 kg', qty: 1, unit: 'ud', price: 1.00 },
];

export const MEDALS = [
  { id: 'w120', kg: 120, label: '120 kg', short: '120' },
  { id: 'w115', kg: 115, label: '115 kg', short: '115' },
  { id: 'w110', kg: 110, label: '110 kg', short: '110' },
  { id: 'w105', kg: 105, label: '105 kg', short: '105' },
  { id: 'w100', kg: 100, label: '100 kg', short: '100' },
  { id: 'run5', km: 5, label: 'Primeros 5 km', short: '5 km' },
  { id: 's7', streak: 7, label: 'Racha de 7 días', short: '7 d' },
  { id: 's30', streak: 30, label: 'Racha de 30 días', short: '30 d' },
  { id: 's100', streak: 100, label: 'Racha de 100 días', short: '100 d' },
];
