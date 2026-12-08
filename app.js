let notes = [];
let activeId = null;
let searchQuery = '';
let activeTag = null;
let saveTimer = null;
let errorTimer = null;

const STORAGE_KEY = 'notes-app-data';
const TAG_REGEX = /#[\p{L}\d_]+/gu;
const TAG_MIN_SIZE = 12;
const TAG_MAX_SIZE = 28;

const newNoteBtn    = document.getElementById('new-note-btn');
const searchInput   = document.getElementById('search-input');
const tagCloud      = document.getElementById('tag-cloud');
const renameTagBtn  = document.getElementById('rename-tag-btn');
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

function extractTags(text) {
  const matches = text.match(TAG_REGEX) || [];
  const unique = new Set(matches.map(function (t) { return t.toLowerCase(); }));
  return Array.from(unique);
}

function countTags() {
  const counts = {};
  notes.forEach(function (note) {
    extractTags(note.title + ' ' + note.text).forEach(function (tag) {
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });
  return counts;
}

function getTagSize(count, min, max) {
  if (max === min) return (TAG_MIN_SIZE + TAG_MAX_SIZE) / 2;
  const ratio = (count - min) / (max - min);
  return Math.round(TAG_MIN_SIZE + ratio * (TAG_MAX_SIZE - TAG_MIN_SIZE));
}

function getVisibleNotes() {
  const q = searchQuery.trim().toLowerCase();
  return notes.filter(function (n) {
    const full = n.title + ' ' + n.text;
    const matchesSearch = !q || full.toLowerCase().includes(q);
    const matchesTag = !activeTag || extractTags(full).includes(activeTag);
    return matchesSearch && matchesTag;
  });
}

function toggleTag(tag) {
  activeTag = activeTag === tag ? null : tag;
  renderList();
  renderTagCloud();
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renameActiveTag() {
  if (!activeTag) return;

  const input = prompt('Новое название для ' + activeTag + ' (без #):', activeTag.slice(1));
  if (input === null) return;

  const cleaned = input.trim().replace(/^#/, '');
  if (!/^[\p{L}\d_]+$/u.test(cleaned)) {
    showError('Тег может содержать только буквы, цифры и подчёркивание.');
    return;
  }

  const newTag = '#' + cleaned.toLowerCase();
  if (newTag === activeTag) return;

  const re = new RegExp(escapeRegExp(activeTag) + '(?![\\p{L}\\d_])', 'giu');
  notes.forEach(function (note) {
    const before = note.title + note.text;
    note.title = note.title.replace(re, newTag);
    note.text = note.text.replace(re, newTag);
    if (note.title + note.text !== before) note.updatedAt = Date.now();
  });

  activeTag = newTag;
  saveNotes();
  render();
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
  activeTag = null;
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
  renderTagCloud();
  scheduleSave();
}

function onTextInput() {
  const note = getActiveNote();
  if (!note) return;
  note.text = textInput.value;
  note.updatedAt = Date.now();
  renderList();
  renderTagCloud();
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

    const title = document.createElement('span');
    title.className = 'note-title';
    title.textContent = note.title || 'Без названия';
    li.appendChild(title);

    const tags = extractTags(note.title + ' ' + note.text);
    if (tags.length > 0) {
      const box = document.createElement('div');
      box.className = 'note-tags';
      tags.forEach(function (tag) {
        const chip = document.createElement('span');
        chip.className = 'note-tag';
        chip.textContent = tag;
        box.appendChild(chip);
      });
      li.appendChild(box);
    }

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

function renderTagCloud() {
  tagCloud.innerHTML = '';
  const counts = countTags();
  const tags = Object.keys(counts).sort();

  if (activeTag && !counts[activeTag]) activeTag = null;
  renameTagBtn.classList.toggle('hidden', !activeTag);

  if (tags.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'tags-empty';
    empty.textContent = 'Тегов пока нет';
    tagCloud.appendChild(empty);
    return;
  }

  const values = tags.map(function (t) { return counts[t]; });
  const min = Math.min.apply(null, values);
  const max = Math.max.apply(null, values);

  tags.forEach(function (tag) {
    const span = document.createElement('span');
    span.className = 'tag';
    if (tag === activeTag) span.classList.add('active');
    span.textContent = tag;
    span.title = 'Заметок: ' + counts[tag];
    span.style.fontSize = getTagSize(counts[tag], min, max) + 'px';
    span.addEventListener('click', function () {
      toggleTag(tag);
    });
    tagCloud.appendChild(span);
  });
}

function render() {
  renderList();
  renderEditor();
  renderTagCloud();
}

newNoteBtn.addEventListener('click', addNote);
titleInput.addEventListener('input', onTitleInput);
textInput.addEventListener('input', onTextInput);
searchInput.addEventListener('input', onSearchInput);
deleteBtn.addEventListener('click', deleteActiveNote);
renameTagBtn.addEventListener('click', renameActiveTag);

window.addEventListener('beforeunload', function () {
  clearTimeout(saveTimer);
  saveNotes();
});

notes = loadNotes();
activeId = notes.length > 0 ? notes[0].id : null;
render();