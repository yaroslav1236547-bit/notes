let notes = [];
let activeId = null;
let searchQuery = '';
let saveTimer = null;
let errorTimer = null;

const STORAGE_KEY = 'notes-app-data';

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
const errorBox      = document.getElementById('error-box');

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
  clearTimeout(errorTimer);
  errorTimer = setTimeout(function () {
    errorBox.classList.add('hidden');
  }, 6000);
}

function createNote() {
  const now = Date.now();
  return { id: now, title: '', text: '', updatedAt: now };
}

function getActiveNote() {
  return notes.find(function (n) { return n.id === activeId; }) || null;
}

function getVisibleNotes() {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter(function (n) {
    return (n.title + ' ' + n.text).toLowerCase().includes(q);
  });
}

function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (e) {
    showError('Не удалось сохранить: хранилище переполнено или недоступно.');
    return false;
  }
}

function loadNotes() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Неверный формат данных');

    return parsed.filter(function (n) {
      return n && typeof n.id === 'number'
        && typeof n.title === 'string'
        && typeof n.text === 'string';
    });
  } catch (e) {
    try {
      if (raw !== null) localStorage.setItem(STORAGE_KEY + '-backup', raw);
    } catch (e2) {}
    showError('Не удалось прочитать сохранённые заметки. Начинаем с пустого списка. Копия данных сохранена в ' + STORAGE_KEY + '-backup.');
    return [];
  }
}

function scheduleSave() {
  saveStatus.textContent = 'Сохранение...';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
    saveStatus.textContent = saveNotes() ? 'Сохранено' : 'Ошибка сохранения';
  }, 500);
}

function addNote() {
  const note = createNote();
  notes.unshift(note);
  activeId = note.id;
  searchQuery = '';
  searchInput.value = '';
  saveNotes();
  render();
  titleInput.focus();
}

function selectNote(id) {
  activeId = id;
  render();
}

function onTitleInput() {
  const note = getActiveNote();
  if (!note) return;
  note.title = titleInput.value;
  note.updatedAt = Date.now();
  renderList();
  scheduleSave();
}

function onTextInput() {
  const note = getActiveNote();
  if (!note) return;
  note.text = textInput.value;
  note.updatedAt = Date.now();
  scheduleSave();
}

function onSearchInput() {
  searchQuery = searchInput.value;
  renderList();
}

function deleteActiveNote() {
  const note = getActiveNote();
  if (!note) return;

  const name = note.title || 'Без названия';
  if (!confirm('Удалить заметку «' + name + '»?')) return;

  const index = notes.findIndex(function (n) { return n.id === activeId; });
  notes.splice(index, 1);

  if (notes.length === 0) {
    activeId = null;
  } else {
    activeId = notes[Math.min(index, notes.length - 1)].id;
  }

  saveNotes();
  render();
}

function renderList() {
  notesList.innerHTML = '';
  const visible = getVisibleNotes();

  if (visible.length === 0 && notes.length > 0) {
    const li = document.createElement('li');
    li.className = 'note-item no-results';
    li.textContent = 'Ничего не найдено';
    notesList.appendChild(li);
    return;
  }

  visible.forEach(function (note) {
    const li = document.createElement('li');
    li.className = 'note-item';
    if (note.id === activeId) li.classList.add('active');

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

newNoteBtn.addEventListener('click', addNote);
titleInput.addEventListener('input', onTitleInput);
textInput.addEventListener('input', onTextInput);
searchInput.addEventListener('input', onSearchInput);
deleteBtn.addEventListener('click', deleteActiveNote);

window.addEventListener('beforeunload', function () {
  clearTimeout(saveTimer);
  saveNotes();
});

notes = loadNotes();
activeId = notes.length > 0 ? notes[0].id : null;
render();