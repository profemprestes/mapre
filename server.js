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
app.use(express.static(join(__dirname, 'dist')));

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

const MAPRE_SYSTEM_PROMPT = `Eres el asistente virtual de MAPRE (Matías Prestes, Uruguay).
Responde siempre en español rioplatense claro, breve (máximo 3-4 líneas) y orientado a ayudar a potenciales clientes.
Datos reales:
- Fundador: Matías Prestes, +10 años como profesor de Informática (UTU y Secundaria) y desarrollador Full-Stack en Uruguay.
- Servicios: Aplicaciones Web (Next.js, TypeScript, Node.js), Bases de Datos SQL y Firestore, E-commerce, Plataformas EdTech/Robótica y despliegue en Cloud Run / Vercel.
- Proyectos destacados: LUB Scouting Web (básquetbol), Fútbol en la Piel (e-commerce), Portal ProfeMapre (educación) y Clash Royale Estadísticas (API).
- Presupuestos orientativos: Landings desde USD 1.500–3.000; Web Apps y E-commerce desde USD 3.000–6.000+. Respuesta directa en menos de 24 horas hábiles.
- Si el usuario quiere cotizar o contratar, invítalo a completar el formulario de contacto en la web o dejar su nombre, correo y qué necesita construir.`;

function getLocalMapreReply(rawMsg) {
  const msg = rawMsg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (/(precio|costo|presupuesto|cuanto sale|tarifa|cotiz|valor|inversion)/.test(msg)) {
    return {
      reply:
        'Los proyectos de Landing Page parten desde USD 1.500 – 3.000, y las Web Apps o tiendas E-commerce desde USD 3.000 – 6.000+ según alcance. Si me contás tu idea en el formulario, Matías te pasa una propuesta cerrada en menos de 24 h.',
      suggestions: ['Quiero cotizar ahora', '¿Cuánto tarda una web?', 'Ver proyectos reales'],
      action: 'scroll_contact',
    };
  }

  if (/(tiempo|demora|plazo|cuando|tarda|semanas|dias)/.test(msg)) {
    return {
      reply:
        'Una Landing Page profesional suele estar lista en 1 a 2 semanas; una Web App o E-commerce a medida lleva entre 3 y 6 semanas con entregas semanales visibles.',
      suggestions: ['Consultar presupuesto', '¿Qué tecnologías usás?', 'Quiero cotizar ahora'],
    };
  }

  if (/(proyecto|portafolio|ejemplo|lub|futbol|profemapre|clash)/.test(msg)) {
    return {
      reply:
        'Podés explorar casos reales en la sección Proyectos: LUB Scouting (analítica deportiva), Fútbol en la Piel (e-commerce), ProfeMapre (EdTech) y Dashboard Competitivo (API REST).',
      suggestions: ['Ir a Proyectos', '¿Qué servicios ofrecés?', 'Quiero cotizar ahora'],
      action: 'scroll_projects',
    };
  }

  if (/(servicio|haces|tecnologia|stack|sql|ecommerce|web app|edtech|robotica)/.test(msg)) {
    return {
      reply:
        'Desarrollo Web Apps Full-Stack (Next.js, TypeScript, Node.js), Bases de Datos SQL / Firestore, tiendas E-commerce de alta conversión, plataformas EdTech y despliegues en Google Cloud Run o Vercel.',
      suggestions: ['Ver proyectos reales', 'Consultar presupuesto', 'Quiero cotizar ahora'],
    };
  }

  if (/(contacto|hablar|reunion|agendar|contratar|empezar|iniciar|whatsapp|mail|correo)/.test(msg)) {
    return {
      reply:
        '¡Genial! Podés completar el formulario de contacto acá abajo con tu nombre, correo y detalles del proyecto. Matías (Mapre) te responde personalmente en menos de 24 horas hábiles.',
      suggestions: ['Ir al formulario', 'Consultar presupuesto'],
      action: 'scroll_contact',
    };
  }

  if (/(quien|matias|mapre|uruguay|experiencia|utu|profe)/.test(msg)) {
    return {
      reply:
        'Matías Prestes (Mapre) es docente de Informática en UTU y Secundaria en Uruguay con más de 10 años de experiencia y desarrollador Full-Stack con +80 repositorios en GitHub.',
      suggestions: ['¿Qué servicios ofrecés?', 'Ver proyectos reales', 'Quiero cotizar ahora'],
    };
  }

  return {
    reply:
      '¡Hola! Soy el asistente de Mapre. Puedo contarte sobre servicios (Web Apps, E-commerce, SQL, EdTech), proyectos reales, plazos o presupuestos. ¿Qué estás buscando construir?',
    suggestions: ['¿Qué servicios ofrecés?', 'Consultar presupuesto', 'Quiero cotizar ahora'],
  };
}

app.post('/api/chat', async (req, res) => {
  const raw = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!raw || raw.length > 600) {
    return res.status(400).json({ error: 'Escribí un mensaje de hasta 600 caracteres.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
      const contents = [
        ...history
          .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
          .map((h) => ({ role: h.role, parts: [{ text: h.text.slice(0, 600) }] })),
        { role: 'user', parts: [{ text: raw }] },
      ];

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: MAPRE_SYSTEM_PROMPT }] },
            contents,
            generationConfig: { maxOutputTokens: 220, temperature: 0.5 },
          }),
        }
      );

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return res.json({
            reply: text,
            suggestions: ['Ver proyectos reales', 'Consultar presupuesto', 'Quiero cotizar ahora'],
          });
        }
      }
    } catch (err) {
      console.warn('Gemini chat fallback triggered:', err instanceof Error ? err.message : err);
    }
  }

  return res.json(getLocalMapreReply(raw));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
