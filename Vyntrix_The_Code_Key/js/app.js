const APP_CONFIG = {
  name: 'Vyntrix — The Code Key',
  storageKey: 'codecheck_demo_history_v1',
  views: {
    overview: 'Workbench',
    analyzer: 'Code analyzer',
    history: 'Review history'
  },
  maxSavedReviews: 30,
  maxUploadBytes: 2 * 1024 * 1024
};
document.title = `${APP_CONFIG.name} — The Code Workshop`;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let history = loadHistory();
let viewSwitching = false;

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(APP_CONFIG.storageKey) || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object').slice(0, APP_CONFIG.maxSavedReviews) : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(history));
    return true;
  } catch {
    toast('This browser could not save the review.');
    return false;
  }
}

function toast(message) {
  const element = $('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => element.classList.remove('show'), 2500);
}

function showView(name) {
  if (!APP_CONFIG.views[name] || viewSwitching) return;
  const next = $(`#view-${name}`);
  const current = $('.view.active');
  if (!next || next === current) return;

  const setNavigation = () => {
    $$('.view').forEach(view => view.setAttribute('aria-hidden', String(view !== next)));
    $$('.nav-link').forEach(button => {
      const active = button.dataset.view === name;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#crumb').textContent = APP_CONFIG.views[name];
    $('#sidebar').classList.remove('open');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
    if (name === 'overview') renderStats();
    if (name === 'history') renderHistory();
  };

  const finishImmediately = () => {
    $$('.view').forEach(view => {
      const active = view === next;
      view.classList.toggle('active', active);
      view.classList.remove('is-entering', 'is-leaving');
    });
    setNavigation();
    if (!prefersReducedMotion.matches) window.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo(0, 0);
    $(`#${name}Title`)?.focus({ preventScroll: true });
  };

  if (!current || prefersReducedMotion.matches || typeof current.animate !== 'function' || typeof next.animate !== 'function') {
    finishImmediately();
    return;
  }

  viewSwitching = true;
  current.classList.add('is-leaving');
  next.classList.add('is-entering');
  setNavigation();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  $(`#${name}Title`)?.focus({ preventScroll: true });

  const leaving = current.animate([
    { opacity: 1, transform: 'perspective(1200px) translateZ(0) scale(1)', filter: 'blur(0)' },
    { opacity: 0, transform: 'perspective(1200px) translateZ(42px) scale(1.018)', filter: 'blur(2px)' }
  ], { duration: 430, easing: 'cubic-bezier(.62,0,.82,.18)', fill: 'both' });
  const entering = next.animate([
    { opacity: 0, transform: 'perspective(1200px) translateZ(-62px) translateY(13px) rotateX(-1.2deg) scale(.986)', filter: 'blur(2px)' },
    { opacity: 1, transform: 'perspective(1200px) translateZ(0) translateY(0) rotateX(0) scale(1)', filter: 'blur(0)' }
  ], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });

  Promise.allSettled([leaving.finished, entering.finished]).then(() => {
    current.classList.remove('active', 'is-leaving');
    next.classList.remove('is-entering');
    next.classList.add('active');
    leaving.cancel();
    entering.cancel();
    viewSwitching = false;
  });
}

$$('[data-view]').forEach(control => {
  control.addEventListener('click', event => {
    if (control.tagName === 'A') event.preventDefault();
    showView(control.dataset.view);
  });
});

$('#menuBtn').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.toggle('open');
  $('#menuBtn').setAttribute('aria-expanded', String(isOpen));
});

$$('[data-scroll-to]').forEach(button => {
  button.addEventListener('click', () => {
    const target = document.getElementById(button.dataset.scrollTo);
    target?.scrollIntoView({ behavior: prefersReducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  });
});

const codeInput = $('#codeInput');
function updateLineCount() {
  const value = codeInput.value;
  $('#lineCount').textContent = `${value ? value.split('\n').length : 1} line${value && value.split('\n').length !== 1 ? 's' : ''} · ${value.length} characters`;
}

codeInput.addEventListener('input', updateLineCount);
$('#clearBtn').addEventListener('click', () => {
  codeInput.value = '';
  updateLineCount();
  codeInput.focus();
  toast('Editor cleared.');
});

$('#fileInput').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > APP_CONFIG.maxUploadBytes) {
    toast('Choose a text file smaller than 2 MB.');
    event.target.value = '';
    return;
  }
  try {
    codeInput.value = await file.text();
    const extension = file.name.split('.').pop()?.toLowerCase();
    const languages = { py: 'Python', js: 'JavaScript', java: 'Java', c: 'C', cpp: 'C++' };
    if (languages[extension]) $('#language').value = languages[extension];
    updateLineCount();
    toast(`${file.name} loaded into the editor.`);
  } catch {
    toast('That file could not be read as text.');
  } finally {
    event.target.value = '';
  }
});

