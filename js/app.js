/**
 * @fileoverview TaskFlow — To-Do List Application
 * Vanilla JS (ES6+), модульная структура через паттерн IIFE.
 * @author Снопчук Эмилия
 * @version 1.0.0
 */

// ===== Storage Module =====

/**
 * @module Storage
 * @description Модуль для работы с localStorage.
 * Отвечает за сохранение и загрузку массива задач.
 */
const Storage = (() => {
  /** @constant {string} KEY — ключ для хранения данных в localStorage */
  const KEY = 'taskflow_tasks';

  /**
   * Загружает массив задач из localStorage.
   * @returns {Array<Object>} Массив задач или пустой массив, если данных нет.
   */
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  };

  /**
   * Сохраняет массив задач в localStorage.
   * @param {Array<Object>} tasks — массив задач для сохранения.
   * @returns {void}
   */
  const save = (tasks) => {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  };

  return { load, save };
})();

// ===== Task Module =====

/**
 * @module TaskManager
 * @description Модуль для управления задачами (CRUD).
 * Хранит массив задач в памяти и синхронизирует его с Storage.
 */
const TaskManager = (() => {
  /** @type {Array<Object>} tasks — внутренний массив всех задач */
  let tasks = Storage.load();

  /**
   * Генерирует уникальный строковый идентификатор задачи.
   * Комбинирует текущее время и случайное число в base-36.
   * @returns {string} Уникальный ID, например "lq3k2abc".
   */
  const generateId = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /**
   * Возвращает копию массива всех задач.
   * @returns {Array<Object>} Массив всех задач.
   */
  const getAll = () => tasks;

  /**
   * Создаёт новую задачу и добавляет её в начало массива.
   * @param {string} text — текст задачи (2–100 символов).
   * @param {'high'|'medium'|'low'} priority — приоритет задачи.
   * @returns {Object} Созданный объект задачи.
   */
  const add = (text, priority) => {
    const task = {
      id:        generateId(),
      text:      text.trim(),
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    tasks.unshift(task);
    Storage.save(tasks);
    return task;
  };

  /**
   * Удаляет задачу по идентификатору.
   * @param {string} id — уникальный ID задачи.
   * @returns {void}
   */
  const remove = (id) => {
    tasks = tasks.filter(t => t.id !== id);
    Storage.save(tasks);
  };

  /**
   * Переключает статус выполнения задачи (completed: true ↔ false).
   * @param {string} id — уникальный ID задачи.
   * @returns {void}
   */
  const toggle = (id) => {
    tasks = tasks.map(t =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    Storage.save(tasks);
  };

  /**
   * Обновляет текст и приоритет существующей задачи.
   * @param {string} id — уникальный ID задачи.
   * @param {string} text — новый текст задачи.
   * @param {'high'|'medium'|'low'} priority — новый приоритет.
   * @returns {void}
   */
  const edit = (id, text, priority) => {
    tasks = tasks.map(t =>
      t.id === id ? { ...t, text: text.trim(), priority } : t
    );
    Storage.save(tasks);
  };

  /**
   * Удаляет все задачи со статусом completed: true.
   * @returns {void}
   */
  const clearCompleted = () => {
    tasks = tasks.filter(t => !t.completed);
    Storage.save(tasks);
  };

  return { getAll, add, remove, toggle, edit, clearCompleted };
})();

// ===== Filter & Sort Module =====

/**
 * @module FilterSort
 * @description Модуль для фильтрации и сортировки массива задач.
 * Не изменяет исходный массив — возвращает новый.
 */
const FilterSort = (() => {
  /**
   * @constant {Object} priorityOrder
   * Числовые веса приоритетов для сортировки (меньше = выше).
   */
  const priorityOrder = { high: 0, medium: 1, low: 2 };

  /**
   * Применяет фильтрацию, поиск и сортировку к массиву задач.
   * @param {Array<Object>} tasks — исходный массив задач.
   * @param {Object} options — параметры отображения.
   * @param {'all'|'active'|'completed'} options.filter — фильтр по статусу.
   * @param {string} options.search — строка поиска по тексту задачи.
   * @param {'date-desc'|'date-asc'|'priority'|'alpha'} options.sort — режим сортировки.
   * @returns {Array<Object>} Новый отфильтрованный и отсортированный массив.
   */
  const apply = (tasks, { filter, search, sort }) => {
    // 1. Фильтрация по статусу выполнения
    let result = tasks.filter(t => {
      if (filter === 'active')    return !t.completed;
      if (filter === 'completed') return t.completed;
      return true;
    });

    // 2. Фильтрация по поисковому запросу (регистронезависимо)
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(t => t.text.toLowerCase().includes(q));
    }

    // 3. Сортировка по выбранному критерию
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

/**
 * @module Validator
 * @description Модуль валидации пользовательского ввода.
 */
const Validator = (() => {
  /**
   * Проверяет корректность текста задачи.
   * @param {string} text — введённый пользователем текст.
   * @returns {string|null} Строка с сообщением об ошибке или null, если ввод корректен.
   */
  const validate = (text) => {
    if (!text || !text.trim())      return 'Введите текст задачи.';
    if (text.trim().length < 2)     return 'Задача должна быть длиннее 1 символа.';
    if (text.trim().length > 100)   return 'Задача не должна превышать 100 символов.';
    return null;
  };

  return { validate };
})();

// ===== UI Module =====

/**
 * @module UI
 * @description Модуль пользовательского интерфейса.
 * Отвечает за рендеринг задач, обработку DOM-событий и управление модальным окном.
 */
const UI = (() => {

  // --- DOM-элементы ---
  const taskList      = document.getElementById('task-list');
  const emptyState    = document.getElementById('empty-state');
  const emptyText     = document.getElementById('empty-text');
  const statTotal     = document.getElementById('stat-total');
  const statDone      = document.getElementById('stat-done');
  const addForm       = document.getElementById('add-form');
  const taskInput     = document.getElementById('task-input');
  const prioritySelect= document.getElementById('priority-select');
  const filterBtns    = document.querySelectorAll('.filter-btn');
  const searchInput   = document.getElementById('search-input');
  const sortSelect    = document.getElementById('sort-select');
  const clearBtn      = document.getElementById('clear-completed');
  const modalOverlay  = document.getElementById('modal-overlay');
  const modalInput    = document.getElementById('modal-input');
  const modalPriority = document.getElementById('modal-priority');
  const modalSave     = document.getElementById('modal-save');
  const modalCancel   = document.getElementById('modal-cancel');

  /**
   * @type {{filter: string, search: string, sort: string}}
   * Текущее состояние фильтров и сортировки.
   */
  let state = { filter: 'all', search: '', sort: 'date-desc' };

  /** @type {string|null} ID задачи, открытой в модальном окне для редактирования */
  let editingId = null;

  // --- Вспомогательные функции ---

  /**
   * Форматирует ISO-дату в короткий формат ДД.ММ.ГГ.
   * @param {string} iso — дата в формате ISO 8601.
   * @returns {string} Отформатированная дата, например "01.05.25".
   */
  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit' });
  };

  /**
   * @constant {Object} priorityLabel
   * Русские подписи для каждого уровня приоритета.
   */
  const priorityLabel = { high: 'высокий', medium: 'средний', low: 'низкий' };

  // --- Элемент для отображения ошибок ---
  let errorEl = document.querySelector('.error-msg');
  if (!errorEl) {
    errorEl = document.createElement('div');
    errorEl.className = 'error-msg';
    taskList.parentElement.insertBefore(errorEl, taskList);
  }

  /**
   * Показывает сообщение об ошибке валидации на 3 секунды.
   * @param {string} msg — текст сообщения об ошибке.
   * @returns {void}
   */
  const showError = (msg) => {
    errorEl.textContent = msg;
    errorEl.classList.add('visible');
    setTimeout(() => errorEl.classList.remove('visible'), 3000);
  };

  // --- Рендеринг ---

  /**
   * Перерисовывает весь список задач с учётом текущего состояния фильтров.
   * Обновляет счётчики и показывает/скрывает заглушку пустого списка.
   * @returns {void}
   */
  const render = () => {
    const all     = TaskManager.getAll();
    const visible = FilterSort.apply(all, state);

    taskList.innerHTML = '';

    if (visible.length === 0) {
      emptyState.classList.add('visible');
      emptyText.textContent = state.search
        ? `Ничего не найдено по запросу «${state.search}».`
        : state.filter === 'completed' ? 'Выполненных задач нет.'
        : state.filter === 'active'    ? 'Нет активных задач.'
        : 'Задач пока нет. Добавьте первую!';
    } else {
      emptyState.classList.remove('visible');
      visible.forEach(task => taskList.appendChild(createTaskEl(task)));
    }

    // Обновление счётчиков в шапке
    const total     = all.length;
    const doneCount = all.filter(t => t.completed).length;
    statTotal.textContent = `${total} ${taskWord(total)}`;
    statDone.textContent  = `${doneCount} выполнено`;
  };

  /**
   * Возвращает правильную форму слова «задача» для числа n (склонение).
   * @param {number} n — количество задач.
   * @returns {string} Слово в нужной форме: «задача», «задачи» или «задач».
   */
  const taskWord = (n) => {
    if (n % 100 >= 11 && n % 100 <= 19) return 'задач';
    const r = n % 10;
    if (r === 1) return 'задача';
    if (r >= 2 && r <= 4) return 'задачи';
    return 'задач';
  };

  /**
   * Создаёт DOM-элемент <li> для одной задачи.
   * Привязывает обработчики: отметить выполненной, редактировать, удалить.
   * @param {Object} task — объект задачи.
   * @param {string} task.id — уникальный ID.
   * @param {string} task.text — текст задачи.
   * @param {'high'|'medium'|'low'} task.priority — приоритет.
   * @param {boolean} task.completed — статус выполнения.
   * @param {string} task.createdAt — дата создания (ISO).
   * @returns {HTMLLIElement} Готовый элемент списка.
   */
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

    // Отметить / снять отметку выполнения — клик мышью
    li.querySelector('.task-check').addEventListener('click', () => {
      TaskManager.toggle(task.id);
      render();
    });

    // Отметить / снять отметку выполнения — клавиатура (Space / Enter)
    li.querySelector('.task-check').addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        TaskManager.toggle(task.id);
        render();
      }
    });

    li.querySelector('.btn-icon.edit').addEventListener('click',   () => openModal(task));
    li.querySelector('.btn-icon.delete').addEventListener('click', () => {
      TaskManager.remove(task.id);
      render();
    });

    return li;
  };

  /**
   * Экранирует спецсимволы HTML, чтобы предотвратить XSS-атаки
   * при вставке пользовательского текста через innerHTML.
   * @param {string} str — исходная строка.
   * @returns {string} Строка с экранированными символами &, <, >, ".
   */
  const escapeHtml = (str) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // --- Обработчики событий ---

  /**
   * Обработчик отправки формы добавления задачи.
   * Валидирует ввод, создаёт задачу и обновляет список.
   */
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value;
    const err  = Validator.validate(text);
    if (err) { showError(err); taskInput.focus(); return; }
    TaskManager.add(text, prioritySelect.value);
    taskInput.value = '';
    taskInput.focus();
    render();
  });

  /**
   * Обработчики кнопок фильтрации по статусу (Все / Активные / Выполненные).
   * Обновляет активный класс и перерисовывает список.
   */
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.filter;
      render();
    });
  });

  /**
   * Обработчик живого поиска по тексту задачи.
   * Перерисовывает список при каждом изменении поля ввода.
   */
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    render();
  });

  /**
   * Обработчик изменения режима сортировки.
   */
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    render();
  });

  /**
   * Обработчик кнопки «Удалить выполненные».
   * Вызывает очистку в TaskManager и перерисовывает список.
   */
  clearBtn.addEventListener('click', () => {
    TaskManager.clearCompleted();
    render();
  });

  // --- Модальное окно ---

  /**
   * Открывает модальное окно для редактирования задачи.
   * Заполняет поля текущими значениями задачи.
   * @param {Object} task — задача, которую нужно отредактировать.
   * @returns {void}
   */
  const openModal = (task) => {
    editingId           = task.id;
    modalInput.value    = task.text;
    modalPriority.value = task.priority;
    modalOverlay.classList.add('open');
    setTimeout(() => modalInput.focus(), 100);
  };

  /**
   * Закрывает модальное окно и сбрасывает editingId.
   * @returns {void}
   */
  const closeModal = () => {
    editingId = null;
    modalOverlay.classList.remove('open');
  };

  /**
   * Обработчик кнопки «Сохранить» в модальном окне.
   * Валидирует новый текст, сохраняет изменения и закрывает окно.
   */
  modalSave.addEventListener('click', () => {
    const text = modalInput.value;
    const err  = Validator.validate(text);
    if (err) { showError(err); return; }
    TaskManager.edit(editingId, text, modalPriority.value);
    closeModal();
    render();
  });

  /** Закрытие модального окна по кнопке «Отмена» */
  modalCancel.addEventListener('click', closeModal);

  /** Закрытие модального окна кликом по затемнённому фону */
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  /** Закрытие модального окна клавишей Escape */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // --- Инициализация ---
  render();
})();