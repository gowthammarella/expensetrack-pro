/* ============================================================
   AUTH — EMAIL + PASSWORD LOGIN
============================================================ */
let currentUser = null; // email string of logged-in user
let authMode    = 'login'; // 'login' | 'register'

async function hashPassword(pwd) {
  const buf  = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pwd));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function getAccounts() {
  try { return JSON.parse(localStorage.getItem('xpns_accounts') || '{}'); }
  catch { return {}; }
}

function saveAccounts(obj) {
  localStorage.setItem('xpns_accounts', JSON.stringify(obj));
}

function switchTab(mode) {
  authMode = mode;
  const isLogin = mode === 'login';
  document.getElementById('tabLogin').classList.toggle('active', isLogin);
  document.getElementById('tabRegister').classList.toggle('active', !isLogin);
  document.getElementById('authSubmitBtn').textContent = isLogin ? 'Login' : 'Create Account';
  document.getElementById('pwdHint').classList.toggle('dn', isLogin);
  document.getElementById('authSwitchText').textContent = isLogin ? "Don't have an account?" : 'Already have an account?';
  document.getElementById('authSwitchBtn').textContent  = isLogin ? 'Register here' : 'Login here';
  document.getElementById('authSwitchBtn').onclick      = () => switchTab(isLogin ? 'register' : 'login');
  setAuthErr('');
}

function setAuthErr(msg) {
  const el = document.getElementById('authErr');
  if (msg) { el.textContent = '⚠️  ' + msg; el.classList.remove('dn'); }
  else      { el.textContent = ''; el.classList.add('dn'); }
}

async function handleAuth(e) {
  e.preventDefault();
  const email = document.getElementById('authEmail').value.trim().toLowerCase();
  const pwd   = document.getElementById('authPwd').value;
  const btn   = document.getElementById('authSubmitBtn');

  if (!email || !pwd) { setAuthErr('Please fill in all fields.'); return; }

  btn.textContent = '...'; btn.disabled = true;

  try {
    const hash     = await hashPassword(pwd);
    const accounts = getAccounts();

    if (authMode === 'register') {
      if (accounts[email]) { setAuthErr('An account with this email already exists.'); return; }
      if (pwd.length < 6)  { setAuthErr('Password must be at least 6 characters.'); return; }
      accounts[email] = hash;
      saveAccounts(accounts);
      enterApp(email);
      showToast('🎉 Account created! Welcome!', 'success');
    } else {
      if (!accounts[email])          { setAuthErr('No account found for this email.'); return; }
      if (accounts[email] !== hash)  { setAuthErr('Incorrect password. Please try again.'); return; }
      enterApp(email);
      showToast('✅ Logged in successfully!', 'success');
    }
  } finally {
    btn.textContent = authMode === 'login' ? 'Login' : 'Create Account';
    btn.disabled    = false;
  }
}

function enterApp(email) {
  currentUser = email;
  sessionStorage.setItem('xpns_session', email);

  // Update header chip
  const initials = email[0].toUpperCase();
  document.getElementById('userAvatar').textContent = initials;
  document.getElementById('userEmail').textContent  = email;
  document.getElementById('userChip').classList.remove('dn');

  // Show app, hide login
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('mainApp').classList.remove('dn');

  loadData();
  renderAll();
  document.getElementById('eName').focus();
}

function logout() {
  currentUser = null;
  sessionStorage.removeItem('xpns_session');
  expenses = []; salary = 0;
  cancelEdit();

  document.getElementById('userChip').classList.add('dn');
  document.getElementById('mainApp').classList.add('dn');
  document.getElementById('loginScreen').style.display = '';

  // Reset auth form
  document.getElementById('authForm').reset();
  setAuthErr('');
  switchTab('login');
}

function togglePwd() {
  const inp = document.getElementById('authPwd');
  inp.type = inp.type === 'password' ? 'text' : 'password';
}

function authInit() {
  const saved = sessionStorage.getItem('xpns_session');
  if (saved && getAccounts()[saved]) {
    enterApp(saved);
  }
  // else: login screen already visible (default state)
}

