// ===== STATE =====
let portfolioData = null;
let skills = [];
let animObserver = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  createToast();
  initTheme();
  setupModal();
  setupEditBtn();
  setupCancelEditBtn();
  setupPhotoUpload();
  setupSkillsInput();
  setupForm();
  await loadPortfolio();
});

// ===== THEME =====
function initTheme() {
  const saved = localStorage.getItem('pf-theme') || 'dark';
  applyTheme(saved);

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('pf-theme', theme);

  const sun  = document.getElementById('icon-sun');
  const moon = document.getElementById('icon-moon');
  if (theme === 'dark') {
    sun?.classList.remove('hidden');
    moon?.classList.add('hidden');
  } else {
    sun?.classList.add('hidden');
    moon?.classList.remove('hidden');
  }
}

// ===== SCROLL ANIMATIONS =====
function setupScrollAnimations() {
  if (animObserver) animObserver.disconnect();

  animObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('anim-in');
        animObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });

  document.querySelectorAll('[data-anim]:not(.anim-in)').forEach(el => {
    animObserver.observe(el);
  });
}

// ===== NAV SCROLL =====
function setupNavScroll() {
  const nav = document.getElementById('v-nav');
  if (!nav) return;

  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // show nav links for visible sections
  document.querySelectorAll('#nav-links .nav-link').forEach(link => {
    const section = document.getElementById(link.dataset.section);
    if (section && !section.classList.contains('hidden')) {
      link.classList.remove('hidden');
    }
  });

  // active nav highlight via IntersectionObserver
  const sectionIds = [
    'v-hero', 'v-about-section', 'v-exp-section', 'v-edu-section',
    'v-proj-section', 'v-skills-section', 'v-contact-section',
  ];
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      document.querySelectorAll('#nav-links .nav-link').forEach(l => {
        l.classList.toggle('active',
          l.getAttribute('href') === `#${entry.target.id}` ||
          l.dataset.section === entry.target.id
        );
      });
    });
  }, { threshold: 0.35 });

  sectionIds.forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) navObserver.observe(el);
  });

  // update hero scroll arrow to first visible section
  const firstSection = sectionIds.slice(1).find(id => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
  if (firstSection) {
    const btn = document.getElementById('hero-scroll-btn');
    if (btn) btn.href = `#${firstSection}`;
  }
}

// ===== API =====
async function loadPortfolio() {
  try {
    const res = await fetch('/api/portfolio');
    const data = await res.json();
    portfolioData = data;

    const hasContent = data.name || data.title;
    if (!hasContent) {
      show('empty-state');
    } else {
      renderViewMode(data);
      show('view-mode');
      setupNavScroll();
      setTimeout(setupScrollAnimations, 80);
    }
  } catch {
    show('empty-state');
  }
}

async function savePortfolio(payload) {
  const res = await fetch('/api/portfolio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Erro ao salvar.');
  }
  return res.json();
}

async function unlockPortfolio(password) {
  const res = await fetch('/api/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error('Senha incorreta.');
  return res.json();
}

async function uploadPhoto(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/upload-photo', { method: 'POST', body: fd });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Erro no upload.');
  }
  return res.json();
}

// ===== FORM =====
function setupForm() {
  document.getElementById('portfolio-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('.btn-save');
    btn.textContent = 'Salvando...';
    btn.disabled = true;

    try {
      const payload = collectFormData();
      await savePortfolio(payload);
      portfolioData = { ...payload, locked: true };
      renderViewMode(portfolioData);
      hide('edit-mode');
      show('view-mode');
      setupNavScroll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(setupScrollAnimations, 80);
      showToast('Portfólio salvo e publicado!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.textContent = 'Salvar e Publicar';
      btn.disabled = false;
    }
  });
}

function collectFormData() {
  return {
    name:        val('f-name'),
    title:       val('f-title'),
    tagline:     val('f-tagline'),
    about:       val('f-about'),
    photo:       portfolioData?.photo || '',
    email:       val('f-email'),
    linkedin:    val('f-linkedin'),
    github:      val('f-github'),
    website:     val('f-website'),
    experiences: collectItems('experiences'),
    education:   collectItems('education'),
    projects:    collectItems('projects'),
    skills:      [...skills],
    locked:      false,
  };
}

function collectItems(type) {
  return Array.from(
    document.getElementById(`${type}-list`).querySelectorAll('.dynamic-item')
  ).map(item => {
    const obj = {};
    item.querySelectorAll('input, textarea').forEach(inp => {
      obj[inp.dataset.field] = inp.value.trim();
    });
    return obj;
  });
}

