/**
 * 行动力 — 行为设计助手
 * 应用主逻辑
 */

// ===== 数据存储 =====
const Storage = {
  get(key) { try { return JSON.parse(localStorage.getItem('am_' + key)) || null; } catch(e) { return null; } },
  set(key, val) { localStorage.setItem('am_' + key, JSON.stringify(val)); },
  has(key) { return localStorage.getItem('am_' + key) !== null; }
};

// ===== 应用状态 =====
let currentPage = 'welcome';
let wizardStep = 1;
let wizardData = {};
let editHabitIndex = -1;
let diagnosisAnswers = [];
let currentDiagnosisQ = 0;

// ===== 初始化 =====
function init() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
  document.getElementById('greeting').textContent = greet + ' 👋';
  document.getElementById('today-date').textContent = formatDate(new Date());
}

function formatDate(d) {
  const days = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 ${days[d.getDay()]}`;
}

function startApp() {
  document.getElementById('page-welcome').classList.remove('active');
  goToPage('home');
  document.getElementById('bottom-nav').style.display = 'flex';
}

// ===== 页面路由 =====
function goToPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  currentPage = page;

  // 中间流程页面不显示底部导航栏
  const noNavPages = ['welcome', 'wizard', 'diagnosis', 'report', 'detail', 'custom-micro', 'simulator', 'ability-design', 'edit-habit'];
  if (noNavPages.includes(page)) {
    document.getElementById('bottom-nav').style.display = 'none';
  } else {
    document.getElementById('bottom-nav').style.display = 'flex';
    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn, i) => {
      btn.classList.toggle('active', (page === 'home' && i === 0) || (page === 'profile' && i === 2));
    });
  }

  if (page === 'home') renderHome();
  if (page === 'profile') renderProfile();
}

function goBack() {
  if (currentPage === 'wizard') { goToPage('home'); }
  else if (currentPage === 'diagnosis') { goToPage('wizard'); }
  else if (currentPage === 'report') { goToPage('diagnosis'); }
  else if (currentPage === 'detail') { goToPage('home'); }
  else if (currentPage === 'custom-micro') { goToPage('wizard'); }
  else if (currentPage === 'edit-habit') { goToPage('detail'); }
  else if (currentPage === 'simulator') { goToPage('custom-micro'); }
  else if (currentPage === 'ability-design') { goToPage('custom-micro'); }
  else if (currentPage === 'theory') { goToPage('profile'); }
  else { goToPage('home'); }
}

function goToTheory() {
  goToPage('theory');
}

// ===== 首页渲染 =====
function renderHome() {
  const habits = Storage.get('habits') || [];
  const today = new Date().toDateString();

  const todayHabits = habits.filter(h => !isCheckedToday(h, today));
  document.getElementById('today-count').textContent = todayHabits.length;
  const allBtn = document.getElementById('check-all-btn');
  allBtn.classList.toggle('done', todayHabits.length === 0 && habits.length > 0);

  const list = document.getElementById('habit-list');
  if (habits.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🌱</div>
        <p>还没有习惯，创建一个微习惯开始吧</p>
        <button class="btn-primary" onclick="goToWizard()" style="max-width:200px;margin:0 auto;">创建第一个习惯</button>
      </div>`;
    return;
  }

  list.innerHTML = habits.map((h, i) => {
    const checked = isCheckedToday(h, today);
    const currentStreak = calcStreak(h);
    return `
      <div class="habit-card" onclick="openDetail(${i})">
        <div class="check-circle ${checked ? 'checked' : ''}" onclick="event.stopPropagation();toggleCheck(${i})">
          ${checked ? '✓' : ''}
        </div>
        <div class="habit-info">
          <div class="habit-title">${h.microBehavior}</div>
          <div class="habit-meta">${checked ? '今日已完成' : '点击打卡'}</div>
        </div>
        ${currentStreak > 0 ? `<div class="streak-badge"><span class="fire">🔥</span>${currentStreak}</div>` : ''}
      </div>`;
  }).join('');
  checkFeedback();
}

function isCheckedToday(habit, todayStr) {
  if (!habit.checkins) return false;
  return habit.checkins.some(c => new Date(c.date).toDateString() === todayStr);
}

