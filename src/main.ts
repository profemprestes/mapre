import { initHeroNetwork } from './heroNetwork.ts';
import { initFooterWave } from './footerWave.ts';
import { initShowcase3D } from './showcase3d.ts';
import { initChatWidget } from './chatWidget.ts';

// 1. Theme-aware Three.js Scenes (Hero Data Network + Footer Topological Wave)
const heroCanvasWrap = document.getElementById('hero-canvas-wrap');
if (heroCanvasWrap) {
  initHeroNetwork(heroCanvasWrap);
}

const footerCanvasWrap = document.getElementById('footer-canvas-wrap');
if (footerCanvasWrap) {
  initFooterWave(footerCanvasWrap);
}

initChatWidget();

// 2. Two-state Light/Dark Theme Toggle + Browser Toolbar (theme-color) Sync
const colorSchemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const themeToggleBtn = document.getElementById('theme-toggle');
const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function syncThemeColorMeta() {
  if (!themeColorMeta || !colorSchemeMeta) return;
  const dark =
    colorSchemeMeta.content === 'dark' ||
    (colorSchemeMeta.content === 'light dark' && systemDarkQuery.matches);
  themeColorMeta.content = dark ? '#0b111a' : '#1e3957';
}

function applyStoredTheme() {
  if (!colorSchemeMeta) return;
  try {
    colorSchemeMeta.content = localStorage.getItem('color-scheme') ?? 'light dark';
  } catch {
    // Ignore storage errors
  }
  syncThemeColorMeta();
}

syncThemeColorMeta();
systemDarkQuery.addEventListener('change', syncThemeColorMeta);

themeToggleBtn?.addEventListener('click', () => {
  if (!colorSchemeMeta) return;
  const systemPref = systemDarkQuery.matches ? 'dark' : 'light';
  let current = systemPref;
  try {
    const stored = localStorage.getItem('color-scheme');
    if (stored === 'light' || stored === 'dark') current = stored;
  } catch {
    if (colorSchemeMeta.content === 'light' || colorSchemeMeta.content === 'dark') {
      current = colorSchemeMeta.content;
    }
  }

  const target = current === 'dark' ? 'light' : 'dark';
  try {
    if (target === systemPref) {
      localStorage.removeItem('color-scheme');
      colorSchemeMeta.content = 'light dark';
    } else {
      localStorage.setItem('color-scheme', target);
      colorSchemeMeta.content = target;
    }
  } catch {
    colorSchemeMeta.content = target;
  }
  syncThemeColorMeta();
});

window.addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') applyStoredTheme();
});

// 3. Mobile Navigation Drawer (<dialog> + scroll-snap)
const drawer = document.getElementById('mobile-drawer') as HTMLDialogElement | null;
const drawerOpenBtn = document.getElementById('drawer-open');
const drawerCloseBtn = document.getElementById('drawer-close');
const drawerScroller = drawer?.querySelector('.Drawer-scroller') as HTMLElement | null;
const drawerSheet = drawer?.querySelector('.Drawer-sheet') as HTMLElement | null;

if (drawer && drawerOpenBtn && drawerCloseBtn && drawerScroller && drawerSheet) {
  const openDrawer = async () => {
    drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      drawerScroller.scrollTo({ left: drawerScroller.offsetWidth, behavior: 'instant' as ScrollBehavior });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    drawerScroller.scrollTo({ left: 0, behavior: 'auto' });
  };

  const closeDrawer = () => {
    drawerScroller.scrollTo({ left: drawerScroller.offsetWidth, behavior: 'auto' });
  };

  const visibleThreshold = 1 / Math.max(window.innerWidth, 1);
  const drawerObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      if (entry.intersectionRatio < visibleThreshold && drawer.open) {
        drawer.close();
        drawerOpenBtn.setAttribute('aria-expanded', 'false');
      }
      if (entry.intersectionRatio === 1) {
        drawerOpenBtn.setAttribute('aria-expanded', 'true');
      }
    },
    { root: drawer, threshold: [visibleThreshold, 1] }
  );
  drawerObserver.observe(drawerSheet);

  if (!CSS.supports('animation-timeline: scroll()')) {
    drawerScroller.addEventListener('scroll', () => {
      const ratio = 1 - drawerScroller.scrollLeft / Math.max(drawerSheet.offsetWidth, 1);
      drawer.style.setProperty('--drawer-backdrop', String(Math.max(0, Math.min(1, ratio))));
    });
  }

  drawerOpenBtn.addEventListener('click', openDrawer);
  drawerCloseBtn.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (event) => {
    if (!drawerSheet.contains(event.target as Node)) closeDrawer();
  });
  drawer.addEventListener('cancel', (event) => {
    if (event.cancelable) {
      event.preventDefault();
      closeDrawer();
    }
  });
  drawerSheet.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', closeDrawer);
  });
}

