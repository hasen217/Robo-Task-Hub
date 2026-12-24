const TOKEN = localStorage.getItem('rth_token');
const USER = JSON.parse(localStorage.getItem('rth_user') || 'null');
if (!TOKEN) location.href = '/login.html';
document.getElementById('userName').textContent = (USER && USER.name) || 'Admin';
document.getElementById('userAvatar').textContent = ((USER && USER.name) || 'A')[0].toUpperCase();

function logout() {
  localStorage.removeItem('rth_token');
  localStorage.removeItem('rth_user');
  location.href = '/login.html';
}

const api = async (url, opts) => {
  opts = opts || {};
  const res = await fetch(url, {
    method: opts.method || 'GET',
    body: opts.body,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + TOKEN
    }
  });
  if (res.status === 401) return logout();
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || (data.errors && data.errors.join(', ')) || 'Request failed');
  return data;
};

const toast = (msg, type) => {
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'success');
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
};

const closeModal = id => document.getElementById(id).classList.remove('open');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const titles = { dashboard:'Dashboard', tasks:'Tasks', creators:'Creators', steps:'Steps' };
let creatorsCache = [];
let tasksCache = [];
let currentTaskId = null;

function initStepsView(){
  const sel = document.getElementById('stepTaskSelect');
  const topSel = document.getElementById('taskWiseSelect');
  if (sel) {
    currentTaskId = sel.value;
    sel.onchange = function() {
      currentTaskId = this.value;
      if (topSel) topSel.value = this.value;
      loadSteps();
    };
  }
  loadSteps();
}

function switchView(v) {
  document.querySelectorAll('main section').forEach(s => s.style.display = 'none');
  document.getElementById('view-' + v).style.display = 'block';
  document.querySelectorAll('.nav-item[data-view]').forEach(n => n.classList.toggle('active', n.dataset.view === v));
  document.getElementById('pageTitle').textContent = titles[v];
  if (v === 'dashboard') loadDashboard();
  if (v === 'tasks') loadTasks();
  if (v === 'creators') loadCreators();
  if (v === 'steps') initStepsView();
}

async function refreshTaskWiseSelect() {
  const sel = document.getElementById('taskWiseSelect');
  if (!sel) return;
  const list = tasksCache.length ? tasksCache : await api('/api/tasks');
  if (!tasksCache.length) tasksCache = list;
  const prev = sel.value;
  fillSelect(sel, list, 'title', 'id', '-- Task-wise SOP --');
  if (prev && list.some(t => String(t.id) === String(prev))) sel.value = prev;
}

