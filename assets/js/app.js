/* 별자리 운명서 — 화면 흐름·입력 스텝·결과 렌더링 */
(function () {
  'use strict';

  // 콘솔 에러 점검용 수집기 (화면에는 쓰지 않음)
  window.__errs = window.__errs || [];
  window.addEventListener('error', function (e) { window.__errs.push(String(e.message || e.error || 'error')); });
  window.addEventListener('unhandledrejection', function (e) { window.__errs.push('rejection: ' + String(e.reason)); });

  var DATA = window.MYUNGI_DATA;
  var E = window.SajuEngine;
  var I = window.MYUNGI_INTERP;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmtD(d) { return d.y + '.' + pad2(d.m) + '.' + pad2(d.d); }
  function fmtDots(y, m, d) { return y + '.' + pad2(m) + '.' + pad2(d); }

  /* ───────────── 별하늘 캔버스 ───────────── */
  function initSky() {
    var c = $('#sky');
    if (!c || !c.getContext) return;
    var ctx = c.getContext('2d');
    var w = 0, h = 0, dpr = 1, stars = [], cons = [], raf = null;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var seed = 20270101;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      make();
    }
    function make() {
      seed = 20270101;
      stars = [];
      var n = Math.min(230, Math.max(90, Math.floor(w * h / 8200)));
      for (var i = 0; i < n; i++) {
        stars.push({ x: rnd() * w, y: rnd() * h, r: rnd() * 1.3 + .3, a: rnd() * .55 + .18, s: rnd() * .0016 + .0005, p: rnd() * 6.28, g: rnd() < .34 });
      }
      cons = [];
      var clusters = [
        { cx: w * 0.10, cy: Math.min(h * 0.30, 300), sx: Math.min(w * 0.16, 180), sy: Math.min(h * 0.22, 220), n: 6 },
        { cx: w * 0.90, cy: Math.min(h * 0.24, 260), sx: Math.min(w * 0.15, 170), sy: Math.min(h * 0.26, 230), n: 6 },
        { cx: w * 0.80, cy: h * 0.72, sx: Math.min(w * 0.15, 180), sy: Math.min(h * 0.2, 200), n: 5 }
      ];
      clusters.forEach(function (cl) {
        if (w < 520 && cl.cx > w * 0.6) return;
        var pts = [];
        for (var i = 0; i < cl.n; i++) pts.push({ x: cl.cx + (rnd() - .5) * 2 * cl.sx, y: cl.cy + (rnd() - .5) * 2 * cl.sy, r: rnd() * 1.2 + .9 });
        cons.push(pts);
      });
    }
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      // 성좌 선
      cons.forEach(function (pts) {
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.strokeStyle = 'rgba(217,180,102,.17)'; ctx.lineWidth = 1; ctx.stroke();
        pts.forEach(function (p) {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
          ctx.fillStyle = 'rgba(236,214,160,.85)'; ctx.fill();
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, 6.2832);
          ctx.fillStyle = 'rgba(217,180,102,.10)'; ctx.fill();
        });
      });
      // 별
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var tw = reduce ? 1 : (.68 + .32 * Math.sin(t * s.s + s.p));
        var a = s.a * tw;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832);
        ctx.fillStyle = s.g ? 'rgba(236,210,150,' + a.toFixed(3) + ')' : 'rgba(222,232,247,' + a.toFixed(3) + ')';
        ctx.fill();
        if (s.r > 1.15) {
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 3.6, 0, 6.2832);
          ctx.fillStyle = s.g ? 'rgba(217,180,102,.05)' : 'rgba(200,215,240,.04)';
          ctx.fill();
        }
      }
      if (!reduce) raf = window.requestAnimationFrame(draw);
    }
    var to = null;
    window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(resize, 160); });
    resize();
    raf = window.requestAnimationFrame(draw);
  }

  /* ───────────── 상태 ───────────── */
  var S = {
    mode: 'saju',
    step: 0,
    ans: { name: '', gender: null, cal: 'solar', isLeap: false, digits: '', hourIndex: null, hourChosen: false, theme: null },
    result: null,
    view: null
  };
  var STEP_TOTAL = 5;

  function resetState() {
    S.mode = 'saju'; S.step = 0;
    S.ans = { name: '', gender: null, cal: 'solar', isLeap: false, digits: '', hourIndex: null, hourChosen: false, theme: null };
    S.result = null; S.view = null;
  }

  function showScreen(name) {
    $$('.screen').forEach(function (s) { s.classList.remove('is-active'); });
    var t = $('#screen-' + name);
    if (t) t.classList.add('is-active');
    window.scrollTo(0, 0);
  }

  /* ───────────── 토스트 ───────────── */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-show'); }, 2200);
  }

  /* ───────────── 스텝 정의 ───────────── */
  var STEPS = [
    { eyebrow: 'STEP 1 · 이름', title: '어떻게 불러드릴까요?', hint: '이름이나 닉네임을 알려주면 운명서 표지에 새겨드려요. 비워두고 넘어가도 괜찮아요.' },
    { eyebrow: 'STEP 2 · 성별', title: '성별을 알려주세요', hint: '대운이 흐르는 방향과 자미두수 명반의 구성에 쓰여요.' },
    { eyebrow: 'STEP 3 · 생년월일', title: '생년월일을 알려주세요', hint: '양력·음력을 고르고 숫자만 입력하면 YYYY.MM.DD로 자동으로 맞춰져요.' },
    { eyebrow: 'STEP 4 · 태어난 시간', title: '태어난 시간을 알려주세요', hint: '두 시간 단위의 시진(時辰)이면 충분해요. 모르면 ‘모름’을 선택해 주세요.' },
    { eyebrow: 'STEP 5 · 궁금한 것', title: '지금 가장 궁금한 건 뭔가요?', hint: '고른 테마에 맞는 궁을 무료 해석으로 먼저 열어드려요.' }
  ];

  /* ───────────── 스텝 렌더 ───────────── */
  function renderStep() {
    var st = STEPS[S.step];
    $('#step-eyebrow').textContent = st.eyebrow;
    $('#step-title').textContent = st.title;
    $('#step-hint').textContent = st.hint;
    $('#step-error').textContent = '';
    $('#step-count').textContent = (S.step + 1) + ' / ' + STEP_TOTAL;
    $('#progress-bar').style.width = Math.round((S.step + 1) / STEP_TOTAL * 100) + '%';
    $('#btn-next').textContent = S.step === STEP_TOTAL - 1 ? '운명서 펼치기' : '응, 입력했어!';

    var box = $('#step-control');
    box.innerHTML = '';
    if (S.step === 0) buildNameStep(box);
    else if (S.step === 1) buildGenderStep(box);
    else if (S.step === 2) buildBirthStep(box);
    else if (S.step === 3) buildHourStep(box);
    else buildThemeStep(box);
  }

  function buildNameStep(box) {
    var input = document.createElement('input');
    input.id = 'in-name';
    input.className = 'big-input';
    input.type = 'text';
    input.maxLength = 12;
    input.placeholder = '이름 또는 닉네임 (선택)';
    input.autocomplete = 'off';
    input.value = S.ans.name || '';
    input.addEventListener('input', function () { S.ans.name = input.value; });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nextStep(); } });
    box.appendChild(input);
    setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }

  function buildGenderStep(box) {
    var grid = document.createElement('div');
    grid.className = 'opt-grid';
    [{ v: 'F', l: '여성', s: '坤 · 음의 결', i: '☽' }, { v: 'M', l: '남성', s: '乾 · 양의 결', i: '☀' }].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn' + (S.ans.gender === o.v ? ' is-on' : '');
      b.innerHTML = '<span class="opt-ico">' + o.i + '</span>' + o.l + '<small>' + o.s + '</small>';
      b.addEventListener('click', function () {
        S.ans.gender = o.v;
        $$('.opt-btn', grid).forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        $('#step-error').textContent = '';
      });
      grid.appendChild(b);
    });
    box.appendChild(grid);
  }

  /* 날짜 입력 */
  function parseDigits(digits) {
    if (!digits || digits.length !== 8) return null;
    return { y: +digits.slice(0, 4), m: +digits.slice(4, 6), d: +digits.slice(6, 8) };
  }
  function formatDigits(digits) {
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) return digits.slice(0, 4) + '.' + digits.slice(4);
    return digits.slice(0, 4) + '.' + digits.slice(4, 6) + '.' + digits.slice(6, 8);
  }

  function validateBirth(showError) {
    var p = parseDigits(S.ans.digits);
    var err = '', hint = '', isErr = false;
    if (!p) {
      err = ''; hint = S.ans.digits.length ? '여덟 자리 숫자로 YYYY.MM.DD까지 입력해 주세요.' : '';
    } else if (p.y < 1930 || p.y > 2026) {
      err = '출생 연도는 1930년 ~ 2026년 사이로 입력해 주세요.'; isErr = true;
    } else if (!E.isRealDate(p.y, p.m, p.d)) {
      err = '달력에 없는 날짜예요. 생년월일을 다시 확인해 주세요.'; isErr = true;
    } else if (S.ans.cal === 'lunar') {
      var leap = E.leapMonthOf(p.y);
      if (S.ans.isLeap && leap !== p.m) {
        err = leap ? p.y + '년의 윤달은 윤' + leap + '월이에요.' : p.y + '년에는 윤달이 없어요.'; isErr = true;
      } else {
        var c = E.lunarToSolar(p.y, p.m, p.d, S.ans.isLeap);
        if (!c.ok) { err = c.error; isErr = true; }
        else hint = '음력 ' + p.y + '.' + (S.ans.isLeap ? '윤' : '') + pad2(p.m) + '.' + pad2(p.d) + '  →  양력 ' + fmtD(c.solar);
      }
    } else {
      var c2 = E.solarToLunar(p.y, p.m, p.d);
      if (!c2.ok) { err = c2.error; isErr = true; }
      else hint = '양력 ' + fmtD(p) + '  →  음력 ' + c2.lunar.y + '.' + (c2.lunar.isLeap ? '윤' : '') + pad2(c2.lunar.m) + '.' + pad2(c2.lunar.d);
    }
    var hintEl = $('#convert-hint');
    if (hintEl) {
      hintEl.textContent = isErr ? err : hint;
      hintEl.classList.toggle('is-error', isErr);
    }
    var errEl = $('#step-error');
    if (errEl) {
      if (showError) errEl.textContent = err;
      else if (!err || !isErr) errEl.textContent = '';
    }
    return { ok: !err && !!p, error: err, parsed: p };
  }

  function buildBirthStep(box) {
    var row = document.createElement('div');
    row.className = 'date-row';
    var input = document.createElement('input');
    input.id = 'in-date';
    input.className = 'big-input';
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = 10;
    input.placeholder = '1999.01.01';
    input.autocomplete = 'off';
    input.value = formatDigits(S.ans.digits || '');
    row.appendChild(input);

    var seg = document.createElement('div');
    seg.className = 'seg';
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', '양력 음력 선택');
    [{ v: 'solar', l: '양력' }, { v: 'lunar', l: '음력' }].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = o.l;
      b.dataset.cal = o.v;
      b.className = S.ans.cal === o.v ? 'is-on' : '';
      b.addEventListener('click', function () {
        S.ans.cal = o.v;
        if (o.v === 'solar') S.ans.isLeap = false;
        $$('button', seg).forEach(function (x) { x.classList.toggle('is-on', x.dataset.cal === S.ans.cal); });
        updateLeapUI();
        validateBirth(false);
      });
      seg.appendChild(b);
    });
    row.appendChild(seg);
    box.appendChild(row);

    var leapRow = document.createElement('div');
    leapRow.className = 'leap-row';
    leapRow.id = 'leap-row';
    var segL = document.createElement('div');
    segL.className = 'seg seg-leap';
    segL.setAttribute('role', 'group');
    segL.setAttribute('aria-label', '평달 윤달 선택');
    [{ v: 0, l: '평달' }, { v: 1, l: '윤달' }].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = o.l;
      b.dataset.leap = String(o.v);
      b.addEventListener('click', function () {
        if (b.disabled) return;
        S.ans.isLeap = !!o.v;
        $$('button', segL).forEach(function (x) { x.classList.toggle('is-on', x.dataset.leap === String(S.ans.isLeap ? 1 : 0)); });
        validateBirth(false);
      });
      segL.appendChild(b);
    });
    leapRow.appendChild(segL);
    var note = document.createElement('span');
    note.id = 'leap-note';
    note.style.fontSize = '12px';
    note.style.color = 'var(--muted)';
    leapRow.appendChild(note);
    box.appendChild(leapRow);

    var hint = document.createElement('p');
    hint.id = 'convert-hint';
    hint.className = 'convert-hint';
    box.appendChild(hint);

    input.addEventListener('input', function () {
      var digits = input.value.replace(/\D/g, '').slice(0, 8);
      S.ans.digits = digits;
      var formatted = formatDigits(digits);
      if (input.value !== formatted) input.value = formatted;
      updateLeapUI();
      validateBirth(false);
    });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nextStep(); } });

    updateLeapUI();
    validateBirth(false);
    setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }

  function updateLeapUI() {
    var leapRow = $('#leap-row');
    if (!leapRow) return;
    leapRow.style.display = S.ans.cal === 'lunar' ? 'flex' : 'none';
    if (S.ans.cal !== 'lunar') return;
    var p = parseDigits(S.ans.digits);
    var leapBtn = leapRow.querySelector('button[data-leap="1"]');
    var note = $('#leap-note');
    var hasLeap = p && p.y >= 1900 && p.y <= 2100 ? E.leapMonthOf(p.y) : 0;
    if (p && p.y >= 1900 && p.y <= 2100) {
      note.textContent = hasLeap ? p.y + '년은 윤' + hasLeap + '월이 있는 해예요.' : p.y + '년은 윤달이 없어요.';
    } else {
      note.textContent = '연도를 입력하면 윤달 여부를 확인해 드려요.';
    }
    if (leapBtn) {
      var disable = !p || !hasLeap;
      leapBtn.disabled = disable;
      if (disable && S.ans.isLeap) S.ans.isLeap = false;
    }
    $$('button', leapRow.querySelector('.seg-leap')).forEach(function (x) {
      x.classList.toggle('is-on', x.dataset.leap === String(S.ans.isLeap ? 1 : 0));
    });
  }

  function buildHourStep(box) {
    var grid = document.createElement('div');
    grid.className = 'hour-grid';
    DATA.HOURS.forEach(function (h) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hour-btn' + (S.ans.hourChosen && S.ans.hourIndex === h.idx ? ' is-on' : '');
      b.innerHTML = '<b>' + h.name + '</b><small>' + h.range + '</small>';
      b.addEventListener('click', function () {
        S.ans.hourIndex = h.idx;
        S.ans.hourChosen = true;
        $$('.hour-btn', grid).forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        var u = $('.hour-unknown', box); if (u) u.classList.remove('is-on');
        $('#step-error').textContent = '';
      });
      grid.appendChild(b);
    });
    box.appendChild(grid);
    var unk = document.createElement('button');
    unk.type = 'button';
    unk.className = 'hour-unknown' + (S.ans.hourChosen && S.ans.hourIndex === null ? ' is-on' : '');
    unk.innerHTML = '<span>◌</span><span>모름 — 태어난 시간을 몰라요</span>';
    unk.addEventListener('click', function () {
      S.ans.hourIndex = null;
      S.ans.hourChosen = true;
      $$('.hour-btn', grid).forEach(function (x) { x.classList.remove('is-on'); });
      unk.classList.add('is-on');
      $('#step-error').textContent = '';
    });
    box.appendChild(unk);
  }

  function buildThemeStep(box) {
    var grid = document.createElement('div');
    grid.className = 'theme-grid';
    DATA.THEMES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-btn' + (S.ans.theme === t.key ? ' is-on' : '');
      b.innerHTML = '<span class="ico">' + t.icon + '</span><span><b>' + t.label + '</b><small>' + t.sub + '</small></span>';
      b.addEventListener('click', function () {
        S.ans.theme = t.key;
        $$('.theme-btn', grid).forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        $('#step-error').textContent = '';
      });
      grid.appendChild(b);
    });
    box.appendChild(grid);
  }

  /* ───────────── 스텝 이동 ───────────── */
  function nextStep() {
    var errEl = $('#step-error');
    if (S.step === 0) {
      S.ans.name = ($('#in-name') ? $('#in-name').value : S.ans.name || '').trim().slice(0, 12);
      S.step = 1; renderStep(); window.scrollTo(0, 0); return;
    }
    if (S.step === 1) {
      if (!S.ans.gender) { errEl.textContent = '성별을 선택해 주세요.'; return; }
      S.step = 2; renderStep(); window.scrollTo(0, 0); return;
    }
    if (S.step === 2) {
      var v = validateBirth(true);
      if (!v.ok) {
        if (!errEl.textContent) errEl.textContent = '생년월일을 여덟 자리로 모두 입력해 주세요.';
        return;
      }
      S.step = 3; renderStep(); window.scrollTo(0, 0); return;
    }
    if (S.step === 3) {
      if (!S.ans.hourChosen) { errEl.textContent = '태어난 시간을 모르면 ‘모름’을 선택해 주세요.'; return; }
      S.step = 4; renderStep(); window.scrollTo(0, 0); return;
    }
    if (S.step === 4) {
      if (!S.ans.theme) { errEl.textContent = '가장 궁금한 테마를 하나 골라 주세요.'; return; }
      finish();
    }
  }

  function prevStep() {
    if (S.step === 0) { showScreen('home'); return; }
    S.step -= 1; renderStep(); window.scrollTo(0, 0);
  }

  /* ───────────── 계산 → 결과 ───────────── */
  var loadTimer = null, loadMsgTimer = null;
  function finish() {
    var p = parseDigits(S.ans.digits);
    var payload = {
      name: S.ans.name || '',
      gender: S.ans.gender,
      cal: S.ans.cal,
      isLeap: S.ans.cal === 'lunar' && S.ans.isLeap,
      y: p.y, m: p.m, d: p.d,
      hourIndex: S.ans.hourChosen ? S.ans.hourIndex : null,
      theme: S.ans.theme
    };
    showScreen('loading');
    var msgs = ['사주팔자 여덟 글자를 세우고 있어요', '자미두수 12궁에 별을 앉히고 있어요', '2027년의 흐름을 읽고 있어요'];
    var mi = 0;
    var sub = $('#loading-sub'); if (sub) sub.textContent = msgs[0];
    clearInterval(loadMsgTimer);
    loadMsgTimer = setInterval(function () { mi = (mi + 1) % msgs.length; if (sub) sub.textContent = msgs[mi]; }, 520);
    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () {
      clearInterval(loadMsgTimer);
      var res = null;
      try { res = E.compute(payload); } catch (e) { res = { ok: false, errors: ['계산 중 문제가 생겼어요: ' + e.message] }; }
      if (!res.ok) {
        showScreen('step');
        $('#step-error').textContent = (res.errors && res.errors[0]) || '입력을 다시 확인해 주세요.';
        return;
      }
      S.result = res;
      try { S.view = I.buildAll(res); } catch (e) {
        showScreen('step');
        $('#step-error').textContent = '해석을 만드는 중 문제가 생겼어요: ' + e.message;
        return;
      }
      renderResult();
      showScreen('result');
      window.scrollTo(0, 0);
    }, 1150);
  }

  /* ───────────── 결과 렌더 ───────────── */
  function pillarHTML(p) {
    var color = DATA.OHAENG[p.ganO].color, colorZ = DATA.OHAENG[p.zhiO].color;
    if (!p.included) {
      return '<div class="pillar unknown"><div class="plabel">시주</div><div class="psipsin">—</div>' +
        '<div class="pchar gan" style="opacity:.4">?</div><div class="pchar zhi" style="opacity:.4">?</div>' +
        '<div class="pnote">시간 모름</div></div>';
    }
    return '<div class="pillar ' + (p.key === 'day' ? 'day' : '') + '">' +
      '<div class="plabel">' + p.label + '</div>' +
      '<div class="psipsin">' + esc(p.sipsinGan) + '</div>' +
      '<div class="pchar gan" style="color:' + color + '">' + p.gan + '<small>' + p.ganH + '</small></div>' +
      '<div class="pchar zhi" style="color:' + colorZ + '">' + p.zhi + '<small>' + p.zhiH + '</small></div>' +
      '<div class="pnote">' + (p.key === 'day' ? '일간' : esc(p.sipsinZhi[0] || '')) + '</div>' +
      '</div>';
  }

  function ohaengHTML(saju) {
    var c = saju.ohaeng.counts, total = Math.max(1, saju.ohaeng.total);
    return DATA.OHAENG_ORDER.map(function (k) {
      var n = c[k], pct = Math.round(n / total * 100), o = DATA.OHAENG[k];
      return '<div class="oh-row"><span class="oh-name">' + k + '<i>' + o.hanja + '</i></span>' +
        '<span class="oh-track"><span class="oh-fill" style="width:' + Math.max(n ? 6 : 0, pct) + '%;background:' + o.color + '"></span></span>' +
        '<span class="oh-num">' + n + '</span></div>';
    }).join('');
  }

  function daeunHTML(daeun) {
    if (!daeun) return '<div class="card"><h3 class="card-title">대운(大運) <small>10년 큰 흐름</small></h3><p class="body-text">대운을 계산하지 못했어요.</p></div>';
    var cur = daeun.current2027;
    var items = daeun.items.map(function (it) {
      var isCur = cur && it.startYear === cur.startYear;
      return '<div class="dy ' + (isCur ? 'is-cur' : '') + '"><b>' + it.ganzhiH + '</b>' +
        '<small>' + it.startAge + '–' + it.endAge + '세</small>' +
        '<small>' + it.startYear + '~' + it.endYear + '</small>' +
        (isCur ? '<span class="cur-tag">2027 현재</span>' : '') + '</div>';
    }).join('');
    return '<div class="card"><h3 class="card-title">대운(大運) <small>10년마다 바뀌는 큰 흐름</small></h3>' +
      '<div class="daeun-meta"><span>진행 방향 <b>' + daeun.direction + '</b></span><span>·</span>' +
      '<span>첫 대운 <b>' + daeun.startAge + '세</b> 무렵 시작 (' + esc(daeun.startSolar) + ')</span>' +
      (cur ? '<span>·</span><span>2027년은 <b>' + cur.ganzhiH + ' 대운 (' + cur.startAge + '–' + cur.endAge + '세)</b></span>' : '') +
      '</div><div class="daeun-strip">' + items + '</div></div>';
  }

  var ZW_POS = { '巳': 0, '午': 1, '未': 2, '申': 3, '酉': 7, '戌': 11, '亥': 15, '子': 14, '丑': 13, '寅': 12, '卯': 4, '辰': 8 };

  function zwCellHTML(p, isSoul, isTheme) {
    var pos = ZW_POS[p.branchHanja];
    if (pos === undefined) pos = 0;
    var row = Math.floor(pos / 4) + 1, col = (pos % 4) + 1;
    var stars = p.majorStars.map(function (s) {
      var b = DATA.BRIGHTNESS(s.brightness);
      return '<span class="star">' + s.name + '<span class="b">' + b.label + '</span>' +
        (s.mutagen ? '<span class="m m-' + s.mutagen + '">' + s.mutagen + '</span>' : '') + '</span>';
    }).join('');
    var minors = p.minorStars.concat(p.adjectiveStars).map(function (s) { return s.name.replace(/\(.*\)/, ''); }).slice(0, 3).join(' ');
    var label = I.palaceLabel(p.name);
    return '<button class="zw-cell' + (isSoul ? ' is-soul' : '') + (isTheme ? ' is-theme' : '') + '" type="button" data-idx="' + p.index + '" ' +
      'style="grid-row:' + row + ';grid-column:' + col + '" aria-label="' + label + ' 자세히 보기">' +
      '<span class="zh"><span>' + label + '</span><i>' + p.earthlyBranch + '</i></span>' +
      '<span class="st">' + (stars || '<span class="star" style="opacity:.38;font-size:10px">무주성</span>') + '</span>' +
      '<span class="minor">' + esc(minors) + '</span>' +
      (p.decadalRange ? '<span class="zb">' + p.decadalRange.join('–') + '</span>' : '') +
      (p.isBodyPalace ? '<span class="bd">✦신궁</span>' : '') +
      '</button>';
  }

  function readingCardHTML(x, blueFirst) {
    var tags = x.tags && x.tags.length ? '<div class="rc-tags">' + x.tags.map(function (t, i) {
      return '<span class="rc-tag' + (i === 0 && !blueFirst ? '' : ' blue') + '">' + esc(t) + '</span>';
    }).join('') + '</div>' : '';
    var paras = (x.paragraphs || []).map(function (p) {
      if (p.indexOf('주의할 점') === 0) return '<p class="caution">' + esc(p).replace('주의할 점 — ', '<b>주의할 점</b> — ') + '</p>';
      return '<p>' + esc(p) + '</p>';
    }).join('');
    return '<article class="reading-card"><div class="rc-head"><h3 class="rc-title">' + esc(x.title) + '</h3>' +
      '<span class="rc-hanja">' + esc(x.hanja || '') + '</span>' +
      '<span class="rc-branch">' + esc(x.branch + (x.branchHanja ? '(' + x.branchHanja + ')' : '')) + ' 자리</span></div>' +
      tags + paras + '</article>';
  }

  function monthBlockHTML(locked) {
    var months = locked.monthly || [];
    if (!months.length) return '';
    var rows = months.map(function (m, i) {
      return '<div class="lv-item' + (i === 0 ? ' is-clear' : '') + '"><b>' + m.month + '월 · ' + m.ganzhi + '</b> — ' + esc(m.text) + '</div>';
    }).join('');
    return '<div class="locked-block"><div class="lb-head"><h4 class="lb-title">2027 월별 흐름 · 12달</h4><span class="lb-badge">잠금</span></div>' +
      '<p class="lb-desc">1월은 이렇게 시작해요. 2월부터 12월까지의 월별 흐름은 심화 리포트에서 이어집니다.</p>' +
      '<div class="lock-veil is-blurred">' + rows + '<div class="lv-fade"></div>' +
      '<div class="lv-lock"><span>✦ 나머지 11달은 심화 리포트에서</span></div></div></div>';
  }

  function loveBlockHTML(locked) {
    var love = locked.loveMonths || [];
    var rows;
    if (love.length) {
      rows = love.map(function (l, i) {
        return '<div class="lv-item' + (i === 0 ? ' is-clear' : '') + '"><b>' + l.month + '월 · ' + l.ganzhi + '</b> — ' + esc(l.text) + '</div>';
      }).join('');
    } else {
      rows = '<div class="lv-item is-clear">올해는 부처궁의 월별 신호가 잔잔한 해예요. 대신 복덕궁·천이궁 쪽에서 인연의 실마리가 열리는 달을 심화 리포트에서 짚어드려요.</div>';
    }
    return '<div class="locked-block"><div class="lb-head"><h4 class="lb-title">연애·관계가 움직이는 달</h4><span class="lb-badge">잠금</span></div>' +
      '<p class="lb-desc">부처궁(배우자궁)에 월명궁이 들거나 사화(祿·權·科)가 걸리는 달을 골랐어요 · 후보 ' + love.length + '곳</p>' +
      '<div class="lock-veil is-blurred">' + rows + '<div class="lv-fade"></div>' +
      '<div class="lv-lock"><span>✦ 연애 전환 시기 전체 보기</span></div></div></div>';
  }

  function decadeBlockHTML(locked) {
    var dcs = (locked.decades || []).slice();
    if (!dcs.length) return '';
    dcs.sort(function (a, b) { return (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0); });
    var rows = dcs.map(function (d) {
      return '<div class="lv-item' + (d.isCurrent ? ' is-clear' : '') + '"><b>' + (d.isCurrent ? '지금 · ' : '') + d.ageRange[0] + '–' + d.ageRange[1] + '세 (' + d.yearRange[0] + '–' + d.yearRange[1] + ')</b> — ' + esc(d.text) + '</div>';
    }).join('');
    return '<div class="locked-block"><div class="lb-head"><h4 class="lb-title">향후 10년 대한(大限) 지도</h4><span class="lb-badge">잠금</span></div>' +
      '<p class="lb-desc">2027년이 속한 대운은 열어두었어요. 앞으로의 대운과 지나온 대운의 흐름은 심화 리포트에서 이어집니다.</p>' +
      '<div class="lock-veil is-blurred">' + rows + '<div class="lv-fade"></div>' +
      '<div class="lv-lock"><span>✦ 10년 지도 전체 보기</span></div></div></div>';
  }

  function ctaHTML() {
    return '<div class="cta-card">' +
      '<p class="cta-kicker">PREMIUM REPORT</p>' +
      '<h3 class="cta-title">잠긴 흐름을 끝까지 열어보고 싶다면</h3>' +
      '<p class="cta-desc">지금 바로 구매할 수 있는 실제 상품은 그로블의 「2027 신년 사주 화투패」예요. 6장의 화투패를 한 장씩 열며 2027년의 흐름을 읽는 인터랙티브 리포트입니다. 아래 두 심화 리포트는 오픈 준비 중이에요.</p>' +
      '<a class="prod-main" href="https://www.groble.im/products/kvJaFx" target="_blank" rel="noopener noreferrer">' +
      '<span class="pm-info"><b>2027 신년 사주 화투패 · 6장 개봉 인터랙티브</b><small>그로블에서 판매 중 · 6장 개봉형 사주 리포트</small><span class="pm-go">그로블에서 보기 →</span></span>' +
      '<span class="pm-price">3,000원</span></a>' +
      '<div class="prod-soon"><span><b>한입사주 라이트 리포트</b><small>3파트 요약 · 오픈 준비 중</small></span>' +
      '<span class="soon-right"><span class="soon-price">1,900원</span><span class="soon-badge">준비 중</span></span></div>' +
      '<div class="prod-soon"><span><b>자미두수 10년 심화 리포트</b><small>대한 상세 · 월별 흐름 · 연애 전환 시기 · 오픈 준비 중</small></span>' +
      '<span class="soon-right"><span class="soon-price">9,900원</span><span class="soon-badge">준비 중</span></span></div>' +
      '<p class="cta-note">※ 결제는 그로블 페이지에서 안전하게 이뤄지며, 이 페이지는 생년월일을 서버로 보내지 않아요. 심화 리포트 두 종은 상품이 열리면 이 자리에서 바로 연결돼요.</p>' +
      '</div>';
  }

  function renderResult() {
    var r = S.result, v = S.view, z = r.ziwei, sj = v.saju, zw = v.ziwei, info = zw.info;
    var name = r.input.name ? esc(r.input.name) + '님' : '당신';
    var timeChip = r.input.timeKnown ? r.input.hourName + '(' + r.saju.pillars[3].ganzhiH + '시)' : '시간 모름 · 오시 기준 참고';
    var meta = [
      '<span class="meta-chip gold">' + r.solarText + '</span>',
      '<span class="meta-chip">' + r.lunarText + (r.lunar.isLeap ? ' (윤달)' : '') + '</span>',
      '<span class="meta-chip">' + r.input.genderLabel + '</span>',
      '<span class="meta-chip">' + esc(timeChip) + '</span>',
      '<span class="meta-chip">' + esc(info.zodiac) + '띠 · ' + esc(info.sign) + '</span>',
      '<span class="meta-chip">' + esc(info.fiveElementsClass) + ' · 명주 ' + esc(info.soul) + '</span>'
    ].join('');
    var warn = r.warnings && r.warnings.length ? '<p class="sum-warn">' + esc(r.warnings.join(' ')) + '</p>' : '';

    /* 사주 섹션 */
    var pillars = sj.pillars.map(pillarHTML).join('');
    var groups = sj.sipsinGroups.map(function (g) {
      return '<span class="sp-chip">' + g.label + '<b>' + g.count + '</b></span>';
    }).join('');
    var sajuSec =
      '<section class="sec" id="sec-saju">' +
      '<div class="sec-head"><h2 class="sec-title">사주팔자<small>四柱八字</small></h2></div>' +
      '<p class="sec-desc">태어난 해·달·날·시의 천간과 지지, 여덟 글자. 절기(節氣) 기준으로 계산했어요.</p>' +
      '<div class="card"><div class="pillars">' + pillars + '</div>' +
      (r.input.timeKnown ? '' : '<p class="body-text" style="font-size:12.5px;color:#e8c993">태어난 시간을 몰라 시주는 비워두었어요. 오행 분포와 십성은 세 기둥(6글자) 기준이에요.</p>') +
      '</div>' +
      '<div class="card"><h3 class="card-title">일간(日干) <small>나를 대표하는 한 글자</small></h3>' +
      '<div class="ilgan-head"><span class="ilgan-hanja">' + esc(sj.ilganHanja) + '</span>' +
      '<span class="ilgan-title">' + esc(sj.dayMaster.h) + esc(sj.dayMaster.o) + ' — ' + esc(sj.ilganTitle) + '</span></div>' +
      '<p class="body-text">' + esc(sj.ilganText) + '</p></div>' +
      '<div class="card"><h3 class="card-title">오행 밸런스 <small>木 · 火 · 土 · 金 · 水</small></h3>' +
      ohaengHTML(sj) +
      '<div class="oh-lines"><p>' + esc(sj.ohaeng.strongLine) + '</p><p>' + esc(sj.ohaeng.weakLine) + '</p></div></div>' +
      '<div class="card"><h3 class="card-title">십성 요약 <small>나와 세상의 관계</small></h3>' +
      '<div class="sp-chips">' + groups + '</div>' +
      '<p class="body-text">가장 많은 기운은 <b style="color:#ecd9ae">' + esc(sj.sipsinTop) + '</b></p></div>' +
      '<div class="y2027"><div class="y-title"><span>2027 정미년 사주 총평</span><span class="y-tag">' + esc(sj.year2027.sipsin) + '</span></div>' +
      '<p>' + esc(sj.year2027.text) + '</p></div>' +
      daeunHTML(sj.daeun) +
      '</section>';

    /* 자미두수 섹션 */
    var soulP = z.palaces.filter(function (p) { return p.index === z.soulIndex; })[0];
    var themeP = z.palaces.filter(function (p) { return p.name === v.themePalaceName; })[0];
    var cells = z.palaces.map(function (p) {
      return zwCellHTML(p, p.index === z.soulIndex, themeP && p.index === themeP.index);
    }).join('');
    var center =
      '<div class="zw-center">' +
      '<div class="zc-title">命盤</div>' +
      '<div class="zc-sub">' + fmtDots(r.solar.y, r.solar.m, r.solar.d) + ' · ' + (r.input.timeKnown ? r.input.hourName : '오시 기준 참고') + '<br>' +
      r.lunar.y + '.' + (r.lunar.isLeap ? '윤' : '') + pad2(r.lunar.m) + '.' + pad2(r.lunar.d) + ' (음력)</div>' +
      '<div class="zc-tags"><span>' + esc(info.fiveElementsClass) + '</span><span>명주 ' + esc(info.soul) + '</span><span>신주 ' + esc(info.body) + '</span></div>' +
      '<div class="zc-hint">궁을 누르면 해석이 열려요</div>' +
      '</div>';
    var ziweiSec =
      '<section class="sec" id="sec-ziwei">' +
      '<div class="sec-head"><h2 class="sec-title">자미두수 12궁 명반<small>紫微斗數 命盤</small></h2></div>' +
      '<p class="sec-desc">12개의 궁과 14주성. 궁을 누르면 그 자리의 뜻과 별의 해석이 열려요.</p>' +
      '<div class="card"><div class="zw-grid">' + cells + center + '</div>' +
      '<div class="zw-legend"><span><b class="lg-soul">■</b> 명궁 (타고난 나)</span>' +
      '<span><b class="lg-theme">■</b> 관심 테마 궁 · ' + esc(I.palaceLabel(v.themePalaceName)) + '</span>' +
      '<span>✦ 신궁(身宮) = 몸의 별이 앉은 궁</span><span>숫자 = 대한 나이 구간</span>' +
      '<span>록·권·과·기 = 생년 사화(四化)</span></div></div>' +
      '<div class="y2027"><div class="y-title"><span>2027 정미년 자미두수 흐름</span><span class="y-tag">유년 명궁 ' + esc(I.palaceLabel(zw.z2027.hostPalace || '')) + '</span></div>' +
      '<p>' + esc(zw.z2027.text) + '</p></div>' +
      '<div class="sec-head" style="margin-top:24px"><h3 class="sec-title" style="font-size:19px">지금 열어드린 두 궁<small>무료 해석</small></h3></div>' +
      '<p class="sec-desc">‘' + esc(v.theme.label) + '’ 테마를 골라서 ' + esc(I.palaceLabel(v.themePalaceName)) + '을 먼저 열었어요. 명궁은 누구나 무료로 열려요.</p>' +
      '<div class="reading-grid">' + readingCardHTML(zw.soul, false) + readingCardHTML(zw.theme, true) + '</div>' +
      '</section>';

    /* 심화(잠금) 섹션 */
    var reportSec =
      '<section class="sec" id="sec-report">' +
      '<div class="sec-head"><h2 class="sec-title">심화 리포트<small>PREMIUM</small></h2></div>' +
      '<div class="card card-gold" style="text-align:center;padding-top:24px">' +
      '<div class="lock-banner"><div class="lock-icon">✦</div>' +
      '<h3 class="lock-title">무료로 본 곳까지가 오늘의 별자리예요</h3>' +
      '<p class="lock-sub">2027년의 달별 흐름, 연애가 움직이는 달, 앞으로 10년 대한(大限)의 지도는 심화 리포트에서 이어집니다.</p></div>' +
      monthBlockHTML(v.locked) + loveBlockHTML(v.locked) + decadeBlockHTML(v.locked) +
      ctaHTML() +
      '</div></section>';

    /* 공유 섹션 */
    var shareSec =
      '<section class="sec" id="sec-share">' +
      '<div class="sec-head"><h2 class="sec-title">결과 공유 카드<small>SHARE</small></h2></div>' +
      '<p class="sec-desc">아래 요약을 복사해 친구에게 보내보세요. 마크다운 없이 깔끔한 글만 담겨 있어요.</p>' +
      '<div class="card"><pre class="share-pre" id="share-text">' + esc(v.shareText) + '</pre>' +
      '<div class="share-actions"><button class="btn-gold" id="btn-copy" type="button">✦ 결과 요약 복사하기</button>' +
      '<button class="btn-outline" id="btn-again" type="button">처음부터 다시 보기</button></div></div>' +
      '<p class="result-foot">재미로 보는 운세·명리 참고 콘텐츠입니다. 입력한 생년월일은 이 기기 안에서만 계산되며 서버에 저장되지 않았어요.<br>별자리 운명서 · by 에디터 수아</p>' +
      '</section>';

    var html =
      '<section id="sec-summary" class="sum-hero">' +
      '<p class="sum-eyebrow">2027 신년 운명서</p>' +
      '<h1 class="sum-name">' + esc(v.greeting) + '</h1>' +
      '<div class="sum-meta">' + meta + '</div>' +
      '<p class="sum-line">' + esc(v.oneLiner) + '</p>' + warn +
      '</section>' +
      sajuSec + ziweiSec + reportSec + shareSec;

    var body = $('#result-body');
    body.innerHTML = html;

    /* 이벤트 연결 */
    $$('.zw-cell', body).forEach(function (cell) {
      cell.addEventListener('click', function () { openSheet(+cell.dataset.idx); });
    });
    var copyBtn = $('#btn-copy', body);
    if (copyBtn) copyBtn.addEventListener('click', copyShare);
    var againBtn = $('#btn-again', body);
    if (againBtn) againBtn.addEventListener('click', function () { resetState(); showScreen('home'); });
    initNavObserver();
  }

  /* ───────────── 궁 상세 시트 ───────────── */
  function openSheet(index) {
    var z = S.result.ziwei;
    var p = z.palaces.filter(function (x) { return x.index === index; })[0];
    if (!p) return;
    var themeP = z.palaces.filter(function (x) { return x.name === S.view.themePalaceName; })[0];
    var isFree = p.index === z.soulIndex || (themeP && p.index === themeP.index);
    var d = isFree ? I.palaceFull(p, z) : I.palaceBrief(p, z);
    var tags = (d.tags || []).map(function (t, i) {
      return '<span class="sh-tag' + (i === 0 ? '' : ' blue') + '">' + esc(t) + '</span>';
    }).join('');
    var paras = (d.paragraphs || []).map(function (x) {
      if (x.indexOf('주의할 점') === 0) return '<p class="caution">' + esc(x).replace('주의할 점 — ', '<b>주의할 점</b> — ') + '</p>';
      return '<p>' + esc(x) + '</p>';
    }).join('');
    var range = p.decadalRange ? ' · 대한 ' + p.decadalRange.join('–') + '세' : '';
    $('#sheet-body').innerHTML =
      '<p class="sh-hanja">' + esc(d.hanja || '') + (isFree ? ' · 무료 해석' : '') + '</p>' +
      '<h3 class="sh-title">' + esc(d.title) + '</h3>' +
      '<p class="sh-branch">' + esc(p.heavenlyStem + p.earthlyBranch) + ' 자리' + range + (p.isBodyPalace ? ' · 신궁(身宮)' : '') + '</p>' +
      (tags ? '<div class="sh-tags">' + tags + '</div>' : '') +
      paras +
      '<p class="sh-note">재미로 보는 명리 참고 콘텐츠 · 별자리 운명서</p>';
    var sheet = $('#sheet');
    sheet.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    $('#sheet').hidden = true;
    document.body.style.overflow = '';
  }

  /* ───────────── 공유 복사 ───────────── */
  function copyShare() {
    var txt = S.view ? S.view.shareText : '';
    if (!txt) return;
    function done() { toast('결과 요약을 복사했어요 ✦'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(fallback);
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select(); ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else toast('복사가 막혀 있어요. 요약 글을 길게 눌러 복사해 주세요.');
      } catch (e) { toast('복사가 막혀 있어요. 요약 글을 길게 눌러 복사해 주세요.'); }
    }
  }

  /* ───────────── 목차 하이라이트 ───────────── */
  var navObs = null;
  function initNavObserver() {
    var nav = $('#result-nav');
    if (!nav || !('IntersectionObserver' in window)) return;
    var links = $$('a', nav);
    var sections = ['sec-summary', 'sec-saju', 'sec-ziwei', 'sec-report', 'sec-share'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!sections.length) return;
    if (navObs) { try { navObs.disconnect(); } catch (e) {} }
    links.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#sec-summary'); });
    navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        links.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#' + id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  /* ───────────── 초기화 ───────────── */
  function init() {
    initSky();

    $('#card-saju').addEventListener('click', function () { resetState(); S.mode = 'saju'; S.ans.theme = null; showScreen('step'); renderStep(); });
    $('#card-ziwei').addEventListener('click', function () { resetState(); S.mode = 'ziwei'; S.ans.theme = '2027'; showScreen('step'); renderStep(); });

    $('#btn-back').addEventListener('click', prevStep);
    $('#btn-prev').addEventListener('click', prevStep);
    $('#btn-next').addEventListener('click', nextStep);
    $('#btn-restart').addEventListener('click', function () { resetState(); showScreen('home'); });

    $('#sheet-close').addEventListener('click', closeSheet);
    $('#sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
    });

    // 목차 링크는 결과가 다시 그려져도 살아 있도록 문서 위임
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('#result-nav a') : null;
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      var t = document.getElementById(id);
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