/* ============================================================
   CATEGORY CONFIG
============================================================ */
const CATS = {
  'Food & Dining':  { color: '#f59e0b', icon: '🍔', bg: 'rgba(245,158,11,.14)' },
  'Transport':      { color: '#0ea5e9', icon: '🚗', bg: 'rgba(14,165,233,.14)' },
  'Shopping':       { color: '#ec4899', icon: '🛍️', bg: 'rgba(236,72,153,.14)' },
  'Entertainment':  { color: '#a855f7', icon: '🎬', bg: 'rgba(168,85,247,.14)' },
  'Health':         { color: '#22c55e', icon: '💊', bg: 'rgba(34,197,94,.14)'  },
  'Education':      { color: '#3b82f6', icon: '📚', bg: 'rgba(59,130,246,.14)' },
  'Utilities':      { color: '#f97316', icon: '💡', bg: 'rgba(249,115,22,.14)' },
  'Other':          { color: '#6b7280', icon: '📌', bg: 'rgba(107,114,128,.14)'},
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* ============================================================
   STATE
============================================================ */
let expenses     = [];
let salary       = 0;
let budgets      = {};   // { 'Food & Dining': 5000, ... }
let editingId    = null;
let delTargetId  = null;
let catChartInst   = null;
let monthChartInst = null;
let confettiFired  = false; // prevent continuous confetti

/* ============================================================
   STORAGE
============================================================ */
function loadData() {
  const key = currentUser ? `xpns_data_${currentUser}` : 'xpns';
  try { expenses = JSON.parse(localStorage.getItem(key) || '[]'); }
  catch { expenses = []; }
  const salaryKey = currentUser ? `xpns_salary_${currentUser}` : 'xpns_salary';
  salary = parseFloat(localStorage.getItem(salaryKey) || '0');
  const budgetKey = currentUser ? `xpns_budgets_${currentUser}` : 'xpns_budgets';
  try { budgets = JSON.parse(localStorage.getItem(budgetKey) || '{}'); }
  catch { budgets = {}; }
}

function saveData() {
  const key = currentUser ? `xpns_data_${currentUser}` : 'xpns';
  localStorage.setItem(key, JSON.stringify(expenses));
}

function saveBudgetData() {
  const budgetKey = currentUser ? `xpns_budgets_${currentUser}` : 'xpns_budgets';
  localStorage.setItem(budgetKey, JSON.stringify(budgets));
}

/* ============================================================
   HELPERS
============================================================ */
function uid()    { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
function today()  { return new Date().toISOString().split('T')[0]; }

function isThisMonth(d) {
  const n = new Date();
  const [y, m] = d.split('-');
  return +y === n.getFullYear() && +m === n.getMonth() + 1;
}

function fmt(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(s) {
  const [y, m, d] = s.split('-');
  return `${d} ${MONTHS[+m - 1]}, ${y}`;
}

function esc(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

/* ============================================================
   FORM — ADD / EDIT
============================================================ */
document.getElementById('expForm').addEventListener('submit', e => {
  e.preventDefault();

  const name  = document.getElementById('eName').value.trim();
  const amt   = parseFloat(document.getElementById('eAmt').value);
  const date  = document.getElementById('eDate').value;
  const cat   = document.getElementById('eCat').value;
  const notes = document.getElementById('eNotes').value.trim();

  if (!name || !amt || amt <= 0 || !date) {
    showToast('Please fill in all required fields correctly.', 'error');
    return;
  }

  if (editingId) {
    const i = expenses.findIndex(x => x.id === editingId);
    if (i !== -1) {
      expenses[i] = { ...expenses[i], name, amt, date, cat, notes };
      saveData();
      showToast('✅ Expense updated!', 'success');
      cancelEdit();
    }
  } else {
    expenses.unshift({ id: uid(), name, amt, date, cat, notes, ts: Date.now() });
    saveData();
    showToast('✅ Expense added!', 'success');
    resetForm();
  }

  // Budget warning check
  checkBudgetAlert(cat);
  renderAll();
  checkConfetti();
});

function resetForm() {
  document.getElementById('eName').value  = '';
  document.getElementById('eAmt').value   = '';
  document.getElementById('eDate').value  = today();
  document.getElementById('eCat').value   = 'Food & Dining';
  document.getElementById('eNotes').value = '';
}

function startEdit(id) {
  const x = expenses.find(e => e.id === id);
  if (!x) return;
  editingId = id;

  document.getElementById('eName').value  = x.name;
  document.getElementById('eAmt').value   = x.amt;
  document.getElementById('eDate').value  = x.date;
  document.getElementById('eCat').value   = x.cat;
  document.getElementById('eNotes').value = x.notes || '';

  document.getElementById('formTitle').textContent = '✏️ Edit Expense';
  document.getElementById('submitBtn').textContent = '💾 Save Changes';
  document.getElementById('editBadge').classList.remove('dn');
  document.getElementById('cancelBtn').classList.remove('dn');

  document.querySelector('.left-col').scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.getElementById('eName').focus();
}

function cancelEdit() {
  editingId = null;
  resetForm();
  document.getElementById('formTitle').textContent = '➕ Add Expense';
  document.getElementById('submitBtn').textContent = '➕ Add Expense';
  document.getElementById('editBadge').classList.add('dn');
  document.getElementById('cancelBtn').classList.add('dn');
}

/* ============================================================
   DELETE
============================================================ */
function deleteExp(id) {
  const x = expenses.find(e => e.id === id);
  if (!x) return;
  delTargetId = id;
  document.getElementById('delName').textContent = x.name;
  document.getElementById('delModal').classList.add('open');
}

function closeDelModal() {
  delTargetId = null;
  document.getElementById('delModal').classList.remove('open');
}

function confirmDel() {
  if (!delTargetId) return;
  expenses = expenses.filter(e => e.id !== delTargetId);
  saveData();
  closeDelModal();
  showToast('🗑️ Expense deleted.', 'info');
  renderAll();
}

/* ============================================================
   CLEAR ALL
============================================================ */
function showClearModal()  { document.getElementById('clearModal').classList.add('open'); }
function closeClearModal() { document.getElementById('clearModal').classList.remove('open'); }

function confirmClear() {
  expenses = [];
  saveData();
  closeClearModal();
  cancelEdit();
  showToast('🗑️ All expenses cleared.', 'info');
  renderAll();
}

/* ============================================================
   FILTER & SORT
============================================================ */
function getFiltered() {
  const srch = document.getElementById('srch').value.trim().toLowerCase();
  const cat  = document.getElementById('fCat').value;
  const from = document.getElementById('fFrom').value;
  const to   = document.getElementById('fTo').value;
  const sort = document.getElementById('fSort').value;

  let list = [...expenses];

  if (srch)        list = list.filter(x => x.name.toLowerCase().includes(srch) || (x.notes||'').toLowerCase().includes(srch));
  if (cat !== 'all') list = list.filter(x => x.cat === cat);
  if (from)        list = list.filter(x => x.date >= from);
  if (to)          list = list.filter(x => x.date <= to);

  list.sort((a, b) => {
    if (sort === 'date-asc')  return a.date.localeCompare(b.date);
    if (sort === 'date-desc') return b.date.localeCompare(a.date);
    if (sort === 'amt-asc')   return a.amt - b.amt;
    if (sort === 'amt-desc')  return b.amt - a.amt;
    if (sort === 'name-asc')  return a.name.localeCompare(b.name);
    return b.date.localeCompare(a.date);
  });

  return list;
}

function applyFilters() { renderTable(); }

/* ============================================================
   BUDGET GOALS
============================================================ */
function showBudgetModal() {
  const wrap = document.getElementById('budgetInputs');
  wrap.innerHTML = Object.entries(CATS).map(([cat, c]) => `
    <div class="budget-row">
      <label>${c.icon} ${cat}</label>
      <input type="number" min="0" step="1" placeholder="No limit"
             id="bgt_${cat.replace(/[^a-z]/gi,'_')}"
             value="${budgets[cat] || ''}" />
    </div>
  `).join('');
  document.getElementById('budgetModal').classList.add('open');
}

function closeBudgetModal() {
  document.getElementById('budgetModal').classList.remove('open');
}

function saveBudgets() {
  Object.keys(CATS).forEach(cat => {
    const id  = 'bgt_' + cat.replace(/[^a-z]/gi,'_');
    const el  = document.getElementById(id);
    const val = parseFloat(el?.value);
    if (!isNaN(val) && val > 0) budgets[cat] = val;
    else delete budgets[cat];
  });
  saveBudgetData();
  closeBudgetModal();
  showToast('🎯 Budgets saved!', 'success');
  renderAll();
}

function checkBudgetAlert(cat) {
  if (!budgets[cat]) return;
  const now  = new Date();
  const ym   = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const spent = expenses
    .filter(x => x.cat === cat && x.date.startsWith(ym))
    .reduce((s, x) => s + +x.amt, 0);
  if (spent > budgets[cat]) {
    showToast(`⚠️ Over budget on ${cat}! Spent ${fmt(spent)} of ${fmt(budgets[cat])}`, 'error');
  } else if (spent > budgets[cat] * 0.8) {
    showToast(`⚠️ Approaching budget for ${cat} (${Math.round(spent/budgets[cat]*100)}% used)`, 'info');
  }
}

/* ============================================================
   ANIMATED COUNTERS
============================================================ */
function animateCounter(el, target, isCurrency = true, prefix = '₹') {
  const duration = 600;
  const start    = performance.now();
  const from     = 0;

  function step(now) {
    const p    = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3); // ease-out cubic
    const val  = from + (target - from) * ease;
    if (isCurrency) {
      el.textContent = prefix + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
      el.textContent = Math.round(val);
    }
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ============================================================
   CONFETTI
============================================================ */
function checkConfetti() {
  if (!salary || salary === 0) return;
  const total   = expenses.reduce((s, x) => s + +x.amt, 0);
  const rate    = (salary - total) / salary;
  if (rate >= 0.5 && !confettiFired) {
    confettiFired = true;
    confetti({ particleCount: 160, spread: 80, origin: { y: 0.55 },
               colors: ['#7c3aed','#22c55e','#f59e0b','#06b6d4','#ec4899'] });
    showToast('🎉 Amazing! You\'ve saved 50%+ of your income!', 'success');
  } else if (rate < 0.5) {
    confettiFired = false; // reset so it can fire again
  }
}

/* ============================================================
   PDF EXPORT
============================================================ */
function exportPDF() {
  if (!expenses.length) { showToast('No expenses to export!', 'error'); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // Header
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18); doc.setFont('helvetica', 'bold');
  doc.text('ExpenseTrack Pro', 14, 12);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text('Smart Expense Manager', 14, 19);
  doc.text(`Report generated: ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`, 14, 25);

  // Summary box
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.text('Summary', 14, 38);
  const total   = expenses.reduce((s, x) => s + +x.amt, 0);
  const now     = new Date();
  const ym      = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const month   = expenses.filter(x => x.date.startsWith(ym)).reduce((s, x) => s + +x.amt, 0);
  const balance = salary - total;

  doc.autoTable({
    startY: 42,
    head: [['Metric', 'Value']],
    body: [
      ['Total Spent',    `INR ${total.toFixed(2)}`],
      ['This Month',     `INR ${month.toFixed(2)}`],
      ['Savings Account',`INR ${salary.toFixed(2)}`],
      ['Balance',        `INR ${balance.toFixed(2)}`],
      ['Total Entries',  `${expenses.length}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [124, 58, 237], textColor: 255 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  // Expenses table
  doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.text('All Expenses', 14, doc.lastAutoTable.finalY + 12);

  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 16,
    head: [['#', 'Name', 'Category', 'Date', 'Amount (INR)']],
    body: expenses.map((x, i) => [
      i + 1, x.name, x.cat, x.date, `INR ${(+x.amt).toFixed(2)}`
    ]),
    theme: 'striped',
    headStyles: { fillColor: [124, 58, 237], textColor: 255 },
    columnStyles: { 0: { cellWidth: 10 }, 4: { halign: 'right' } },
    margin: { left: 14, right: 14 },
    didDrawPage: (data) => {
      doc.setFontSize(8); doc.setTextColor(150);
      doc.text(`Page ${data.pageNumber}`, 196, 290, { align: 'right' });
    }
  });

  doc.save(`ExpenseTrack-Report-${today()}.pdf`);
  showToast('📄 PDF report downloaded!', 'success');
}

/* ============================================================
   SMART INSIGHTS
============================================================ */
function renderInsights() {
  const grid = document.getElementById('insightsGrid');
  if (!grid) return;

  if (!expenses.length) {
    grid.innerHTML = '<p style="color:var(--text-mut);font-size:13px">Add some expenses to unlock smart insights.</p>';
    return;
  }

  const now   = new Date();
  const ym    = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const prevM = new Date(now.getFullYear(), now.getMonth()-1, 1);
  const ymPrev= `${prevM.getFullYear()}-${String(prevM.getMonth()+1).padStart(2,'0')}`;

  const total      = expenses.reduce((s, x) => s + +x.amt, 0);
  const thisMonth  = expenses.filter(x => x.date.startsWith(ym)).reduce((s, x) => s + +x.amt, 0);
  const lastMonth  = expenses.filter(x => x.date.startsWith(ymPrev)).reduce((s, x) => s + +x.amt, 0);

  // Top category
  const catTotals = {};
  expenses.forEach(x => { catTotals[x.cat] = (catTotals[x.cat] || 0) + +x.amt; });
  const topCat    = Object.entries(catTotals).sort((a,b) => b[1]-a[1])[0];
  const topPct    = total > 0 ? ((topCat[1]/total)*100).toFixed(0) : 0;

  // Biggest expense
  const biggest   = [...expenses].sort((a,b) => +b.amt - +a.amt)[0];

  // Month-over-month change
  let momText = 'No previous month data', momClass = 'ic-neu';
  if (lastMonth > 0) {
    const diff = ((thisMonth - lastMonth) / lastMonth * 100).toFixed(0);
    if (diff > 0) { momText = `↑ ${diff}% more than last month`; momClass = 'ic-up'; }
    else          { momText = `↓ ${Math.abs(diff)}% less than last month`; momClass = 'ic-down'; }
  }

  // Forecast for end of month
  const dayOfMonth = now.getDate();
  const daysInMon  = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
  const forecast   = (thisMonth / dayOfMonth) * daysInMon;

  // Most active day of week
  const dayCounts = [0,0,0,0,0,0,0];
  expenses.forEach(x => { dayCounts[new Date(x.date).getDay()]++; });
  const dayNames  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const topDay    = dayNames[dayCounts.indexOf(Math.max(...dayCounts))];

  // Savings rate
  const savingsRate = salary > 0 ? (((salary-total)/salary)*100).toFixed(0) : null;

  const cards = [
    {
      icon: (CATS[topCat[0]]||CATS['Other']).icon,
      label: 'Top Category',
      value: topCat[0],
      sub: `${fmt(topCat[1])} — ${topPct}% of total`,
      cls: 'ic-warn',
    },
    {
      icon: '📅',
      label: 'Month vs Last Month',
      value: momText.split('%')[0] + (momText.includes('%') ? '%' : ''),
      sub: `This month: ${fmt(thisMonth)} · Last: ${fmt(lastMonth)}`,
      cls: momClass,
    },
    {
      icon: '🔮',
      label: 'Month Forecast',
      value: fmt(forecast),
      sub: `Based on ${dayOfMonth} days of data`,
      cls: forecast > (salary||Infinity) ? 'ic-up' : 'ic-neu',
    },
    {
      icon: '🏆',
      label: 'Biggest Expense',
      value: biggest.name.length > 18 ? biggest.name.slice(0,16)+'…' : biggest.name,
      sub: `${fmt(biggest.amt)} on ${fmtDate(biggest.date)}`,
      cls: 'ic-up',
    },
    {
      icon: '📆',
      label: 'Most Active Day',
      value: topDay,
      sub: `Most expenses logged on ${topDay}s`,
      cls: 'ic-neu',
    },
    ...(savingsRate !== null ? [{
      icon: '💚',
      label: 'Savings Rate',
      value: `${savingsRate}%`,
      sub: savingsRate >= 50 ? '🎉 Excellent saving habit!' : savingsRate >= 20 ? '👍 Good progress' : '💡 Try to save more',
      cls: savingsRate >= 50 ? 'ic-down' : savingsRate >= 20 ? 'ic-sav' : 'ic-up',
    }] : []),
  ];

  grid.innerHTML = cards.map(c => `
    <div class="insight-card ${c.cls}">
      <div class="ic-icon">${c.icon}</div>
      <div class="ic-label">${c.label}</div>
      <div class="ic-value">${c.value}</div>
      <div class="ic-sub">${c.sub}</div>
    </div>
  `).join('');
}

/* ============================================================
   RENDER ALL
============================================================ */
function renderAll() {
  renderStats();
  renderTable();
  renderCharts();
  renderCatGrid();
  renderInsights();
}

/* ============================================================
   STATS CARDS
============================================================ */
function renderStats() {
  const total = expenses.reduce((s, x) => s + +x.amt, 0);
  const month = expenses.filter(x => isThisMonth(x.date)).reduce((s, x) => s + +x.amt, 0);

  let avg = 0;
  if (expenses.length > 0) {
    const ds   = expenses.map(x => new Date(x.date));
    const span = Math.max(1, Math.round((Math.max(...ds) - Math.min(...ds)) / 86400000) + 1);
    avg = total / span;
  }

  animateCounter(document.getElementById('statTotal'),  total,           true);
  animateCounter(document.getElementById('statMonth'),  month,           true);
  animateCounter(document.getElementById('statCount'),  expenses.length, false);
  animateCounter(document.getElementById('statAvg'),    avg,             true);
  animateCounter(document.getElementById('statSalary'), salary,          true);

  // Balance = salary - total spent
  const balance = salary - total;
  const balEl   = document.getElementById('statBalance');
  const balNote = document.getElementById('balanceNote');
  animateCounter(balEl, Math.abs(balance), true);

  if (salary === 0) {
    balEl.className   = 'bal-zero';
    balNote.textContent = 'Set salary to track';
    balNote.className = 'balance-note bal-zero';
  } else if (balance >= 0) {
    balEl.className   = 'bal-pos';
    balNote.textContent = '✅ Remaining';
    balNote.className = 'balance-note bal-pos';
  } else {
    balEl.className   = 'bal-neg';
    balNote.textContent = '⚠️ Overspent';
    balNote.className = 'balance-note bal-neg';
  }

  document.getElementById('clearAllBtn').classList.toggle('dn', expenses.length === 0);
}

/* ============================================================
   SALARY EDIT
============================================================ */
function toggleSalaryEdit() {
  const display  = document.getElementById('salaryDisplay');
  const inputWrap = document.getElementById('salaryInputWrap');
  const isHidden  = inputWrap.classList.contains('dn');

  if (isHidden) {
    document.getElementById('salaryInput').value = salary || '';
    display.classList.add('dn');
    inputWrap.classList.remove('dn');
    document.getElementById('salaryInput').focus();
  } else {
    display.classList.remove('dn');
    inputWrap.classList.add('dn');
  }
}

function saveSalary() {
  const val = parseFloat(document.getElementById('salaryInput').value);
  if (!isNaN(val) && val >= 0) {
    salary = val;
    const salaryKey = currentUser ? `xpns_salary_${currentUser}` : 'xpns_salary';
    localStorage.setItem(salaryKey, salary);
    showToast('💰 Savings account updated!', 'success');
  }
  toggleSalaryEdit();
  renderStats();
}

/* ============================================================
   EXPENSE TABLE
============================================================ */
function renderTable() {
  const list  = getFiltered();
  const tbody = document.getElementById('expBody');
  const tbl   = document.getElementById('expTbl');
  const empty = document.getElementById('emptyState');

  if (list.length === 0) {
    tbody.innerHTML = '';
    tbl.style.display   = 'none';
    empty.style.display = '';
    document.getElementById('fCount').textContent = '0 expenses';
    document.getElementById('fTotal').textContent = '₹0.00';
    return;
  }

  tbl.style.display   = '';
  empty.style.display = 'none';

  const total = list.reduce((s, x) => s + +x.amt, 0);
  document.getElementById('fCount').textContent = `${list.length} expense${list.length !== 1 ? 's' : ''}`;
  document.getElementById('fTotal').textContent = fmt(total);

  tbody.innerHTML = list.map(x => {
    const c = CATS[x.cat] || CATS['Other'];
    return `
      <tr class="si-row">
        <td>
          <div class="exp-name">${esc(x.name)}</div>
          ${x.notes ? `<div class="exp-notes">${esc(x.notes)}</div>` : ''}
        </td>
        <td>
          <span class="cat-badge" style="color:${c.color};background:${c.bg}">
            ${c.icon} ${esc(x.cat)}
          </span>
        </td>
        <td class="exp-date">${fmtDate(x.date)}</td>
        <td class="exp-amt">${fmt(x.amt)}</td>
        <td>
          <div class="act-btns">
            <button class="btn btn-ico btn-ghost" onclick="startEdit('${x.id}')" title="Edit">✏️</button>
            <button class="btn btn-ico btn-danger" onclick="deleteExp('${x.id}')" title="Delete">🗑️</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ============================================================
   CHARTS
============================================================ */
function renderCharts() {
  renderCatChart();
  renderMonthChart();
}

function renderCatChart() {
  const canvas   = document.getElementById('catChart');
  const noData   = document.getElementById('noCatData');
  const legendEl = document.getElementById('catLegend');

  if (!expenses.length) {
    canvas.style.display = 'none';
    noData.style.display = '';
    legendEl.innerHTML   = '';
    if (catChartInst) { catChartInst.destroy(); catChartInst = null; }
    return;
  }

  canvas.style.display = '';
  noData.style.display = 'none';

  const totals = {};
  expenses.forEach(x => { totals[x.cat] = (totals[x.cat] || 0) + +x.amt; });

  const labels = Object.keys(totals);
  const data   = labels.map(k => totals[k]);
  const colors = labels.map(k => (CATS[k] || CATS['Other']).color);

  if (catChartInst) catChartInst.destroy();

  catChartInst = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors.map(c => c + 'cc'),
        borderColor: colors,
        borderWidth: 2,
        hoverOffset: 10,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => {
              const tot = ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
              return ` ${ctx.label}: ${fmt(ctx.raw)} (${((ctx.raw / tot) * 100).toFixed(1)}%)`;
            }
          }
        }
      }
    }
  });

  legendEl.innerHTML = labels.map((l, i) => `
    <div class="leg-item">
      <div class="leg-dot" style="background:${colors[i]}"></div>
      <span>${(CATS[l] || CATS['Other']).icon} ${l}</span>
    </div>
  `).join('');
}

function renderMonthChart() {
  const canvas = document.getElementById('monthChart');
  const noData = document.getElementById('noMonthData');

  if (!expenses.length) {
    canvas.style.display = 'none';
    noData.style.display = '';
    if (monthChartInst) { monthChartInst.destroy(); monthChartInst = null; }
    return;
  }

  canvas.style.display = '';
  noData.style.display = 'none';

  const now = new Date();
  const keys = [], lbls = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    lbls.push(`${MONTHS[d.getMonth()]} ${d.getFullYear()}`);
  }

  const vals = keys.map(k =>
    expenses.filter(x => x.date.startsWith(k)).reduce((s, x) => s + +x.amt, 0)
  );

  if (monthChartInst) monthChartInst.destroy();

  monthChartInst = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: lbls,
      datasets: [{
        label: 'Monthly Spending',
        data: vals,
        backgroundColor: 'rgba(124,58,237,.55)',
        borderColor:     'rgba(124,58,237,1)',
        borderWidth: 2,
        borderRadius: 7,
        hoverBackgroundColor: 'rgba(124,58,237,.85)',
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ` ${fmt(ctx.raw)}` } }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#94a3b8', font: { size: 11 }, callback: v => '₹' + v.toLocaleString('en-IN') }
        }
      }
    }
  });
}

