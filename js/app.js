/**
 * TaskFlow — To-Do List Application
 * Vanilla JS (ES6+), модульная структура через замыкания
 */

// ===== Storage Module =====
const Storage = (() => {
  const KEY = 'taskflow_tasks';

  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  };

  const save = (tasks) => {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  };

  return { load, save };
})();

// ===== Task Module =====
const TaskManager = (() => {
  let tasks = Storage.load();

  // Генерация уникального ID
  const generateId = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const getAll = () => tasks;

  const add = (text, priority) => {
    const task = {
      id: generateId(),
      text: text.trim(),
      priority,          // 'high' | 'medium' | 'low'
      completed: false,
      createdAt: new Date().toISOString(),
    };
    tasks.unshift(task);
    Storage.save(tasks);
    return task;
  };

  const remove = (id) => {
    tasks = tasks.filter(t => t.id !== id);
    Storage.save(tasks);
  };

  const toggle = (id) => {
    tasks = tasks.map(t =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    Storage.save(tasks);
  };

  const edit = (id, text, priority) => {
    tasks = tasks.map(t =>
      t.id === id ? { ...t, text: text.trim(), priority } : t
    );
    Storage.save(tasks);
  };

  const clearCompleted = () => {
    tasks = tasks.filter(t => !t.completed);
    Storage.save(tasks);
  };

  return { getAll, add, remove, toggle, edit, clearCompleted };
})();

// ===== Filter & Sort Module =====
const FilterSort = (() => {
  const priorityOrder = { high: 0, medium: 1, low: 2 };

  const apply = (tasks, { filter, search, sort }) => {
    // 1. Фильтрация по статусу
    let result = tasks.filter(t => {
      if (filter === 'active')    return !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    });

    // 2. Поиск по тексту
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(t => t.text.toLowerCase().includes(q));
    }

    // 3. Сортировка
    result = [...result].sort((a, b) => {
      if (sort === 'date-asc')  return new Date(a.createdAt) - new Date(b.createdAt);
      if (sort === 'date-desc') return new Date(b.createdAt) - new Date(a.createdAt);
      if (sort === 'priority')  return priorityOrder[a.priority] - priorityOrder[b.priority];
      if (sort === 'alpha')     return a.text.localeCompare(b.text, 'ru');
      return 0;
    });

    return result;
  };

  return { apply };
})();

// ===== Validator Module =====
const Validator = (() => {
  const validate = (text) => {
    if (!text || !text.trim()) return 'Введите текст задачи.';
    if (text.trim().length < 2) return 'Задача должна быть длиннее 1 символа.';
    if (text.trim().length > 100) return 'Задача не должна превышать 100 символов.';
    return null;
  };
  return { validate };
})();