async function triggerPdfDownload(url, fallbackFilename, btn) {
  const originalText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Generating...';
  }
  try {
    const res = await fetch(url, {
      headers: { 'Authorization': 'Bearer ' + TOKEN }
    });
    if (res.status === 401) return logout();
    if (!res.ok) {
      let msg = 'PDF download failed';
      try { const err = await res.json(); msg = err.error || msg; } catch (_) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    const filename = (match && match[1]) || fallbackFilename;

    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    toast('Downloaded ' + filename);
  } catch (err) {
    toast(err.message || 'Failed to download PDF', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }
}

function downloadAllTasksSop(useActiveFilters) {
  const btn = document.getElementById('allSopBtn');
  let url = '/api/pdf/all';
  if (useActiveFilters) {
    const search = document.getElementById('taskSearch').value.trim();
    const status = document.getElementById('filterStatus').value;
    const priority = document.getElementById('filterPriority').value;
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    if (priority) params.set('priority', priority);
    const qs = params.toString();
    if (qs) url += '?' + qs;
  }
  triggerPdfDownload(url, 'RoboTask_Hub_All_Tasks_SOP.pdf', btn);
}

function downloadTaskPdf(taskId, btnEl) {
  const topSel = document.getElementById('taskWiseSelect');
  const stepSel = document.getElementById('stepTaskSelect');
  const id = taskId || (topSel && topSel.value) || (stepSel && stepSel.value);
  if (!id) {
    toast('Please choose a task from the Task-wise SOP list first.', 'error');
    return;
  }
  const btn = btnEl || document.getElementById('pdfBtn');
  triggerPdfDownload('/api/pdf/task/' + encodeURIComponent(id), 'Task_' + id + '_SOP.pdf', btn);
}

function getSelectedTaskIds() {
  return Array.from(document.querySelectorAll('.task-select:checked')).map(cb => cb.value);
}

function updateSelectedSopCount() {
  const btn = document.getElementById('downloadSelectedSopBtn');
  if (!btn) return;
  const count = getSelectedTaskIds().length;
  btn.textContent = count ? 'Download Selected SOP (' + count + ')' : 'Download Selected SOP';
}

function toggleSelectAllTasks(master) {
  document.querySelectorAll('.task-select').forEach(cb => { cb.checked = master.checked; });
  updateSelectedSopCount();
}

function downloadSelectedTasksSop(btnEl) {
  const ids = getSelectedTaskIds();
  if (!ids.length) {
    toast('Select at least one task checkbox first.', 'error');
    return;
  }
  if (ids.length === 1) {
    return downloadTaskPdf(ids[0], btnEl);
  }
  const url = '/api/pdf/all?ids=' + encodeURIComponent(ids.join(','));
  triggerPdfDownload(url, 'RoboTask_Hub_Selected_Tasks_SOP.pdf', btnEl);
}

async function loadReferenceData() {
  if (!creatorsCache.length) creatorsCache = await api('/api/creators');
}

let chartCatInst, chartPrioInst;
async function loadDashboard() {
  const stats = await api('/api/dashboard/stats');
  document.getElementById('statTasks').textContent = stats.total_tasks;
  document.getElementById('statCreators').textContent = stats.total_creators;
  document.getElementById('statSteps').textContent = stats.total_steps;
  document.getElementById('statPublished').textContent = stats.published;
  const byCat = await api('/api/dashboard/by-category');
  const byPrio = await api('/api/dashboard/by-priority');
  const recent = await api('/api/dashboard/recent-tasks');

  if (chartCatInst) chartCatInst.destroy();
  chartCatInst = new Chart(document.getElementById('chartCat'), {
    type: 'bar',
    data: { labels: byCat.map(x=>x.name), datasets: [{ label:'Tasks', data: byCat.map(x=>x.count), backgroundColor: byCat.map(x=>x.color||'#3b82f6'), borderRadius: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { x: { grid:{color:'#334155'}, ticks:{color:'#94a3b8'} }, y: { grid:{color:'#334155'}, ticks:{color:'#94a3b8'}, beginAtZero: true } } }
  });

  if (chartPrioInst) chartPrioInst.destroy();
  const pColors = { low:'#10b981', medium:'#f59e0b', high:'#f97316', critical:'#ef4444' };
  chartPrioInst = new Chart(document.getElementById('chartPrio'), {
    type: 'doughnut',
    data: { labels: byPrio.map(x=>x.priority), datasets: [{ data: byPrio.map(x=>x.count), backgroundColor: byPrio.map(x=>pColors[x.priority]) }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position:'bottom', labels:{color:'#94a3b8'} } } }
  });

  document.getElementById('recentTbody').innerHTML = recent.map(t =>
    '<tr><td>' + esc(t.title) + '</td><td>' + esc(t.creator_name) + '</td>' +
    '<td><span class="badge ' + t.status + '">' + t.status + '</span></td>' +
    '<td><span class="badge ' + t.priority + '">' + t.priority + '</span></td>' +
    '<td>' + new Date(t.created_at).toLocaleDateString() + '</td>' +
    '<td><button class="btn btn-sm btn-ghost" onclick="downloadTaskPdf(' + t.id + ', this)">SOP</button></td></tr>'
  ).join('') || '<tr><td colspan="6" class="empty">No tasks yet.</td></tr>';
  refreshTaskWiseSelect();
}

async function loadTasks() {
  await loadReferenceData();
  const search = document.getElementById('taskSearch').value;
  const status = document.getElementById('filterStatus').value;
  const priority = document.getElementById('filterPriority').value;
  const qs = new URLSearchParams({ search, status, priority }).toString();
  tasksCache = await api('/api/tasks?' + qs);
  refreshTaskWiseSelect();
  const masterCb = document.getElementById('selectAllTasks');
  if (masterCb) masterCb.checked = false;
  updateSelectedSopCount();
  const tbody = document.getElementById('tasksTbody');
  if (!tasksCache.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty"><div class="big">No tasks found.</div></td></tr>';
    return;
  }
  tbody.innerHTML = tasksCache.map(t =>
    '<tr><td><input type="checkbox" class="task-select" value="' + t.id + '" onchange="updateSelectedSopCount()"></td>' +
    '<td><b>' + esc(t.title) + '</b></td>' +
    '<td>' + esc(t.creator_name) + '</td>' +
    '<td>' + (t.category_name ? '<span style="color:' + t.category_color + '">●</span> ' + esc(t.category_name) : '—') + '</td>' +
    '<td><span class="badge ' + t.priority + '">' + t.priority + '</span></td>' +
    '<td><span class="badge ' + t.status + '">' + t.status + '</span></td>' +
    '<td>' + t.step_count + '</td>' +
    '<td><button class="btn btn-sm btn-ghost" onclick="editTask(' + t.id + ')">Edit</button> ' +
    '<button class="btn btn-sm btn-ghost" onclick="viewSteps(' + t.id + ')">Steps</button> ' +
    '<button class="btn btn-sm btn-ghost" onclick="downloadTaskPdf(' + t.id + ', this)">SOP</button> ' +
    '<button class="btn btn-sm btn-danger" onclick="deleteTask(' + t.id + ')">Del</button></td></tr>'
  ).join('');
}

function fillSelect(el, items, labelKey, valueKey, placeholder) {
  el.innerHTML = (placeholder ? '<option value="">' + placeholder + '</option>' : '') +
    items.map(i => '<option value="' + i[valueKey] + '">' + esc(i[labelKey]) + '</option>').join('');
}

const CATEGORIES = [
  {id:1,name:'Automation',color:'#3b82f6'},{id:2,name:'Robotics',color:'#10b981'},
  {id:3,name:'AI',color:'#8b5cf6'},{id:4,name:'Maintenance',color:'#f59e0b'},{id:5,name:'Safety',color:'#ef4444'}
];

async function openTaskModal(task) {
  await loadReferenceData();
  fillSelect(document.getElementById('tCreator'), creatorsCache, 'name', 'id', 'Select creator');
  fillSelect(document.getElementById('tCategory'), CATEGORIES, 'name', 'id', 'No category');
  document.getElementById('taskModalTitle').textContent = task ? 'Edit Task' : 'New Task';
  document.getElementById('taskId').value = (task && task.id) || '';
  document.getElementById('tTitle').value = (task && task.title) || '';
  document.getElementById('tDesc').value = (task && task.description) || '';
  document.getElementById('tCreator').value = (task && task.creator_id) || '';
  document.getElementById('tCategory').value = (task && task.category_id) || '';
  document.getElementById('tPriority').value = (task && task.priority) || 'medium';
  document.getElementById('tStatus').value = (task && task.status) || 'draft';
  document.getElementById('tDifficulty').value = (task && task.difficulty) || 'beginner';
  document.getElementById('tMinutes').value = (task && task.estimated_minutes) || 0;
  document.getElementById('tTags').value = (task && task.tags) || '';
  document.getElementById('taskModal').classList.add('open');
}

async function editTask(id) {
  const t = await api('/api/tasks/' + id);
  openTaskModal(t);
}
async function deleteTask(id) {
  if (!confirm('Delete this task and all its steps?')) return;
  await api('/api/tasks/' + id, { method: 'DELETE' });
  toast('Task deleted');
  loadTasks();
}

document.getElementById('taskForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('taskId').value;
  const body = {
    title: document.getElementById('tTitle').value.trim(),
    description: document.getElementById('tDesc').value.trim(),
    creator_id: +document.getElementById('tCreator').value,
    category_id: +document.getElementById('tCategory').value || null,
    priority: document.getElementById('tPriority').value,
    status: document.getElementById('tStatus').value,
    difficulty: document.getElementById('tDifficulty').value,
    estimated_minutes: +document.getElementById('tMinutes').value || 0,
    tags: document.getElementById('tTags').value.trim()
  };
  try {
    if (id) await api('/api/tasks/' + id, { method:'PUT', body: JSON.stringify(body) });
    else await api('/api/tasks', { method:'POST', body: JSON.stringify(body) });
    closeModal('taskModal');
    toast(id ? 'Task updated' : 'Task created');
    loadTasks();
  } catch (err) { toast(err.message, 'error'); }
});

async function loadCreators() {
  creatorsCache = await api('/api/creators');
  const tbody = document.getElementById('creatorsTbody');
  if (!creatorsCache.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty"><div class="big">No creators yet.</div></td></tr>';
    return;
  }
  tbody.innerHTML = creatorsCache.map(c =>
    '<tr><td><b>' + esc(c.name) + '</b></td>' +
    '<td>' + esc(c.email || '—') + '</td>' +
    '<td><span class="badge ' + (c.status === 'active' ? 'published' : 'archived') + '">' + c.status + '</span></td>' +
    '<td>' + c.task_count + '</td>' +
    '<td><button class="btn btn-sm btn-ghost" onclick=\'openCreatorModal(' + JSON.stringify(c).replace(/</g,'\\u003c') + ')\'>Edit</button> ' +
    '<button class="btn btn-sm btn-danger" onclick="deleteCreator(' + c.id + ')">Del</button></td></tr>'
  ).join('');
}

function openCreatorModal(c) {
  document.getElementById('creatorModalTitle').textContent = c ? 'Edit Creator' : 'New Creator';
  document.getElementById('cId').value = (c && c.id) || '';
  document.getElementById('cName').value = (c && c.name) || '';
  document.getElementById('cEmail').value = (c && c.email) || '';
  document.getElementById('cBio').value = (c && c.bio) || '';
  document.getElementById('cStatus').value = (c && c.status) || 'active';
  document.getElementById('creatorModal').classList.add('open');
}
async function deleteCreator(id) {
  if (!confirm('Delete this creator? All their tasks will also be deleted.')) return;
  await api('/api/creators/' + id, { method:'DELETE' });
  creatorsCache = [];
  toast('Creator deleted');
  loadCreators();
}
document.getElementById('creatorForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('cId').value;
  const body = {
    name: document.getElementById('cName').value.trim(),
    email: document.getElementById('cEmail').value.trim(),
    bio: document.getElementById('cBio').value.trim(),
    status: document.getElementById('cStatus').value
  };
  try {
    if (id) await api('/api/creators/' + id, { method:'PUT', body: JSON.stringify(body) });
    else await api('/api/creators', { method:'POST', body: JSON.stringify(body) });
    closeModal('creatorModal');
    creatorsCache = [];
    toast(id ? 'Creator updated' : 'Creator created');
    loadCreators();
  } catch (err) { toast(err.message, 'error'); }
});