/* ============================================================
   CATEGORY GRID
============================================================ */
function renderCatGrid() {
  const grid = document.getElementById('catGrid');

  if (!expenses.length) {
    grid.innerHTML = '<p style="color:var(--text-mut);font-size:13px">Add some expenses to see the breakdown by category.</p>';
    return;
  }

  const totals = {}, counts = {};
  expenses.forEach(x => {
    totals[x.cat] = (totals[x.cat] || 0) + +x.amt;
    counts[x.cat] = (counts[x.cat] || 0) + 1;
  });

  const maxAmt = Math.max(...Object.values(totals));
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  const now  = new Date();
  const ym   = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;

  grid.innerHTML = sorted.map(([cat, total]) => {
    const c    = CATS[cat] || CATS['Other'];
    const cnt  = counts[cat];
    const pct  = ((total / maxAmt) * 100).toFixed(0);

    // Budget progress
    let budgetHtml = '';
    if (budgets[cat]) {
      const monthSpent = expenses.filter(x => x.cat === cat && x.date.startsWith(ym))
                                 .reduce((s, x) => s + +x.amt, 0);
      const bPct  = Math.min((monthSpent / budgets[cat]) * 100, 100).toFixed(0);
      const cls   = bPct >= 100 ? 'cbf-over' : bPct >= 80 ? 'cbf-warn' : 'cbf-ok';
      budgetHtml  = `
        <div class="cat-budget-wrap">
          <div class="cat-budget-label">
            <span>Monthly Budget</span>
            <span>${bPct}% of ${fmt(budgets[cat])}</span>
          </div>
          <div class="cat-budget-track">
            <div class="cat-budget-fill ${cls}" style="width:${bPct}%"></div>
          </div>
        </div>`;
    }

    return `
      <div class="cat-card">
        <div class="cc-top">
          <span class="cc-icon">${c.icon}</span>
          <span class="cc-name">${esc(cat)}</span>
        </div>
        <div class="cc-amt" style="color:${c.color}">${fmt(total)}</div>
        <div class="cc-count">${cnt} item${cnt !== 1 ? 's' : ''}</div>
        <div class="cc-bar"><div class="cc-bar-fill" style="width:${pct}%;background:${c.color}"></div></div>
        ${budgetHtml}
      </div>`;
  }).join('');
}

