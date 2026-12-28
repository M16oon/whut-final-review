/* ============================================================
   期末复习馆 · 交互逻辑
   ============================================================ */
(function () {
  'use strict';

  const data = window.REVIEW_DATA;
  const bank = window.MARX_BANK;
  const courses = data.courses || [];
  const flashcards = data.flashcards || [];
  const courseMap = new Map(courses.map(c => [c.id, c]));
  const flashcardMap = new Map(flashcards.map(c => [c.id, c]));

  /* ---------- 题库整理 ---------- */
  const questions = [
    ...bank.choice.map(q => ({ ...q, id: 'c' + q.no, type: 'choice' })),
    ...bank.tf.map(q => ({ ...q, id: 't' + q.no, type: 'tf' }))
  ];
  const questionMap = new Map(questions.map(q => [q.id, q]));

  /* ---------- 进度状态 ---------- */
  const STORAGE_KEY = 'final-review-hub-v1';
  const defaultState = { mastery: {}, bookmarks: [], quiz: {}, cardsMode: 'framework', nickname: '' };
  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      return {
        mastery: parsed.mastery && typeof parsed.mastery === 'object' ? parsed.mastery : {},
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        quiz: parsed.quiz && typeof parsed.quiz === 'object' ? parsed.quiz : {},
        cardsMode: parsed.cardsMode === 'full' ? 'full' : 'framework',
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : ''
      };
    } catch (e) {
      return { ...defaultState };
    }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* 本地存储不可用时静默降级 */ }
  }

  /* ---------- 小工具 ---------- */
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const displayName = () => (state.nickname || '同学').slice(0, 12);
  function paintProfile() {
    const name = displayName();
    document.querySelectorAll('[data-profile-name]').forEach(el => { el.textContent = name; });
    document.querySelectorAll('[data-profile-avatar]').forEach(el => { el.textContent = Array.from(name)[0] || '同'; });
  }
  const nl2br = value => esc(value).replace(/\n/g, '<br>');
  const keyOf = (courseId, topicId) => courseId + ':' + topicId;
  const isMastered = (courseId, topicId) => !!state.mastery[keyOf(courseId, topicId)];

  function subjectTitle(courseId) {
    const c = courseMap.get(courseId);
    return c ? c.short || c.name : '';
  }
  function slugFromHref(href) {
    return String(href || '').split('/').pop().replace(/\.html?$/i, '');
  }
  function fromHash(from) {
    if (from && courseMap.has(from)) return '#/course/' + from;
    if (from === 'saved') return '#/saved';
    return '#/';
  }

  function showToast(text) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = text;
    root.appendChild(node);
    setTimeout(() => node.remove(), 2200);
  }

  /* ---------- 课程进度 ---------- */
  function topicDone(course) {
    return course.topics.filter(t => isMastered(course.id, t.id)).length;
  }
  function attemptedCount() {
    return Object.keys(state.quiz).length;
  }
  function correctCount() {
    return Object.values(state.quiz).filter(v => v && v.correct).length;
  }
  function courseProgress(course) {
    const te = course.topics.length;
    const td = topicDone(course);
    let total = te, done = td;
    if (course.progressExtra === 'quiz') {
      total += questions.length;
      done += attemptedCount();
    }
    const pct = total ? Math.round(done / total * 100) : 0;
    return { done, total, pct, topicDone: td, topicTotal: te };
  }
  function overallPercent() {
    if (!courses.length) return 0;
    const sum = courses.reduce((n, c) => n + courseProgress(c).pct, 0);
    return Math.round(sum / courses.length);
  }

  /* ---------- 课程卡片插图 ---------- */
  function artFor(kind) {
    const wrap = inner => `<svg viewBox="0 0 320 200" role="img" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    const art = {
      prob: `
        <path d="M30 164H298M50 176V24"/>
        <path d="M52 162C90 162 96 60 150 60C205 60 211 162 250 162" stroke-width="1.8"/>
        <path d="M150 160V74" stroke-dasharray="4 6" opacity=".55"/>
        <circle cx="150" cy="60" r="3.6" fill="currentColor" stroke="none"/>
        <circle cx="108" cy="102" r="2.5" fill="currentColor" stroke="none"/>
        <circle cx="192" cy="102" r="2.5" fill="currentColor" stroke="none"/>
        <path d="M76 164v8M124 164v8M150 164v8M176 164v8M224 164v8" opacity=".65"/>
        <text x="143" y="190" font-size="11" fill="currentColor" stroke="none" font-family="Georgia, serif">μ</text>
        <text x="263" y="44" font-size="11" fill="currentColor" stroke="none" font-family="Georgia, serif">σ²</text>`,
      materials: `
        <path d="M24 80H298"/>
        <path d="M78 80l-15 23h30zM242 80l-15 23h30z" fill="currentColor" fill-opacity=".1"/>
        <path d="M64 120h164M104 120l-12 17M220 120l12 17" opacity=".55"/>
        <path d="M104 40v28M134 40v28M164 40v28M194 40v28M224 40v28" opacity=".8"/>
        <path d="M104 68l-4-8M104 68l4-8M134 68l-4-8M134 68l4-8M164 68l-4-8M164 68l4-8M194 68l-4-8M194 68l4-8M224 68l-4-8M224 68l4-8"/>
        <path d="M60 150C112 150 136 108 164 108C192 108 216 150 268 150" stroke-width="1.6" opacity=".75"/>
        <path d="M60 150H268" stroke-dasharray="3 6" opacity=".45"/>
        <text x="284" y="64" font-size="10" fill="currentColor" stroke="none" font-family="Georgia, serif">F</text>`,
      theory: `
        <path d="M40 168H294M72 182V22"/>
        <circle cx="162" cy="98" r="54" opacity=".5"/>
        <path d="M162 98l-37-27M162 98l32-43M162 98l33 31" opacity=".85"/>
        <path d="M125 71l10 1-4 9M194 55l-11 2 7 8M195 129l-11-2 7-9"/>
        <circle cx="162" cy="98" r="4.2" fill="currentColor" stroke="none"/>
        <path d="M91 34l67 28" opacity=".45"/>
        <circle cx="160" cy="63" r="8" opacity=".5"/>
        <path d="M90 34c4 13 11 18 22 19" opacity=".45"/>
        <circle cx="112" cy="53" r="10" opacity=".55"/>
        <text x="88" y="30" font-size="10" fill="currentColor" stroke="none" font-family="Georgia, serif">r</text>
        <text x="166" y="148" font-size="11" fill="currentColor" stroke="none" font-family="Georgia, serif">ω</text>`,
      ship: `
        <path d="M36 72H286C272 106 255 139 222 151H96C62 139 49 108 36 72Z" stroke-width="1.6"/>
        <path d="M36 72H286" />
        <path d="M130 72V46h54v26M118 46h78M143 46V33h28v13"/>
        <path d="M90 78c4 27 9 49 18 67M122 78c2 29 5 52 10 68M154 78c1 30 2 54 4 68M186 78c-1 30-2 54-4 68M218 78c-2 29-5 52-9 67" opacity=".38"/>
        <path d="M28 112H296" stroke-dasharray="8 7" opacity=".5"/>
        <path d="M108 152h108" opacity=".75"/>
        <path d="M48 171c38 10 74 10 112 0s74-10 112 0" opacity=".25"/>
        <text x="267" y="104" font-size="9" fill="currentColor" stroke="none" font-family="Georgia, serif">WL</text>`,
      numeric: `
        <path d="M28 34H292M28 64H292M28 94H292M28 124H292M28 154H292" opacity=".18"/>
        <path d="M54 24V174M96 24V174M138 24V174M180 24V174M222 24V174M264 24V174" opacity=".18"/>
        <path d="M44 62C71 164 98 153 122 92S176 27 206 98S246 151 272 78S290 55 300 62" stroke-width="1.7"/>
        <circle cx="44" cy="62" r="3" fill="currentColor" stroke="none"/>
        <circle cx="122" cy="92" r="3" fill="currentColor" stroke="none"/>
        <circle cx="176" cy="57" r="3" fill="currentColor" stroke="none"/>
        <circle cx="206" cy="98" r="3" fill="currentColor" stroke="none"/>
        <circle cx="272" cy="78" r="3" fill="currentColor" stroke="none"/>
        <path d="M206 24V98H282" stroke-dasharray="4 5" opacity=".55"/>
        <text x="282" y="23" font-size="10" fill="currentColor" stroke="none" font-family="Georgia, serif">y</text>
        <text x="301" y="178" font-size="10" fill="currentColor" stroke="none" font-family="Georgia, serif">x</text>`,
      marx: `
        <path d="M60 56C92 84 128 90 160 76C192 90 228 84 260 56" opacity=".4"/>
        <path d="M78 62C103 80 133 86 160 75C187 86 217 80 242 62" opacity=".22"/>
        <path d="M160 65l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="currentColor" fill-opacity=".12"/>
        <path d="M46 126C84 112 120 122 160 142C200 122 236 112 274 126V167C236 153 200 163 160 180C120 163 84 153 46 167Z" fill="currentColor" fill-opacity=".06" stroke-width="1.5"/>
        <path d="M160 142V180"/>
        <path d="M66 148C90 141 112 145 136 154M184 154C208 145 230 141 254 148" opacity=".55"/>
        <path d="M94 37l5 11M160 24v13M226 37l-5 11" opacity=".5"/>`,
      elec: `
        <path d="M40 64H108M142 64H280V142H40V98" opacity=".6"/>
        <path d="M108 64l7-11 10 22 10-22 10 22 10-22 10 22 10-22 7 11" stroke-width="1.6"/>
        <circle cx="40" cy="98" r="17" opacity=".7"/>
        <path d="M28 101c5-13 9-13 14 0s9 13 14 0" opacity=".85"/>
        <path d="M174 64V97M160 101h28M160 109h28M174 142V112" opacity=".72"/>
        <circle cx="174" cy="104" r="3.4" fill="currentColor" stroke="none"/>
        <path d="M218 96h44M218 104h44M218 112h44" opacity=".35"/>
        <path d="M252 88v24" stroke-width="1.6"/>
        <path d="M62 121l16 17-20 4 14 17" opacity=".35"/>
        <text x="252" y="148" font-size="10" fill="currentColor" stroke="none" font-family="Georgia, serif">V</text>`,
      complex: `
        <path d="M30 96H294M158 20V178" opacity=".28"/>
        <path d="M160 62C232 62 274 110 274 128C274 151 230 176 160 176C90 176 46 151 46 128C46 110 88 62 160 62Z" stroke-width="1.6"/>
        <path d="M144 62V176M176 62V176" opacity=".38"/>
        <circle cx="160" cy="116" r="5" fill="currentColor" stroke="none"/>
        <circle cx="160" cy="116" r="18" stroke-dasharray="3 5" opacity=".55"/>
        <path d="M236 46l9 9m0-9-9 9" opacity=".65"/>
        <path d="M62 113c12 19 26 29 42 36" opacity=".35" stroke-dasharray="4 5"/>`,
      maogai: `
        <path d="M48 162V42M48 52C92 34 120 60 160 52C200 44 228 35 262 45V124C230 114 200 122 160 132C120 142 92 120 48 136" stroke-width="1.6"/>
        <path d="M48 52C92 34 120 60 160 52" opacity=".35"/>
        <path d="M108 60l8.2 19.6 21.1.8-16.4 13.4 5.8 20.3L108 103.2 89.3 116.1l5.8-20.3L78.7 82.4l21.1-.8z" fill="currentColor" fill-opacity=".13"/>
        <path d="M176 82h53M176 97h42M176 112h34" opacity=".4"/>
        <path d="M60 168H288" opacity=".55"/>`
    };
    return wrap(art[kind] || art.prob);
  }

  /* ---------- 图标 ---------- */
  const icons = {
    home: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.6 9.8V20h12.8V9.8M9.8 20v-5.5h4.4V20"/></svg>`,
    saved: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6.5 4h11v16l-5.5-3.8L6.5 20z"/></svg>`,
    search: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10.7" cy="10.7" r="6.2"/><path d="m15.5 15.5 4.8 4.8"/></svg>`,
    check: `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m2 6.2 2.4 2.4L9.8 3"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6.5 4h11v16l-5.5-3.8L6.5 20z"/></svg>`,
    bookmarkFill: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M6.5 4h11v16l-5.5-3.8L6.5 20z"/></svg>`,
    arrow: `→`
  };

  /* ---------- 路由 ---------- */
  function parseRoute() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const qIndex = raw.indexOf('?');
    const path = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
    const qs = qIndex >= 0 ? raw.slice(qIndex + 1) : '';
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const query = {};
    new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
    let view = 'home';
    if (!parts.length) view = 'home';
    else if (parts[0] === 'course' && parts[1]) view = 'course';
    else if (parts[0] === 'saved') view = 'saved';
    else if (parts[0] === 'reader' && parts[1]) view = 'reader';
    else if (parts[0] === 'slides' && parts[1] && parts[2]) view = 'slides';
    else if (parts[0] === 'decks' && parts[1]) view = 'decks';
    else if (parts[0] === 'quiz') view = 'quiz';
    else if (parts[0] === 'cards' && parts[1]) view = 'cards';
    return { view, parts, query, path };
  }
  const overlayViews = new Set(['reader', 'slides', 'decks', 'quiz', 'cards']);
  function navigate(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }
  function closeOverlay(from) {
    navigate(fromHash(from));
  }

  /* ---------- 讲义元信息 ---------- */
  const GUIDE_TITLES = {
    'probability': '概率论与数理统计B · 期末复习讲义',
    'electrical': '电工与电子技术C · 期末复习导航',
    'complex': '复变函数与积分变换C · 期末复习导航',
    'maogai': '毛泽东思想和中国特色社会主义理论体系概论 · 期末复习导航',
    'numeric': '数值分析B · 期末复习讲义',
    'ship-answers': '船体结构与制图 · 期末真题知识点与答案',
    'ship-workbook': '船体结构与制图 · 习题与真题汇总详解',
    'marx-knowledge': '马原 · 客观题知识点清单',
    'marx-errors': '马原 · 客观题易错点速记',
    'marx-answers': '马原 · 350 题答案速查',
    'marx-info': '马原 · 考试信息与复习计划',
    'marx-subjective': '马原 · 简答论述 10 题必背'
  };
  const GUIDE_COURSES = {
    probability: 'probability', numeric: 'numeric',
    electrical: 'electrical', complex: 'complex', maogai: 'maogai',
    'ship-answers': 'ship', 'ship-workbook': 'ship',
    'marx-knowledge': 'mayuan', 'marx-errors': 'mayuan',
    'marx-answers': 'mayuan', 'marx-info': 'mayuan', 'marx-subjective': 'mayuan'
  };
  const guideMeta = {};
  Object.entries(data.guides || {}).forEach(([id, g]) => {
    const slug = slugFromHref(g.file || '');
    guideMeta[slug] = {
      id, slug, href: g.file, title: GUIDE_TITLES[slug] || slug,
      course: GUIDE_COURSES[slug] || 'home', headings: g.headings || {}
    };
  });
  function guideHref(slug, courseId, anchor) {
    return '#/reader/' + slug + '?from=' + encodeURIComponent(courseId || 'home') +
      (anchor ? '&anchor=' + encodeURIComponent(anchor) : '');
  }

  /* ---------- 资料链接 ---------- */
  function firstChapterWithSlides(course) {
    return (course.chapters || []).find(ch => ch.slides && ch.slides.length);
  }
  function slideSrc(item) {
    return typeof item === 'string' ? item : (item && item.src) || '';
  }
  function materialHref(course, material) {
    if (!material) return { href: '#/', target: '' };
    if (material.open === 'reader') {
      const slug = slugFromHref(material.href);
      return { href: guideHref(slug, course.id), target: '' };
    }
    if (material.open === 'slides-home') {
      const ch = firstChapterWithSlides(course);
      return ch ? { href: '#/slides/' + course.id + '/' + ch.id + '?from=' + course.id, target: '' }
        : { href: '#/decks/' + course.id + '?from=' + course.id, target: '' };
    }
    if (material.open === 'deck-list') {
      return { href: '#/decks/' + course.id + '?from=' + course.id, target: '' };
    }
    return { href: material.href || '#/', target: '_blank' };
  }
  function materialOpenLabel(material) {
    if (material.open === 'reader') return '打开阅读';
    if (material.open === 'slides-home') return '浏览关键页';
    if (material.open === 'deck-list') return '查看章节';
    return '打开文件';
  }
  function topicHref(course, topic) {
    if (topic.action) {
      if (topic.action.type === 'flashcard') return { href: '#/cards/' + topic.action.id + '?from=' + course.id, target: '' };
      if (topic.action.type === 'slides') return { href: '#/slides/' + course.id + '/' + topic.action.id + '?from=' + course.id, target: '' };
      if (topic.action.type === 'pdf') return { href: topic.action.href, target: '_blank' };
    }
    if (topic.href) {
      const slug = slugFromHref(topic.href);
      return { href: guideHref(slug, course.id, topic.anchor), target: '' };
    }
    return { href: '#/course/' + course.id, target: '' };
  }

  /* ---------- 侧栏 ---------- */
  function renderSidebar(route) {
    const sideNav = document.getElementById('side-nav');
    if (!sideNav) return;
    const activeCourse = route.view === 'course' ? route.parts[1] : '';
    const linkCls = on => 'nav-item' + (on ? ' active' : '');
    sideNav.innerHTML = `
      <a class="${linkCls(route.view === 'home')}" href="#/">
        ${icons.home}<span>总览</span>
      </a>
      <a class="${linkCls(route.view === 'saved')}" href="#/saved">
        ${icons.saved}<span>我的收藏</span>${state.bookmarks.length ? `<span class="nav-count">${state.bookmarks.length}</span>` : ''}
      </a>
      <a class="nav-item" href="#/search" data-action="open-search">
        ${icons.search}<span>搜索全站</span>
      </a>
      <div class="nav-label">我的课程</div>
      ${courses.map(c => `
        <a class="${linkCls(activeCourse === c.id)} course-nav-item" href="#/course/${c.id}" style="--accent:${esc(c.accent)}">
          <span class="dot"></span><span>${esc(c.short || c.name)}</span><span class="nav-no">${esc(c.no)}</span>
        </a>`).join('')}
      <div class="nav-label">学期</div>
      <div style="padding:0 12px;color:var(--faint);font-size:10.5px;line-height:1.7">
        ${esc(data.site.semester)}<br>更新于 ${esc(data.site.updated)}
      </div>
    `;
    const p = overallPercent();
    const root = document.getElementById('side-progress');
    if (root) root.innerHTML = `
      <div class="side-progress-top">
        <div class="ring" style="--p:${p}"><span>${p}%</span></div>
        <div class="side-progress-copy">
          <strong>学期复习进度</strong>
          <small>${courses.length} 门课 · 按自己的节奏来</small>
        </div>
      </div>`;
    const date = document.getElementById('topbar-date');
    if (date) {
      const now = new Date();
      const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
      date.textContent = `${now.getMonth() + 1}月${now.getDate()}日 · ${week}`;
    }
  }
  function refreshSidebar() {
    renderSidebar(parseRoute());
  }
  function closeMobileSidebar() {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-backdrop')?.classList.remove('show');
  }

  /* ---------- 首页 ---------- */
  function examDaysLeft() {
    const exam = new Date('2027-01-09T14:30:00+08:00').getTime();
    return Math.ceil((exam - Date.now()) / 86400000);
  }
  function examCardHTML() {
    const days = examDaysLeft();
    const ended = days < 0;
    return `
      <aside class="exam-card">
        <div class="exam-top">
          <span class="exam-kicker">EXAM COUNTDOWN</span>
          <span class="exam-seal">马</span>
        </div>
        <h2>马克思主义基本原理</h2>
        <p class="exam-sub">2027.01.09（周六）14:30—16:30 · 闭卷</p>
        <div class="exam-days">
          ${ended ? '<strong>—</strong><span>考试已结束</span>' : `<strong>${days}</strong><span>天后，考场上见</span>`}
        </div>
        <div class="exam-meta">
          <span>单选 178 + 判断 172</span><span>简答论述 10 个专题</span>
        </div>
        <a class="exam-link" href="#/course/mayuan">打开马原复习计划 <span>→</span></a>
      </aside>`;
  }
  function courseCardHTML(course) {
    const p = courseProgress(course);
    return `
      <a class="course-card" href="#/course/${course.id}" style="--accent:${esc(course.accent)};--accent-soft:${esc(course.accentSoft)};--accent-ink:${esc(course.accentInk)}">
        <div class="course-card-top">
          <span class="course-no">${esc(course.no)}</span>
          <span class="course-en">${esc(course.en)}</span>
        </div>
        <span class="course-glyph">${esc(course.glyph)}</span>
        <div class="course-art">${artFor(course.art)}</div>
        <h3>${esc(course.name)}</h3>
        <p class="course-tag">${esc(course.tagline)}</p>
        <div class="course-progress">
          <div class="course-progress-line"><span style="width:${p.pct}%"></span></div>
          <div class="course-card-foot">
            <span>${p.done} / ${p.total} · 已复习</span>
            <span class="arrow">↗</span>
          </div>
        </div>
      </a>`;
  }
  function findNextTopic() {
    for (const course of courses) {
      const next = course.topics.find(t => !isMastered(course.id, t.id));
      if (next) return { course, topic: next };
    }
    return null;
  }
  function quickCardsHTML() {
    const attempted = attemptedCount();
    const accuracy = attempted ? Math.round(correctCount() / attempted * 100) : 0;
    const next = findNextTopic();
    const nextCourse = next ? next.course : courses[0];
    const nextTopic = next ? next.topic : (courses[0]?.topics[0] || { title: '选一门课开始', id: '', label: '' });
    const nextHref = next ? topicHref(nextCourse, nextTopic).href : '#/course/' + nextCourse.id;
    return `
      <div class="quick-grid">
        <a class="quick-card" href="#/quiz?from=mayuan">
          <span class="quick-index">01 / PRACTICE</span>
          <h3>今天先刷一组马原客观题</h3>
          <p>已做 ${attempted} 题 · 正确率 ${accuracy}% · 错题即时回顾</p>
          <span class="quick-foot"><span>进入刷题室</span><span class="arrow">→</span></span>
        </a>
        <a class="quick-card" href="${nextHref}">
          <span class="quick-index">02 / NEXT STEP</span>
          <h3>继续「${esc(nextCourse.short || nextCourse.name)}」：${esc(nextTopic.title)}</h3>
          <p>${next ? '下一步只做一件事，把这一节过完。' : '所有专题都已标记掌握，可以开始刷题查漏补缺。'}</p>
          <span class="quick-foot"><span>接着上次</span><span class="arrow">→</span></span>
        </a>
        <a class="quick-card" href="${guideHref('numeric', 'numeric', guideMeta.numeric?.headings?.['考前速查表'] || 'sec-1')}">
          <span class="quick-index">03 / LAST-MINUTE</span>
          <h3>数值分析 · 考前速查表</h3>
          <p>公式、易错点、典型题型，最后十分钟翻一遍。</p>
          <span class="quick-foot"><span>打开速查</span><span class="arrow">→</span></span>
        </a>
      </div>`;
  }
  function recentHTML() {
    const picks = [];
    const wanted = [
      ['probability', 'prob-lecture'], ['ship', 'ship-answers'], ['mayuan', 'marx-knowledge']
    ];
    wanted.forEach(([cid, mid]) => {
      const c = courseMap.get(cid);
      const m = c?.materials.find(x => x.id === mid);
      if (c && m) picks.push({ c, m });
    });
    return picks.map(({ c, m }) => {
      const h = materialHref(c, m);
      return `
        <a class="recent-item" href="${h.href}" ${h.target ? 'target="_blank" rel="noopener"' : ''} style="--accent:${esc(c.accent)};--accent-soft:${esc(c.accentSoft)}">
          <span class="recent-ico">${esc(c.glyph)}</span>
          <span class="recent-copy">
            <span class="recent-type">${esc(c.short)} · ${esc(m.type)}</span>
            <h3>${esc(m.title)}</h3>
            <p>${esc(m.desc)}</p>
          </span>
        </a>`;
    }).join('');
  }
  function renderHome() {
    const view = document.getElementById('view');
    const totalMaterials = courses.reduce((n, c) => n + c.materials.length, 0);
    const totalTopics = courses.reduce((n, c) => n + c.topics.length, 0);
    view.innerHTML = `
      <div class="view-enter">
        <section class="home-hero">
          <div class="hero-copy">
            <span class="eyebrow">${esc(data.site.semester)} · 期末复习</span>
            <h1 class="hero-title">把一学期，<em>读薄一点。</em></h1>
            <p class="hero-lead">${courses.length} 门课的讲义、课件、真题和考前速记，整理成一条看得见的路。不用一次做完，今天只往前走一页。</p>
            <div class="hero-cta">
              <a class="btn btn-primary" href="#courses" data-action="scroll-courses">看看我的课程 <span>↓</span></a>
              <a class="btn btn-ghost" href="#/quiz?from=mayuan">马原冲刺 · 刷题</a>
            </div>
            <div class="hero-stats">
              <div class="stat"><strong>${courses.length}</strong><span>门课程</span></div>
              <div class="stat"><strong>${totalMaterials}</strong><span>份核心资料</span></div>
              <div class="stat"><strong>${totalTopics}</strong><span>个复习专题</span></div>
              <div class="stat"><strong>${questions.length}</strong><span>道马原客观题</span></div>
            </div>
          </div>
          ${examCardHTML()}
        </section>

        <section class="section">
          <div class="section-head">
            <div>
              <h2 class="section-title">今天，从哪一页开始？</h2>
              <p class="section-desc">按你现在的进度，给出三个最顺手的选择。</p>
              <div class="section-rule"></div>
            </div>
          </div>
          ${quickCardsHTML()}
        </section>

        <section class="section" id="courses">
          <div class="section-head">
            <div>
              <h2 class="section-title">我的课程</h2>
              <p class="section-desc">每一门都有独立的复习台、资料书架和下载清单。</p>
              <div class="section-rule"></div>
            </div>
            <a class="text-link" href="#/saved">我的收藏 ${state.bookmarks.length} →</a>
          </div>
          <div class="courses-grid">
            ${courses.map(courseCardHTML).join('')}
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <div>
              <h2 class="section-title">最近整理</h2>
              <p class="section-desc">先打开这几份，把这一周的复习主线找出来。</p>
              <div class="section-rule"></div>
            </div>
          </div>
          <div class="recent-grid">${recentHTML()}</div>
        </section>

        <footer class="site-footer">
          <span>${esc(data.site.name)} · <span data-profile-name>${esc(displayName())}</span></span>
          <span>资料仅供个人复习使用 · 更新于 ${esc(data.site.updated)}</span>
        </footer>
      </div>`;
  }

  /* ---------- 课程页 ---------- */
  function topicRowHTML(course, topic) {
    const mastered = isMastered(course.id, topic.id);
    return `
      <div class="topic-row ${mastered ? 'mastered' : ''}">
        <button class="topic-check" type="button" data-action="toggle-topic" data-course="${esc(course.id)}" data-topic="${esc(topic.id)}" aria-label="${mastered ? '取消掌握' : '标记为已掌握'}：${esc(topic.title)}" aria-pressed="${mastered}">${icons.check}</button>
        <div class="topic-body" role="button" tabindex="0" data-action="open-topic" data-course="${esc(course.id)}" data-topic="${esc(topic.id)}">
          <span class="topic-label">${esc(topic.label || '')}</span>
          <span class="topic-title">${esc(topic.title)}</span>
          <p class="topic-desc">${esc(topic.desc || '')}</p>
        </div>
        <button class="topic-go" type="button" data-action="open-topic" data-course="${esc(course.id)}" data-topic="${esc(topic.id)}" aria-label="打开：${esc(topic.title)}">↗</button>
      </div>`;
  }
  function materialCardHTML(course, material) {
    const saved = state.bookmarks.includes(material.id);
    const h = materialHref(course, material);
    const dl = material.download;
    return `
      <article class="material-card" style="--accent:${esc(course.accent)};--accent-soft:${esc(course.accentSoft)}">
        <div class="material-top">
          <span class="material-type">${esc(material.type || '资料')}</span>
          <button class="bookmark-btn ${saved ? 'saved' : ''}" type="button" data-action="toggle-bookmark" data-course="${esc(course.id)}" data-material="${esc(material.id)}" aria-label="${saved ? '取消收藏' : '收藏资料'}：${esc(material.title)}" aria-pressed="${saved}">${saved ? icons.bookmarkFill : icons.bookmark}</button>
        </div>
        <h3>${esc(material.title)}</h3>
        <p>${esc(material.desc || '')}</p>
        <div class="material-foot">
          <span class="material-meta">${esc(material.meta || '')}</span>
          <a class="material-open" href="${h.href}" ${h.target ? 'target="_blank" rel="noopener"' : ''}>${materialOpenLabel(material)} →</a>
          ${dl ? `<a class="material-dl" href="${esc(dl.href)}" target="_blank" rel="noopener">${esc(dl.label || '下载')} ↓</a>` : ''}
        </div>
      </article>`;
  }
  function downloadsListHTML(items) {
    if (!items || !items.length) return '<div class="empty">暂时没有额外下载文件。</div>';
    return `<div class="download-list">${items.map(item => `
      <div class="download-row">
        <span class="pdf-ico">${/\.docx?$/i.test(item.href) ? 'DOC' : /\.pptx?$/i.test(item.href) ? 'PPT' : 'PDF'}</span>
        <span>${esc(item.label)}</span>
        <a href="${esc(item.href)}" target="_blank" rel="noopener">下载 ↓</a>
      </div>`).join('')}</div>`;
  }
  function toolCardHTML(course, tool) {
    let href = tool.href || '#/', target = '';
    if (tool.kind === 'guide') {
      href = guideHref(slugFromHref(tool.href), course.id);
    } else if (tool.kind === 'quiz') {
      href = '#/quiz?from=' + course.id;
    } else if (tool.kind === 'flashcards') {
      href = '#/cards/' + (flashcards[0]?.id || 'subj1') + '?from=' + course.id;
    } else if (tool.kind === 'pdf') {
      target = '_blank';
    }
    return `
      <a class="tool-card" href="${href}" ${target ? 'target="_blank" rel="noopener"' : ''} style="--accent:${esc(course.accent)};--accent-soft:${esc(course.accentSoft)}">
        <span class="tool-ico">${tool.kind === 'quiz' ? '?' : tool.kind === 'flashcards' ? '背' : tool.kind === 'pdf' ? 'PDF' : '阅'}</span>
        <span><h3>${esc(tool.title)}</h3><p>${esc(tool.desc || '')}</p></span>
        <span class="arrow">→</span>
      </a>`;
  }
  function courseSideHTML(course) {
    const toolHTML = (course.tools || []).map(t => toolCardHTML(course, t)).join('');
    const guide = course.guide;
    const guideSlug = guide ? slugFromHref(guide.href) : '';
    const downloads = course.extraDownloads || [];
    const info = course.id === 'mayuan'
      ? `<div class="side-card dark">
           <span class="side-kicker">Exam Countdown</span>
           <h3>距马原考试，还有 ${Math.max(0, examDaysLeft())} 天</h3>
           <p>${esc(course.exam || '')}</p>
           <div class="side-meta"><span>单选 178</span><span>判断 172</span><span>简答 10 题</span></div>
           <a class="btn btn-rust" href="#/quiz?from=mayuan">先去刷一组题 →</a>
         </div>`
      : `<div class="side-card">
           <span class="side-kicker">Course Info</span>
           <h3>${esc(course.name)}</h3>
           <p>${esc(course.exam || course.tagline)}</p>
           ${course.examNote ? `<div class="side-meta"><span>${esc(course.examNote)}</span></div>` : ''}
           ${guide ? `<a class="btn btn-primary" href="${guideHref(guideSlug, course.id)}">打开课程讲义 →</a>` : ''}
         </div>`;
    return `
      ${info}
      ${toolHTML ? `<div class="tool-stack">${toolHTML}</div>` : ''}
      ${downloads.length ? `<div class="panel">
        <div class="panel-head"><h3>下载清单</h3><span class="panel-note">${downloads.length} 份文件</span></div>
        ${downloadsListHTML(downloads)}
      </div>` : ''}`;
  }
  function courseProgressLineHTML(course) {
    const p = courseProgress(course);
    return `<div class="course-progress-card" data-course-progress="${esc(course.id)}">
      <div class="bar"><span style="width:${p.pct}%"></span></div>
      <span class="pct"><span data-course-done="${esc(course.id)}">${p.done}</span> / ${p.total} · ${p.pct}%</span>
    </div>`;
  }
  function renderCourse(course, route) {
    const view = document.getElementById('view');
    const tab = ['overview', 'materials', 'downloads'].includes(route.query.tab) ? route.query.tab : 'overview';
    const p = courseProgress(course);
    const materialCount = course.materials.length;
    const downloadCount = (course.extraDownloads || []).length;
    const guideSlug = course.guide ? slugFromHref(course.guide.href) : '';
    const tabLink = t => '#/course/' + course.id + (t === 'overview' ? '' : '?tab=' + t);
    const tabCls = t => 'subtab' + (tab === t ? ' active' : '');

    let main = '';
    if (tab === 'overview') {
      const isMarx = course.id === 'mayuan';
      main = `
        <div class="course-layout">
          <div class="course-main">
            <section class="panel">
              <div class="panel-head">
                <h2>${isMarx ? '简答论述专题' : '复习导览'}</h2>
                <span class="panel-note">${isMarx ? '已背' : '已复习'} <span data-course-done="${esc(course.id)}">${p.topicDone}</span> / ${p.topicTotal}</span>
              </div>
              <div class="topic-list">${course.topics.map(t => topicRowHTML(course, t)).join('')}</div>
            </section>
            ${course.chapters && course.chapters.length ? `
            <section class="panel">
              <div class="panel-head"><h2>章节课件</h2><span class="panel-note">${course.chapters.length} 章</span></div>
              <div class="download-list">${course.chapters.map(ch => `
                <div class="download-row">
                  <span class="pdf-ico">${String((course.chapters.indexOf(ch) + 1)).padStart(2, '0')}</span>
                  <span>${esc(ch.title)}</span>
                  ${ch.slides && ch.slides.length ? `<a href="#/slides/${course.id}/${ch.id}?from=${course.id}">关键页 →</a>` : ''}
                  <a href="${esc(ch.pdf)}" target="_blank" rel="noopener">PDF ↓</a>
                </div>`).join('')}</div>
            </section>` : ''}
          </div>
          <aside class="course-side">${courseSideHTML(course)}</aside>
        </div>`;
    } else if (tab === 'materials') {
      main = `
        <section class="section" style="margin-top:24px">
          <div class="section-head">
            <div><h2 class="section-title">资料书架</h2><p class="section-desc">在线阅读、关键页速览与原始文件，都收在这里。</p><div class="section-rule"></div></div>
            <span class="pill">${materialCount} 份资料</span>
          </div>
          <div class="materials-grid">${course.materials.map(m => materialCardHTML(course, m)).join('')}</div>
        </section>`;
    } else {
      main = `
        <section class="section" style="margin-top:24px">
          <div class="section-head">
            <div><h2 class="section-title">下载清单</h2><p class="section-desc">需要打印或离线看时，从这里拿走完整文件。</p><div class="section-rule"></div></div>
            <span class="pill">${downloadCount} 份文件</span>
          </div>
          <div class="panel">${downloadsListHTML(course.extraDownloads || [])}</div>
        </section>`;
    }

    view.innerHTML = `
      <div class="view-enter">
        <section class="course-hero" style="--accent:${esc(course.accent)};--accent-soft:${esc(course.accentSoft)};--accent-ink:${esc(course.accentInk)}">
          <div class="course-hero-copy">
            <div class="course-kicker"><span class="no">${esc(course.no)}</span><span>${esc(course.en)}</span></div>
            <h1>${esc(course.name)}</h1>
            <p class="course-tagline">${esc(course.tagline)}</p>
            <p class="course-desc">${esc(course.description)}</p>
            <div class="course-chips">
              <span class="course-chip">${esc(course.exam || '课程复习')}</span>
              ${course.guide ? `<a class="course-chip" href="${guideHref(guideSlug, course.id)}">在线讲义 ↗</a>` : ''}
              ${course.chapters && course.chapters.length ? `<span class="course-chip">${course.chapters.length} 章课件</span>` : ''}
            </div>
            ${courseProgressLineHTML(course)}
          </div>
          <div class="course-hero-art">
            <span class="glyph">${esc(course.glyph)}</span>
            ${artFor(course.art)}
          </div>
        </section>

        <nav class="subtabs" aria-label="课程内容">
          <a class="${tabCls('overview')}" href="${tabLink('overview')}">复习导览</a>
          <a class="${tabCls('materials')}" href="${tabLink('materials')}">资料书架<span class="tab-count">${materialCount}</span></a>
          <a class="${tabCls('downloads')}" href="${tabLink('downloads')}">下载清单<span class="tab-count">${downloadCount}</span></a>
        </nav>
        ${main}
      </div>`;
  }

  /* ---------- 收藏页 ---------- */
  function findMaterial(materialId) {
    for (const c of courses) {
      const m = c.materials.find(x => x.id === materialId);
      if (m) return { course: c, material: m };
    }
    return null;
  }
  function renderSaved() {
    const view = document.getElementById('view');
    const items = state.bookmarks.map(findMaterial).filter(Boolean);
    view.innerHTML = `
      <div class="view-enter">
        <section class="saved-hero">
          <div>
            <span class="eyebrow">MY SHELF</span>
            <h1>我的收藏</h1>
            <p>把最常翻的几份放在这里。收藏只保存在这台电脑的浏览器里，换设备不会同步。</p>
          </div>
          <span class="pill">${items.length} 份资料</span>
        </section>
        <div class="saved-grid">
          ${items.length ? items.map(({ course, material }) => materialCardHTML(course, material)).join('')
            : '<div class="empty" style="grid-column:1/-1"><strong>书架还是空的</strong>在课程资料里点一下书签，常看的讲义就会出现在这里。</div>'}
        </div>
      </div>`;
  }

  /* ---------- 全屏浮层 ---------- */
  function mountOverlay(html) {
    document.body.classList.add('overlay-open');
    const root = document.getElementById('overlay-root');
    root.innerHTML = html;
  }
  function readerOverlay(route) {
    const slug = route.parts[1];
    const meta = guideMeta[slug];
    if (!meta) {
      mountOverlay(`<div class="fullscreen-overlay"><div class="overlay-bar"><button class="back-btn" data-action="overlay-back" data-from="${esc(route.query.from || 'home')}">← 返回</button><div class="overlay-title"><strong>讲义不存在</strong></div></div><div class="empty" style="margin:40px">没有找到这份讲义。</div></div>`);
      return;
    }
    const from = route.query.from || meta.course;
    const src = meta.href + (route.query.anchor ? '#' + encodeURIComponent(route.query.anchor) : '');
    mountOverlay(`
      <div class="fullscreen-overlay reader-overlay">
        <div class="overlay-bar">
          <button class="back-btn" type="button" data-action="overlay-back" data-from="${esc(from)}">← 返回</button>
          <div class="overlay-title">
            <strong>${esc(meta.title)}</strong>
            <small>${esc(subjectTitle(meta.course))} · 在线讲义</small>
          </div>
          <div class="overlay-actions">
            <a class="btn btn-ghost" href="${esc(meta.href)}" target="_blank" rel="noopener">新标签打开 ↗</a>
          </div>
        </div>
        <div class="reader-frame-wrap">
          <div class="iframe-loading" id="iframe-loading"><div><div class="spinner"></div>讲义加载中…</div></div>
          <iframe id="reader-frame" title="${esc(meta.title)}" src="${esc(src)}"></iframe>
        </div>
      </div>`);
    const frame = document.getElementById('reader-frame');
    const loading = document.getElementById('iframe-loading');
    frame.addEventListener('load', () => loading?.classList.add('hide'));
    document.title = meta.title + ' · ' + data.site.name;
  }

  let slideState = null;
  function slidesOverlay(route) {
    const course = courseMap.get(route.parts[1]);
    const chapters = course?.chapters || [];
    const withSlides = chapters.filter(ch => ch.slides && ch.slides.length);
    if (!course || !withSlides.length) {
      mountOverlay(`<div class="fullscreen-overlay slides-overlay"><div class="overlay-bar"><button class="back-btn" data-action="overlay-back" data-from="${esc(route.query.from || 'home')}">← 返回</button><div class="overlay-title"><strong>关键页速览</strong></div></div><div class="slides-empty"><h3>这一章暂时没有关键页</h3><p>可以直接打开完整的 PDF 课件。</p></div></div>`);
      return;
    }
    let chapter = chapters.find(ch => ch.id === route.parts[2]);
    if (!chapter || !chapter.slides || !chapter.slides.length) chapter = withSlides[0];
    const len = chapter.slides.length;
    let index = parseInt(route.query.i || '0', 10);
    if (!Number.isFinite(index)) index = 0;
    index = Math.max(0, Math.min(len - 1, index));
    const from = route.query.from || course.id;
    slideState = { courseId: course.id, chapterId: chapter.id, index, from };
    const options = chapters.map(ch => `<option value="${esc(ch.id)}" ${ch.id === chapter.id ? 'selected' : ''} ${ch.slides && ch.slides.length ? '' : 'disabled'}>${esc(ch.title)}${ch.slides && ch.slides.length ? '' : '（无关键页）'}</option>`).join('');
    const film = chapter.slides.map((item, i) => `<button type="button" data-action="slide-goto" data-index="${i}" aria-label="第 ${i + 1} 页"><img loading="lazy" src="${esc(slideSrc(item))}" alt=""></button>`).join('');
    mountOverlay(`
      <div class="fullscreen-overlay slides-overlay">
        <div class="overlay-bar">
          <button class="back-btn" type="button" data-action="overlay-back" data-from="${esc(from)}">← 返回</button>
          <select class="slides-chapter-select" id="slides-chapter" aria-label="切换章节">${options}</select>
          <div class="overlay-title"><strong>${esc(chapter.title)}</strong><small>${esc(course.name)} · 关键页速览</small></div>
          <div class="overlay-actions">
            <span class="pill" style="background:rgba(255,255,255,.1);color:#d9dfd7">${len} 张关键页</span>
            <a class="btn btn-ghost" href="${esc(chapter.pdf)}" target="_blank" rel="noopener">完整 PDF ↗</a>
          </div>
        </div>
        <div class="slide-stage">
          <button class="slide-nav prev" type="button" data-action="slide-prev" aria-label="上一页">‹</button>
          <div class="slide-frame"><img id="slide-img" src="${esc(slideSrc(chapter.slides[index]))}" alt="${esc(chapter.title)} 第 ${index + 1} 页"></div>
          <button class="slide-nav next" type="button" data-action="slide-next" aria-label="下一页">›</button>
          <div class="slide-counter" id="slide-counter">${index + 1} / ${len}</div>
        </div>
        <div class="filmstrip" id="filmstrip">${film}</div>
      </div>`);
    document.title = chapter.title + ' · 关键页速览';
    paintSlide(index);
  }
  function paintSlide(index) {
    if (!slideState) return;
    const course = courseMap.get(slideState.courseId);
    const chapter = course?.chapters?.find(ch => ch.id === slideState.chapterId);
    const slides = chapter?.slides || [];
    if (!slides.length) return;
    const len = slides.length;
    slideState.index = Math.max(0, Math.min(len - 1, index));
    const i = slideState.index;
    const img = document.getElementById('slide-img');
    if (img) img.src = slideSrc(slides[i]);
    const counter = document.getElementById('slide-counter');
    if (counter) counter.textContent = `${i + 1} / ${len}`;
    document.querySelector('[data-action="slide-prev"]')?.toggleAttribute('disabled', i === 0);
    document.querySelector('[data-action="slide-next"]')?.toggleAttribute('disabled', i === len - 1);
    const film = document.getElementById('filmstrip');
    if (film) {
      film.querySelectorAll('button').forEach((b, n) => b.classList.toggle('active', n === i));
      const active = film.querySelector('button.active');
      if (active) {
        const target = active.offsetLeft - film.clientWidth / 2 + active.clientWidth / 2;
        film.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
      }
    }
    const q = new URLSearchParams({ from: slideState.from, i: String(i) });
    history.replaceState(null, '', '#/slides/' + slideState.courseId + '/' + slideState.chapterId + '?' + q.toString());
    [i - 1, i + 1].forEach(n => { if (n >= 0 && n < len) { const pre = new Image(); pre.src = slideSrc(slides[n]); } });
  }

  function decksOverlay(route) {
    const course = courseMap.get(route.parts[1]);
    const from = route.query.from || route.parts[1] || 'home';
    if (!course) {
      mountOverlay(`<div class="fullscreen-overlay deck-overlay"><div class="overlay-bar"><button class="back-btn" data-action="overlay-back" data-from="${esc(from)}">← 返回</button><div class="overlay-title"><strong>课程不存在</strong></div></div><div class="empty" style="margin:40px">没有找到这个课程。</div></div>`);
      return;
    }
    const chapters = course.chapters || [];
    mountOverlay(`
      <div class="fullscreen-overlay deck-overlay">
        <div class="overlay-bar">
          <button class="back-btn" type="button" data-action="overlay-back" data-from="${esc(from)}">← 返回</button>
          <div class="overlay-title"><strong>${esc(course.name)} · 完整课件</strong><small>${chapters.length} 章 · 逐章打开或下载</small></div>
        </div>
        <div class="deck-scroll">
          <div class="deck-intro">
            <span class="eyebrow">COURSE LIBRARY</span>
            <h1>${esc(course.name)}</h1>
            <p>${esc(course.description)}</p>
          </div>
          <div class="deck-list">
            ${chapters.map((ch, i) => `
              <article class="deck-row">
                <span class="deck-ico">${String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3>${esc(ch.title)}</h3>
                  <p>${esc(ch.summary || '')}</p>
                  <div class="deck-links">
                    <a href="${esc(ch.pdf)}" target="_blank" rel="noopener">打开 PDF ↗</a>
                    ${ch.pptx ? `<a href="${esc(ch.pptx)}" target="_blank" rel="noopener">下载 PPTX ↓</a>` : ''}
                    ${ch.slides && ch.slides.length ? `<a href="#/slides/${course.id}/${ch.id}?from=${course.id}">浏览关键页 →</a>` : ''}
                  </div>
                </div>
              </article>`).join('') || '<div class="empty" style="grid-column:1/-1">暂时没有章节文件。</div>'}
          </div>
        </div>
      </div>`);
    document.title = course.name + ' · 完整课件';
  }

  /* ---------- 刷题 ---------- */
  const quizConfig = { mode: 'random', count: 20 };
  let quizSession = null;
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function buildQuizPool(mode, count) {
    let pool;
    if (mode === 'choice') pool = questions.filter(q => q.type === 'choice');
    else if (mode === 'tf') pool = questions.filter(q => q.type === 'tf');
    else if (mode === 'wrong') pool = questions.filter(q => state.quiz[q.id] && !state.quiz[q.id].correct);
    else pool = questions.slice();
    pool = shuffle(pool);
    if (count !== 'all') pool = pool.slice(0, Number(count));
    return pool;
  }
  function startQuiz(mode) {
    const pool = buildQuizPool(mode, quizConfig.count);
    if (!pool.length) {
      showToast(mode === 'wrong' ? '目前没有错题，先去刷一组吧' : '这一组暂时没有题目');
      return;
    }
    quizSession = {
      questions: pool, index: 0, answers: {}, picks: {}, done: false,
      mode, from: parseRoute().query.from || 'mayuan'
    };
    paintQuizContent();
    scrollQuizTop();
  }
  function quizSetupHTML() {
    const attempted = attemptedCount();
    const correct = correctCount();
    const wrong = attempted - correct;
    const accuracy = attempted ? Math.round(correct / attempted * 100) : 0;
    const mode = quizConfig.mode;
    const count = String(quizConfig.count);
    const modeBtn = (value, label) => `<button type="button" class="${mode === value ? 'active' : ''}" data-action="quiz-config" data-key="mode" data-value="${value}">${label}</button>`;
    const countBtn = (value, label) => `<button type="button" class="${count === value ? 'active' : ''}" data-action="quiz-config" data-key="count" data-value="${value}">${label}</button>`;
    const noWrong = mode === 'wrong' && wrong === 0;
    return `
      <section class="quiz-setup">
        <span class="eyebrow">OBJECTIVE PRACTICE</span>
        <h1>今天，刷一组题。</h1>
        <p>350 道马原客观题，单选 178 + 判断 172。选好模式，提交后立刻判分，答错的题会自动收进错题本。</p>
        <div class="quiz-stats-row">
          <div class="quiz-stat"><strong>${attempted}</strong><span>已做题目</span></div>
          <div class="quiz-stat"><strong>${accuracy}%</strong><span>当前正确率</span></div>
          <div class="quiz-stat"><strong>${wrong}</strong><span>错题待复习</span></div>
          <div class="quiz-stat"><strong>${questions.length}</strong><span>题库总数</span></div>
        </div>
        <div class="quiz-options">
          <span class="quiz-option-label">题目类型</span>
          <div class="segmented">
            ${modeBtn('random', '全部混合')}
            ${modeBtn('choice', '单项选择题')}
            ${modeBtn('tf', '判断题')}
            ${modeBtn('wrong', '错题重练' + (wrong ? ' · ' + wrong : ''))}
          </div>
        </div>
        <div class="quiz-options">
          <span class="quiz-option-label">本组题量</span>
          <div class="segmented">
            ${countBtn('10', '10 题 · 热身')}
            ${countBtn('20', '20 题 · 一组')}
            ${countBtn('50', '50 题 · 冲刺')}
            ${countBtn('all', '全部 · 一次刷完')}
          </div>
        </div>
        <div class="quiz-start-row">
          <button class="btn btn-primary" type="button" data-action="quiz-start" ${noWrong ? 'disabled' : ''}>开始刷题 →</button>
        </div>
        <p style="margin-top:14px;color:var(--faint);font-size:10.5px">${noWrong ? '错题本是空的。先做一组，错题会在这里等你。' : '做题记录只保存在这台电脑的浏览器里。'}</p>
      </section>`;
  }
  function quizQuestionHTML() {
    const session = quizSession;
    const total = session.questions.length;
    const index = session.index;
    const q = session.questions[index];
    const answer = session.answers[index];
    const pick = session.picks[index];
    const submitted = !!answer;
    const isLast = index === total - 1;
    const choiceList = q.type === 'choice'
      ? q.opts.map(([key, text]) => ({ key, text }))
      : [{ key: '√', text: '正确' }, { key: '×', text: '错误' }];
    const choices = choiceList.map(({ key, text }) => {
      let cls = 'quiz-choice';
      if (!submitted && pick === key) cls += ' selected';
      if (submitted && key === q.ans) cls += ' correct';
      if (submitted && pick === key && pick !== q.ans) cls += ' wrong';
      return `<button class="${cls}" type="button" data-action="quiz-select" data-key="${esc(key)}" ${submitted ? 'disabled' : ''} aria-pressed="${pick === key}">
        <span class="key">${esc(key)}</span><span>${esc(text)}</span>
      </button>`;
    }).join('');
    const answerText = q.type === 'tf' ? (q.ans === '√' ? '正确' : '错误') : q.ans;
    const exp = q.exp ? `<p>${nl2br(q.exp)}</p>` : '<p>这道题没有附解析，可以回到《客观题易错点速记》核对相关知识点。</p>';
    const resultHTML = submitted ? `
      <div class="quiz-result ${answer.correct ? '' : 'wrong'}">
        <strong>${answer.correct ? '回答正确' : '回答错误 · 正确答案：' + esc(answerText)}</strong>
        ${exp}
      </div>` : '';
    const actionHTML = submitted
      ? `<span class="hint">${answer.correct ? '答对了，继续保持。' : '这道题已经记进错题本。'}</span>
         <button class="btn btn-primary" type="button" data-action="quiz-next">${isLast ? '查看本组结果' : '下一题'} →</button>`
      : `<span class="hint">按 A—D / 1—4 选择，Enter 提交</span>
         <button class="btn btn-primary" type="button" data-action="quiz-submit" ${pick ? '' : 'disabled'}>提交答案</button>`;
    return `
      <div class="quiz-progress">
        <span>第 ${index + 1} / ${total} 题</span>
        <div class="bar"><span style="width:${Math.round((index + 1) / total * 100)}%"></span></div>
        <span>已答 ${Object.keys(session.answers).length}</span>
      </div>
      <article class="quiz-card">
        <div class="quiz-meta">
          <span class="q-no">Q${String(index + 1).padStart(2, '0')}</span>
          <span>${q.type === 'choice' ? '单项选择题' : '判断题'}</span>
          <span style="margin-left:auto">${q.type === 'choice' ? '题库第 ' + q.no + ' 题' : '判断第 ' + q.no + ' 题'}</span>
        </div>
        <h1 class="quiz-stem">${nl2br(q.stem)}</h1>
        <div class="quiz-choices">${choices}</div>
        ${resultHTML}
        <div class="quiz-actions">${actionHTML}</div>
      </article>`;
  }
  function quizSummaryHTML() {
    const session = quizSession;
    const total = session.questions.length;
    const list = session.questions.map((q, i) => ({ q, a: session.answers[i] })).filter(x => x.a);
    const correct = list.filter(x => x.a.correct).length;
    const score = total ? Math.round(correct / total * 100) : 0;
    const wrongList = list.filter(x => !x.a.correct);
    const title = score >= 90 ? '很稳，继续保持。' : score >= 75 ? '不错，再补几个漏。' : score >= 60 ? '过了及格线，还要巩固。' : '别慌，把错题过一遍。';
    const from = session.from || 'mayuan';
    return `
      <section class="quiz-summary">
        <div class="score-ring" style="--p:${score}"><span>${score}<small>分</small></span></div>
        <h2>${title}</h2>
        <p>本组 ${total} 题，答对 ${correct} 题${wrongList.length ? `，错 ${wrongList.length} 题` : '，全对'}。已自动记入刷题记录。</p>
        ${wrongList.length ? `<div class="quiz-wrong-list">
          <span class="quiz-option-label">本组错题</span>
          ${wrongList.slice(0, 8).map((x, i) => `<div class="quiz-wrong-item"><span>${i + 1}</span><p>${esc(x.q.stem)}</p></div>`).join('')}
          ${wrongList.length > 8 ? `<p style="color:var(--faint);font-size:11px">还有 ${wrongList.length - 8} 道，已全部收进错题本。</p>` : ''}
        </div>` : ''}
        <div class="quiz-summary-actions">
          <button class="btn btn-primary" type="button" data-action="quiz-restart">再做一组</button>
          ${wrongList.length ? `<button class="btn btn-rust" type="button" data-action="quiz-review-wrong">重练错题</button>` : ''}
          <a class="btn btn-ghost" href="${fromHash(from)}">回到课程</a>
        </div>
      </section>`;
  }
  function paintQuizContent() {
    const root = document.getElementById('quiz-content');
    if (!root) return;
    if (!quizSession) root.innerHTML = quizSetupHTML();
    else if (quizSession.done) root.innerHTML = quizSummaryHTML();
    else root.innerHTML = quizQuestionHTML();
  }
  function scrollQuizTop() {
    const body = document.querySelector('.quiz-body');
    if (body) body.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function quizOverlay(route) {
    const from = route.query.from || 'mayuan';
    if (!quizSession) {
      if (route.query.q) {
        const q = questionMap.get(route.query.q);
        if (q) quizSession = {
          questions: [q], index: 0, answers: {}, picks: {}, done: false,
          mode: 'single', from
        };
      }
    }
    mountOverlay(`
      <div class="fullscreen-overlay quiz-overlay">
        <div class="overlay-bar">
          <button class="back-btn" type="button" data-action="overlay-back" data-from="${esc(from)}">← 返回</button>
          <div class="overlay-title"><strong>客观题刷题室</strong><small>350 道题库 · 即时判分 · 错题回顾</small></div>
          <div class="overlay-actions"><span class="pill">单选 178 + 判断 172</span></div>
        </div>
        <div class="quiz-body"><div class="quiz-shell" id="quiz-content"></div></div>
      </div>`);
    paintQuizContent();
    document.title = '客观题刷题室 · ' + data.site.name;
  }

  /* ---------- 背诵卡 ---------- */
  let cardsMode = state.cardsMode || 'framework';
  function cardsOverlay(route) {
    const id = route.parts[1];
    let card = flashcardMap.get(id);
    if (!card) {
      card = flashcards[0];
      if (!card) return;
    }
    const index = flashcards.findIndex(c => c.id === card.id);
    const from = route.query.from || 'mayuan';
    const mastered = isMastered('mayuan', card.id);
    const full = cardsMode === 'full';
    const doneCount = flashcards.filter(c => isMastered('mayuan', c.id)).length;
    const indexHTML = flashcards.map((c, i) => {
      const done = isMastered('mayuan', c.id);
      return `<button type="button" class="${c.id === card.id ? 'active' : ''} ${done ? 'mastered' : ''}" data-action="cards-select" data-id="${esc(c.id)}" data-from="${esc(from)}">
        <span class="idx">${done && c.id !== card.id ? '✓' : i + 1}</span><span>${esc(c.title)}</span>
      </button>`;
    }).join('');
    const sectionsHTML = card.sections.map((sec, i) => `
      <details class="flashcard-section" ${full ? 'open' : ''}>
        <summary><span class="sec-no">${i + 1}</span><span>${esc(sec.title)}</span></summary>
        <div class="sec-body">${sec.html}</div>
      </details>`).join('');
    mountOverlay(`
      <div class="fullscreen-overlay cards-overlay">
        <div class="overlay-bar">
          <button class="back-btn" type="button" data-action="overlay-back" data-from="${esc(from)}">← 返回</button>
          <div class="overlay-title"><strong>简答论述 10 题必背</strong><small>先搭框架，再展开关键词</small></div>
          <div class="overlay-actions"><span class="pill" id="cards-done-pill">已背 ${doneCount} / ${flashcards.length}</span></div>
        </div>
        <div class="cards-body">
          <div class="cards-shell">
            <aside class="cards-side">
              <h2>专题目录</h2>
              <div class="cards-index">${indexHTML}</div>
            </aside>
            <div class="cards-main">
              <div class="cards-topline">
                <span class="cards-topic-no">专题 ${String(index + 1).padStart(2, '0')} / ${String(flashcards.length).padStart(2, '0')} · <strong>${esc(card.title)}</strong></span>
                <div class="cards-mode">
                  <button type="button" class="${full ? '' : 'active'}" data-action="cards-mode" data-mode="framework">框架模式</button>
                  <button type="button" class="${full ? 'active' : ''}" data-action="cards-mode" data-mode="full">完整答案</button>
                </div>
              </div>
              <article class="flashcard">
                <div class="flashcard-cover">
                  <span class="mark">${esc(card.num)}</span>
                  <span class="kicker">SHORT ANSWER · ESSAY</span>
                  <h1>${esc(card.title)}</h1>
                  ${card.introHtml ? `<div class="intro">${card.introHtml}</div>` : ''}
                </div>
                <div class="flashcard-sections">${sectionsHTML}</div>
              </article>
              <div class="cards-actions">
                <div class="nav-group">
                  <a class="btn btn-ghost btn-sm" ${index > 0 ? `href="#/cards/${flashcards[index - 1].id}?from=${from}"` : 'aria-disabled="true" style="opacity:.35;pointer-events:none"'}>← 上一题</a>
                  <a class="btn btn-ghost btn-sm" ${index < flashcards.length - 1 ? `href="#/cards/${flashcards[index + 1].id}?from=${from}"` : 'aria-disabled="true" style="opacity:.35;pointer-events:none"'}>下一题 →</a>
                </div>
                <button class="btn btn-primary mastered-btn ${mastered ? 'mastered' : ''}" type="button" data-action="cards-toggle-mastered" data-id="${esc(card.id)}">${mastered ? '✓ 已背下来' : '我背下来了'}</button>
              </div>
              <p class="cards-hint">先用自己的话展开要点，再点开小节看答案。← → 可以切换专题。</p>
            </div>
          </div>
        </div>
      </div>`);
    document.title = '背诵卡 · ' + card.title;
    paintCardsMastery(card.id);
  }
  function paintCardsMastery(cardId) {
    const mastered = isMastered('mayuan', cardId);
    const btn = document.querySelector('.mastered-btn');
    if (btn) {
      btn.classList.toggle('mastered', mastered);
      btn.textContent = mastered ? '✓ 已背下来' : '我背下来了';
    }
    document.querySelectorAll('.cards-index button').forEach(b => {
      const id = b.dataset.id;
      b.classList.toggle('mastered', isMastered('mayuan', id));
      const idx = b.querySelector('.idx');
      if (idx) {
        const original = flashcards.findIndex(c => c.id === id) + 1;
        idx.textContent = isMastered('mayuan', id) ? '✓' : String(original);
      }
    });
    const pill = document.getElementById('cards-done-pill');
    if (pill) pill.textContent = `已背 ${flashcards.filter(c => isMastered('mayuan', c.id)).length} / ${flashcards.length}`;
  }

  /* ---------- 搜索 ---------- */
  let searchIndex = [];
  let searchOpen = false;
  function buildSearchIndex() {
    const out = [];
    courses.forEach(c => {
      out.push({
        type: 'course', icon: c.no || '课', title: c.name, sub: `${c.en || ''} · ${c.tagline || ''}`,
        href: '#/course/' + c.id, target: '', text: `${c.name} ${c.short} ${c.en} ${c.tagline} ${c.description}`
      });
      c.topics.forEach(t => {
        const h = topicHref(c, t);
        out.push({
          type: 'topic', icon: t.label || '题', title: t.title,
          sub: `${c.short || c.name} · ${t.desc || ''}`, href: h.href, target: h.target,
          text: `${t.title} ${t.desc} ${t.label} ${c.name} ${c.short}`
        });
      });
      c.materials.forEach(m => {
        const h = materialHref(c, m);
        out.push({
          type: 'material', icon: '资', title: m.title,
          sub: `${c.short || c.name} · ${m.type || '资料'} · ${m.desc || ''}`, href: h.href, target: h.target,
          text: `${m.title} ${m.desc} ${m.type} ${m.meta} ${c.name} ${c.short}`
        });
      });
      Object.entries(c.guide ? { [slugFromHref(c.guide.href)]: c.guide } : {}).forEach(([slug, g]) => {
        const meta = guideMeta[slug];
        if (!meta) return;
        Object.entries(meta.headings || {}).forEach(([heading, anchor]) => {
          if (!heading || heading.length < 3) return;
          out.push({
            type: 'guide', icon: '章', title: heading, sub: meta.title || (c.short || c.name),
            href: guideHref(slug, c.id, anchor), target: '', text: `${heading} ${c.name} ${c.short} ${meta.title}`
          });
        });
      });
    });
    flashcards.forEach(card => {
      out.push({
        type: 'card', icon: '背', title: `专题 ${card.num} · ${card.title}`,
        sub: '马原 · 简答论述 10 题必背', href: '#/cards/' + card.id + '?from=mayuan', target: '',
        text: `${card.title} ${card.sections.map(s => s.title + ' ' + s.html.replace(/<[^>]+>/g, ' ')).join(' ')} 马原 简答 论述`
      });
    });
    questions.forEach(q => {
      out.push({
        type: 'question', icon: '题', title: q.stem,
        sub: `马原 · ${q.type === 'choice' ? '单项选择' : '判断'} · 第 ${q.no} 题`,
        href: '#/quiz?q=' + encodeURIComponent(q.id) + '&from=mayuan', target: '',
        text: `${q.stem} ${q.opts ? q.opts.map(o => o[1]).join(' ') : ''} 马原 题库`
      });
    });
    searchIndex = out;
  }
  function searchTypeLabel(type) {
    return { course: '课程', topic: '专题', material: '资料', guide: '讲义章节', card: '背诵卡', question: '题目' }[type] || '内容';
  }
  function highlightText(text, q) {
    const safe = String(text || '');
    const lower = safe.toLowerCase();
    const needle = q.toLowerCase();
    const at = lower.indexOf(needle);
    if (at < 0) return esc(safe);
    return esc(safe.slice(0, at)) + '<mark>' + esc(safe.slice(at, at + q.length)) + '</mark>' + esc(safe.slice(at + q.length));
  }
  function searchHintHTML() {
    return `
      <div class="search-hint">
        <strong>搜点什么？</strong>
        资料、知识点、真题，或者直接搜一道题的题干。<br>比如「贝叶斯」「弯曲应力」「矛盾的同一性」。
        <div class="search-suggestions">
          <button type="button" data-suggest="贝叶斯">贝叶斯</button>
          <button type="button" data-suggest="弯曲应力">弯曲应力</button>
          <button type="button" data-suggest="意识的本质">意识的本质</button>
          <button type="button" data-suggest="资本积累">资本积累</button>
          <button type="button" data-suggest="误差">误差</button>
        </div>
      </div>`;
  }
  function renderSearchResults(query) {
    const body = document.getElementById('search-body');
    if (!body) return;
    const raw = String(query || '').trim();
    if (!raw) { body.innerHTML = searchHintHTML(); return; }
    const q = raw.toLowerCase();
    const matches = searchIndex.filter(item => item.text.toLowerCase().includes(q));
    if (!matches.length) {
      body.innerHTML = `<div class="search-empty"><strong>没有找到「${esc(raw)}」</strong>换个关键词试试，或者只搜一个词。</div>`;
      return;
    }
    const groups = ['course', 'topic', 'material', 'guide', 'card', 'question'];
    const limits = { course: 4, topic: 8, material: 8, guide: 8, card: 6, question: 8 };
    let html = '';
    groups.forEach(group => {
      const list = matches.filter(m => m.type === group).slice(0, limits[group]);
      if (!list.length) return;
      html += `<section class="search-group"><div class="search-group-title">${searchTypeLabel(group)} · ${list.length}${matches.filter(m => m.type === group).length > list.length ? '+' : ''}</div>
        ${list.map(item => `
          <a class="search-result" href="${item.href}" ${item.target ? 'target="_blank" rel="noopener"' : ''}>
            <span class="res-ico">${esc(item.icon)}</span>
            <span class="res-copy"><strong>${highlightText(item.title, raw)}</strong><small>${highlightText(item.sub || '', raw)}</small></span>
            <span class="res-arrow">↗</span>
          </a>`).join('')}
      </section>`;
    });
    body.innerHTML = html;
  }
  function openSearch() {
    if (searchOpen) return;
    searchOpen = true;
    const root = document.getElementById('search-root');
    root.innerHTML = `
      <div class="search-overlay" id="search-overlay" role="dialog" aria-modal="true" aria-label="搜索全站">
        <div class="search-panel">
          <div class="search-input-row">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="6.4"/><path d="m16 16 4.6 4.6" stroke-linecap="round"/></svg>
            <input id="search-input" type="search" placeholder="搜索资料、知识点、题目…" autocomplete="off" spellcheck="false" aria-label="搜索关键词">
            <button class="search-close" type="button" data-action="close-search" aria-label="关闭搜索">Esc</button>
          </div>
          <div class="search-body" id="search-body">${searchHintHTML()}</div>
        </div>
      </div>`;
    const input = document.getElementById('search-input');
    input.addEventListener('input', () => renderSearchResults(input.value));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const first = document.querySelector('.search-result');
        if (first) first.click();
      }
    });
    const overlay = document.getElementById('search-overlay');
    overlay.addEventListener('click', e => { if (e.target === overlay) closeSearch(); });
    setTimeout(() => input.focus(), 30);
  }
  function closeSearch() {
    if (!searchOpen) return;
    searchOpen = false;
    document.getElementById('search-root').innerHTML = '';
  }

  /* ---------- 主渲染 ---------- */
  function render() {
    closeSearch();
    closeMobileSidebar();
    const route = parseRoute();
    if (route.view !== 'quiz') {
      quizSession = null;
    } else {
      const wantedQ = route.query.q || null;
      if (wantedQ) {
        if (!quizSession || quizSession.mode !== 'single' || quizSession.questions[0].id !== wantedQ) quizSession = null;
      } else if (quizSession && quizSession.mode === 'single') {
        quizSession = null;
      }
    }
    const overlay = overlayViews.has(route.view);
    document.body.classList.toggle('overlay-open', overlay);
    const overlayRoot = document.getElementById('overlay-root');
    overlayRoot.innerHTML = '';
    if (overlay) {
      if (route.view === 'reader') readerOverlay(route);
      else if (route.view === 'slides') slidesOverlay(route);
      else if (route.view === 'decks') decksOverlay(route);
      else if (route.view === 'quiz') quizOverlay(route);
      else if (route.view === 'cards') cardsOverlay(route);
      refreshSidebar();
      return;
    }
    slideState = null;
    renderSidebar(route);
    if (route.view === 'home') renderHome();
    else if (route.view === 'course') {
      const course = courseMap.get(route.parts[1]);
      if (course) renderCourse(course, route);
      else renderNotFound('课程不存在');
    } else if (route.view === 'saved') renderSaved();
    else renderHome();
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = (route.view === 'home' ? data.site.name + ' · ' + data.site.tagline : '期末复习 · ' + data.site.name);
    const view = document.getElementById('view');
    if (view) view.focus({ preventScroll: true });
  }
  function renderNotFound(msg) {
    const view = document.getElementById('view');
    view.innerHTML = `<div class="view-enter"><div class="empty" style="margin-top:80px"><strong>${esc(msg)}</strong><a class="text-link" href="#/">回到总览 →</a></div></div>`;
  }

  /* ---------- 事件 ---------- */
  function toggleMastery(courseId, topicId) {
    const k = keyOf(courseId, topicId);
    const was = !!state.mastery[k];
    if (was) delete state.mastery[k];
    else state.mastery[k] = Date.now();
    saveState();
    return !was;
  }
  function refreshCourseProgressDOM(courseId) {
    const course = courseMap.get(courseId);
    if (!course) return;
    const p = courseProgress(course);
    document.querySelectorAll(`[data-course-progress="${courseId}"]`).forEach(el => {
      const bar = el.querySelector('.bar span');
      if (bar) bar.style.width = p.pct + '%';
      const pct = el.querySelector('.pct');
      if (pct) pct.innerHTML = `<span data-course-done="${courseId}">${p.done}</span> / ${p.total} · ${p.pct}%`;
    });
    document.querySelectorAll(`[data-course-done="${courseId}"]`).forEach(el => { el.textContent = p.done; });
  }
  function updateTopicRow(courseId, topicId) {
    const row = document.querySelector(`.topic-row [data-action="toggle-topic"][data-course="${courseId}"][data-topic="${topicId}"]`)?.closest('.topic-row');
    if (!row) return;
    const mastered = isMastered(courseId, topicId);
    row.classList.toggle('mastered', mastered);
    const btn = row.querySelector('.topic-check');
    if (btn) {
      btn.setAttribute('aria-pressed', String(mastered));
      btn.setAttribute('aria-label', (mastered ? '取消掌握' : '标记为已掌握') + '：' + (courseMap.get(courseId)?.topics.find(t => t.id === topicId)?.title || ''));
    }
  }
  function handleAction(action, el, event) {
    event.preventDefault();
    switch (action) {
      case 'toggle-topic': {
        const courseId = el.dataset.course, topicId = el.dataset.topic;
        const course = courseMap.get(courseId);
        const topic = course?.topics.find(t => t.id === topicId);
        const now = toggleMastery(courseId, topicId);
        updateTopicRow(courseId, topicId);
        refreshCourseProgressDOM(courseId);
        refreshSidebar();
        showToast(now ? `已标记掌握：${topic?.title || ''}` : `已取消掌握：${topic?.title || ''}`);
        break;
      }
      case 'open-topic': {
        const course = courseMap.get(el.dataset.course);
        const topic = course?.topics.find(t => t.id === el.dataset.topic);
        if (!course || !topic) break;
        const h = topicHref(course, topic);
        if (h.target === '_blank') window.open(h.href, '_blank', 'noopener');
        else navigate(h.href);
        break;
      }
      case 'toggle-bookmark': {
        const materialId = el.dataset.material;
        const i = state.bookmarks.indexOf(materialId);
        if (i >= 0) state.bookmarks.splice(i, 1);
        else state.bookmarks.unshift(materialId);
        saveState();
        const saved = i < 0;
        el.classList.toggle('saved', saved);
        el.innerHTML = saved ? icons.bookmarkFill : icons.bookmark;
        el.setAttribute('aria-pressed', String(saved));
        el.setAttribute('aria-label', (saved ? '取消收藏' : '收藏资料') + '：' + (findMaterial(materialId)?.material.title || ''));
        refreshSidebar();
        showToast(saved ? '已加入我的收藏' : '已从收藏移除');
        if (parseRoute().view === 'saved') render();
        break;
      }
      case 'scroll-courses': {
        document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      }
      case 'open-search': openSearch(); break;
      case 'close-search': closeSearch(); break;
      case 'overlay-back': closeOverlay(el.dataset.from || parseRoute().query.from || 'home'); break;
      case 'quiz-config': {
        const key = el.dataset.key;
        const value = el.dataset.value;
        quizConfig[key] = key === 'count' ? (value === 'all' ? 'all' : Number(value)) : value;
        paintQuizContent();
        break;
      }
      case 'quiz-start': startQuiz(quizConfig.mode); break;
      case 'quiz-select': {
        if (!quizSession || quizSession.done) break;
        const i = quizSession.index;
        if (quizSession.answers[i]) break;
        quizSession.picks[i] = el.dataset.key;
        paintQuizContent();
        break;
      }
      case 'quiz-submit': {
        if (!quizSession || quizSession.done) break;
        const i = quizSession.index;
        const q = quizSession.questions[i];
        const pick = quizSession.picks[i];
        if (!pick) { showToast('先选一个答案'); break; }
        const correct = pick === q.ans;
        quizSession.answers[i] = { selected: pick, correct };
        const prev = state.quiz[q.id];
        state.quiz[q.id] = { correct, times: (prev?.times || 0) + 1, last: Date.now() };
        saveState();
        refreshSidebar();
        paintQuizContent();
        setTimeout(() => document.querySelector('.quiz-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
        break;
      }
      case 'quiz-next': {
        if (!quizSession) break;
        if (quizSession.index >= quizSession.questions.length - 1) quizSession.done = true;
        else quizSession.index += 1;
        paintQuizContent();
        scrollQuizTop();
        break;
      }
      case 'quiz-restart': {
        quizSession = null;
        paintQuizContent();
        scrollQuizTop();
        break;
      }
      case 'quiz-review-wrong': {
        quizSession = null;
        quizConfig.mode = 'wrong';
        startQuiz('wrong');
        break;
      }
      case 'cards-mode': {
        cardsMode = el.dataset.mode === 'full' ? 'full' : 'framework';
        state.cardsMode = cardsMode;
        saveState();
        document.querySelectorAll('.cards-mode button').forEach(b => b.classList.toggle('active', b.dataset.mode === cardsMode));
        document.querySelectorAll('.flashcard-section').forEach(d => { d.open = cardsMode === 'full'; });
        break;
      }
      case 'cards-select': {
        const from = el.dataset.from || 'mayuan';
        navigate('#/cards/' + el.dataset.id + '?from=' + encodeURIComponent(from));
        break;
      }
      case 'cards-toggle-mastered': {
        const id = el.dataset.id;
        const now = toggleMastery('mayuan', id);
        refreshSidebar();
        paintCardsMastery(id);
        showToast(now ? '已背下来，继续保持' : '已取消已背标记');
        break;
      }
      case 'slide-prev': if (slideState) paintSlide(slideState.index - 1); break;
      case 'slide-next': if (slideState) paintSlide(slideState.index + 1); break;
      case 'slide-goto': if (slideState) paintSlide(Number(el.dataset.index)); break;
      case 'search-suggest': {
        const input = document.getElementById('search-input');
        if (input) { input.value = el.dataset.suggest; input.focus(); renderSearchResults(input.value); }
        break;
      }
      default: break;
    }
  }

  document.addEventListener('click', event => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      // 搜索建议的 data-suggest 是另一类按钮
      if (action === 'search-suggest') { handleAction('search-suggest', actionEl, event); return; }
      handleAction(action, actionEl, event);
      return;
    }
    const suggestEl = event.target.closest('[data-suggest]');
    if (suggestEl) {
      event.preventDefault();
      const input = document.getElementById('search-input');
      if (input) { input.value = suggestEl.dataset.suggest; input.focus(); renderSearchResults(input.value); }
      return;
    }
    if (event.target.closest('.search-result')) {
      setTimeout(closeSearch, 0);
    }
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'slides-chapter') {
      const route = parseRoute();
      if (route.view === 'slides' && slideState) {
        const from = route.query.from || slideState.from;
        navigate('#/slides/' + slideState.courseId + '/' + event.target.value + '?from=' + encodeURIComponent(from));
      }
    }
  });

  document.addEventListener('keydown', event => {
    const tag = (event.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || event.target.isContentEditable;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); openSearch(); return;
    }
    const route = parseRoute();
    if (event.key === 'Escape') {
      if (searchOpen) { closeSearch(); return; }
      if (overlayViews.has(route.view)) { closeOverlay(route.query.from || 'home'); return; }
    }
    if (typing) return;
    if (event.target.matches?.('[role="button"]') && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault(); event.target.click(); return;
    }
    if (route.view === 'slides' && slideState) {
      if (event.key === 'ArrowLeft') { event.preventDefault(); paintSlide(slideState.index - 1); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); paintSlide(slideState.index + 1); }
      return;
    }
    if (route.view === 'cards') {
      const card = flashcardMap.get(route.parts[1]) || flashcards[0];
      if (!card) return;
      const idx = flashcards.findIndex(c => c.id === card.id);
      const from = route.query.from || 'mayuan';
      if (event.key === 'ArrowLeft' && idx > 0) navigate('#/cards/' + flashcards[idx - 1].id + '?from=' + from);
      else if (event.key === 'ArrowRight' && idx < flashcards.length - 1) navigate('#/cards/' + flashcards[idx + 1].id + '?from=' + from);
      return;
    }
    if (route.view === 'quiz' && quizSession && !quizSession.done) {
      const i = quizSession.index;
      const q = quizSession.questions[i];
      if (!quizSession.answers[i]) {
        const key = event.key.toUpperCase();
        if (q.type === 'choice') {
          const idx = /^[A-D]$/.test(key) ? key.charCodeAt(0) - 65 : (/^[1-4]$/.test(key) ? Number(key) - 1 : -1);
          const opt = q.opts[idx];
          if (opt) { quizSession.picks[i] = opt[0]; paintQuizContent(); }
        } else if (key === '1' || key === '√' || key === 'T') {
          quizSession.picks[i] = '√'; paintQuizContent();
        } else if (key === '2' || key === '×' || key === 'F') {
          quizSession.picks[i] = '×'; paintQuizContent();
        }
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (quizSession.answers[i]) {
          if (i >= quizSession.questions.length - 1) quizSession.done = true;
          else quizSession.index += 1;
          paintQuizContent(); scrollQuizTop();
        } else if (quizSession.picks[i]) {
          document.querySelector('[data-action="quiz-submit"]')?.click();
        }
      }
    }
  });

  /* ---------- 移动端侧栏 ---------- */
  document.getElementById('menu-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('open');
    document.getElementById('sidebar-backdrop')?.classList.toggle('show');
  });
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('search-btn')?.addEventListener('click', openSearch);
  document.getElementById('profile-btn')?.addEventListener('click', () => {
    const input = window.prompt('设置本机显示的昵称（只保存在这台设备，不会上传）', displayName());
    if (input === null) return;
    const next = input.trim().slice(0, 12);
    state.nickname = next && next !== '同学' ? next : '';
    saveState();
    paintProfile();
    showToast(state.nickname ? '昵称只保存在这台设备' : '已恢复为「同学」');
  });

  /* ---------- 初始化 ---------- */
  function init() {
    buildSearchIndex();
    paintProfile();
    if (!location.hash) history.replaceState(null, '', '#/');
    window.addEventListener('hashchange', render);
    render();
  }
  init();
})();
