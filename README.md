# Mapre — Portafolio & Captación de Clientes

Landing page profesional de **Mapre** ([Matías Prestes](https://github.com/profemprestes)) diseñada para presentar proyectos reales y captar consultas de nuevos clientes.

- **Sitio en vivo:** https://mapre-uy.cloud.run
- **URL Cloud Run:** https://estudio-digital-1000706104115.us-east1.run.app

## Características

- **Diseño editorial oscuro y responsive** con identidad visual de **Mapre Soluciones** (`Syne` + `Plus Jakarta Sans`).
- **Animaciones modernas y accesibles** con `animation-timeline: view()` (y respaldo `IntersectionObserver`), transiciones nativas en `<dialog>` (`@starting-style`) y soporte completo para `prefers-reduced-motion`.
- **Portafolio filtrable por disciplina** (`Web Apps`, `E-commerce`, `EdTech`) con modal de detalle de cada caso de éxito.
- **Formulario de consultas accesible** con validación post-interacción (`:user-invalid`, `aria-invalid`, `aria-live`) y almacenamiento seguro en **Cloud Firestore**.
- **Reglas de seguridad de Firestore** auditadas (5/5): lectura pública de solo lectura para `/projects` y acceso exclusivo desde servidor para `/inquiries`.

## Stack técnico

- **Frontend:** HTML5 semántico, CSS3 moderno, JavaScript modular (`public/`).
- **Backend:** Node.js + Express (`server.js`).
- **Base de datos:** Google Cloud Firestore Enterprise (`portfolio-db`) vía `firebase-admin`.
- **Despliegue:** Google Cloud Run (`us-east1`) con dominio personalizado `mapre-uy.cloud.run`.

## Estructura del proyecto

```text
├── public/
│   ├── assets/          # Logos e imagen de perfil de Mapre
│   ├── index.html       # Estructura principal y modal de proyectos
│   ├── styles.css       # Estilos, animaciones y estados accesibles
│   └── app.js           # Carga de proyectos, filtros y envío de consultas
├── server.js            # Servidor Express y endpoints /api/projects y /api/inquiries
├── firestore.rules      # Reglas de seguridad de Firestore
├── firebase-blueprint.json
└── package.json
```

## Desarrollo local

```bash
bun install
npm start
```

El servidor queda disponible en `http://localhost:8080` (configurable mediante la variable de entorno `PORT`).
