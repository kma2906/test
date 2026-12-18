/* ============================================================
   Дашборд HR-аналитики — логика, фильтрация, детализация
   Холдинг → Структура (дивизион) → Департамент → Работники
   ============================================================ */
(function () {
  'use strict';

  var DATA = window.HR_DATA;
  var PERIODS = DATA.periods;
  var RECORDS = DATA.records;

  // ---------- Форматтеры ----------
  var fmtRub0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  function rub(v) { return fmtRub0.format(Math.round(v)) + ' ₽'; }
  function rubM(v) { // млн ₽
    if (Math.abs(v) >= 1e6) return (v / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' млн ₽';
    if (Math.abs(v) >= 1e3) return (v / 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' тыс ₽';
    return rub(v);
  }
  function pct(v) { return v.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- Состояние ----------
  var state = {
    level: 'holding',        // holding | division | department | employee
    divisionId: '',          // выбранный дивизион
    departmentId: '',        // выбранный департамент
    employeeId: '',          // выбранный работник
    period: PERIODS[PERIODS.length - 1].id,
    search: ''
  };

  // ---------- Агрегация ----------
  function filteredRecords(periodOverride) {
    var pid = periodOverride || state.period;
    return RECORDS.filter(function (r) {
      if (r.calc.periodId !== pid) return false;
      if (state.divisionId && r.emp.divisionId !== state.divisionId) return false;
      if (state.departmentId && r.emp.departmentId !== state.departmentId) return false;
      if (state.employeeId && r.emp.id !== state.employeeId) return false;
      return true;
    });
  }

  function aggregate(recs) {
    var a = { count: recs.length, salary: 0, overtime: 0, bonusQuarter: 0, motKpi: 0, motProject: 0, vacation: 0, sick: 0, businessTrip: 0, accrued: 0, ndfl: 0, alimony: 0, deductions: 0, net: 0 };
    recs.forEach(function (r) {
      for (var k in r.calc) if (k !== 'periodId') a[k] += r.calc[k];
    });
    return a;
  }

  function groupsBy(key, recs) {
    var map = {};
    recs.forEach(function (r) {
      var g = key === 'division' ? r.emp.divisionId : key === 'department' ? r.emp.departmentId : r.emp.id;
      (map[g] = map[g] || []).push(r);
    });
    return map;
  }

  // ---------- DOM ----------
  var el = function (id) { return document.getElementById(id); };

  function initFilters() {
    var fp = el('fPeriod');
    PERIODS.slice().reverse().forEach(function (p) {
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.label; fp.appendChild(o);
    });
    fp.value = state.period;

    DATA.divisions.forEach(function (d) {
      var o = document.createElement('option'); o.value = d.id; o.textContent = d.name; el('fDiv').appendChild(o);
    });
    refreshDepOptions();

    fp.addEventListener('change', function () { state.period = fp.value; render(); });
    el('fDiv').addEventListener('change', function () {
      state.divisionId = this.value; state.departmentId = '';
      refreshDepOptions();
      state.level = state.divisionId ? 'division' : 'holding';
      state.employeeId = '';
      render();
    });
    el('fDep').addEventListener('change', function () {
      state.departmentId = this.value;
      if (this.value) {
        // найти дивизион департамента
        DATA.divisions.forEach(function (d) {
          d.departments.forEach(function (dep) { if (dep.id === state.departmentId) state.divisionId = d.id; });
        });
        el('fDiv').value = state.divisionId;
        refreshDepOptions();
        state.level = 'department';
      } else {
        state.level = state.divisionId ? 'division' : 'holding';
      }
      state.employeeId = '';
      render();
    });
    el('resetBtn').addEventListener('click', function () {
      state = { level: 'holding', divisionId: '', departmentId: '', employeeId: '', period: PERIODS[PERIODS.length - 1].id, search: '' };
      el('fPeriod').value = state.period; el('fDiv').value = ''; el('fDep').value = '';
      el('searchInput').value = '';
      refreshDepOptions();
      render();
    });
    el('searchInput').addEventListener('input', function () { state.search = this.value.trim().toLowerCase(); renderTable(); });
  }

  function refreshDepOptions() {
    var sel = el('fDep');
    sel.innerHTML = '<option value="">— Все департаменты —</option>';
    DATA.divisions.forEach(function (d) {
      if (state.divisionId && d.id !== state.divisionId) return;
      d.departments.forEach(function (dep) {
        var o = document.createElement('option'); o.value = dep.id; o.textContent = dep.name; sel.appendChild(o);
      });
    });
    sel.value = state.departmentId;
  }

  // ---------- Навигация (drill-down) ----------
  function drillDivision(divId) {
    state.divisionId = divId; state.departmentId = ''; state.employeeId = '';
    state.level = 'division';
    el('fDiv').value = divId; refreshDepOptions(); el('fDep').value = '';
    render();
  }
  function drillDepartment(depId) {
    DATA.divisions.forEach(function (d) {
      d.departments.forEach(function (dep) { if (dep.id === depId) state.divisionId = d.id; });
    });
    state.departmentId = depId; state.employeeId = '';
    state.level = 'department';
    el('fDiv').value = state.divisionId; refreshDepOptions(); el('fDep').value = depId;
    render();
  }
  function drillEmployee(empId) {
    state.employeeId = empId; state.level = 'employee';
    render();
  }
  function goBack() {
    if (state.level === 'employee') { state.employeeId = ''; state.level = state.departmentId ? 'department' : (state.divisionId ? 'division' : 'holding'); }
    else if (state.level === 'department') { state.departmentId = ''; state.level = state.divisionId ? 'division' : 'holding'; el('fDep').value = ''; }
    else if (state.level === 'division') { state.divisionId = ''; state.level = 'holding'; el('fDiv').value = ''; refreshDepOptions(); }
    render();
  }

  function currentEntityName() {
    if (state.level === 'employee') {
      var e = DATA.employees.find(function (x) { return x.id === state.employeeId; });
      return e ? e.fio + ' · ' + e.position : '';
    }
    if (state.level === 'department') {
      for (var i = 0; i < DATA.divisions.length; i++)
        for (var j = 0; j < DATA.divisions[i].departments.length; j++)
          if (DATA.divisions[i].departments[j].id === state.departmentId) return DATA.divisions[i].departments[j].name;
    }
    if (state.level === 'division') {
      var d = DATA.divisions.find(function (x) { return x.id === state.divisionId; });
      return d ? d.name : '';
    }
    return 'Холдинг (все подразделения)';
  }

  function renderCrumbs() {
    var parts = ['<button class="crumb-btn" data-nav="holding">🏛 Холдинг</button>'];
    if (state.divisionId) {
      var d = DATA.divisions.find(function (x) { return x.id === state.divisionId; });
      parts.push('›');
      parts.push(state.level === 'division'
        ? '<span class="crumb-current">' + esc(d.name) + '</span>'
        : '<button class="crumb-btn" data-nav="division" data-id="' + d.id + '">' + esc(d.name) + '</button>');
    }
    if (state.departmentId) {
      var dep = null;
      DATA.divisions.forEach(function (x) { x.departments.forEach(function (y) { if (y.id === state.departmentId) dep = y; }); });
      parts.push('›');
      parts.push(state.level === 'department'
        ? '<span class="crumb-current">' + esc(dep.name) + '</span>'
        : '<button class="crumb-btn" data-nav="department" data-id="' + dep.id + '">' + esc(dep.name) + '</button>');
    }
    if (state.employeeId) {
      var e = DATA.employees.find(function (x) { return x.id === state.employeeId; });
      parts.push('›');
      parts.push('<span class="crumb-current">👤 ' + esc(e.fio) + '</span>');
    }
    if (state.level !== 'holding') parts.unshift('<button class="back-btn" data-nav="back">← Назад</button>');
    var nav = el('crumbs');
    nav.innerHTML = parts.join(' ');
    nav.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-nav'), id = btn.getAttribute('data-id');
        if (act === 'holding') { state.divisionId = ''; state.departmentId = ''; state.employeeId = ''; state.level = 'holding'; el('fDiv').value = ''; refreshDepOptions(); render(); }
        else if (act === 'back') goBack();
        else if (act === 'division') drillDivision(id);
        else if (act === 'department') drillDepartment(id);
      });
    });
  }

  // ---------- KPI ----------
  function renderKpis() {
    var cur = aggregate(filteredRecords());
    var pi = PERIODS.findIndex(function (p) { return p.id === state.period; });
    var prev = pi > 0 ? aggregate(filteredRecords(PERIODS[pi - 1].id)) : null;

    function delta(v, pv) {
      if (!pv) return '';
      var dd = (v - pv) / pv * 100;
      var cls = dd >= 0 ? 'delta-up' : 'delta-down';
      return '<span class="' + cls + '">' + (dd >= 0 ? '▲' : '▼') + ' ' + pct(Math.abs(dd)) + '</span> к пред. месяцу';
    }

    var bonuses = cur.bonusQuarter, mots = cur.motKpi + cur.motProject;
    var tdComp = cur.vacation + cur.sick + cur.businessTrip + cur.overtime;
    var avgAccrued = cur.count ? cur.accrued / cur.count : 0;
    var ndflShare = cur.accrued ? cur.ndfl / cur.accrued * 100 : 0;

    var cards = [
      { cls: 'k-acc', t: 'Всего начислено', v: rubM(cur.accrued), s: delta(cur.accrued, prev && prev.accrued) },
      { cls: 'k-net', t: 'Выплачено на руки (нетто)', v: rubM(cur.net), s: 'НДФЛ ' + pct(ndflShare) + ' от начисленного' },
      { cls: 'k-acc', t: 'Среднее начисление на сотрудника', v: rub(avgAccrued), s: 'при штате ' + cur.count + ' чел.' },
      { cls: 'k-hc', t: 'Численность (ТД)', v: cur.count + ' чел.', s: 'средняя ЗП по окладу: ' + rub(cur.count ? cur.salary / cur.count : 0) },
      { cls: 'k-bonus', t: 'Премии (квартальные/годовые)', v: rubM(bonuses), s: delta(bonuses, prev && prev.bonusQuarter) },
      { cls: 'k-mot', t: 'Мотивационные выплаты', v: rubM(mots), s: 'KPI: ' + rubM(cur.motKpi) + ' · проекты: ' + rubM(cur.motProject) },
      { cls: 'k-td', t: 'Компенсации и доплаты по ТД', v: rubM(tdComp), s: 'отпуск ' + rubM(cur.vacation) + ' · б/л ' + rubM(cur.sick) + ' · команд. ' + rubM(cur.businessTrip) },
      { cls: 'k-net', t: 'Удержано всего', v: rubM(cur.deductions), s: 'НДФЛ ' + rubM(cur.ndfl) + ' · прочие ' + rubM(cur.alimony) }
    ];
    el('kpis').innerHTML = cards.map(function (c) {
      return '<div class="kpi ' + c.cls + '"><div class="k-title">' + c.t + '</div><div class="k-value">' + c.v + '</div><div class="k-sub">' + c.s + '</div></div>';
    }).join('');

    var pl = PERIODS[pi];
    el('periodLabel').textContent = 'Период: ' + pl.label + ' · Область: ' + currentEntityName();
  }

  // ---------- SVG графики ----------
  function svgEl(w, h, inner) {
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="max-height:' + h + 'px">' + inner + '</svg>';
  }

  // 1. Trend — stacked bars за 12 мес
  function renderTrend() {
    var W = 560, H = 240, L = 8, T = 10, B = 26;
    var series = PERIODS.map(function (p) {
      return aggregate(filteredRecords(p.id));
    });
    var maxV = Math.max.apply(null, series.map(function (a) { return a.accrued; })) || 1;
    var bw = (W - L * 2) / series.length;
    var plotH = H - T - B;
    var out = '';
    // сетка
    for (var g = 1; g <= 4; g++) {
      var gy = T + plotH * (1 - g / 4);
      out += '<line x1="' + L + '" y1="' + gy + '" x2="' + (W - L) + '" y2="' + gy + '" stroke="#eef2f7"/>' +
             '<text x="' + (L + 2) + '" y="' + (gy - 3) + '" font-size="9" fill="#9ca3af">' + rubM(maxV * g / 4) + '</text>';
    }
    series.forEach(function (a, i) {
      var x = L + i * bw + bw * 0.15, w = bw * 0.7;
      var base = T + plotH;
      var segs = [
        [a.salary + a.overtime, '#2563eb'],
        [a.bonusQuarter, '#7c3aed'],
        [a.motKpi + a.motProject, '#0d9488'],
        [a.vacation + a.sick + a.businessTrip, '#d97706']
      ];
      segs.forEach(function (s) {
        var hh = s[0] / maxV * plotH;
        base -= hh;
        out += '<rect x="' + x + '" y="' + base + '" width="' + w + '" height="' + hh + '" fill="' + s[1] + '" rx="1"><title>' +
               PERIODS[i].label + ': ' + rub(s[0]) + '</title></rect>';
      });
      var lab = PERIODS[i].label.split(' ');
      out += '<text x="' + (x + w / 2) + '" y="' + (H - 14) + '" font-size="9" fill="#6b7280" text-anchor="middle">' + lab[0].slice(0, 3) + '</text>' +
             '<text x="' + (x + w / 2) + '" y="' + (H - 4) + '" font-size="8" fill="#9ca3af" text-anchor="middle">' + lab[1] + '</text>';
    });
    el('trendChart').innerHTML = svgEl(W, H, out);
    el('trendTitle').textContent = 'Динамика фонда начислений по месяцам · ' + currentEntityName();
  }

  // 2. Donut — структура начислений
  function renderDonut() {
    var a = aggregate(filteredRecords());
    var slices = [
      { name: 'Оклад с РК/СН', v: a.salary, c: '#2563eb' },
      { name: 'Сверхурочные (ТД)', v: a.overtime, c: '#60a5fa' },
      { name: 'Премии', v: a.bonusQuarter, c: '#7c3aed' },
      { name: 'KPI-мотивация', v: a.motKpi, c: '#0d9488' },
      { name: 'Проектная мотивация', v: a.motProject, c: '#34d399' },
      { name: 'Отпускные', v: a.vacation, c: '#d97706' },
      { name: 'Больничные', v: a.sick, c: '#f59e0b' },
      { name: 'Командировые', v: a.businessTrip, c: '#fbbf24' }
    ].filter(function (s) { return s.v > 0; });
    var total = slices.reduce(function (s, x) { return s + x.v; }, 0) || 1;

    var cx = 110, cy = 110, r = 82, ri = 48;
    var angle = -Math.PI / 2, paths = '';
    slices.forEach(function (s) {
      var frac = s.v / total, a2 = angle + frac * Math.PI * 2;
      var large = frac > 0.5 ? 1 : 0;
      var x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
      var x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
      var xi2 = cx + ri * Math.cos(a2), yi2 = cy + ri * Math.sin(a2);
      var xi1 = cx + ri * Math.cos(angle), yi1 = cy + ri * Math.sin(angle);
      paths += '<path d="M' + x1 + ' ' + y1 + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2 + ' ' + y2 +
               ' L' + xi2 + ' ' + yi2 + ' A' + ri + ' ' + ri + ' 0 ' + large + ' 0 ' + xi1 + ' ' + yi1 + ' Z" fill="' + s.c + '">' +
               '<title>' + s.name + ': ' + rub(s.v) + ' (' + pct(frac * 100) + ')</title></path>';
      angle = a2;
    });
    paths += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#1f2937">' + rubM(total) + '</text>' +
             '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" font-size="10" fill="#6b7280">начислено</text>';

    el('donutChart').innerHTML = svgEl(220, 220, paths);
    el('donutLegend').innerHTML = slices.map(function (s) {
      return '<span><i style="background:' + s.c + '"></i>' + s.name + ' — ' + pct(s.v / total * 100) + '</span>';
    }).join('');
    el('structTitle').textContent = 'Структура начислений · ' + currentEntityName();
  }

  // 3. Bar — сравнение дочерних единиц
  function renderBar() {
    var groupKey, items, title;
    if (state.level === 'holding') {
      groupKey = 'division';
      items = DATA.divisions.map(function (d) { return { id: d.id, name: d.name.replace(/Дивизион |Корпоративный центр/, function (m) { return m === 'Корпоративный центр' ? m : ''; }) }; });
      title = 'Фонд начислений по дивизионам (клик — детализация)';
    } else if (state.level === 'division') {
      groupKey = 'department';
      var d = DATA.divisions.find(function (x) { return x.id === state.divisionId; });
      items = d.departments.map(function (x) { return { id: x.id, name: x.name.replace('Департамент ', '').replace('Департамент', '') }; });
      title = 'Фонд начислений по департаментам (клик — детализация)';
    } else if (state.level === 'department') {
      groupKey = 'employee';
      items = RECORDS.filter(function (r) { return r.emp.departmentId === state.departmentId && r.calc.periodId === state.period; })
        .map(function (r) { return { id: r.emp.id, name: r.emp.fio.split(' ')[0] + ' ' + r.emp.fio.split(' ')[1][0] + '.' }; });
      title = 'Начисления по сотрудникам (клик — карточка работника)';
    } else {
      items = []; title = '—';
    }

    var saveDiv = state.divisionId, saveDep = state.departmentId, saveEmp = state.employeeId, saveLevel = state.level;
    var sums = items.map(function (it) {
      // временно смещаем фильтр на группу
      var recs = RECORDS.filter(function (r) {
        if (r.calc.periodId !== state.period) return false;
        if (groupKey === 'division') return r.emp.divisionId === it.id;
        if (groupKey === 'department') return r.emp.departmentId === it.id;
        return r.emp.id === it.id;
      });
      return aggregate(recs).accrued;
    });
    var maxV = Math.max.apply(null, sums.concat([1]));
    var rowH = 26, W = 460, H = Math.max(items.length * rowH + 10, 60);
    var out = '';
    items.forEach(function (it, i) {
      var y = i * rowH + 5, bw = sums[i] / maxV * (W - 200);
      out += '<text x="0" y="' + (y + 14) + '" font-size="11" fill="#374151">' + esc(it.name.length > 24 ? it.name.slice(0, 23) + '…' : it.name) + '</text>' +
             '<rect class="bar-click" data-gk="' + groupKey + '" data-id="' + it.id + '" x="150" y="' + y + '" width="' + Math.max(bw, 2) + '" height="18" rx="4" fill="#2563eb" opacity="' + (0.55 + 0.45 * sums[i] / maxV) + '" style="cursor:pointer"><title>' + esc(it.name) + ': ' + rub(sums[i]) + '</title></rect>' +
             '<text x="' + (156 + bw) + '" y="' + (y + 14) + '" font-size="11" fill="#6b7280">' + rubM(sums[i]) + '</text>';
    });
    el('barChart').innerHTML = items.length ? svgEl(W, H, out) : '<p class="hint">Нет данных для сравнения на уровне работника.</p>';
    el('barChart').querySelectorAll('.bar-click').forEach(function (rc) {
      rc.addEventListener('click', function () {
        var gk = rc.getAttribute('data-gk'), id = rc.getAttribute('data-id');
        if (gk === 'division') drillDivision(id);
        else if (gk === 'department') drillDepartment(id);
        else drillEmployee(id);
      });
    });
    el('barTitle').textContent = title;
  }

  // 4. Панель ТД
  function renderTdPanel() {
    var a = aggregate(filteredRecords());
    var rows = [
      ['Оплата труда по ТД (оклад с РК и СН)', a.salary],
      ['Сверхурочная работа (ст. 152 ТК РФ)', a.overtime],
      ['Отпускные (ст. 114, 139 ТК РФ)', a.vacation],
      ['Пособие по временной нетрудоспособности', a.sick],
      ['Средний заработок в командировках (ст. 167 ТК РФ)', a.businessTrip],
      ['НДФЛ (прогрессивная шкала, ст. 224 НК РФ)', a.ndfl],
      ['Прочие удержания (алименты и др.)', a.alimony]
    ];
    el('tdPanel').innerHTML = rows.map(function (r) {
      return '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9">' +
             '<span style="color:#4b5563;font-size:13px">' + r[0] + '</span><b style="font-variant-numeric:tabular-nums">' + rub(r[1]) + '</b></div>';
    }).join('');
  }

  // ---------- Таблица детализации ----------
  var COLS_COMMON = [
    { k: 'salary', t: 'Оклад (РК+СН)' },
    { k: 'overtime', t: 'Сверхурочные' },
    { k: 'bonusQuarter', t: 'Премии' },
    { k: 'motKpi', t: 'KPI-бонус' },
    { k: 'motProject', t: 'Мотивация (проекты)' },
    { k: 'vacation', t: 'Отпускные' },
    { k: 'sick', t: 'Больничный' },
    { k: 'businessTrip', t: 'Командировые' },
    { k: 'accrued', t: 'Начислено ИТОГО', bold: true },
    { k: 'ndfl', t: 'НДФЛ' },
    { k: 'deductions', t: 'Удержания' },
    { k: 'net', t: 'На руки', bold: true }
  ];

  function renderTable() {
    var thead = el('thead'), tbody = el('tbody');
    var title = el('tableTitle');

    if (state.level === 'employee') {
      // Детализация по периодам для одного работника
      var e = DATA.employees.find(function (x) { return x.id === state.employeeId; });
      title.textContent = 'Динамика начислений по месяцам · ' + e.fio;
      el('tableHint').textContent = e.position + ' · ' + e.departmentName + ' · Регион: ' + e.region + ' (РК ' + e.rk + ', СН ' + (e.sn * 100) + '%)';
      thead.innerHTML = '<tr><th>Месяц</th>' + COLS_COMMON.map(function (c) { return '<th>' + c.t + '</th>'; }).join('') + '</tr>';
      var recs = RECORDS.filter(function (r) { return r.emp.id === e.id; }).sort(function (a, b) { return a.calc.periodId < b.calc.periodId ? -1 : 1; });
      var totals = { salary: 0, overtime: 0, bonusQuarter: 0, motKpi: 0, motProject: 0, vacation: 0, sick: 0, businessTrip: 0, accrued: 0, ndfl: 0, deductions: 0, net: 0 };
      var html = recs.map(function (r) {
        for (var k in totals) totals[k] += r.calc[k];
        var hl = r.calc.periodId === state.period ? ' style="background:#eff6ff"' : '';
        return '<tr' + hl + '><td class="name-cell">' + labelOf(r.calc.periodId) + '</td>' +
          COLS_COMMON.map(function (c) { return '<td' + (c.bold ? ' style="font-weight:700"' : '') + '>' + (r.calc[c.k] ? rub(r.calc[c.k]) : '—') + '</td>'; }).join('') + '</tr>';
      }).join('');
      html += '<tr class="total-row"><td>Итого за 12 мес.</td>' + COLS_COMMON.map(function (c) { return '<td>' + rub(totals[c.k]) + '</td>'; }).join('') + '</tr>';
      tbody.innerHTML = html;
      return;
    }

    var groupKey = state.level === 'holding' ? 'division' : state.level === 'division' ? 'department' : 'employee';
    var firstCol = groupKey === 'division' ? 'Дивизион' : groupKey === 'department' ? 'Департамент' : 'Работник';
    title.textContent = groupKey === 'division' ? 'Детализация по структурным подразделениям (дивизионам)'
      : groupKey === 'department' ? 'Детализация по департаментам'
      : 'Детализация по работникам';
    el('tableHint').textContent = groupKey !== 'employee' ? 'Клик по названию — перейти к детализации' : 'Клик по ФИО — карточка работника со всеми видами начислений';

    thead.innerHTML = '<tr><th>' + firstCol + '</th><th>Численность</th>' +
      COLS_COMMON.map(function (c) { return '<th>' + c.t + '</th>'; }).join('') + '</tr>';

    var recs = filteredRecords();
    var gm = groupsBy(groupKey, recs);
    var keys = Object.keys(gm);
    var rowsHtml = '';
    var totals = { count: 0, salary: 0, overtime: 0, bonusQuarter: 0, motKpi: 0, motProject: 0, vacation: 0, sick: 0, businessTrip: 0, accrued: 0, ndfl: 0, deductions: 0, net: 0 };

    keys.forEach(function (k) {
      var list = gm[k];
      var a = aggregate(list);
      var e0 = list[0].emp;
      var name = groupKey === 'division' ? e0.divisionName : groupKey === 'department' ? e0.departmentName : e0.fio;
      if (state.search && name.toLowerCase().indexOf(state.search) === -1) return;
      for (var kk in totals) totals[kk] += (kk === 'count' ? a.count : a[kk]);
      var sub = groupKey === 'employee' ? ' · ' + e0.position : '';
      rowsHtml += '<tr><td class="name-cell"><a class="drill" data-gk="' + groupKey + '" data-id="' + k + '">' + esc(name) + '</a>' +
        (groupKey === 'employee' ? ' <span class="badge emp">' + esc(e0.position) + '</span>' : ' <span class="badge dep">' + (groupKey === 'division' ? 'структура' : 'департамент') + '</span>') +
        sub + '</td><td>' + a.count + '</td>' +
        COLS_COMMON.map(function (c) { return '<td' + (c.bold ? ' style="font-weight:700"' : '') + '>' + rub(c.k === 'accrued' || c.k === 'net' ? a[c.k] : a[c.k]) + '</td>'; }).join('') + '</tr>';
    });

    rowsHtml += '<tr class="total-row"><td>ИТОГО · ' + esc(currentEntityName()) + '</td><td>' + totals.count + '</td>' +
      COLS_COMMON.map(function (c) { return '<td>' + rub(totals[c.k]) + '</td>'; }).join('') + '</tr>';

    tbody.innerHTML = rowsHtml;
    tbody.querySelectorAll('a.drill').forEach(function (lnk) {
      lnk.addEventListener('click', function (ev) {
        ev.preventDefault();
        var gk = lnk.getAttribute('data-gk'), id = lnk.getAttribute('data-id');
        if (gk === 'division') drillDivision(id);
        else if (gk === 'department') drillDepartment(id);
        else drillEmployee(id);
      });
    });
  }

  function labelOf(pid) {
    var p = PERIODS.find(function (x) { return x.id === pid; });
    return p ? p.label : pid;
  }

  // ---------- Рендер ----------
  function render() {
    renderCrumbs();
    renderKpis();
    renderTrend();
    renderDonut();
    renderBar();
    renderTdPanel();
    renderTable();
  }

  initFilters();
  render();
})();