async function initStepsView() {
  await loadTasks();
  const sel = document.getElementById('stepTaskSelect');
  fillSelect(sel, tasksCache, 'title', 'id', '-- Select a task --');
  document.getElementById('stepsContainer').innerHTML = '<div class="empty"><div class="big">Select a task to view its steps.</div></div>';
}
function viewSteps(taskId) {
  switchView('steps');
  setTimeout(() => {
    document.getElementById('stepTaskSelect').value = taskId;
    loadSteps();
  }, 200);
}
async function loadSteps() {
  const taskId = document.getElementById('stepTaskSelect').value;
  const container = document.getElementById('stepsContainer');
  if (!taskId) {
    container.innerHTML = '<div class="empty"><div class="big">Select a task to view its steps.</div></div>';
    return;
  }
  const steps = await api('/api/steps/task/' + taskId);
  if (!steps.length) {
    container.innerHTML = '<div class="empty"><div class="big">No steps yet for this task.</div></div>';
    return;
  }
  container.innerHTML = steps.map(s =>
    '<div class="step-item"><div class="step-num">' + s.step_number + '</div>' +
    '<div class="step-body"><h4>' + esc(s.title) + '</h4><p>' + esc(s.instruction) + '</p>' +
    (s.estimated_minutes ? '<small style="color:var(--muted)">' + s.estimated_minutes + ' min</small>' : '') + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px">' +
    '<button class="btn btn-sm btn-ghost" onclick=\'editStep(' + JSON.stringify(s).replace(/</g,'\\u003c') + ')\'>Edit</button>' +
    '<button class="btn btn-sm btn-danger" onclick="deleteStep(' + s.id + ')">Del</button></div></div>'
  ).join('');
}
function openStepModal(step) {
  const taskId = document.getElementById('stepTaskSelect').value;
  fillSelect(document.getElementById('sTask'), tasksCache, 'title', 'id', 'Select task');
  document.getElementById('stepModalTitle').textContent = step ? 'Edit Step' : 'New Step';
  document.getElementById('sId').value = (step && step.id) || '';
  document.getElementById('sTask').value = (step && step.task_id) || taskId || '';
  document.getElementById('sNum').value = (step && step.step_number) || '';
  document.getElementById('sMin').value = (step && step.estimated_minutes) || 0;
  document.getElementById('sTitle').value = (step && step.title) || '';
  document.getElementById('sInstruction').value = (step && step.instruction) || '';
  document.getElementById('stepModal').classList.add('open');
}
function editStep(s) { openStepModal(s); }
async function deleteStep(id) {
  if (!confirm('Delete this step?')) return;
  await api('/api/steps/' + id, { method:'DELETE' });
  toast('Step deleted');
  loadSteps();
}
document.getElementById('stepForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('sId').value;
  const body = {
    task_id: +document.getElementById('sTask').value,
    step_number: +document.getElementById('sNum').value || null,
    title: document.getElementById('sTitle').value.trim(),
    instruction: document.getElementById('sInstruction').value.trim(),
    estimated_minutes: +document.getElementById('sMin').value || 0
  };
  try {
    if (id) await api('/api/steps/' + id, { method:'PUT', body: JSON.stringify(body) });
    else await api('/api/steps', { method:'POST', body: JSON.stringify(body) });
    closeModal('stepModal');
    toast(id ? 'Step updated' : 'Step added');
    loadSteps();
  } catch (err) { toast(err.message, 'error'); }
});

loadDashboard();

// Theme toggle: switches between dark (default) and light mode
function toggleTheme(){
  const isLight = document.body.classList.toggle('light-theme');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}
// Apply saved theme on page load
(function(){
  const saved = localStorage.getItem('theme');
  if (saved === 'light') document.body.classList.add('light-theme');
})();
