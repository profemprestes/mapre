const projectsGrid = document.getElementById('projects-grid');
const filterButtons = document.querySelectorAll('.filter-btn');
const dialog = document.getElementById('project-dialog');
const dialogClose = document.getElementById('dialog-close');
const dialogCta = document.getElementById('dialog-cta');
const form = document.getElementById('inquiry-form');
const submitBtn = document.getElementById('submit-btn');
const formStatus = document.getElementById('form-status');

let allProjects = [];
let activeFilter = 'Todos';

// Fallback reveal observer when native scroll-driven animations are unsupported
const supportsScrollTimeline = CSS.supports(
  '(animation-timeline: view()) and (animation-range: entry)'
);
const prefersMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

let revealObserver = null;
if (!supportsScrollTimeline && prefersMotion) {
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.15 }
  );
  document.querySelectorAll('.reveal-item').forEach((el) => {
    el.classList.add('reveal-fallback');
    revealObserver.observe(el);
  });
}

function observeReveal(el) {
  if (!supportsScrollTimeline && prefersMotion && revealObserver) {
    el.classList.add('reveal-fallback');
    revealObserver.observe(el);
  }
}

function createProjectCard(project) {
  const article = document.createElement('article');
  article.className = 'project-card reveal-item';
  article.style.setProperty('--card-accent', project.accentColor || '#3B82F6');

  const top = document.createElement('div');

  const meta = document.createElement('div');
  meta.className = 'project-meta';
  const clientSpan = document.createElement('span');
  clientSpan.textContent = `${project.client} / ${project.category}`;
  const yearSpan = document.createElement('span');
  yearSpan.textContent = project.year;
  meta.append(clientSpan, yearSpan);

  const title = document.createElement('h3');
  title.className = 'project-title';
  title.textContent = project.title;

  const summary = document.createElement('p');
  summary.className = 'project-summary';
  summary.textContent = project.summary;

  const outcome = document.createElement('p');
  outcome.className = 'project-outcome';
  outcome.textContent = project.outcome;

  top.append(meta, title, summary, outcome);

  const footer = document.createElement('div');
  footer.className = 'project-footer';

  const tagsWrap = document.createElement('div');
  tagsWrap.className = 'project-tags';
  for (const tagText of project.tags || []) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = tagText;
    tagsWrap.append(tag);
  }

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'project-open-btn';
  openBtn.textContent = 'Ver caso';
  openBtn.addEventListener('click', () => openProjectDialog(project));

  footer.append(tagsWrap, openBtn);
  article.append(top, footer);
  observeReveal(article);
  return article;
}

function renderProjects() {
  projectsGrid.replaceChildren();
  const filtered =
    activeFilter === 'Todos'
      ? allProjects
      : allProjects.filter((p) => p.category === activeFilter);

  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No hay proyectos en esta categoría por el momento.';
    projectsGrid.append(empty);
    return;
  }

  for (const project of filtered) {
    projectsGrid.append(createProjectCard(project));
  }
}

function openProjectDialog(project) {
  document.getElementById('dialog-meta').textContent =
    `${project.client} · ${project.category} · ${project.year}`;
  document.getElementById('dialog-title').textContent = project.title;
  document.getElementById('dialog-summary').textContent = project.summary;
  document.getElementById('dialog-challenge').textContent = project.challenge;
  document.getElementById('dialog-outcome').textContent = project.outcome;

  const tagsEl = document.getElementById('dialog-tags');
  tagsEl.replaceChildren();
  for (const t of project.tags || []) {
    const span = document.createElement('span');
    span.className = 'tag';
    span.textContent = t;
    tagsEl.append(span);
  }

  const liveLink = document.getElementById('dialog-live-link');
  if (project.liveUrl) {
    liveLink.href = project.liveUrl;
    liveLink.hidden = false;
  } else {
    liveLink.hidden = true;
  }

  dialog.showModal();
}

dialogClose.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
dialogCta.addEventListener('click', () => dialog.close());

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    filterButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderProjects();
  });
});

async function loadProjects() {
  try {
    const res = await fetch('/api/projects');
    if (!res.ok) throw new Error('Error al cargar');
    const data = await res.json();
    allProjects = Array.isArray(data.projects) ? data.projects : [];
    renderProjects();
  } catch {
    projectsGrid.replaceChildren();
    const err = document.createElement('p');
    err.className = 'empty-state';
    err.textContent = 'No pudimos cargar los proyectos. Recargá la página para intentar de nuevo.';
    projectsGrid.append(err);
  }
}

// Accessible validation & ARIA sync per Modern Web Guidance
const announcer = document.createElement('div');
announcer.setAttribute('aria-live', 'polite');
announcer.classList.add('visually-hidden');
document.body.append(announcer);

let announceTimer;
let announcedField;
const flagged = new WeakSet();
const announced = new WeakSet();

const linkError = (el, shown) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const spokenText = (node) => {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) =>
    n.replaceWith(`${n.getAttribute('aria-label')}: `)
  );
  return copy.textContent.replace(/\s+/g, ' ').trim();
};

const announceError = (el) => {
  const error = document.getElementById(el.dataset.error);
  if (!error) return;
  const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = label + spokenText(error);
  }, 500);
};

const syncAria = (el, announce = false) => {
  if (!el.matches?.('input, select, textarea')) return;
  const invalid = el.matches(':user-invalid');
  if (invalid) {
    if (announce && !announced.has(el)) {
      announceError(el);
      announced.add(el);
    }
    el.setAttribute('aria-invalid', 'true');
    linkError(el, true);
    flagged.add(el);
  } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
    flagged.delete(el);
    announced.delete(el);
    if (announcedField === el) {
      clearTimeout(announceTimer);
      announcer.textContent = '';
    }
  }
};

form.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));
form.addEventListener('blur', (e) => syncAria(e.target, true), true);
form.addEventListener('input', (e) => {
  if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
});
form.addEventListener('change', (e) => syncAria(e.target, true), true);
form.addEventListener(
  'invalid',
  (e) => {
    announced.add(e.target);
    syncAria(e.target);
  },
  true
);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  formStatus.textContent = '';
  formStatus.className = 'form-status';

  if (!form.checkValidity()) {
    const firstInvalid = form.querySelector(':invalid');
    firstInvalid?.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Enviando consulta...';

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'No se pudo enviar tu consulta.');
    }

    form.reset();
    setTimeout(() => {
      [...form.elements].forEach((el) => syncAria(el));
    });
    formStatus.textContent = data.message || 'Consulta recibida. ¡Gracias por escribir!';
    formStatus.classList.add('is-success');
  } catch (err) {
    formStatus.textContent = err.message || 'Ocurrió un error al enviar. Intentá de nuevo.';
    formStatus.classList.add('is-error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Enviar consulta';
  }
});

loadProjects();