function populateForm(data) {
  setVal('f-name',    data.name);
  setVal('f-title',   data.title);
  setVal('f-tagline', data.tagline);
  setVal('f-about',   data.about);
  setVal('f-email',   data.email);
  setVal('f-linkedin',data.linkedin);
  setVal('f-github',  data.github);
  setVal('f-website', data.website);

  if (data.photo) {
    const preview = document.getElementById('photo-preview');
    preview.src = data.photo;
    preview.classList.remove('hidden');
    document.getElementById('photo-placeholder').classList.add('hidden');
    if (portfolioData) portfolioData.photo = data.photo;
  }

  skills = data.skills || [];
  renderSkillTags();

  [
    { type: 'experiences', items: data.experiences || [] },
    { type: 'education',   items: data.education   || [] },
    { type: 'projects',    items: data.projects    || [] },
  ].forEach(({ type, items }) => {
    const listEl = document.getElementById(`${type}-list`);
    listEl.innerHTML = '';
    items.forEach(() => addItem(type, false));
    listEl.querySelectorAll('.dynamic-item').forEach((el, i) => fillItem(el, items[i]));
  });
}

function fillItem(item, data) {
  if (!item || !data) return;
  item.querySelectorAll('input, textarea').forEach(inp => {
    if (data[inp.dataset.field] !== undefined) inp.value = data[inp.dataset.field];
  });
}

// ===== DYNAMIC ITEMS =====
const ITEM_TEMPLATES = {
  experiences: `
    <div class="item-grid">
      <input data-field="role"        placeholder="Cargo *" />
      <input data-field="company"     placeholder="Empresa *" />
      <input data-field="period"      placeholder="Período (ex: Jan 2022 – Atual)" />
      <input data-field="location"    placeholder="Localização" />
      <textarea data-field="description" class="full-width" placeholder="Descrição das atividades e conquistas..."></textarea>
    </div>`,
  education: `
    <div class="item-grid">
      <input data-field="institution" placeholder="Instituição *" />
      <input data-field="degree"      placeholder="Curso / Grau *" />
      <input data-field="period"      placeholder="Período (ex: 2020 – 2024)" />
      <input data-field="location"    placeholder="Cidade / Estado" />
      <textarea data-field="description" class="full-width" placeholder="Atividades e projetos relevantes..."></textarea>
    </div>`,
  projects: `
    <div class="item-grid">
      <input data-field="name"         placeholder="Nome do Projeto *" />
      <input data-field="technologies" placeholder="Tecnologias (ex: Python, React)" />
      <input data-field="link"         placeholder="Link (URL)" class="full-width" />
      <textarea data-field="description" class="full-width" placeholder="Descreva o projeto, problema resolvido e impacto..."></textarea>
    </div>`,
};

function addItem(type, focus = true) {
  const list = document.getElementById(`${type}-list`);
  const item = document.createElement('div');
  item.className = 'dynamic-item';
  item.innerHTML = (ITEM_TEMPLATES[type] || '') +
    `<button type="button" class="btn-remove" title="Remover" onclick="this.parentElement.remove()">×</button>`;
  list.appendChild(item);
  if (focus) item.querySelector('input')?.focus();
}

// ===== PHOTO UPLOAD =====
function setupPhotoUpload() {
  const input   = document.getElementById('photo-input');
  const preview = document.getElementById('photo-preview');
  const holder  = document.getElementById('photo-placeholder');

  input.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      preview.src = ev.target.result;
      preview.classList.remove('hidden');
      holder.classList.add('hidden');
    };
    reader.readAsDataURL(file);

    try {
      const result = await uploadPhoto(file);
      if (!portfolioData) portfolioData = {};
      portfolioData.photo = result.url;
      showToast('Foto enviada!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// ===== SKILLS INPUT =====
function setupSkillsInput() {
  const input = document.getElementById('skills-input');
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill(input.value.replace(/,$/, '').trim());
      input.value = '';
    } else if (e.key === 'Backspace' && input.value === '' && skills.length > 0) {
      skills.pop();
      renderSkillTags();
    }
  });
}

function addSkill(value) {
  const skill = value.trim();
  if (skill && !skills.includes(skill)) { skills.push(skill); renderSkillTags(); }
}
function removeSkill(skill) {
  skills = skills.filter(s => s !== skill);
  renderSkillTags();
}
function renderSkillTags() {
  const container = document.getElementById('skills-tags');
  container.innerHTML = '';
  skills.forEach(skill => {
    const tag = document.createElement('span');
    tag.className = 'skill-tag';
    const label = document.createTextNode(skill);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = '×';
    btn.addEventListener('click', () => removeSkill(skill));
    tag.append(label, btn);
    container.appendChild(tag);
  });
}

