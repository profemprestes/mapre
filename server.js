import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const firebaseConfig = JSON.parse(
  readFileSync(join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const adminApp = initializeApp({
  credential: applicationDefault(),
  projectId: firebaseConfig.projectId,
});

const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const SEED_PROJECTS = [
  {
    id: 'lub-scouting-web',
    title: 'LUB Scouting & Análisis Pre-Partido',
    client: 'Liga Uruguaya de Básquetbol',
    category: 'Web Apps',
    year: '2026',
    summary:
      'Aplicación web responsiva de scouting colectivo, matchup pre-partido y análisis estadístico individual para la temporada 2026/2027.',
    challenge:
      'Cuerpos técnicos y analistas necesitaban consultar tendencias de tiro, rotaciones y emparejamientos en segundos desde cualquier dispositivo.',
    outcome: 'Panel unificado en Next.js + TypeScript con lectura instantánea de métricas clave por equipo y jugador.',
    tags: ['Next.js', 'TypeScript', 'Analítica Deportiva'],
    accentColor: '#3B82F6',
    liveUrl: 'https://github.com/profemprestes/lub-scouting-web',
    order: 1,
  },
  {
    id: 'futbol-en-la-piel',
    title: 'Fútbol en la Piel — E-commerce',
    client: 'Fútbol en la Piel',
    category: 'E-commerce',
    year: '2026',
    summary:
      'Tienda online moderna de indumentaria y cultura futbolera con navegación ágil, fichas claras y diseño enfocado en conversión móvil.',
    challenge:
      'Destacar colecciones exclusivas y agilizar el recorrido desde el catálogo hasta el pedido sin fricciones en smartphones.',
    outcome: 'Experiencia de compra fluida en TypeScript con carga rápida y arquitectura preparada para escalar catálogo.',
    tags: ['E-commerce', 'TypeScript', 'UX Móvil'],
    accentColor: '#EF4444',
    liveUrl: 'https://futbolenlapiel-op1.vercel.app',
    order: 2,
  },
  {
    id: 'profemapre-edtech',
    title: 'Plataforma Educativa ProfeMapre',
    client: 'Mapre EdTech',
    category: 'EdTech',
    year: '2026',
    summary:
      'Portal interactivo para estudiantes de UTU y Secundaria en Uruguay con recursos de HTML5, CSS3, SQL, Programación y Robótica.',
    challenge:
      'Centralizar materiales de estudio, horarios y portales oficiales (UTU, Secundaria, Ceibal) en una interfaz clara y motivadora.',
    outcome: 'Más de 10 años de experiencia docente volcados en una plataforma abierta utilizada por cientos de estudiantes.',
    tags: ['EdTech', 'HTML/CSS/SQL', 'Robótica'],
    accentColor: '#3B82F6',
    liveUrl: 'https://profemapre.vercel.app',
    order: 3,
  },
  {
    id: 'clash-royale-stats',
    title: 'Dashboard Competitivo & API Stats',
    client: 'Proyecto Open Source',
    category: 'Web Apps',
    year: '2026',
    summary:
      'Aplicación analítica conectada a API externa para seguimiento de jugadores, mazos, tasas de victoria y métricas en tiempo real.',
    challenge:
      'Transformar respuestas complejas de API en visualizaciones legibles y consultas rápidas por etiqueta de jugador o clan.',
    outcome: 'Interfaz reactiva en TypeScript con consumo seguro de datos y visualización clara de rendimiento.',
    tags: ['API REST', 'TypeScript', 'Visualización'],
    accentColor: '#EF4444',
    liveUrl: 'https://github.com/profemprestes/clash_royale_estadisticas',
    order: 4,
  },
];

const LEGACY_PLACEHOLDER_IDS = ['kinetix-pay', 'atelier-norte', 'pulso-salud', 'prisma-ds'];

let seedPromise = null;
async function ensureProjectsSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const legacyCheck = await db.collection('projects').doc('kinetix-pay').get();
      const firstRealCheck = await db.collection('projects').doc('lub-scouting-web').get();

      if (!firstRealCheck.exists || legacyCheck.exists) {
        const batch = db.batch();
        for (const legacyId of LEGACY_PLACEHOLDER_IDS) {
          batch.delete(db.collection('projects').doc(legacyId));
        }
        for (const item of SEED_PROJECTS) {
          const { id, ...data } = item;
          batch.set(db.collection('projects').doc(id), data);
        }
        await batch.commit();
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const app = express();
app.use(express.json({ limit: '64kb' }));
app.use(express.static(join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/projects', async (_req, res) => {
  try {
    await ensureProjectsSeeded();
    const snapshot = await db.collection('projects').orderBy('order', 'asc').get();
    const projects = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ projects });
  } catch (err) {
    console.error('Error loading projects:', err);
    res.status(500).json({ error: 'No se pudieron cargar los proyectos en este momento.' });
  }
});

const ALLOWED_TYPES = new Set(['Web App', 'Landing Page', 'E-commerce', 'Consultoría']);
const ALLOWED_BUDGETS = new Set([
  'USD 1.500 – 3.000',
  'USD 3.000 – 6.000',
  'USD 6.000 – 12.000',
  'Más de USD 12.000',
]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

app.post('/api/inquiries', async (req, res) => {
  try {
    const body = req.body ?? {};
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return res.status(201).json({ ok: true, id: 'accepted' });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const projectType = typeof body.projectType === 'string' ? body.projectType.trim() : '';
    const budget = typeof body.budget === 'string' ? body.budget.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Ingresá tu nombre completo (entre 2 y 100 caracteres).' });
    }
    if (!EMAIL_REGEX.test(email) || email.length > 150) {
      return res.status(400).json({ error: 'Ingresá un correo electrónico válido.' });
    }
    if (!ALLOWED_TYPES.has(projectType)) {
      return res.status(400).json({ error: 'Seleccioná un tipo de proyecto válido.' });
    }
    if (!ALLOWED_BUDGETS.has(budget)) {
      return res.status(400).json({ error: 'Seleccioná un rango de presupuesto.' });
    }
    if (message.length < 15 || message.length > 2000) {
      return res.status(400).json({
        error: 'Contame un poco más sobre tu proyecto (mínimo 15 caracteres).',
      });
    }

    const docRef = await db.collection('inquiries').add({
      name,
      email,
      projectType,
      budget,
      message,
      createdAt: new Date().toISOString(),
      status: 'nuevo',
    });

    res.status(201).json({
      ok: true,
      id: docRef.id,
      message: 'Consulta recibida. Matías (Mapre) te responde en menos de 24 horas hábiles.',
    });
  } catch (err) {
    console.error('Error saving inquiry:', err);
    res.status(500).json({ error: 'No pudimos registrar tu consulta. Intentá nuevamente en unos segundos.' });
  }
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