function inspect(code, language) {
  const issues = [];
  const add = (title, severity, detail, line) => issues.push({ title, severity, detail, line });
  const lines = code.split('\n');

  lines.forEach((line, index) => {
    if (/^\s*(password|api_key|secret)\s*=\s*['"][^'"]+['"]/i.test(line)) {
      add('Possible hard-coded secret', 'High', 'A credential-like value appears directly in the source. Keep secrets out of code and use a secure configuration method.', index + 1);
    }
    if (/console\.log\(/.test(line) || /print\(/.test(line)) {
      add('Debug output found', 'Info', 'Check whether this output is still useful in the finished version.', index + 1);
    }
    if (/\beval\s*\(/.test(line)) {
      add('Dynamic evaluation pattern', 'High', 'Dynamic evaluation can make code harder to reason about. Avoid it unless you have a clear need.', index + 1);
    }
    if (/==(?!=)/.test(line) && language === 'JavaScript') {
      add('Loose equality check', 'Info', 'Consider strict equality (===) for predictable JavaScript comparisons.', index + 1);
    }
    if (line.length > 120) {
      add('Long line', 'Info', 'This line may be easier to read if split into smaller parts.', index + 1);
    }
  });

  if (!code.includes(';') && language === 'JavaScript' && code.trim()) {
    add('Check statement endings', 'Info', 'JavaScript allows automatic semicolon insertion, but consistent style can help readability.', 1);
  }
  if (!issues.length) {
    add('No common patterns flagged', 'Info', 'The demo checker did not find any of its basic patterns. This is not proof that the code is error-free.', 1);
  }

  const highCount = issues.filter(issue => issue.severity === 'High').length;
  const infoCount = issues.filter(issue => issue.severity === 'Info').length;
  const score = Math.max(55, 96 - highCount * 17 - infoCount * 4);
  return { issues, score };
}

function runAnalysis() {
  const code = codeInput.value.trim();
  if (!code) {
    toast('Add a snippet before starting the review.');
    codeInput.focus();
    return;
  }
  const language = $('#language').value;
  const result = inspect(code, language);
  const item = {
    id: Date.now(),
    language,
    code,
    score: result.score,
    issues: result.issues,
    date: new Date().toLocaleString()
  };
  history.unshift(item);
  history = history.slice(0, APP_CONFIG.maxSavedReviews);
  saveHistory();
  renderResult(item);
  renderStats();
  toast('Demo review complete.');
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function renderResult(item) {
  const issues = Array.isArray(item.issues) ? item.issues : [];
  const panel = $('#resultPanel');
  panel.innerHTML = `
    <div class="result-score">
      <div class="score-ring" style="--score:${Number(item.score) || 0}%"><strong>${Number(item.score) || 0}</strong></div>
      <div class="score-caption"><strong>Quality estimate</strong><small>${issues.length} finding(s) · ${escapeHTML(item.language)}</small></div>
    </div>
    <div class="panel-heading"><div><p class="panel-kicker">THE REVIEW TRAY</p><h2>Review findings</h2><p class="panel-subtitle">Basic pattern checks, not a full audit.</p></div><span class="quick-spark" aria-hidden="true">✳</span></div>
    ${issues.map(issue => `<div class="issue"><div class="issue-top"><span class="issue-title">${escapeHTML(issue.title)}</span><span class="severity ${issue.severity === 'Info' ? 'info' : ''}">${escapeHTML(issue.severity)}</span></div><p>${escapeHTML(issue.detail)}</p><code>Line ${Number(issue.line) || 1}</code></div>`).join('')}
    <div class="result-actions"><button class="secondary-btn" id="copyReport">Copy notes <span aria-hidden="true">↗</span></button><button class="secondary-btn" id="saveSnippet">Load snippet <span aria-hidden="true">↙</span></button></div>`;

  $('#copyReport').addEventListener('click', async () => {
    const report = `Vyntrix demo review\nLanguage: ${item.language}\nQuality estimate: ${item.score}/100\n` + issues.map(issue => `- ${issue.title} (line ${issue.line}): ${issue.detail}`).join('\n');
    try {
      await navigator.clipboard.writeText(report);
      toast('Review notes copied.');
    } catch {
      toast('Clipboard access is not available here.');
    }
  });
  $('#saveSnippet').addEventListener('click', () => {
    codeInput.value = item.code;
    $('#language').value = item.language;
    updateLineCount();
    codeInput.focus();
    toast('Snippet loaded into the editor.');
  });
}

function buildHistoryRow(item) {
  const issues = Array.isArray(item.issues) ? item.issues : [];
  return `<div class="history-row"><span class="history-file" aria-hidden="true">⌘</span><span class="history-info"><strong>${escapeHTML(item.language || 'Code')} review</strong><small>${escapeHTML(item.date || 'Saved review')} · ${issues.length} finding(s)</small></span><span class="history-score">${Number(item.score) || 0}/100</span><button class="ghost-btn" data-load="${Number(item.id) || 0}" aria-label="Open ${escapeHTML(item.language || 'code')} review">Open</button></div>`;
}

function renderStats() {
  $('#totalStat').textContent = String(history.length);
  $('#issuesStat').textContent = String(history.reduce((count, item) => count + (Array.isArray(item.issues) ? item.issues.length : 0), 0));
  const average = history.length ? Math.round(history.reduce((sum, item) => sum + (Number(item.score) || 0), 0) / history.length) : null;
  $('#scoreStat').textContent = average === null ? '—' : `${average}/100`;
  const recent = $('#recentList');
  if (!history.length) {
    recent.innerHTML = '<div class="empty-state"><span class="empty-stamp" aria-hidden="true">✳</span><strong>Nothing on the desk yet</strong><p>Your first review will show up here.</p><button class="secondary-btn" data-view="analyzer">Review a snippet <span aria-hidden="true">↗</span></button></div>';
    recent.querySelector('[data-view]')?.addEventListener('click', () => showView('analyzer'));
    return;
  }
  recent.innerHTML = history.slice(0, 3).map(buildHistoryRow).join('');
  recent.querySelectorAll('[data-load]').forEach(button => button.addEventListener('click', () => loadItem(Number(button.dataset.load))));
}

function renderHistory() {
  $('#historyCount').textContent = `${history.length} saved ${history.length === 1 ? 'review' : 'reviews'}`;
  const list = $('#historyList');
  if (!history.length) {
    list.innerHTML = '<div class="empty-state"><span class="empty-stamp" aria-hidden="true">◷</span><strong>Your notes are waiting</strong><p>Completed reviews will collect here.</p></div>';
    return;
  }
  list.innerHTML = history.map(buildHistoryRow).join('');
  list.querySelectorAll('[data-load]').forEach(button => button.addEventListener('click', () => loadItem(Number(button.dataset.load))));
}

function loadItem(id) {
  const item = history.find(review => Number(review.id) === Number(id));
  if (!item) return;
  codeInput.value = item.code || '';
  $('#language').value = item.language || 'JavaScript';
  updateLineCount();
  renderResult(item);
  showView('analyzer');
}

$('#analyzeBtn').addEventListener('click', runAnalysis);
$('#clearHistoryBtn').addEventListener('click', () => {
  if (!history.length) {
    toast('There are no saved reviews to clear.');
    return;
  }
  if (window.confirm('Clear all saved demo reviews from this browser?')) {
    history = [];
    try { localStorage.removeItem(APP_CONFIG.storageKey); } catch { /* Storage may be disabled in this browser. */ }
    renderHistory();
    renderStats();
    toast('Review history cleared.');
  }
});

function updateSceneFromScroll() {
  if (prefersReducedMotion.matches) return;
  const progress = Math.min(1, Math.max(0, window.scrollY / 850));
  document.documentElement.style.setProperty('--scene-scroll-x', `${progress * 1.2}deg`);
  document.documentElement.style.setProperty('--scene-scroll-y', `${progress * -3}deg`);
  document.documentElement.style.setProperty('--scene-rise', `${progress * -12}px`);
}

const scene = $('#workbenchScene');
if (scene && !prefersReducedMotion.matches) {
  scene.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    scene.style.setProperty('--tilt-x', `${(-y * 4).toFixed(2)}deg`);
    scene.style.setProperty('--tilt-y', `${(x * 7).toFixed(2)}deg`);
  });
  scene.addEventListener('pointerleave', () => {
    scene.style.setProperty('--tilt-x', '0deg');
    scene.style.setProperty('--tilt-y', '0deg');
  });
  window.addEventListener('scroll', updateSceneFromScroll, { passive: true });
  updateSceneFromScroll();
}

updateLineCount();
renderStats();
renderHistory();