// ===== MODAL =====
function setupModal() {
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById('admin-password').addEventListener('keydown', e => {
    if (e.key === 'Enter')  document.getElementById('modal-confirm').click();
    if (e.key === 'Escape') closeModal();
  });
  document.getElementById('modal-confirm').addEventListener('click', async () => {
    const pw    = document.getElementById('admin-password').value;
    const errEl = document.getElementById('modal-error');
    const btn   = document.getElementById('modal-confirm');
    btn.textContent = 'Verificando...'; btn.disabled = true;
    errEl.classList.add('hidden');

    try {
      await unlockPortfolio(pw);
      closeModal();
      const res  = await fetch('/api/portfolio');
      const data = await res.json();
      portfolioData = data;
      populateForm(data);
      hide('view-mode');
      show('edit-mode');
      window.scrollTo({ top: 0 });
      showToast('Portfólio desbloqueado para edição.', 'success');
    } catch {
      errEl.classList.remove('hidden');
    } finally {
      btn.textContent = 'Entrar'; btn.disabled = false;
    }
  });
}

function openModal() {
  document.getElementById('admin-password').value = '';
  document.getElementById('modal-error').classList.add('hidden');
  document.getElementById('modal-overlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('admin-password').focus(), 60);
}
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }

// ===== BUTTONS =====
function setupEditBtn()       { document.getElementById('edit-btn').addEventListener('click', openModal); }
function setupCancelEditBtn() {
  document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    hide('edit-mode');
    if (portfolioData?.name || portfolioData?.title) {
      show('view-mode');
    } else {
      show('empty-state');
    }
    window.scrollTo({ top: 0 });
  });
}

// ===== OPEN EDIT (empty state) =====
function openEdit() {
  hide('empty-state');
  show('edit-mode');
  window.scrollTo({ top: 0 });
}

// ===== RENDER VIEW MODE =====
function renderViewMode(data) {
  // reset section visibility
  ['v-about-section','v-exp-section','v-edu-section','v-proj-section','v-skills-section','v-contact-section']
    .forEach(hide);

  // reset anim state for re-render
  document.querySelectorAll('[data-anim].anim-in').forEach(el => el.classList.remove('anim-in'));

  // nav brand
  const navEl = document.getElementById('nav-name');
  if (navEl) navEl.textContent = data.name || 'Portfólio';

  // photo
  const img  = document.getElementById('v-photo');
  const phld = document.getElementById('v-photo-placeholder');
  if (data.photo) {
    img.src = data.photo; img.classList.remove('hidden'); phld.classList.add('hidden');
  } else {
    img.classList.add('hidden'); phld.classList.remove('hidden');
  }

  document.getElementById('v-name').textContent    = data.name    || '';
  document.getElementById('v-title').textContent   = data.title   || '';
  document.getElementById('v-tagline').textContent = data.tagline || '';

  // socials
  const socialsEl = document.getElementById('v-socials');
  socialsEl.innerHTML = '';
  if (data.email)    socialsEl.appendChild(makeSocialLink('mailto:' + data.email, 'E-mail',  emailIcon()));
  if (data.linkedin) socialsEl.appendChild(makeSocialLink(data.linkedin,          'LinkedIn', linkedinIcon()));
  if (data.github)   socialsEl.appendChild(makeSocialLink(data.github,            'GitHub',   githubIcon()));
  if (data.website)  socialsEl.appendChild(makeSocialLink(data.website,           'Website',  webIcon()));

  // about
  if (data.about) { document.getElementById('v-about').textContent = data.about; show('v-about-section'); }

  // experiences
  renderTimeline('v-experiences', 'v-exp-section', data.experiences || [], (exp) => {
    if (!exp.role && !exp.company) return '';
    return `
      <div class="timeline-item" data-anim="left">
        <div class="ti-header">
          <span class="ti-role">${esc(exp.role || '')}</span>
          ${exp.period ? `<span class="ti-period">${esc(exp.period)}</span>` : ''}
        </div>
        <div class="ti-org">${esc(exp.company || '')}${exp.location ? ' · ' + esc(exp.location) : ''}</div>
        ${exp.description ? `<div class="ti-desc">${esc(exp.description)}</div>` : ''}
      </div>`;
  });

  // education
  renderTimeline('v-education', 'v-edu-section', data.education || [], (edu) => {
    if (!edu.institution && !edu.degree) return '';
    return `
      <div class="timeline-item" data-anim="left">
        <div class="ti-header">
          <span class="ti-role">${esc(edu.degree || '')}</span>
          ${edu.period ? `<span class="ti-period">${esc(edu.period)}</span>` : ''}
        </div>
        <div class="ti-org">${esc(edu.institution || '')}${edu.location ? ' · ' + esc(edu.location) : ''}</div>
        ${edu.description ? `<div class="ti-desc">${esc(edu.description)}</div>` : ''}
      </div>`;
  });

  // projects
  if (data.projects?.length) {
    const cont = document.getElementById('v-projects');
    cont.innerHTML = '';
    let any = false;
    data.projects.forEach((proj, i) => {
      if (!proj.name) return;
      any = true;
      const techs = proj.technologies
        ? proj.technologies.split(',').map(t => `<span class="pc-tech">${esc(t.trim())}</span>`).join('')
        : '';
      const card = document.createElement('div');
      card.className = 'project-card';
      card.setAttribute('data-anim', 'scale');
      card.style.setProperty('--ad', `${i * 0.07}s`);
      card.innerHTML = `
        <div class="pc-name">${esc(proj.name)}</div>
        ${proj.description ? `<div class="pc-desc">${esc(proj.description)}</div>` : ''}
        ${techs ? `<div class="pc-techs">${techs}</div>` : ''}
        ${proj.link ? `<a class="pc-link" href="${esc(proj.link)}" target="_blank" rel="noopener noreferrer">
          Ver projeto ${externalLinkIcon()}
        </a>` : ''}`;
      cont.appendChild(card);
    });
    if (any) show('v-proj-section');
  }

  // skills
  if (data.skills?.length) {
    const cont = document.getElementById('v-skills');
    cont.innerHTML = '';
    data.skills.forEach((s, i) => {
      const pill = document.createElement('span');
      pill.className = 'skill-pill';
      pill.setAttribute('data-anim', 'pop');
      pill.style.setProperty('--ad', `${i * 0.04}s`);
      pill.textContent = s;
      cont.appendChild(pill);
    });
    show('v-skills-section');
  }

  // contact
  const hasContact = data.email || data.linkedin || data.github || data.website;
  if (hasContact) {
    const cont = document.getElementById('v-contact');
    cont.innerHTML = '';
    if (data.email)    cont.appendChild(makeContactCard('mailto:' + data.email, 'E-mail',  data.email,   emailIcon()));
    if (data.linkedin) cont.appendChild(makeContactCard(data.linkedin,          'LinkedIn','Ver perfil',  linkedinIcon()));
    if (data.github)   cont.appendChild(makeContactCard(data.github,            'GitHub',  'Ver perfil',  githubIcon()));
    if (data.website)  cont.appendChild(makeContactCard(data.website,           'Website', data.website,  webIcon()));
    show('v-contact-section');
  }
}