// 计算连续打卡天数（从昨天开始往前推）
function calcStreak(habit) {
  if (!habit.checkins || habit.checkins.length === 0) return 0;
  const sorted = habit.checkins.map(c => new Date(c.date).toDateString()).sort();
  const unique = [...new Set(sorted)].reverse(); // 去重、最新在前
  const today = new Date().toDateString();
  // 如果今天和昨天都没打卡，streak=0
  if (unique[0] !== today && unique[0] !== yesterdayStr()) return 0;
  let streak = 0;
  const now = new Date();
  for (let i = 0; i < unique.length; i++) {
    const expected = new Date(now);
    expected.setDate(expected.getDate() - i);
    if (unique[i] === expected.toDateString()) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toDateString();
}

function toggleCheck(index) {
  const habits = Storage.get('habits') || [];
  const h = habits[index];
  const today = new Date().toDateString();
  if (isCheckedToday(h, today)) return; // 已打卡，不可取消

  h.checkins = h.checkins || [];
  h.checkins.push({ date: new Date().toISOString(), mood: 5 });
  h.streak = calcStreak(h);
  h.total = (h.total || 0) + 1;
  showCelebrate(h);
  checkAchievements(h);

  Storage.set('habits', habits);
  renderHome();
}

function checkAllToday() {
  const habits = Storage.get('habits') || [];
  const today = new Date().toDateString();
  let changed = false;
  habits.forEach(h => {
    if (!isCheckedToday(h, today)) {
      h.checkins = h.checkins || [];
      h.checkins.push({ date: new Date().toISOString(), mood: 5 });
      h.streak = calcStreak(h);
      h.total = (h.total || 0) + 1;
      changed = true;
    }
  });
  if (changed) {
    Storage.set('habits', habits);
    showCelebrate({microBehavior:'全部习惯'});
    checkAchievements();
    renderHome();
  }
}

// ===== 庆祝弹窗 =====
function showCelebrate(habit) {
  const msgs = ['太棒了！','做得好！','你真厉害！','继续保持！','又近了一步！'];
  const emojis = ['🎉','✨','🌟','💪','🔥'];
  const i = Math.floor(Math.random() * msgs.length);
  document.getElementById('celebrate-emoji').textContent = emojis[i];
  document.getElementById('celebrate-title').textContent = msgs[i];
  document.getElementById('celebrate-text').textContent = `「${habit.microBehavior}」已完成！`;
  document.getElementById('celebrate-overlay').classList.add('active');

  const overlay = document.getElementById('celebrate-overlay');
  // 清理旧 confetti
  overlay.querySelectorAll('.confetti-piece').forEach(c => c.remove());
  for (let j = 0; j < 20; j++) {
    const c = document.createElement('div');
    c.className = 'confetti-piece';
    c.style.left = Math.random() * 100 + '%';
    c.style.background = ['#E07A5F','#81B29A','#F2CC8F','#9B8AA5','#A8DADC'][Math.floor(Math.random()*5)];
    c.style.animationDelay = Math.random() * 2 + 's';
    c.style.animationDuration = (2 + Math.random() * 2) + 's';
    overlay.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

function closeCelebrate() {
  document.getElementById('celebrate-overlay').classList.remove('active');
}

// ===== 新建习惯向导 =====
function goToWizard() {
  wizardStep = 1;
  wizardData = {};
  diagnosisAnswers = [];
  currentDiagnosisQ = 0;
  document.querySelectorAll('.wizard-content').forEach((el, i) => { el.style.display = i === 0 ? 'block' : 'none'; });
  updateWizardProgress();
  document.getElementById('goal-input').value = '';
  document.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
  goToPage('wizard');
}

function updateWizardProgress() {
  document.querySelectorAll('.wizard-progress .dot').forEach((d, i) => {
    d.classList.toggle('active', i < wizardStep);
  });
}

function wizardNext(step) {
  if (step === 1) {
    const val = document.getElementById('goal-input').value.trim();
    if (!val) { shakeInput(document.getElementById('goal-input')); return; }
    wizardData.goal = val;
  }
  if (step === 2) {
    if (!wizardData.diagnoseChoice) { shakeInput(document.querySelector('.option-card')); return; }
    if (wizardData.diagnoseChoice === 'diagnose') {
      goToPage('diagnosis');
      startDiagnosis();
      return;
    }
    // skip: 使用PlanMatcher自动生成方案
    wizardData.diagnosis = generateAutoDiagnosis(wizardData.goal);
  }
  if (step === 3) {
    if (!wizardData.selectedMicro) { shakeInput(document.getElementById('micro-options')); return; }
  }

  document.getElementById('wizard-step-' + step).style.display = 'none';
  wizardStep = step + 1;
  updateWizardProgress();

  if (step === 2) {
    renderMicroOptions();
    document.getElementById('wizard-step-3').style.display = 'block';
  } else if (step === 3) {
    const rec = wizardData.selectedPlan;
    document.getElementById('created-summary').innerHTML =
      `<strong style="font-size:18px;color:var(--accent);">「${wizardData.selectedMicro}」</strong><br><br>` +
      `原始目标：${wizardData.goal}<br>` +
      `诊断结果：${wizardData.diagnosis.barrierText}`;
    document.getElementById('first-task').textContent = wizardData.selectedMicro;
    document.getElementById('wizard-step-4').style.display = 'block';
  } else {
    document.getElementById('wizard-step-' + (step + 1)).style.display = 'block';
  }
}

function selectOption(card, value) {
  document.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  wizardData.diagnoseChoice = value;
}

function shakeInput(el) {
  el.style.animation = 'shake 0.4s';
  setTimeout(() => el.style.animation = '', 400);
}

// ===== 诊断逻辑 =====
const diagnosisQuestions = [
  {
    icon: '🔥', text: '你有多想做这件事？',
    options: [
      { text: '非常想，做梦都在想', score: {m:9,a:0,p:0} },
      { text: '挺想的，但经常忘', score: {m:6,a:0,p:0} },
      { text: '一般，可做可不做', score: {m:4,a:0,p:0} },
      { text: '不太想，只是"觉得应该做"', score: {m:2,a:0,p:0} }
    ]
  },
  {
    icon: '⚡', text: '做这件事对你来说有多容易？',
    options: [
      { text: '超级简单，随手就能做', score: {m:0,a:9,p:0} },
      { text: '有点麻烦，但还能应付', score: {m:0,a:6,p:0} },
      { text: '挺难的，需要专门安排', score: {m:0,a:4,p:0} },
      { text: '非常难，一想就头大', score: {m:0,a:2,p:0} }
    ]
  },
  {
    icon: '⏰', text: '你有没有固定的提醒或触发点？',
    options: [
      { text: '有，每天固定时间/场景都会想起', score: {m:0,a:0,p:9} },
      { text: '偶尔能想起来', score: {m:0,a:0,p:6} },
      { text: '很少，总是事后才想起', score: {m:0,a:0,p:3} },
      { text: '完全没有，完全靠随缘', score: {m:0,a:0,p:1} }
    ]
  }
];

function startDiagnosis() {
  currentDiagnosisQ = 0;
  diagnosisAnswers = [];
  showQuestion(0);
}

function showQuestion(idx) {
  const q = diagnosisQuestions[idx];
  document.getElementById('q-icon').textContent = q.icon;
  document.getElementById('q-text').textContent = q.text;
  document.getElementById('q-options').innerHTML = q.options.map((opt, i) =>
    `<button class="q-option" onclick="answerQuestion(${i})">${opt.text}</button>`
  ).join('');
}

function answerQuestion(optIdx) {
  diagnosisAnswers.push(diagnosisQuestions[currentDiagnosisQ].options[optIdx].score);
  currentDiagnosisQ++;
  if (currentDiagnosisQ < diagnosisQuestions.length) {
    showQuestion(currentDiagnosisQ);
  } else {
    generateReport();
  }
}

function generateReport() {
  const scores = diagnosisAnswers.reduce((acc, s) => {
    acc.m += s.m; acc.a += s.a; acc.p += s.p;
    return acc;
  }, {m:0,a:0,p:0});

  const minScore = Math.min(scores.m, scores.a, scores.p);
  const minTen = Math.round(minScore / 9 * 10); // 换算成10分制
  let barrier, barrierText, insight;
  if (minTen >= 8) {
    barrier = 'none';
    barrierText = '状态不错 — 三个维度都比较充足';
    insight = '你的动机、能力和提示都达到了不错的水平。坚持下去的关键是保持一致性，建议设置固定提醒让行为自动化。';
  } else if (scores.m === minScore) {
    barrier = 'motivation';
    barrierText = '动机不足 — 你内心其实没那么想做这件事';
    insight = '你的动机得分相对偏低。很多人失败不是因为懒，而是因为目标不是真正渴望的，而是"觉得应该做"。建议：重新审视这个目标对你的真正意义，或者把它和更深层的需求联系起来。';
  } else if (scores.a === minScore) {
    barrier = 'ability';
    barrierText = '能力不足 — 这件事对你来说太难了';
    insight = '你的能力得分相对偏低。这是最可控的杠杆！福格博士说"让行为变简单是行为设计的核心策略"。建议：把目标缩小到"不可能失败"的程度，比如"每天读1页书"而不是"每天读1小时"。';
  } else {
    barrier = 'prompt';
    barrierText = '提示缺失 — 你总是想不起来做';
    insight = '你的提示得分相对偏低。行为发生的必要条件是"在正确的时间收到提醒"。建议：把新习惯锚定在一个已有习惯之后，比如"刷完牙后做10个深蹲"，或者设置一个显眼的环境线索。';
  }

  wizardData.diagnosis = { scores, barrier, barrierText, insight };

  // 每题最高9分，映射到10分制显示
  document.getElementById('bar-m').style.height = (scores.m / 9 * 100) + '%';
  document.getElementById('bar-a').style.height = (scores.a / 9 * 100) + '%';
  document.getElementById('bar-p').style.height = (scores.p / 9 * 100) + '%';
  document.getElementById('val-m').textContent = Math.round(scores.m / 9 * 10) + '/10';
  document.getElementById('val-a').textContent = Math.round(scores.a / 9 * 10) + '/10';
  document.getElementById('val-p').textContent = Math.round(scores.p / 9 * 10) + '/10';
  document.getElementById('insight-title').textContent = '💡 ' + barrierText;
  document.getElementById('insight-text').textContent = insight;

  goToPage('report');
}

function generateAutoDiagnosis(goal) {
  // 使用PlanMatcher进行智能匹配
  const category = PlanMatcher.matchCategory(goal);
  if (!category) {
    return { barrier:'ability', barrierText:'能力可能不足 — 目标可能过大', insight:'建议缩小行为规模，从最小版本开始。' };
  }
  // 默认假设能力不足（最常见的情况）
  return { barrier:'ability', barrierText:`能力可能不足 — 「${category}」类目标通常难度过高`, insight:'建议从微习惯开始，逐步建立能力。' };
}

function goToWizardStep3() {
  renderMicroOptions();
  goToPage('wizard');
  document.querySelectorAll('.wizard-content').forEach((el, i) => {
    el.style.display = i === 2 ? 'block' : 'none';
  });
  wizardStep = 3;
  updateWizardProgress();
}

function renderMicroOptions() {
  const goal = wizardData.goal;
  const barrier = wizardData.diagnosis.barrier === 'none' ? 'ability' : wizardData.diagnosis.barrier;

  // 使用PlanMatcher生成3个难度级别的方案
  const category = PlanMatcher.matchCategory(goal);
  const easy = PlanMatcher.getPlan(category, barrier, 'easy');
  const medium = PlanMatcher.getPlan(category, barrier, 'medium');
  const standard = PlanMatcher.getPlan(category, barrier, 'standard');

  // 兜底：未匹配到分类时提供通用默认方案
  const defaults = {
    easy:   { behavior: `想一下「${goal}」`, anchor: '每天固定时间', environment: '把相关物品放在显眼位置', celebrate: '为想起它而庆祝' },
    medium: { behavior: `做1分钟「${goal}」`, anchor: '每天固定时间', environment: '提前准备好所需物品', celebrate: '完成后的自我肯定' },
    standard:{ behavior: `做5分钟「${goal}」`, anchor: '每天固定时间', environment: '设置提醒闹钟', celebrate: '记录今天的进步' }
  };

  const plans = [
    { ...(easy   || defaults.easy),   level: '极简版', tag: 'easy',   icon: '🌱' },
    { ...(medium || defaults.medium), level: '轻松版', tag: 'medium', icon: '✨' },
    { ...(standard|| defaults.standard),level: '标准版', tag: 'standard', icon: '🚀' }
  ];

  wizardData.plans = plans;

  const container = document.getElementById('micro-options');
  let html = plans.map((plan, i) => `
    <div class="option-card" onclick="selectMicro(this, '${plan.behavior.replace(/'/g, "\\'")}', ${i})">
      <div class="option-icon">${plan.icon}</div>
      <div class="option-text">
        <h4>${plan.behavior}</h4>
        <p>${plan.level} · ${plan.anchor}</p>
      </div>
      <div class="check-mark">✓</div>
    </div>
  `).join('');

  // 添加"自定义微行为"卡片
  html += `
    <div class="option-card custom-option" onclick="openCustomMicro()">
      <div class="option-icon">✍️</div>
      <div class="option-text">
        <h4>自定义</h4>
        <p>根据黄金行为理论，写下你自己的微行为</p>
      </div>
      <div class="check-mark">›</div>
    </div>
  `;

  container.innerHTML = html;
}

function selectMicro(card, behavior, planIndex) {
  document.querySelectorAll('#micro-options .option-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  wizardData.selectedMicro = behavior;
  wizardData.selectedPlan = wizardData.plans[planIndex];
}

function finishWizard() {
  const habits = Storage.get('habits') || [];
  const plan = wizardData.selectedPlan;
  if (!plan) { goToPage('home'); return; }
  habits.push({
    id: Date.now(),
    goal: wizardData.goal,
    microBehavior: wizardData.selectedMicro,
    diagnosis: wizardData.diagnosis,
    plan: {
      behavior: plan.behavior,
      anchor: plan.anchor,
      environment: plan.environment,
      celebrate: plan.celebrate,
      level: plan.level
    },
    streak: 0,
    total: 0,
    checkins: [],
    createdAt: new Date().toISOString(),
    icon: plan.icon || '🎯'
  });
  Storage.set('habits', habits);
  goToPage('home');
}

// ===== 自定义微行为 =====
function openCustomMicro() {
  goToPage('custom-micro');
}

function openAbilityDesign() {
  goToPage('ability-design');
}

// ===== 人生模拟器 =====
let simYears = 10;

function deleteCurrentHabit() {
  try {
    const habits = Storage.get('habits') || [];
    if (currentDetailIndex < 0 || currentDetailIndex >= habits.length) return;
    const h = habits[currentDetailIndex];
    const name = h.microBehavior || h.goal || '这个习惯';
    if (!confirm('确定要删除「' + name + '」吗？所有打卡记录和统计数据将被清空，无法恢复。')) return;
    habits.splice(currentDetailIndex, 1);
    Storage.set('habits', habits);
    currentDetailIndex = -1;
    goToPage('home');
  } catch (e) {
    console.error('删除失败:', e);
    alert('删除失败，请刷新页面重试');
  }
}

function openSimulator() {
  const goal = wizardData.goal || '养成一个好习惯';
  document.getElementById('sim-goal-display').innerHTML = '<span class="sim-goal-label">你的目标</span><span class="sim-goal-text">' + goal + '</span>';
  renderSimulation(goal);
  goToPage('simulator');
}

function setSimYears(years, btn) {
  simYears = years;
  document.querySelectorAll('.sim-time-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const goal = wizardData.goal || '养成一个好习惯';
  renderSimulation(goal);
}

function renderSimulation(goal) {
  const data = getSimData(goal, simYears);
  const stickEl = document.getElementById('sim-stick-result');
  const quitEl = document.getElementById('sim-quit-result');
  const summaryEl = document.getElementById('sim-summary');
  const quoteEl = document.getElementById('sim-quote');

  stickEl.innerHTML = data.stick.map(item =>
    '<div class="sim-item"><div class="sim-item-num">' + item.num + '</div><div class="sim-item-text">' + item.text + '</div></div>'
  ).join('');

  quitEl.innerHTML = data.quit.map(item =>
    '<div class="sim-item"><div class="sim-item-num">' + item.num + '</div><div class="sim-item-text">' + item.text + '</div></div>'
  ).join('');

  summaryEl.innerHTML = '<p>' + data.summary + '</p>';
  quoteEl.innerHTML = '<p>' + data.quote + '</p>';
}

function getSimData(goal, years) {
  const g = goal.toLowerCase();
  // 根据目标关键词匹配不同的模拟数据
  if (/跑步|运动|健身|锻炼|游泳|骑车|瑜伽|散步|走路|深蹲/.test(g)) {
    return getExerciseSim(years);
  } else if (/读书|阅读|看书|学习|学|考试|英语|编程|写|背|练/.test(g)) {
    return getStudySim(years);
  } else if (/早起|起床|早睡|睡眠|睡觉|冥想|打坐|深呼吸|放松|正念/.test(g)) {
    return getHealthSim(years);
  } else if (/喝水|饮水|吃蔬菜|吃水果|健康饮食|少喝|戒酒|戒烟|少吃/.test(g)) {
    return getDietSim(years);
  } else {
    return getGenericSim(years);
  }
}

function getExerciseSim(y) {
  const runKm = (y * 365 * 3).toLocaleString();
  const cal = (y * 365 * 150).toLocaleString();
  const kg = (y * 365 * 150 / 7700).toFixed(0);
  return {
    stick: [
      { num: runKm + ' km', text: '累计运动距离，相当于绕地球' + Math.round(y * 365 * 3 / 40075 * 100) + '%圈' },
      { num: cal + ' kcal', text: '消耗热量，相当于少长' + kg + '公斤脂肪' },
      { num: Math.min(99, 30 + y * 2) + '%', text: '心血管疾病风险降低' },
      { num: y >= 20 ? '显著延缓' : '逐步改善', text: '身体机能衰老速度' }
    ],
    quit: [
      { num: '0 km', text: y + '年没有规律运动' },
      { num: '+' + Math.round(y * 1.5) + ' kg', text: '平均体重增长' },
      { num: y >= 20 ? '高' : '中等', text: '慢性病风险等级' },
      { num: '提前', text: '身体机能退化比同龄人更早' }
    ],
    summary: '坚持' + y + '年，你累计运动' + runKm + '公里，燃烧' + cal + '千卡热量。你的心肺功能、骨密度、代谢水平都远超同龄人。而放弃的人，体重平均多涨' + Math.round(y * 1.5) + '公斤，慢性病风险逐年攀升。',
    quote: '"你的身体是你唯一终身居住的地方。照顾好它，它就会照顾好你。" —— 吉姆·罗恩'
  };
}

function getStudySim(y) {
  const books = Math.round(y * 365 * 15 / 60);
  const hours = (y * 365 * 15 / 60).toFixed(0);
  const skills = Math.min(y, 8);
  return {
    stick: [
      { num: books + ' 本', text: '读完的书籍（每天15分钟）' },
      { num: hours + ' 小时', text: '累计学习时长' },
      { num: skills + '+ 项', text: '掌握的技能或知识领域' },
      { num: y >= 20 ? '专家级' : y >= 10 ? '精通' : '熟练', text: '专业能力水平' }
    ],
    quit: [
      { num: '0 本', text: y + '年没有完整读完一本书' },
      { num: '停滞', text: '知识储备没有增长' },
      { num: y >= 10 ? '被淘汰' : '落后', text: '在快速变化的时代中' },
      { num: '后悔', text: '"如果当初坚持下来就好了"' }
    ],
    summary: '坚持' + y + '年，你读了约' + books + '本书，积累了' + hours + '小时的学习时间。1万小时定律告诉你，这足以让你在任何领域成为专家。而放弃的人，知识储备停留在今天，在未来的竞争中逐渐失去优势。',
    quote: '"每天进步一点点，一年后你会惊讶于自己的成长。" —— 詹姆斯·克莱尔'
  };
}

function getHealthSim(y) {
  const goodDays = Math.round(y * 365 * 0.85);
  const badDays = y * 365 - goodDays;
  return {
    stick: [
      { num: goodDays + ' 天', text: '精力充沛、状态良好的日子' },
      { num: Math.min(95, 65 + y) + '%', text: '整体健康评分' },
      { num: y >= 10 ? '显著降低' : '逐步降低', text: '压力和焦虑水平' },
      { num: '更好', text: '睡眠质量、免疫力、情绪稳定性' }
    ],
    quit: [
      { num: badDays + ' 天', text: '疲惫、焦虑、低效的日子' },
      { num: y >= 20 ? ' chronic' : '亚健康', text: '身体状况趋向' },
      { num: '更高', text: '失眠、焦虑、抑郁的发生率' },
      { num: '恶性循环', text: '状态差 → 更不想行动 → 状态更差' }
    ],
    summary: '坚持' + y + '年，你有' + goodDays + '天精力充沛、情绪稳定。良好的作息和冥想习惯让你的大脑更清晰、反应更快、抗压能力更强。而放弃的人，长期睡眠不足和高压状态，会显著增加焦虑和抑郁的风险。',
    quote: '"早睡早起不是自律，而是对自己最基本的善待。" —— 无名'
  };
}

function getDietSim(y) {
  const glasses = y * 365;
  const liters = (glasses * 0.25).toFixed(0);
  return {
    stick: [
      { num: glasses + ' 杯', text: '累计喝水量（每天8杯）' },
      { num: liters + ' 升', text: '相当于' + Math.round(liters / 50) + '个浴缸的水量' },
      { num: Math.min(90, 60 + y) + '%', text: '消化系统和代谢健康度' },
      { num: '更年轻', text: '皮肤状态、身体机能' }
    ],
    quit: [
      { num: '长期缺水', text: '身体始终处于亚脱水状态' },
      { num: '加速', text: '器官老化、皮肤变差' },
      { num: '更高', text: '结石、代谢疾病的风险' },
      { num: '疲惫', text: '永远是"没精神"的状态' }
    ],
    summary: '坚持' + y + '年，你累计喝下' + glasses + '杯水。充足的水分让每一个细胞正常运转，你的皮肤、消化、代谢都比同龄人更年轻。而长期缺水的人，身体加速老化，慢性疲劳如影随形。',
    quote: '"健康不是一切，但没有健康就没有一切。" —— 叔本华'
  };
}

function getGenericSim(y) {
  const days = y * 365;
  const hours = (days * 5 / 60).toFixed(0);
  return {
    stick: [
      { num: days + ' 天', text: '坚持一个微小行为的总天数' },
      { num: hours + ' 小时', text: '累计投入时间（每天5分钟）' },
      { num: '复利效应', text: '微小行动的积累会产生指数级变化' },
      { num: '身份重塑', text: '从"想做的事"变成"我是谁"' }
    ],
    quit: [
      { num: '0 天', text: y + '年里没有任何改变' },
      { num: '原地踏步', text: '和今天一模一样' },
      { num: '遗憾', text: '"我本可以..."' },
      { num: '信心下降', text: '每一次放弃都在削弱"我能做到"的信念' }
    ],
    summary: '坚持' + y + '年，就是' + days + '天的微小行动。每天5分钟，累计' + hours + '小时。这不是意志力的胜利，而是选择的胜利——你选择让时间成为你的朋友，而不是敌人。复利效应告诉我们：持续的小投入，终将产生惊人的回报。',
    quote: '"我们重复做的事情，就是我们。优秀不是一种行为，而是一种习惯。" —— 亚里士多德'
  };
}


function finishCustomMicro() {
  const behavior = document.getElementById('custom-behavior').value.trim();
  const anchor = document.getElementById('custom-anchor').value.trim();
  const environment = document.getElementById('custom-environment').value.trim();
  const celebrate = document.getElementById('custom-celebrate').value.trim();
  if (!behavior) { alert('请填写微行为'); return; }

  const habits = Storage.get('habits') || [];
  habits.push({
    id: Date.now(),
    goal: wizardData.goal,
    microBehavior: behavior,
    diagnosis: wizardData.diagnosis || {},
    plan: {
      behavior: behavior,
      anchor: anchor || '每天固定时间',
      environment: environment || '保持现有环境',
      celebrate: celebrate || '完成后的自我肯定',
      level: '自定义'
    },
    streak: 0,
    total: 0,
    checkins: [],
    createdAt: new Date().toISOString(),
    icon: '✍️'
  });
  Storage.set('habits', habits);
  goToPage('home');
}

// ===== 编辑习惯 =====
function openEditHabit() {
  const habits = Storage.get('habits') || [];
  const h = habits[currentDetailIndex];
  if (!h) return;
  editHabitIndex = currentDetailIndex;
  document.getElementById('edit-goal').value = h.goal || '';
  document.getElementById('edit-behavior').value = h.microBehavior || '';
  document.getElementById('edit-anchor').value = (h.plan && h.plan.anchor) || '';
  document.getElementById('edit-environment').value = (h.plan && h.plan.environment) || '';
  document.getElementById('edit-celebrate').value = (h.plan && h.plan.celebrate) || '';
  goToPage('edit-habit');
}

function saveEditHabit() {
  const habits = Storage.get('habits') || [];
  if (editHabitIndex < 0 || editHabitIndex >= habits.length) return;
  const h = habits[editHabitIndex];
  h.goal = document.getElementById('edit-goal').value.trim() || h.goal;
  h.microBehavior = document.getElementById('edit-behavior').value.trim() || h.microBehavior;
  h.plan = h.plan || {};
  h.plan.anchor = document.getElementById('edit-anchor').value.trim() || h.plan.anchor;
  h.plan.environment = document.getElementById('edit-environment').value.trim() || h.plan.environment;
  h.plan.celebrate = document.getElementById('edit-celebrate').value.trim() || h.plan.celebrate;
  Storage.set('habits', habits);
  goToPage('detail');
  openDetail(editHabitIndex);
}

// ===== 反馈监控 =====
function checkFeedback() {
  const habits = Storage.get('habits') || [];
  const card = document.getElementById('feedback-card');
  if (!card) return;

  // 找创建超过3天、但完成率低于30%的习惯
  const now = new Date();
  const lowPerformers = habits.filter(h => {
    const created = new Date(h.createdAt);
    const daysSince = Math.floor((now - created) / (1000 * 60 * 60 * 24));
    if (daysSince < 3) return false;
    const total = h.total || 0;
    const rate = total / daysSince;
    return rate < 0.3;
  });

  if (lowPerformers.length === 0) {
    card.style.display = 'none';
    return;
  }

  const h = lowPerformers[0];
  card.style.display = 'block';
  card.innerHTML = `
    <div class="feedback-inner">
      <div class="feedback-icon">💡</div>
      <div class="feedback-body">
        <h4>「${h.microBehavior}」需要调整吗？</h4>
        <p>创建以来完成率较低，可能是因为这个微行为还不够适合你。根据黄金行为理论，试试换一个<strong>既有用又愿意做</strong>的版本？</p>
      </div>
    </div>
    <button class="btn-secondary" onclick="openEditHabitForFeedback(${habits.indexOf(h)})" style="width:100%;margin-top:12px;">✏️ 调整这个习惯</button>
  `;
}

function openEditHabitForFeedback(index) {
  currentDetailIndex = index;
  openEditHabit();
}

// ===== 习惯详情 =====
let currentDetailIndex = -1;

function openDetail(index) {
  currentDetailIndex = index;
  const habits = Storage.get('habits') || [];
  const h = habits[index];
  document.getElementById('detail-title').textContent = h.goal;
  document.getElementById('detail-micro').textContent = h.microBehavior;
  document.getElementById('detail-streak').textContent = calcStreak(h);
  document.getElementById('detail-icon').textContent = h.icon || '🎯';

  // 显示方案详情
  const planSection = document.getElementById('detail-plan');
  if (h.plan && planSection) {
    planSection.innerHTML = `
      <div class="plan-card">
        <div class="plan-tag">${h.plan.level || '微习惯方案'}</div>
        <div class="plan-behavior">${h.plan.behavior}</div>
        <div class="plan-detail">
          <strong>📍 锚点：</strong>${h.plan.anchor}<br>
          <strong>🎨 环境：</strong>${h.plan.environment}<br>
          <strong>🎉 庆祝：</strong>${h.plan.celebrate}
        </div>
      </div>
    `;
  }

  const today = new Date().toDateString();
  const checked = isCheckedToday(h, today);
  const btn = document.getElementById('detail-check-btn');
  btn.textContent = checked ? '今日已完成' : '今日打卡';
  btn.style.background = checked ? 'var(--green)' : '';
  btn.disabled = checked; // 已打卡后禁用按钮

  renderCalendar(h);
  goToPage('detail');
}

function renderCalendar(habit) {
  const grid = document.getElementById('calendar-grid');
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = now.getDate();

  const checkinDays = (habit.checkins || []).map(c => new Date(c.date).getDate());

  let html = ['日','一','二','三','四','五','六'].map(d => `<div class="cal-header">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) html += '<div class="cal-day empty"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const done = checkinDays.includes(d);
    const isToday = d === today;
    html += `<div class="cal-day ${done ? 'done' : ''} ${isToday ? 'today' : ''}">${d}</div>`;
  }
  grid.innerHTML = html;
}

function checkInFromDetail() {
  if (currentDetailIndex >= 0) {
    toggleCheck(currentDetailIndex);
    openDetail(currentDetailIndex);
  }
}

// ===== 我的页面 =====
function renderProfile() {
  const habits = Storage.get('habits') || [];
  let totalCheckins = 0;
  let maxStreak = 0;
  habits.forEach(h => {
    totalCheckins += h.total || 0;
    maxStreak = Math.max(maxStreak, calcStreak(h));
  });

  document.getElementById('stat-habits').textContent = habits.length;
  document.getElementById('stat-total').textContent = totalCheckins;
  document.getElementById('stat-max').textContent = maxStreak;

  const achievements = [
    { id:'first', icon:'🌱', title:'初次行动', desc:'完成第一次打卡', unlocked: totalCheckins >= 1 },
    { id:'streak3', icon:'🔥', title:'三连击', desc:'连续打卡3天', unlocked: maxStreak >= 3 },
    { id:'streak7', icon:'⚡', title:'一周战士', desc:'连续打卡7天', unlocked: maxStreak >= 7 },
    { id:'streak21', icon:'👑', title:'习惯养成', desc:'连续打卡21天', unlocked: maxStreak >= 21 },
    { id:'total10', icon:'💎', title:'十次行动', desc:'累计打卡10次', unlocked: totalCheckins >= 10 },
    { id:'total50', icon:'🏆', title:'五十次行动', desc:'累计打卡50次', unlocked: totalCheckins >= 50 }
  ];

  document.getElementById('achievement-list').innerHTML = achievements.map(a => `
    <div class="achievement-item ${a.unlocked ? 'unlocked' : ''}">
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-info">
        <h4>${a.title}</h4>
        <p>${a.desc}</p>
      </div>
      <div class="ach-status">${a.unlocked ? '已解锁' : '未解锁'}</div>
    </div>
  `).join('');

  const firstDay = Storage.get('firstDay');
  if (firstDay) {
    const days = Math.ceil((new Date() - new Date(firstDay)) / (1000*60*60*24));
    document.getElementById('profile-days').textContent = days;
  } else if (habits.length > 0) {
    Storage.set('firstDay', new Date().toISOString());
    document.getElementById('profile-days').textContent = 1;
  } else {
    document.getElementById('profile-days').textContent = 0;
  }
}

function checkAchievements(habit) {
  // 检查是否触发成就里程碑
  if (!habit) return;
  const total = habit.total || 0;
  const streak = habit.streak || 0;
  const milestones = [
    { total: 1, msg: '初次行动！你迈出了改变的第一步 🌱' },
    { total: 10, msg: '累计十次打卡！你已经坚持得不错了 💎' },
    { total: 50, msg: '累计五十次打卡！你是一个真正的行动者 🏆' },
    { streak: 3, msg: '连续三天！习惯正在形成 🔥' },
    { streak: 7, msg: '连续一周！你已经超越了大多数人 ⚡' },
    { streak: 21, msg: '连续21天！习惯正式养成 👑' }
  ];
  const unlocked = Storage.get('unlocked') || [];
  for (const m of milestones) {
    const key = (m.total ? 't' + m.total : '') + (m.streak ? 's' + m.streak : '');
    if (((m.total && total === m.total) || (m.streak && streak === m.streak)) && !unlocked.includes(key)) {
      unlocked.push(key);
      Storage.set('unlocked', unlocked);
      setTimeout(() => {
        showAchievementToast(m.msg);
      }, 1500);
    }
  }
}

function showAchievementToast(msg) {
  const toast = document.getElementById('achievement-toast');
  if (!toast) return;
  toast.querySelector('p').textContent = msg;
  toast.classList.add('active');
  setTimeout(() => toast.classList.remove('active'), 3500);
}

// ===== 启动 =====
init();

