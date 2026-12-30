/* ==========================================================================
   윤인하 — 단편소설 블로그 스크립트
   ========================================================================== */

(function () {
  'use strict';

  const STORIES = Array.isArray(window.YOON_INHA_STORIES)
    ? window.YOON_INHA_STORIES
    : [];

  let activeEra = 'all'; // 'all' | '2000s' | '2010s'

  const appEl = document.getElementById('app');
  const progressEl = document.getElementById('reading-progress');
  const themeBtn = document.getElementById('theme-toggle');

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInline(text) {
    let s = escapeHtml(text);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*(?!\s)([^*]+?)(?<!\s)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  }

  function renderMarkdown(md) {
    const normalized = String(md || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return '';

    const blocks = normalized.split(/\n{2,}/);
    const out = [];

    for (const raw of blocks) {
      const block = raw.trim();
      if (!block) continue;

      if (/^(\*\s*\*\s*\*|-{3,}|_{3,})$/.test(block)) {
        out.push('<hr />');
        continue;
      }

      const h = block.match(/^(#{1,3})\s+(.+)$/);
      if (h) {
        const lvl = Math.min(h[1].length + 1, 3);
        out.push(`<h${lvl}>${formatInline(h[2].trim())}</h${lvl}>`);
        continue;
      }

      if (block.split('\n').every((line) => line.trim().startsWith('>'))) {
        const inner = block
          .split('\n')
          .map((line) => line.trim().replace(/^>\s?/, ''))
          .map((line) => `<p>${formatInline(line)}</p>`)
          .join('');
        out.push(`<blockquote>${inner}</blockquote>`);
        continue;
      }

      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const html = lines.map(formatInline).join('<br />');
      const ch = lines[0] ? lines[0][0] : '';
      const isDialogue = ['"', '“', '‘', "'", '「', '『', '—', '―'].includes(ch);
      out.push(`<p${isDialogue ? ' class="dialogue"' : ''}>${html}</p>`);
    }

    return out.join('\n');
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeBtn.textContent = theme === 'night' ? '밝게' : '어둡게';
  }

  function applyFontSize(size) {
    document.documentElement.setAttribute('data-font-size', size);
  }

  function initPreferences() {
    applyTheme(localStorage.getItem('yooninha_theme') || 'paper');
    applyFontSize(localStorage.getItem('yooninha_fontsize') || 'medium');

    themeBtn.addEventListener('click', () => {
      const next =
        document.documentElement.getAttribute('data-theme') === 'night'
          ? 'paper'
          : 'night';
      applyTheme(next);
      localStorage.setItem('yooninha_theme', next);
    });
  }

  function updateProgress() {
    if (!progressEl.classList.contains('active')) return;
    const top = window.scrollY || document.documentElement.scrollTop;
    const max =
      document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (top / max) * 100)) : 0;
    progressEl.style.width = `${pct}%`;
  }

  window.addEventListener('scroll', updateProgress, { passive: true });

  function setNav(key) {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-nav') === key);
    });
  }

  function filterStories() {
    if (activeEra === 'all') return STORIES;
    return STORIES.filter((s) => {
      const y = Number(s.year);
      if (activeEra === '2000s') return y >= 2000 && y <= 2009;
      if (activeEra === '2010s') return y >= 2010 && y <= 2019;
      return true;
    });
  }

  function renderListView() {
    document.title = '윤인하';
    setNav('list');
    progressEl.classList.remove('active');
    progressEl.style.width = '0';

    const items = filterStories();
    const tabs = [
      { key: 'all', label: '전체' },
      { key: '2000s', label: '2000년대' },
      { key: '2010s', label: '2010년대' },
    ];

    const listMarkup =
      items.length === 0
        ? `<p class="empty-msg">아직 올라온 글이 없습니다.</p>`
        : `<ul class="toc-list">
            ${items
              .map(
                (s) => `
              <li class="toc-item">
                <a class="toc-link" href="#/story/${encodeURIComponent(s.id)}">
                  <span class="toc-year">${escapeHtml(s.year || '')}</span>
                  <div class="toc-main">
                    <div class="toc-title-row">
                      <h2 class="toc-title">${escapeHtml(s.title)}</h2>
                      <span class="toc-place">${escapeHtml(s.location || '')}</span>
                    </div>
                    ${
                      s.excerpt
                        ? `<p class="toc-excerpt">${escapeHtml(s.excerpt)}</p>`
                        : ''
                    }
                  </div>
                </a>
              </li>`
              )
              .join('')}
          </ul>`;

    appEl.innerHTML = `
      <div class="era-tabs" role="tablist">
        ${tabs
          .map(
            (t) =>
              `<button type="button" class="era-tab${
                activeEra === t.key ? ' active' : ''
              }" data-era="${t.key}">${t.label}</button>`
          )
          .join('')}
      </div>
      ${listMarkup}
    `;

    appEl.querySelectorAll('[data-era]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeEra = btn.getAttribute('data-era');
        renderListView();
      });
    });
  }

  function renderStoryView(id) {
    const idx = STORIES.findIndex((s) => s.id === id);
    if (idx === -1) {
      appEl.innerHTML = `<p class="empty-msg">글을 찾을 수 없습니다. <a href="#/">목록으로</a></p>`;
      return;
    }

    const story = STORIES[idx];
    const prev = idx > 0 ? STORIES[idx - 1] : null;
    const next = idx < STORIES.length - 1 ? STORIES[idx + 1] : null;
    const curSize = document.documentElement.getAttribute('data-font-size') || 'medium';

    document.title = `${story.title} — 윤인하`;
    setNav('list');
    progressEl.classList.add('active');
    window.scrollTo(0, 0);

    const metaParts = [story.era_detail || story.year, story.location].filter(Boolean);

    appEl.innerHTML = `
      <article>
        <div class="reader-nav">
          <a href="#/">← 목록</a>
          <div class="size-controls" aria-label="글자 크기">
            <button type="button" class="size-btn${curSize === 'small' ? ' active' : ''}" data-size="small">작게</button>
            <button type="button" class="size-btn${curSize === 'medium' ? ' active' : ''}" data-size="medium">보통</button>
            <button type="button" class="size-btn${curSize === 'large' ? ' active' : ''}" data-size="large">크게</button>
          </div>
        </div>

        <header class="story-head">
          <h1 class="story-title">${escapeHtml(story.title)}</h1>
          <div class="story-meta">${escapeHtml(metaParts.join(' · '))}</div>
        </header>

        <div class="story-body">
          ${renderMarkdown(story.body)}
        </div>

        ${
          story.author_note
            ? `
          <aside class="story-afterword">
            <span class="story-afterword-label">메모</span>
            ${escapeHtml(story.author_note)}
          </aside>`
            : ''
        }

        <nav class="story-pager" aria-label="다른 글">
          ${
            prev
              ? `<a href="#/story/${encodeURIComponent(prev.id)}">← ${escapeHtml(prev.title)}</a>`
              : ''
          }
          ${
            next
              ? `<a class="pager-next" href="#/story/${encodeURIComponent(next.id)}">${escapeHtml(next.title)} →</a>`
              : ''
          }
        </nav>
      </article>
    `;

    appEl.querySelectorAll('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const size = btn.getAttribute('data-size');
        applyFontSize(size);
        localStorage.setItem('yooninha_fontsize', size);
        appEl.querySelectorAll('[data-size]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-size') === size);
        });
      });
    });

    updateProgress();
  }

  function renderAboutView() {
    document.title = '소개 — 윤인하';
    setNav('about');
    progressEl.classList.remove('active');
    progressEl.style.width = '0';
    window.scrollTo(0, 0);

    appEl.innerHTML = `
      <article class="about-wrap">
        <h1>윤인하</h1>
        <p>
          짧은 소설을 씁니다.
        </p>
        <p>
          지금 쓰고 있는 글들을 여기에 하나씩 올려둡니다.
        </p>
      </article>
    `;
  }

  function route() {
    const hash = window.location.hash || '#/';
    if (hash === '#/about') {
      renderAboutView();
      return;
    }
    const m = hash.match(/^#\/story\/(.+)$/);
    if (m) {
      renderStoryView(decodeURIComponent(m[1]));
      return;
    }
    renderListView();
  }

  initPreferences();
  window.addEventListener('hashchange', route);
  route();
})();