function renderTimeline(contId, sectionId, items, renderFn) {
  if (!items.length) return;
  const cont = document.getElementById(contId);
  cont.innerHTML = '';
  let any = false;
  items.forEach((item, i) => {
    const html = renderFn(item);
    if (!html) return;
    any = true;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html.trim();
    const el = wrapper.firstElementChild;
    el.style.setProperty('--ad', `${i * 0.08}s`);
    cont.appendChild(el);
  });
  if (any) show(sectionId);
}

// ===== HELPERS =====
const show    = id => document.getElementById(id)?.classList.remove('hidden');
const hide    = id => document.getElementById(id)?.classList.add('hidden');
const val     = id => document.getElementById(id)?.value.trim() ?? '';
const setVal  = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
const esc     = str => String(str || '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function makeSocialLink(href, label, icon) {
  const a = document.createElement('a');
  a.className = 'social-link';
  a.href = href;
  a.target = href.startsWith('mailto') ? '_self' : '_blank';
  a.rel = 'noopener noreferrer';
  a.innerHTML = `${icon}<span>${esc(label)}</span>`;
  return a;
}
function makeContactCard(href, label, value, icon) {
  const a = document.createElement('a');
  a.className = 'contact-card';
  a.setAttribute('data-anim', '');
  a.href = href;
  a.target = href.startsWith('mailto') ? '_self' : '_blank';
  a.rel = 'noopener noreferrer';
  a.innerHTML = `${icon}<div><div class="cc-label">${esc(label)}</div><div class="cc-value">${esc(value)}</div></div>`;
  return a;
}

// ===== TOAST =====
function createToast() {
  if (document.getElementById('toast')) return;
  const el = document.createElement('div');
  el.id = 'toast';
  document.body.appendChild(el);
}
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = `show ${type}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = ''; }, 3200);
}

// ===== ICONS =====
function emailIcon()        { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>`; }
function linkedinIcon()     { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zm-11 6H6v10h2V9zm-1-3a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm9 3h-2c-1.1 0-2 .9-2 2v2h-2v2h2v4h2v-4h2l.5-2H14v-2a.5.5 0 0 1 .5-.5H16V9z"/></svg>`; }
function githubIcon()       { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"/></svg>`; }
function webIcon()          { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2zm-1 17.93V18a1 1 0 0 0-1-1H8a2 2 0 0 1-2-2v-1l-2.8-2.8A8.005 8.005 0 0 1 11 4.07V5a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2 2 2 0 0 0 2 2h.17A8.009 8.009 0 0 1 13 19.93z"/></svg>`; }
function externalLinkIcon() { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7zm-1 14H5V5h6V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6h-2v6h-2z"/></svg>`; }