// 4. Showcase Play Toggle + Interactive 3D Architecture Explorer
const showcasePoster = document.getElementById('showcase-poster');
const showcaseReel = document.getElementById('showcase-reel');
const showcase3dStage = document.getElementById('showcase-3d-stage');
const showcasePlay = document.getElementById('showcase-play');
const showcaseClose = document.getElementById('showcase-close');
let disposeShowcase3D: (() => void) | null = null;

showcasePlay?.addEventListener('click', () => {
  if (showcasePoster && showcaseReel) {
    showcasePoster.hidden = true;
    showcaseReel.hidden = false;
    if (showcase3dStage && !disposeShowcase3D) {
      disposeShowcase3D = initShowcase3D(showcase3dStage);
    }
  }
});

showcaseClose?.addEventListener('click', () => {
  if (showcasePoster && showcaseReel) {
    disposeShowcase3D?.();
    disposeShowcase3D = null;
    showcaseReel.hidden = true;
    showcasePoster.hidden = false;
  }
});

// 5. Reveal Observer (stagger 60-90ms)
const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.12 }
);
document.querySelectorAll('.reveal-item').forEach((el) => revealObserver.observe(el));

// 6. Services 32-bar Waveform + M keyboard shortcut
const waveformToggle = document.getElementById('waveform-toggle');
const trackRows = document.querySelectorAll<HTMLElement>('.track-row');
let activeTrackIdx = -1;

trackRows.forEach((row, idx) => {
  const wf = row.querySelector('.track-waveform');
  if (wf) {
    for (let i = 0; i < 32; i++) {
      const bar = document.createElement('span');
      bar.className = 'wave-bar';
      const heightPct = 25 + Math.round((Math.sin(i * 0.65 + idx) * 0.5 + 0.5) * 70);
      bar.style.setProperty('--h', `${heightPct}%`);
      bar.style.setProperty('--d', `${(i % 8) * 65}ms`);
      wf.append(bar);
    }
  }
  row.querySelector('.track-action')?.addEventListener('click', () => {
    toggleTrack(idx);
  });
});

function toggleTrack(idx: number) {
  const turningOff = activeTrackIdx === idx;
  trackRows.forEach((r) => r.classList.remove('is-playing'));
  if (turningOff) {
    activeTrackIdx = -1;
    waveformToggle?.setAttribute('aria-pressed', 'false');
  } else {
    activeTrackIdx = idx;
    trackRows[idx]?.classList.add('is-playing');
    waveformToggle?.setAttribute('aria-pressed', 'true');
  }
}

waveformToggle?.addEventListener('click', () => {
  toggleTrack(activeTrackIdx === -1 ? 0 : activeTrackIdx);
});

document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'm' || e.key === 'M') {
    toggleTrack(activeTrackIdx === -1 ? 0 : activeTrackIdx);
  }
});

// 7. Projects Rail + Pixel Stat Bars + Modal
interface Project {
  id: string;
  title: string;
  client: string;
  category: string;
  year: string;
  summary: string;
  challenge: string;
  outcome: string;
  tags?: string[];
  liveUrl?: string;
}

const projectsGrid = document.getElementById('projects-grid')!;
const filterButtons = document.querySelectorAll<HTMLButtonElement>('.filter-btn');
const dialog = document.getElementById('project-dialog') as HTMLDialogElement;
const dialogClose = document.getElementById('dialog-close')!;
const dialogCta = document.getElementById('dialog-cta')!;

let allProjects: Project[] = [];
let activeFilter = 'Todos';

const statsObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('stats-visible');
        statsObserver.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.2 }
);

function createProjectPreview(project: Project): HTMLElement {
  const preview = document.createElement('div');
  preview.className = 'project-preview';
  preview.setAttribute('aria-hidden', 'true');

  const topbar = document.createElement('div');
  topbar.className = 'preview-topbar';
  const dots = document.createElement('div');
  dots.className = 'preview-dots';
  dots.innerHTML = '<span></span><span></span><span></span>';
  const badge = document.createElement('span');
  badge.className = 'preview-badge';
  badge.textContent = project.category;
  topbar.append(dots, badge);

  const canvas = document.createElement('div');
  if (project.id === 'lub-scouting-web') {
    const bars = document.createElement('div');
    bars.className = 'preview-bars';
    [
      { h: '48%', cls: '' },
      { h: '82%', cls: 'is-accent' },
      { h: '64%', cls: '' },
      { h: '94%', cls: 'is-hot' },
      { h: '72%', cls: 'is-accent' },
    ].forEach((b) => {
      const bar = document.createElement('div');
      bar.className = `preview-bar ${b.cls}`.trim();
      bar.style.height = b.h;
      bars.append(bar);
    });
    canvas.append(bars);
  } else if (project.id === 'futbol-en-la-piel') {
    const shop = document.createElement('div');
    shop.className = 'preview-shop';
    shop.innerHTML =
      '<div class="preview-jersey">10</div><div class="preview-lines"><div class="preview-line w-80"></div><div class="preview-line w-55"></div><span class="preview-cta-chip">Comprar</span></div>';
    canvas.append(shop);
  } else if (project.id === 'profemapre-edtech') {
    const code = document.createElement('div');
    code.className = 'preview-code';
    code.innerHTML =
      '<div><span class="code-kw">SELECT</span> alumno, modulo <span class="code-kw">FROM</span> utu</div>' +
      '<div><span class="code-kw">WHERE</span> area = <span class="code-hl">\'SQL &amp; Robótica\'</span>;</div>';
    canvas.append(code);
  } else {
    const kpis = document.createElement('div');
    kpis.className = 'preview-kpis';
    kpis.innerHTML =
      '<div class="preview-kpi"><strong>64.2%</strong><span>Win Rate</span></div>' +
      '<div class="preview-kpi"><strong>3.1</strong><span>Elixir</span></div>' +
      '<div class="preview-kpi"><strong>Top 5%</strong><span>Rank</span></div>';
    canvas.append(kpis);
  }

  preview.append(topbar, canvas);
  return preview;
}

function createProjectCard(project: Project): HTMLElement {
  const article = document.createElement('article');
  article.className = 'project-card';

  const preview = createProjectPreview(project);
  const body = document.createElement('div');
  body.className = 'project-body';

  const top = document.createElement('div');
  const meta = document.createElement('div');
  meta.className = 'project-meta';
  meta.innerHTML = `<span>${project.client}</span><span>${project.year}</span>`;

  const title = document.createElement('h3');
  title.className = 'project-title';
  title.textContent = project.title;

  const summary = document.createElement('p');
  summary.className = 'project-summary';
  summary.textContent = project.summary;

  const stats = document.createElement('div');
  stats.className = 'stat-bars';
  const statPairs = [
    { label: 'Velocidad', val: 0.96, text: '96%' },
    { label: 'Conversión', val: 0.91, text: '91%' },
    { label: 'Escalabilidad', val: 0.94, text: '94%' },
  ];
  statPairs.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `<span>${s.label}</span><div class="stat-track"><div class="stat-fill" style="--val:${s.val};--stagger:${i * 80}ms"></div></div><span>${s.text}</span>`;
    stats.append(row);
  });

  top.append(meta, title, summary, stats);

  const footer = document.createElement('div');
  footer.className = 'project-footer';

  const tagsWrap = document.createElement('div');
  tagsWrap.className = 'project-tags';
  for (const t of project.tags || []) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = t;
    tagsWrap.append(tag);
  }

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'project-open-btn';
  openBtn.textContent = 'Ver caso';
  openBtn.addEventListener('click', () => openProjectDialog(project));

  footer.append(tagsWrap, openBtn);
  body.append(top, footer);
  article.append(preview, body);
  statsObserver.observe(article);
  return article;
}

