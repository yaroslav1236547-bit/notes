// ===== Состояние приложения =====
let notes = [];        // массив всех заметок
let activeId = null;   // id открытой заметки

// ===== Ссылки на элементы страницы =====
const newNoteBtn    = document.getElementById('new-note-btn');
const searchInput   = document.getElementById('search-input');
const tagCloud      = document.getElementById('tag-cloud');
const notesList     = document.getElementById('notes-list');
const emptyState    = document.getElementById('empty-state');
const editorContent = document.getElementById('editor-content');
const titleInput    = document.getElementById('title-input');
const textInput     = document.getElementById('text-input');
const saveStatus    = document.getElementById('save-status');
const deleteBtn     = document.getElementById('delete-btn');

// ===== Модель =====
function createNote() {
  const now = Date.now();
  return { id: now, title: '', text: '', updatedAt: now };
}

function getActiveNote() {
  return notes.find(function (n) { return n.id === activeId; }) || null;
}

// ===== Действия =====
function addNote() {
  const note = createNote();
  notes.unshift(note);   // новая заметка в начало списка
  activeId = note.id;
  render();
  titleInput.focus();
}

function selectNote(id) {
  activeId = id;
  render();
}

// ===== Отрисовка =====
function renderList() {
  notesList.innerHTML = '';

  notes.forEach(function (note) {
    const li = document.createElement('li');
    li.className = 'note-item';
    if (note.id === activeId) li.classList.add('active');

    // textContent, а не innerHTML: защита от XSS
    li.textContent = note.title || 'Без названия';

    li.addEventListener('click', function () {
      selectNote(note.id);
    });

    notesList.appendChild(li);
  });
}

function renderEditor() {
  const note = getActiveNote();

  if (!note) {
    emptyState.classList.remove('hidden');
    editorContent.classList.add('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  editorContent.classList.remove('hidden');
  titleInput.value = note.title;
  textInput.value = note.text;
}

function render() {
  renderList();
  renderEditor();
}

// ===== Подписки на события =====
newNoteBtn.addEventListener('click', addNote);

// ===== Старт =====
render();