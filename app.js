// ── State ──────────────────────────────────────────────
let state = {
  lists: ['Personal', 'Work', 'Shopping'],
  tasks: [],
  activeList: 'All Tasks',
  activeFilter: 'all',
  editingId: null,
};

// Load from localStorage
function loadState() {
  try {
    const saved = localStorage.getItem('taskflow_state');
    if (saved) state = JSON.parse(saved);
  } catch (e) {}
}

function saveState() {
  localStorage.setItem('taskflow_state', JSON.stringify(state));
}

// ── Helpers ────────────────────────────────────────────
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function formatDateTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function getTodayStr() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

// ── Render ─────────────────────────────────────────────
function render() {
  renderListNav();
  renderTasks();
  renderStats();
  document.getElementById('currentListName').textContent = state.activeList;
  document.getElementById('currentDate').textContent = getTodayStr();
}

function renderListNav() {
  const ul = document.getElementById('listNav');
  const lists = ['All Tasks', ...state.lists];
  ul.innerHTML = lists.map(list => `
    <li class="${list === state.activeList ? 'active' : ''}" data-list="${list}">
      <span>${list}</span>
      ${list !== 'All Tasks' ? `<button class="list-delete" data-list="${list}" title="Delete list"><i class="fa fa-times"></i></button>` : ''}
    </li>
  `).join('');

  ul.querySelectorAll('li').forEach(li => {
    li.addEventListener('click', (e) => {
      if (e.target.closest('.list-delete')) return;
      state.activeList = li.dataset.list;
      render();
    });
  });

  ul.querySelectorAll('.list-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const list = btn.dataset.list;
      state.lists = state.lists.filter(l => l !== list);
      state.tasks = state.tasks.filter(t => t.list !== list);
      if (state.activeList === list) state.activeList = 'All Tasks';
      saveState(); render();
    });
  });
}

function renderTasks() {
  const container = document.getElementById('taskList');
  const empty = document.getElementById('emptyState');

  let tasks = state.activeList === 'All Tasks'
    ? [...state.tasks]
    : state.tasks.filter(t => t.list === state.activeList);

  if (state.activeFilter === 'completed') tasks = tasks.filter(t => t.completed);
  if (state.activeFilter === 'pending') tasks = tasks.filter(t => !t.completed);

  // Sort: pending first, then by datetime if set
  tasks.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.datetime && b.datetime) return new Date(a.datetime) - new Date(b.datetime);
    if (a.datetime) return -1;
    if (b.datetime) return 1;
    return b.createdAt - a.createdAt;
  });

  container.innerHTML = tasks.map(task => `
    <div class="task-card ${task.completed ? 'completed' : ''}" data-id="${task.id}">
      <div class="task-check ${task.completed ? 'checked' : ''}" data-id="${task.id}" title="Toggle complete"></div>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          ${task.datetime ? `<span class="task-datetime"><i class="fa fa-clock"></i>${formatDateTime(task.datetime)}</span>` : ''}
          ${state.activeList === 'All Tasks' && task.list ? `<span class="task-list-tag">${escapeHtml(task.list)}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-edit" data-id="${task.id}" title="Edit"><i class="fa fa-pen"></i></button>
        <button class="btn-delete" data-id="${task.id}" title="Delete"><i class="fa fa-trash"></i></button>
      </div>
    </div>
  `).join('');

  // Events
  container.querySelectorAll('.task-check').forEach(btn => {
    btn.addEventListener('click', () => toggleTask(btn.dataset.id));
  });
  container.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.id));
  });
  container.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteTask(btn.dataset.id));
  });

  empty.classList.toggle('visible', tasks.length === 0);
}

function renderStats() {
  const all = state.tasks;
  document.getElementById('totalTasks').textContent = all.length;
  document.getElementById('doneTasks').textContent = all.filter(t => t.completed).length;
  document.getElementById('pendingTasks').textContent = all.filter(t => !t.completed).length;
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Task Actions ───────────────────────────────────────
function addTask() {
  const input = document.getElementById('taskInput');
  const dt = document.getElementById('taskDateTime');
  const title = input.value.trim();
  if (!title) { input.focus(); return; }

  const list = state.activeList === 'All Tasks'
    ? (state.lists[0] || null)
    : state.activeList;

  state.tasks.push({
    id: generateId(),
    title,
    datetime: dt.value || null,
    list,
    completed: false,
    createdAt: Date.now(),
  });

  input.value = '';
  dt.value = '';
  saveState(); render();
}

function toggleTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (task) { task.completed = !task.completed; saveState(); render(); }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  saveState(); render();
}

// ── Edit Modal ─────────────────────────────────────────
function openEditModal(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  state.editingId = id;
  document.getElementById('editTaskInput').value = task.title;
  document.getElementById('editDateTime').value = task.datetime || '';
  document.getElementById('modalOverlay').classList.add('open');
}

function closeEditModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  state.editingId = null;
}

function saveEdit() {
  const title = document.getElementById('editTaskInput').value.trim();
  if (!title) return;
  const task = state.tasks.find(t => t.id === state.editingId);
  if (task) {
    task.title = title;
    task.datetime = document.getElementById('editDateTime').value || null;
  }
  closeEditModal(); saveState(); render();
}

// ── List Modal ─────────────────────────────────────────
function openListModal() {
  document.getElementById('newListInput').value = '';
  document.getElementById('listModalOverlay').classList.add('open');
  setTimeout(() => document.getElementById('newListInput').focus(), 100);
}

function closeListModal() {
  document.getElementById('listModalOverlay').classList.remove('open');
}

function saveNewList() {
  const name = document.getElementById('newListInput').value.trim();
  if (!name || state.lists.includes(name)) return;
  state.lists.push(name);
  state.activeList = name;
  closeListModal(); saveState(); render();
}

// ── Event Wiring ────────────────────────────────────────
document.getElementById('addTaskBtn').addEventListener('click', addTask);
document.getElementById('taskInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

document.getElementById('addListBtn').addEventListener('click', openListModal);
document.getElementById('cancelList').addEventListener('click', closeListModal);
document.getElementById('saveList').addEventListener('click', saveNewList);
document.getElementById('newListInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') saveNewList();
  if (e.key === 'Escape') closeListModal();
});

document.getElementById('cancelEdit').addEventListener('click', closeEditModal);
document.getElementById('saveEdit').addEventListener('click', saveEdit);
document.getElementById('editTaskInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') saveEdit();
  if (e.key === 'Escape') closeEditModal();
});

// Close modals clicking outside
document.getElementById('modalOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modalOverlay')) closeEditModal();
});
document.getElementById('listModalOverlay').addEventListener('click', e => {
  if (e.target === document.getElementById('listModalOverlay')) closeListModal();
});

// Filter tabs
document.querySelectorAll('.filter-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeFilter = btn.dataset.filter;
    render();
  });
});

// ── Init ───────────────────────────────────────────────
loadState();
// Seed sample data on first run
if (state.tasks.length === 0) {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000).toISOString().slice(0,16);
  state.tasks = [
    { id: generateId(), title: 'Review project proposal', datetime: tomorrow, list: 'Work', completed: false, createdAt: Date.now() - 3000 },
    { id: generateId(), title: 'Buy groceries for the week', datetime: null, list: 'Shopping', completed: false, createdAt: Date.now() - 2000 },
    { id: generateId(), title: 'Morning run', datetime: null, list: 'Personal', completed: true, createdAt: Date.now() - 1000 },
  ];
  saveState();
}
render();