/* ============================================================
   EXPORT CSV
============================================================ */
function exportCSV() {
  if (!expenses.length) { showToast('No expenses to export!', 'error'); return; }

  const rows = [
    ['Name', 'Amount (INR)', 'Date', 'Category', 'Notes'],
    ...expenses.map(x => [
      `"${x.name.replace(/"/g, '""')}"`,
      x.amt,
      x.date,
      x.cat,
      `"${(x.notes || '').replace(/"/g, '""')}"`
    ])
  ];

  const csv  = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `expenses-${today()}.csv`; a.click();
  URL.revokeObjectURL(url);
  showToast('📤 Exported successfully!', 'success');
}

/* ============================================================
   TOAST
============================================================ */
let toastTimer;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

/* ============================================================
   THEME TOGGLE
============================================================ */
function toggleTheme() {
  const html   = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  const next   = isDark ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  document.getElementById('themeBtn').textContent = next === 'dark' ? '🌙' : '☀️';
  localStorage.setItem('xpns_theme', next);
  renderCharts();
}

/* ============================================================
   KEYBOARD SHORTCUTS
============================================================ */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('delModal').classList.remove('open');
    document.getElementById('clearModal').classList.remove('open');
    cancelEdit();
  }
});

/* ============================================================
   INIT
============================================================ */
function init() {
  const savedTheme = localStorage.getItem('xpns_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.getElementById('themeBtn').textContent = savedTheme === 'dark' ? '🌙' : '☀️';

  document.getElementById('eDate').value = today();

  authInit(); // handles session restore or shows login screen
}

init();