// ===== UI Module =====
const UI = (() => {
  // DOM refs
  const taskList     = document.getElementById('task-list');
  const emptyState   = document.getElementById('empty-state');
  const emptyText    = document.getElementById('empty-text');
  const statTotal    = document.getElementById('stat-total');
  const statDone     = document.getElementById('stat-done');
  const addForm      = document.getElementById('add-form');
  const taskInput    = document.getElementById('task-input');
  const prioritySelect = document.getElementById('priority-select');
  const filterBtns   = document.querySelectorAll('.filter-btn');
  const searchInput  = document.getElementById('search-input');
  const sortSelect   = document.getElementById('sort-select');
  const clearBtn     = document.getElementById('clear-completed');
  const modalOverlay = document.getElementById('modal-overlay');
  const modalInput   = document.getElementById('modal-input');
  const modalPriority= document.getElementById('modal-priority');
  const modalSave    = document.getElementById('modal-save');
  const modalCancel  = document.getElementById('modal-cancel');

  // State
  let state = { filter: 'all', search: '', sort: 'date-desc' };
  let editingId = null;

  // ---- Helpers ----
  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit' });
  };

  const priorityLabel = { high: 'высокий', medium: 'средний', low: 'низкий' };

  // ---- Error Display ----
  let errorEl = document.querySelector('.error-msg');
  if (!errorEl) {
    errorEl = document.createElement('div');
    errorEl.className = 'error-msg';
    taskList.parentElement.insertBefore(errorEl, taskList);
  }

  const showError = (msg) => {
    errorEl.textContent = msg;
    errorEl.classList.add('visible');
    setTimeout(() => errorEl.classList.remove('visible'), 3000);
  };

  // ---- Render ----
  const render = () => {
    const all = TaskManager.getAll();
    const visible = FilterSort.apply(all, state);

    taskList.innerHTML = '';

    if (visible.length === 0) {
      emptyState.classList.add('visible');
      emptyText.textContent = state.search
        ? 'Ничего не найдено по запросу «' + state.search + '».'
        : state.filter === 'completed'
          ? 'Выполненных задач нет.'
          : state.filter === 'active'
            ? 'Нет активных задач.'
            : 'Задач пока нет. Добавьте первую!';
    } else {
      emptyState.classList.remove('visible');
      visible.forEach(task => {
        taskList.appendChild(createTaskEl(task));
      });
    }

    // Stats
    const total     = all.length;
    const doneCount = all.filter(t => t.completed).length;
    statTotal.textContent = total + ' ' + taskWord(total);
    statDone.textContent  = doneCount + ' выполнено';
  };

  const taskWord = (n) => {
    if (n % 100 >= 11 && n % 100 <= 19) return 'задач';
    const r = n % 10;
    if (r === 1) return 'задача';
    if (r >= 2 && r <= 4) return 'задачи';
    return 'задач';
  };

  // ---- Create Task Element ----
  const createTaskEl = (task) => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' completed' : '');
    li.dataset.id = task.id;

    li.innerHTML = `
      <div class="task-check" role="checkbox" aria-checked="${task.completed}" aria-label="Отметить выполненной" tabindex="0">
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="#5fa876" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="1.5,6 5,9.5 10.5,2.5"/>
        </svg>
      </div>
      <div class="task-body">
        <span class="task-text">${escapeHtml(task.text)}</span>
        <div class="task-meta">
          <span class="priority-badge ${task.priority}">${priorityLabel[task.priority]}</span>
          <span class="task-date">${formatDate(task.createdAt)}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-icon edit" title="Редактировать" aria-label="Редактировать задачу">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="btn-icon delete" title="Удалить" aria-label="Удалить задачу">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    `;

    // Events
    li.querySelector('.task-check').addEventListener('click', () => {
      TaskManager.toggle(task.id);
      render();
    });

    // Keyboard support for checkbox
    li.querySelector('.task-check').addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        TaskManager.toggle(task.id);
        render();
      }
    });

    li.querySelector('.btn-icon.edit').addEventListener('click', () => openModal(task));
    li.querySelector('.btn-icon.delete').addEventListener('click', () => {
      TaskManager.remove(task.id);
      render();
    });

    return li;
  };

  const escapeHtml = (str) =>
    str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

  // ---- Add Task ----
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value;
    const err = Validator.validate(text);
    if (err) { showError(err); taskInput.focus(); return; }
    TaskManager.add(text, prioritySelect.value);
    taskInput.value = '';
    taskInput.focus();
    render();
  });

  // ---- Filter ----
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.filter;
      render();
    });
  });

  // ---- Search ----
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    render();
  });

  // ---- Sort ----
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    render();
  });

  // ---- Clear Completed ----
  clearBtn.addEventListener('click', () => {
    TaskManager.clearCompleted();
    render();
  });

  // ---- Modal ----
  const openModal = (task) => {
    editingId = task.id;
    modalInput.value = task.text;
    modalPriority.value = task.priority;
    modalOverlay.classList.add('open');
    setTimeout(() => modalInput.focus(), 100);
  };

  const closeModal = () => {
    editingId = null;
    modalOverlay.classList.remove('open');
  };

  modalSave.addEventListener('click', () => {
    const text = modalInput.value;
    const err = Validator.validate(text);
    if (err) { showError(err); return; }
    TaskManager.edit(editingId, text, modalPriority.value);
    closeModal();
    render();
  });

  modalCancel.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // Close modal on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // ---- Init ----
  render();
})();