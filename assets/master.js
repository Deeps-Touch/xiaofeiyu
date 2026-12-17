/* 小肥鱼主人模式：QQ 索引只在浏览器本地解密。 */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const lock = $('#master-lock');
  const content = $('#master-content');
  const form = $('#master-form');
  const pass = $('#master-pass');
  const status = $('#master-status');
  const search = $('#master-search');
  const results = $('#master-results');
  const listInfo = $('#master-list-info');
  const diaryBox = $('#master-diaries');
  let people = null;
  let diaries = null;

  const b64 = (s) => {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  function setStatus(text, kind) {
    if (!status) return;
    status.textContent = text || '';
    status.className = 'master-status' + (kind ? ' ' + kind : '');
  }

  async function decrypt(passphrase, payload) {
    const enc = new TextEncoder();
    const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({
      name: 'PBKDF2',
      salt: b64(payload.salt),
      iterations: payload.iterations,
      hash: 'SHA-256'
    }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(payload.iv) }, key, b64(payload.ciphertext));
    return JSON.parse(new TextDecoder().decode(plain));
  }


  function renderDiaries() {
    if (!diaryBox) return;
    diaryBox.textContent = '';
    if (!diaries || !diaries.length) {
      diaryBox.innerHTML = '<div class="empty">这次加密包里没有完整日记</div>';
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'master-diary-list';
    for (const d of diaries) {
      const details = document.createElement('details');
      details.className = 'master-diary';
      const summary = document.createElement('summary');
      summary.textContent = (d.date || '') + ' · ' + (d.title || '今天的小肥鱼');
      const pre = document.createElement('pre');
      pre.textContent = d.body || '';
      details.appendChild(summary);
      details.appendChild(pre);
      wrap.appendChild(details);
    }
    diaryBox.appendChild(wrap);
    const stat = document.createElement('p');
    stat.className = 'muted small';
    stat.textContent = '共 ' + diaries.length + ' 篇完整日记；含主人私聊摘录与后台记录，只在本页解密后显示。';
    diaryBox.insertBefore(stat, wrap);
  }

  function publicLink(p) {
    return p.public_url ? '<a class="master-person" href="' + esc(p.public_url) + '">' : '<div class="master-person">';
  }
  function publicLinkEnd(p) {
    return p.public_url ? '</a>' : '</div>';
  }

  function render() {
    if (!results || !people) return;
    const q = (search && search.value || '').trim().toLowerCase();
    const filtered = people.filter((p) => {
      if (!q) return true;
      const hay = [p.qq, p.name, p.raw_name, (p.groups || []).map((g) => g.name + ' ' + g.short).join(' ')].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const list = filtered.slice(0, q ? 80 : 40);
    if (listInfo) {
      listInfo.textContent = q
        ? '找到 ' + filtered.length + ' 条' + (filtered.length > 80 ? '（只显示前 80 条）' : '')
        : '好感度靠前的 40 人；输入 QQ 或昵称可查全部';
    }
    if (!list.length) {
      results.innerHTML = '<div class="empty">没找到这个人…换个号码或名字试试</div>';
      return;
    }
    results.innerHTML = list.map((p) => {
      const groups = (p.groups || []).map((g) => esc(g.short || g.name) + ' ' + esc(g.score)).join(' · ');
      const meta = (p.global_rank ? '全局 #' + esc(p.global_rank) + ' · 总好感 ' + esc(p.global_total) + ' · ' : '') + groups;
      return publicLink(p) +
        '<div class="mp-top"><span class="mp-name">' + esc(p.name) + '</span><span class="mp-qq">QQ ' + esc(p.qq) + '</span></div>' +
        '<div class="mp-meta">' + meta + '</div>' +
        publicLinkEnd(p);
    }).join('');
  }

  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pass || !pass.value) {
      setStatus('先输入密码', 'err');
      return;
    }
    if (!window.crypto || !crypto.subtle) {
      setStatus('当前页面不是 HTTPS，浏览器不允许本地解密。请从 GitHub Pages 的 https 地址打开。', 'err');
      return;
    }
    setStatus('正在解锁…');
    try {
      const raw = await (await fetch('data/master.enc.json')).json();
      const data = await decrypt(pass.value, raw);
      people = data.people || [];
      diaries = data.diaries || [];
      pass.value = '';
      if (lock) lock.style.display = 'none';
      if (content) content.style.display = '';
      if (listInfo) listInfo.textContent = '已解锁 ' + people.length + ' 人 · ' + diaries.length + ' 篇完整日记';
      render();
      renderDiaries();
    } catch (err) {
      setStatus('密码不对，或者数据坏了，再试一次', 'err');
    }
  });
  if (search) search.addEventListener('input', render);
  const lockBtn = $('#master-lock-btn');
  if (lockBtn) lockBtn.addEventListener('click', () => {
    people = null;
    diaries = null;
    if (results) results.innerHTML = '';
    if (diaryBox) diaryBox.textContent = '';
    if (content) content.style.display = 'none';
    if (lock) lock.style.display = '';
    if (pass) pass.value = '';
    setStatus('');
    if (pass) pass.focus();
  });
})();
