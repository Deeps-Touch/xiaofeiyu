/* 小肥鱼档案馆 — small, dependency-free interactions. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  // ---------- global search ----------
  const modal = $('#search-modal');
  const searchInput = $('#search-input');
  const searchResults = $('#search-results');
  let searchData = null;
  let searchLoading = false;

  async function ensureSearch() {
    if (searchData || searchLoading) return;
    searchLoading = true;
    try {
      const r = await fetch('data/search.json');
      searchData = await r.json();
    } catch (e) {
      searchData = [];
    } finally {
      searchLoading = false;
    }
  }

  function renderSearch(q) {
    if (!searchResults) return;
    const query = (q || '').trim().toLowerCase();
    if (!query) {
      searchResults.innerHTML = '<div class="empty">输入日期、名字、QQ 号、群名，或者某个梗</div>';
      return;
    }
    const items = (searchData || []).filter((item) => {
      const hay = [item.t, item.x, item.k, item.d, item.n].join(' ').toLowerCase();
      return hay.includes(query);
    }).slice(0, 60);
    if (!items.length) {
      searchResults.innerHTML = '<div class="empty">本鱼没翻到…换个词试试</div>';
      return;
    }
    searchResults.innerHTML = items.map((item) => (
      '<a class="search-result" href="' + esc(item.u) + '">' +
      '<div class="stitle">' + esc(item.t) + '</div>' +
      '<div class="smeta">' + esc(item.k || '') + (item.d ? ' · ' + esc(item.d) : '') + '</div>' +
      (item.x ? '<div class="sexcerpt">' + esc(item.x) + '</div>' : '') +
      '</a>'
    )).join('');
  }

  async function openSearch() {
    if (!modal) return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    await ensureSearch();
    renderSearch(searchInput ? searchInput.value : '');
    if (searchInput) setTimeout(() => searchInput.focus(), 20);
  }

  function closeSearch() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  const openSearchBtn = $('#search-open');
  if (openSearchBtn) openSearchBtn.addEventListener('click', openSearch);
  const peopleQqBtn = $('#people-qq-search');
  if (peopleQqBtn) peopleQqBtn.addEventListener('click', openSearch);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeSearch();
    });
    const close = $('#search-close');
    if (close) close.addEventListener('click', closeSearch);
  }
  if (searchInput) {
    searchInput.addEventListener('input', () => renderSearch(searchInput.value));
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSearch();
    });
  }
  if (searchResults) {
    searchResults.addEventListener('click', (e) => {
      if (e.target.closest('a')) closeSearch();
    });
  }
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (e.key === 'Escape') {
      closeSearch();
      closeLightbox();
    }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !(e.target && e.target.isContentEditable)) {
      if (modal && modal.classList.contains('open')) return;
      e.preventDefault();
      openSearch();
    }
  });

  // ---------- tabs ----------
  $$('.tab-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = btn.closest('.tab-group') || document;
      $$('.tab-btn[data-tab]', group).forEach((b) => b.classList.toggle('active', b === btn));
      $$('.tab-panel[data-panel]', group).forEach((p) => p.classList.toggle('active', p.getAttribute('data-panel') === btn.getAttribute('data-tab')));
    });
  });

  // ---------- people search ----------
  const peopleSearch = $('#people-search');
  if (peopleSearch) {
    peopleSearch.addEventListener('input', () => {
      const q = peopleSearch.value.trim().toLowerCase();
      $$('.rank-grid').forEach((grid) => {
        $$('.person-card', grid).forEach((card) => {
          const hay = (card.getAttribute('data-name') || '').toLowerCase();
          card.style.display = !q || hay.toLowerCase().includes(q) ? '' : 'none';
        });
      });
    });
  }

  // ---------- report group filter ----------
  $$('.filter-btn[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = btn.closest('.filter-row') || document;
      $$('.filter-btn[data-filter]', group).forEach((b) => b.classList.toggle('active', b === btn));
      const wanted = btn.getAttribute('data-filter');
      $$('.report-row').forEach((row) => {
        const groups = (row.getAttribute('data-groups') || '').split(',').filter(Boolean);
        row.style.display = wanted === 'all' || groups.includes(wanted) ? '' : 'none';
      });
    });
  });
  const wantedFromUrl = new URLSearchParams(location.search).get('group');
  if (wantedFromUrl) {
    const wantedBtn = document.querySelector('.filter-btn[data-filter="' + CSS.escape(wantedFromUrl) + '"]');
    if (wantedBtn) wantedBtn.click();
  }

  // ---------- calendar ----------
  const calRoot = $('#calendar');
  if (calRoot) {
    let calData = null;
    let calYear = 2026;
    let calMonth = 12;
    const weekday = ['一', '二', '三', '四', '五', '六', '日'];
    const pad = (n) => String(n).padStart(2, '0');
    const localToday = () => {
      const d = new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    };

    function renderCalendar() {
      const monthTitle = calYear + ' 年 ' + calMonth + ' 月';
      const titleEl = $('#cal-title');
      if (titleEl) titleEl.textContent = monthTitle;
      const first = new Date(Date.UTC(calYear, calMonth - 1, 1));
      const start = (first.getUTCDay() + 6) % 7; // Monday = 0
      const daysInMonth = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();
      const today = localToday();
      let html = weekday.map((w) => '<div class="cal-weekday">' + w + '</div>').join('');
      for (let i = 0; i < start; i++) html += '<div class="cal-day empty"></div>';
      let diaryCount = 0;
      let reportTotal = 0;
      for (let day = 1; day <= daysInMonth; day++) {
        const ds = calYear + '-' + pad(calMonth) + '-' + pad(day);
        const rec = calData.days && calData.days[ds];
        const cls = 'cal-day' + (rec ? ' has' : '') + (ds === today ? ' today' : '');
        let inner = '<div class="num">' + day + '</div>';
        if (rec) {
          if (rec.diary) diaryCount++;
          reportTotal += rec.reports || 0;
          inner += '<div class="dots">';
          if (rec.diary) inner += '<span class="dot" title="有日记"></span>';
          if (rec.reports) inner += '<span class="dot" style="background:#f6c453" title="有日报"></span>';
          inner += '</div><div class="count">' + (rec.reports ? rec.reports + ' 份日报' : '') + (rec.diary && !rec.reports ? '日记' : '') + '</div>';
        }
        if (rec) {
          html += '<div class="' + cls + '"><a href="day/' + ds + '.html" aria-label="查看 ' + ds + '"></a>' + inner + '</div>';
        } else {
          html += '<div class="' + cls + '">' + inner + '</div>';
        }
      }
      calRoot.innerHTML = html;
      const summary = $('#cal-summary');
      if (summary) summary.textContent = '这个月有 ' + diaryCount + ' 天日记、' + reportTotal + ' 份群日报';
    }

    async function loadCalendar() {
      try {
        const r = await fetch('data/calendar.json');
        calData = await r.json();
      } catch (e) {
        calRoot.innerHTML = '<div class="noscript">日历数据没加载出来，请刷新试试。</div>';
        return;
      }
      const latest = calData.latest || localToday();
      calYear = parseInt(latest.slice(0, 4), 10);
      calMonth = parseInt(latest.slice(5, 7), 10);
      renderCalendar();
    }

    const prev = $('#cal-prev');
    const next = $('#cal-next');
    const latestBtn = $('#cal-latest');
    if (prev) prev.addEventListener('click', () => {
      calMonth--;
      if (calMonth < 1) { calMonth = 12; calYear--; }
      renderCalendar();
    });
    if (next) next.addEventListener('click', () => {
      calMonth++;
      if (calMonth > 12) { calMonth = 1; calYear++; }
      renderCalendar();
    });
    if (latestBtn) latestBtn.addEventListener('click', () => {
      if (!calData) return;
      const latest = calData.latest || localToday();
      calYear = parseInt(latest.slice(0, 4), 10);
      calMonth = parseInt(latest.slice(5, 7), 10);
      renderCalendar();
    });
    loadCalendar();
  }

  // ---------- stickers ----------
  const stickerGrid = $('#sticker-grid');
  let stickerData = null;
  let stickerFilter = '全部';
  let stickerQuery = '';
  let stickerShown = [];

  function closeLightbox() {
    const lb = $('#lightbox');
    if (!lb) return;
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
  }
  function openLightbox(item) {
    const lb = $('#lightbox');
    if (!lb) return;
    const img = $('#lb-img');
    const meta = $('#lb-meta');
    if (img) img.src = item.full || item.thumb;
    if (meta) meta.textContent = (item.tags || []).join(' · ') || '小肥鱼的表情包';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
  }

  function renderStickerTags() {
    const box = $('#sticker-tags');
    if (!box) return;
    const counts = {};
    (stickerData.stickers || []).forEach((s) => (s.tags || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 24);
    let html = '<button class="tag-btn' + (stickerFilter === '全部' ? ' active' : '') + '" data-sticker-tag="全部">全部</button>';
    for (const [tag, n] of tags) {
      html += '<button class="tag-btn' + (stickerFilter === tag ? ' active' : '') + '" data-sticker-tag="' + esc(tag) + '">' + esc(tag) + ' ' + n + '</button>';
    }
    box.innerHTML = html;
    $$('[data-sticker-tag]', box).forEach((btn) => {
      btn.addEventListener('click', () => {
        stickerFilter = btn.getAttribute('data-sticker-tag') || '全部';
        renderStickerTags();
        renderStickers();
      });
    });
  }

  function renderStickers() {
    if (!stickerGrid) return;
    const q = stickerQuery.trim().toLowerCase();
    const items = (stickerData.stickers || []).filter((s) => {
      if (stickerFilter !== '全部' && !(s.tags || []).includes(stickerFilter)) return false;
      if (!q) return true;
      const hay = [s.tags || [], s.desc || '', s.id || '', s.source || ''].join(' ').toLowerCase();
      return hay.includes(q);
    });
    stickerShown = items;
    const countEl = $('#sticker-count');
    if (countEl) countEl.textContent = '显示 ' + items.length + ' / ' + (stickerData.stickers || []).length + ' 张';
    if (!items.length) {
      stickerGrid.innerHTML = '<div class="sticker-empty">没有符合条件的小表情…</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sticker-card';
      btn.title = (item.tags || []).join(' · ');
      const tags = (item.tags || []).slice(0, 3).map((t) => '<span class="tag">' + esc(t) + '</span>').join('');
      btn.innerHTML =
        '<div class="imgbox"><img loading="lazy" decoding="async" src="' + esc(item.thumb) + '" alt="' + esc((item.tags || []).join(' ') || '表情包') + '"></div>' +
        (item.anim ? '<span class="gif-badge">GIF</span>' : '') +
        '<div class="meta">' + tags + '</div>';
      btn.addEventListener('click', () => openLightbox(item));
      frag.appendChild(btn);
    }
    stickerGrid.replaceChildren(frag);
  }

  const stickerSearch = $('#sticker-search');
  if (stickerSearch) stickerSearch.addEventListener('input', () => {
    stickerQuery = stickerSearch.value || '';
    renderStickers();
  });
  const stickerRandom = $('#sticker-random');
  if (stickerRandom) stickerRandom.addEventListener('click', () => {
    if (!stickerShown.length) return;
    openLightbox(stickerShown[Math.floor(Math.random() * stickerShown.length)]);
  });
  const lightbox = $('#lightbox');
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    const cb = $('#lb-close');
    if (cb) cb.addEventListener('click', closeLightbox);
  }
  async function loadStickers() {
    if (!stickerGrid) return;
    try {
      const r = await fetch('data/stickers.json');
      stickerData = await r.json();
    } catch (e) {
      stickerGrid.innerHTML = '<div class="sticker-empty">表情包数据没加载出来，请刷新试试。</div>';
      return;
    }
    renderStickerTags();
    renderStickers();
  }
  loadStickers();

  // Make "closeLightbox" available to the Escape handler above via hoisting.
  // (function declarations are hoisted, so this is fine)
})();
