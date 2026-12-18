/* ============================================================
   Демонстрационные данные для дашборда HR-аналитики (РФ)
   Холдинг → дивизионы (структура) → департаменты → работники
   Данные генерируются детерминированно (seeded PRNG),
   чтобы при каждой загрузке картина была одинаковой.
   ============================================================ */
(function (global) {
  'use strict';

  // --- Детерминированный ГПСЧ (mulberry32) ---
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(20261218);
  function ri(min, max) { return Math.floor(rnd() * (max - min + 1)) + min; }
  function pick(arr) { return arr[ri(0, arr.length - 1)]; }

  // --- Периоды: 12 месяцев (дек 2025 — ноя 2026) ---
  var MONTH_NAMES = ['Январь','Февраль','Март','Апрель','Май','Июнь',
                     'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  var PERIODS = []; // [{id:'2025-12', label:'Декабрь 2025'} ...]
  for (var m = 11, y = 2025, count = 0; count < 12; count++) {
    PERIODS.push({ id: y + '-' + String(m + 1).padStart(2, '0'), label: MONTH_NAMES[m] + ' ' + y });
    m++; if (m > 11) { m = 0; y++; }
  }
  PERIODS.reverse(); // от старого к новому

  // --- Структура холдинга ---
  var DIVISIONS = [
    { id: 'D1', name: 'Дивизион «ИТ и цифровые сервисы»', departments: [
      { id: 'D1-RND', name: 'Департамент разработки' },
      { id: 'D1-DAT', name: 'Департамент данных и аналитики' },
      { id: 'D1-INF', name: 'Департамент информационной безопасности' },
      { id: 'D1-SUP', name: 'Департамент технической поддержки' }
    ]},
    { id: 'D2', name: 'Дивизион «Производство и логистика»', departments: [
      { id: 'D2-PRZ', name: 'Департамент производства' },
      { id: 'D2-LGS', name: 'Департамент логистики и складов' },
      { id: 'D2-KCH', name: 'Департамент качества' }
    ]},
    { id: 'D3', name: 'Дивизион «Коммерция и маркетинг»', departments: [
      { id: 'D3-SLS', name: 'Департамент продаж' },
      { id: 'D3-MKT', name: 'Департамент маркетинга' },
      { id: 'D3-CRM', name: 'Департамент клиентского сервиса' }
    ]},
    { id: 'D4', name: 'Корпоративный центр', departments: [
      { id: 'D4-FIN', name: 'Финансовый департамент' },
      { id: 'D4-HR',  name: 'Департамент персонала (HR)' },
      { id: 'D4-YUR',  name: 'Юридический департамент' }
    ]}
  ];

  // Должности и базовые оклады по департаментам
  var POSITIONS = {
    'D1-RND': [['Junior-разработчик', 95000], ['Разработчик', 150000], ['Senior-разработчик', 230000], ['Team Lead', 290000], ['Архитектор ПО', 320000]],
    'D1-DAT': [['Аналитик данных', 120000], ['Data Engineer', 170000], ['ML-инженер', 220000], ['Руководитель аналитики', 280000]],
    'D1-INF': [['Специалист ИБ', 130000], ['Аналитик SOC', 150000], ['Руководитель ИБ', 260000]],
    'D1-SUP': [['Специалист поддержки L1', 70000], ['Специалист поддержки L2', 95000], ['Менеджер смены', 130000]],
    'D2-PRZ': [['Оператор линии', 75000], ['Наладчик оборудования', 105000], ['Мастер смены', 135000], ['Начальник цеха', 200000]],
    'D2-LGS': [['Кладовщик', 70000], ['Водитель-экспедитор', 90000], ['Логист', 115000], ['Руководитель склада', 160000]],
    'D2-KCH': [['Инженер ОТК', 95000], ['Менеджер по качеству', 125000], ['Директор по качеству', 220000]],
    'D3-SLS': [['Менеджер по продажам', 90000], ['Key Account Manager', 150000], ['Региональный директор', 240000]],
    'D3-MKT': [['Маркетолог', 105000], ['SMM-специалист', 85000], ['Продакт-маркетолог', 150000], ['Директор по маркетингу', 260000]],
    'D3-CRM': [['Специалист клиентского сервиса', 75000], ['Менеджер по работе с жалобами', 95000], ['Руководитель направления', 160000]],
    'D4-FIN': [['Бухгалтер', 95000], ['Экономист', 120000], ['Финансовый аналитик', 150000], ['CFO', 380000]],
    'D4-HR':  ['HR-администратор', 'Рекрутер', 'HR-бизнес-партнёр'].length ?
              [['HR-администратор', 80000], ['Рекрутер', 100000], ['HR-бизнес-партнёр', 170000], ['Директор по персоналу', 280000]] : [],
    'D4-YUR': [['Юрист', 130000], ['Старший юрист', 180000], ['Руководитель правовой службы', 270000]]
  };

  var LAST_NAMES = ['Иванов','Петров','Сидоров','Смирнов','Кузнецов','Попов','Соколов','Лебедев','Козлов','Новиков','Морозов','Волков','Алексеев','Фёдоров','Михайлов','Белов','Громов','Тарасов','Жуков','Баранов','Комаров','Соловьёв','Васильев','Зайцев','Павлов','Семёнов','Голубев','Виноградов','Богданов','Воробьёв','Фролов','Ананьев','Бобылёв','Медведев','Ершов','Никитин','Зыков','Билялов','Ахметов','Орлова'];
  var FIRST_M = ['Алексей','Дмитрий','Сергей','Андрей','Максим','Егор','Павел','Николай','Илья','Артём','Кирилл','Роман','Тимур','Григорий','Виктор'];
  var FIRST_F = ['Анна','Мария','Елена','Ольга','Наталья','Ирина','Татьяна','Екатерина','Юлия','Светлана','Дарья','Ксения','Алина','Вероника','Полина'];
  var PATR_M = ['Александрович','Сергеевич','Владимирович','Игоревич','Андреевич','Дмитриевич','Олегович','Павлович','Николаевич','Петрович'];
  var PATR_F = ['Александровна','Сергеевна','Владимировна','Игоревна','Андреевна','Дмитриевна','Олеговна','Павловна','Николаевна','Петровна'];

  // Регионы РФ: районный коэффициент (РК) и северная надбавка (СН)
  var REGIONS = [
    { name: 'Москва', rk: 1.0, sn: 0.0 },
    { name: 'Санкт-Петербург', rk: 1.0, sn: 0.0 },
    { name: 'Екатеринбург (Урал)', rk: 1.15, sn: 0.10 },
    { name: 'Новосибирск (Сибирь)', rk: 1.25, sn: 0.20 },
    { name: 'Казань (Поволжье)', rk: 1.0, sn: 0.0 },
    { name: 'Хабаровск (Дальний Восток)', rk: 1.30, sn: 0.30 },
    { name: 'Мурманск (Крайний Север)', rk: 1.40, sn: 0.50 }
  ];

  var HEADCOUNT = {
    'D1-RND': 14, 'D1-DAT': 8, 'D1-INF': 6, 'D1-SUP': 10,
    'D2-PRZ': 12, 'D2-LGS': 9, 'D2-KCH': 6,
    'D3-SLS': 11, 'D3-MKT': 7, 'D3-CRM': 8,
    'D4-FIN': 7, 'D4-HR': 6, 'D4-YUR': 5
  };

  // Сезонность премий/мотиваций по месяцам (коэффициенты)
  // квартальные премии: март, июнь, сентябрь, декабрь; годовой бонус — декабрь
  function bonusFactor(periodId) {
    var mm = parseInt(periodId.split('-')[1], 10);
    if (mm === 12) return 2.6; // годовой + квартальный
    if (mm === 3 || mm === 6 || mm === 9) return 1.8;
    if (mm === 1 || mm === 5 || mm === 10) return 1.2; // праздничные/высокий сезон
    return 1.0;
  }
  function motFactor(periodId) {
    var mm = parseInt(periodId.split('-')[1], 10);
    if (mm === 2 || mm === 8 || mm === 11) return 1.3; // спринты, гонки продаж
    return 1.0;
  }

  // --- Формирование работников ---
  var employees = [];
  var empId = 1;
  DIVISIONS.forEach(function (div) {
    div.departments.forEach(function (dep) {
      var n = HEADCOUNT[dep.id];
      var posList = POSITIONS[dep.id];
      for (var i = 0; i < n; i++) {
        var pos = posList[i % posList.length];
        var isFemale = rnd() < 0.45;
        var sur = pick(LAST_NAMES);
        // женские фамилии — простой морфинг
        if (isFemale && /ов$|ев$/.test(sur)) sur = sur + 'а';
        else if (isFemale && /ин$/.test(sur)) sur = sur + 'а';
        var fio = sur + ' ' + (isFemale ? pick(FIRST_F) : pick(FIRST_M)) + ' ' + (isFemale ? pick(PATR_F) : pick(PATR_M));
        var region = pick(REGIONS);
        var salaryVar = 0.9 + rnd() * 0.25; // ± разброс внутри грейда
        employees.push({
          id: 'E' + String(empId++).padStart(4, '0'),
          fio: fio,
          position: pos[0],
          divisionId: div.id, divisionName: div.name,
          departmentId: dep.id, departmentName: dep.name,
          baseSalary: Math.round(pos[1] * salaryVar / 1000) * 1000,
          region: region.name, rk: region.rk, sn: region.sn,
          perf: 0.7 + rnd() * 0.6 // персональная результативность 0.7–1.3
        });
      }
    });
  });

  // --- Расчёт начислений работника за период ---
  // Виды начислений ЗП:
  //  salary   — оклад с РК и СН (трудовой договор)
  //  overtime — сверхурочные (ТК РФ: первые 2 ч ×1.5, далее ×2, ~ доплата)
  // Премии:
  //  bonusQuarter — квартальная/годовая премия по результатам
  // Мотивация:
  //  motKpi     — KPI-бонус ежемесячный
  //  motProject — проектная мотивация / награждение
  // ТД-компенсации:
  //  vacation   — отпускные
  //  sick       — больничные (ФСС/СФР)
  //  businessTrip — командировые (средний заработок)
  // Удержания:
  //  ndfl       — НДФЛ (прогрессивная шкала РФ 2025)
  //  alimony и др. — прочие удержания
  function calcEmployeeMonth(emp, periodId, mm) {

    var coef = emp.rk + emp.sn; // оклад с районным коэффициентом и северной надбавкой
    var salary = Math.round(emp.baseSalary * coef);

    // Сверхурочные: чаще в производстве/поддержке
    var otChance = (emp.departmentId.indexOf('D2') === 0 || emp.departmentId === 'D1-SUP') ? 0.5 : 0.2;
    var overtime = rnd() < otChance ? Math.round(salary / 22 / 8 * ri(4, 16) * 1.5) : 0;

    var bf = bonusFactor(periodId);
    var quarterlyBase = emp.baseSalary * 0.6 * emp.perf * bf;
    var bonusQuarter = (bf >= 1.8) ? Math.round(quarterlyBase) : 0;
    if (mm === 12) bonusQuarter += Math.round(emp.baseSalary * 0.9 * emp.perf); // годовой бонус

    var mf = motFactor(periodId);
    var motKpi = Math.round(emp.baseSalary * 0.20 * emp.perf * mf);
    var motProject = rnd() < 0.25 ? Math.round(emp.baseSalary * (0.15 + rnd() * 0.35)) : 0;

    var vacation = (mm === 7 || mm === 8 || rnd() < 0.12) ? Math.round(salary / 22 * ri(7, 14)) : 0;
    var sick = rnd() < 0.18 ? Math.round(salary / 30 * ri(3, 10) * 0.8) : 0;
    var businessTrip = rnd() < (emp.departmentId === 'D3-SLS' ? 0.35 : 0.12) ? Math.round(salary / 22 * ri(3, 8)) : 0;

    var accrued = salary + overtime + bonusQuarter + motKpi + motProject + vacation + sick + businessTrip;

    // НДФЛ — прогрессивная шкала РФ (2025), годовая база аппроксимируется месячной ×12
    var ndfl = ndflMonthly(accrued);
    var alimony = rnd() < 0.06 ? Math.round((accrued - ndfl) * 0.25) : 0;
    var deductions = ndfl + alimony;
    var net = accrued - deductions;

    return {
      periodId: periodId,
      salary: salary, overtime: overtime,
      bonusQuarter: bonusQuarter,
      motKpi: motKpi, motProject: motProject,
      vacation: vacation, sick: sick, businessTrip: businessTrip,
      accrued: accrued, ndfl: ndfl, alimony: alimony,
      deductions: deductions, net: net
    };
  }

  function ndflMonthly(monthAccrued) {
    // Прогрессивная шкала 2025: 13% до 2.4M/год, 15% до 5M, 18% до 20M, 20% до 50M, 22% свыше
    var annual = monthAccrued * 12;
    var brackets = [[2400000, .13], [5000000, .15], [20000000, .18], [50000000, .20], [Infinity, .22]];
    var taxAnnual = 0, prev = 0;
    for (var i = 0; i < brackets.length; i++) {
      var cap = brackets[i][0], rate = brackets[i][1];
      if (annual > prev) taxAnnual += (Math.min(annual, cap) - prev) * rate;
      prev = cap;
      if (annual <= cap) break;
    }
    return Math.round(taxAnnual / 12);
  }

  // --- Полная база: каждый работник × каждый период ---
  // Месяц задаётся явно (без привязки к порядку массива), чтобы
  // сезонность премий корректно работала во все годы.
  function monthOf(periodId) { return parseInt(periodId.split('-')[1], 10); }
  var records = [];
  employees.forEach(function (emp) {
    PERIODS.forEach(function (p) {
      records.push({ emp: emp, calc: calcEmployeeMonth(emp, p.id, monthOf(p.id)) });
    });
  });

  global.HR_DATA = {
    periods: PERIODS,
    divisions: DIVISIONS,
    employees: employees,
    records: records,
    monthNames: MONTH_NAMES
  };
})(window);