function renderProjects() {
  projectsGrid.replaceChildren();
  const filtered = activeFilter === 'Todos' ? allProjects : allProjects.filter((p) => p.category === activeFilter);
  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'loading-state';
    empty.textContent = 'No hay proyectos en esta categoría por el momento.';
    projectsGrid.append(empty);
    return;
  }
  for (const p of filtered) {
    projectsGrid.append(createProjectCard(p));
  }
}

function openProjectDialog(project: Project) {
  document.getElementById('dialog-meta')!.textContent = `${project.client} · ${project.category} · ${project.year}`;
  document.getElementById('dialog-title')!.textContent = project.title;
  document.getElementById('dialog-summary')!.textContent = project.summary;
  document.getElementById('dialog-challenge')!.textContent = project.challenge;
  document.getElementById('dialog-outcome')!.textContent = project.outcome;

  const tagsEl = document.getElementById('dialog-tags')!;
  tagsEl.replaceChildren();
  for (const t of project.tags || []) {
    const span = document.createElement('span');
    span.className = 'tag';
    span.textContent = t;
    tagsEl.append(span);
  }

  const liveLink = document.getElementById('dialog-live-link') as HTMLAnchorElement;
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
    activeFilter = btn.dataset.filter || 'Todos';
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
    if (!res.ok) throw new Error('Error');
    const data = await res.json();
    allProjects = Array.isArray(data.projects) ? data.projects : [];
    renderProjects();
  } catch {
    projectsGrid.innerHTML = '<p class="loading-state">No pudimos cargar los proyectos. Recargá la página.</p>';
  }
}

// 8. Accessible Contact Form Validation + Firestore Submission
const form = document.getElementById('inquiry-form') as HTMLFormElement;
const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement;
const formStatus = document.getElementById('form-status')!;

const announcer = document.createElement('div');
announcer.setAttribute('aria-live', 'polite');
announcer.classList.add('visually-hidden');
document.body.append(announcer);

let announceTimer: ReturnType<typeof setTimeout>;
let announcedField: Element | undefined;
const flagged = new WeakSet<Element>();
const announced = new WeakSet<Element>();

const linkError = (el: HTMLElement, shown: boolean) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const spokenText = (node: Node) => {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute('aria-label')}: `));
  return (copy.textContent || '').replace(/\s+/g, ' ').trim();
};

const announceError = (el: HTMLInputElement) => {
  const error = el.dataset.error ? document.getElementById(el.dataset.error) : null;
  if (!error) return;
  const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = label + spokenText(error);
  }, 500);
};

const syncAria = (el: EventTarget | null, announce = false) => {
  if (!(el instanceof HTMLElement) || !el.matches('input, select, textarea')) return;
  const invalid = el.matches(':user-invalid');
  if (invalid) {
    if (announce && !announced.has(el)) {
      announceError(el as HTMLInputElement);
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
  if (e.target instanceof HTMLElement && e.target.hasAttribute('aria-invalid')) syncAria(e.target);
});
form.addEventListener('change', (e) => syncAria(e.target, true), true);
form.addEventListener(
  'invalid',
  (e) => {
    if (e.target instanceof Element) announced.add(e.target);
    syncAria(e.target);
  },
  true
);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  formStatus.textContent = '';
  formStatus.className = 'form-status';

  if (!form.checkValidity()) {
    const firstInvalid = form.querySelector<HTMLElement>(':invalid');
    firstInvalid?.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Enviando consulta...';

  const payload = Object.fromEntries(new FormData(form).entries());

  try {
    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo enviar tu consulta.');

    form.reset();
    setTimeout(() => {
      Array.from(form.elements).forEach((el) => syncAria(el));
    });
    formStatus.textContent = data.message || 'Consulta recibida. ¡Gracias por escribir!';
    formStatus.classList.add('is-success');
  } catch (err) {
    formStatus.textContent = err instanceof Error ? err.message : 'Ocurrió un error al enviar.';
    formStatus.classList.add('is-error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Enviar consulta';
  }
});

loadProjects();
