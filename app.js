let notes = [];
let activeId = null;
let view = 'home';
let searchQuery = '';
let activeTag = null;
let saveTimer = null;
let errorTimer = null;

const STORAGE_KEY = 'notes-app-data';
const TAG_REGEX = /#[\p{L}\d_]+/gu;
const TAG_MIN_SIZE = 13;
const TAG_MAX_SIZE = 28;
const PREVIEW_LENGTH = 200;

const homeView      = document.getElementById('home-view');
const editorView    = document.getElementById('editor-view');
const newNoteBtn    = document.getElementById('new-note-btn');
const backBtn       = document.getElementById('back-btn');
const searchInput   = document.getElementById('search-input');
const tagCloud      = document.getElementById('tag-cloud');
const renameTagBtn  = document.getElementById('rename-tag-btn');
const notesGrid     = document.getElementById('notes-grid');
const titleInput    = document.getElementById('title-input');
const textInput     = document.getElementById('text-input');
const editorTags    = document.getElementById('editor-tags');
const editorMeta    = document.getElementById('editor-meta');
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
  let id = now;
  while (notes.some(function (n) { return n.id === id; })) id += 1;
  return { id: id, title: '', text: '', updatedAt: now };
}

function getActiveNote() {
  return notes.find(function (n) { return n.id === activeId; }) || null;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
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
  return notes
    .filter(function (n) {
      const full = n.title + ' ' + n.text;
      const matchesSearch = !q || full.toLowerCase().includes(q);
      const matchesTag = !activeTag || extractTags(full).includes(activeTag);
      return matchesSearch && matchesTag;
    })
    .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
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

    return parsed
      .filter(function (n) {
        return n && typeof n.id === 'number'
          && typeof n.title === 'string'
          && typeof n.text === 'string';
      })
      .map(function (n) {
        return {
          id: n.id,
          title: n.title,
          text: n.text,
          updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : n.id
        };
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
  searchQuery = '';
  searchInput.value = '';
  activeTag = null;
  saveNotes();
  openNote(note.id);
  titleInput.focus();
}

function openNote(id) {
  activeId = id;
  view = 'editor';
  saveStatus.textContent = '';
  render();
  window.scrollTo(0, 0);
}

function goHome() {
  clearTimeout(saveTimer);
  const note = getActiveNote();
  if (note && !note.title.trim() && !note.text.trim()) {
    notes = notes.filter(function (n) { return n.id !== note.id; });
  }
  saveNotes();
  activeId = null;
  view = 'home';
  render();
}

function toggleTag(tag) {
  activeTag = activeTag === tag ? null : tag;
  renderGrid();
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
    const before = note.title + '\n' + note.text;
    note.title = note.title.replace(re, newTag);
    note.text = note.text.replace(re, newTag);
    if (note.title + '\n' + note.text !== before) note.updatedAt = Date.now();
  });

  activeTag = newTag;
  saveNotes();
  render();
}

function onTitleInput() {
  const note = getActiveNote();
  if (!note) return;
  note.title = titleInput.value;
  note.updatedAt = Date.now();
  renderEditorMeta();
  scheduleSave();
}

function onTextInput() {
  const note = getActiveNote();
  if (!note) return;
  note.text = textInput.value;
  note.updatedAt = Date.now();
  renderEditorMeta();
  scheduleSave();
}

function onSearchInput() {
  searchQuery = searchInput.value;
  renderGrid();
}

function deleteActiveNote() {
  const note = getActiveNote();
  if (!note) return;

  const name = note.title || 'Без названия';
  if (!confirm('Удалить заметку «' + name + '»?')) return;

  clearTimeout(saveTimer);
  notes = notes.filter(function (n) { return n.id !== note.id; });
  activeId = null;
  view = 'home';
  saveNotes();
  render();
}

function createTagChips(tags, className) {
  const box = document.createElement('div');
  box.className = className;
  tags.forEach(function (tag) {
    const chip = document.createElement('span');
    chip.className = 'note-tag';
    chip.textContent = tag;
    box.appendChild(chip);
  });
  return box;
}

function renderGrid() {
  notesGrid.innerHTML = '';
  const visible = getVisibleNotes();

  if (visible.length === 0) {
    const msg = document.createElement('div');
    msg.className = 'grid-message';
    msg.textContent = notes.length === 0
      ? 'Заметок пока нет. Нажмите «+ Новая заметка», чтобы начать'
      : 'Ничего не найдено';
    notesGrid.appendChild(msg);
    return;
  }

  visible.forEach(function (note) {
    const card = document.createElement('article');
    card.className = 'note-card';

    const title = document.createElement('h3');
    title.className = 'note-card-title';
    if (!note.title.trim()) title.classList.add('untitled');
    title.textContent = note.title.trim() || 'Без названия';
    card.appendChild(title);

    const preview = document.createElement('p');
    preview.className = 'note-card-preview';
    const text = note.text.trim();
    if (text) {
      preview.textContent = text.length > PREVIEW_LENGTH
        ? text.slice(0, PREVIEW_LENGTH) + '…'
        : text;
    } else {
      preview.classList.add('empty');
      preview.textContent = 'Пустая заметка';
    }
    card.appendChild(preview);

    const tags = extractTags(note.title + ' ' + note.text);
    if (tags.length > 0) card.appendChild(createTagChips(tags, 'note-tags'));

    const date = document.createElement('div');
    date.className = 'note-card-date';
    date.textContent = formatDate(note.updatedAt);
    card.appendChild(date);

    card.addEventListener('click', function () {
      openNote(note.id);
    });

    notesGrid.appendChild(card);
  });
}

function renderEditorMeta() {
  const note = getActiveNote();
  editorTags.innerHTML = '';
  if (!note) {
    editorMeta.textContent = '';
    return;
  }
  extractTags(note.title + ' ' + note.text).forEach(function (tag) {
    const chip = document.createElement('span');
    chip.className = 'note-tag';
    chip.textContent = tag;
    editorTags.appendChild(chip);
  });
  editorMeta.textContent = 'Изменено: ' + formatDate(note.updatedAt) + ' · Символов: ' + note.text.length;
}

function renderEditor() {
  const note = getActiveNote();
  if (!note) return;
  titleInput.value = note.title;
  textInput.value = note.text;
  renderEditorMeta();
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
    empty.textContent = 'Тегов пока нет. Напишите #слово в тексте заметки';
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
  homeView.classList.toggle('hidden', view !== 'home');
  editorView.classList.toggle('hidden', view !== 'editor');

  if (view === 'home') {
    renderGrid();
    renderTagCloud();
  } else {
    renderEditor();
  }
}

newNoteBtn.addEventListener('click', addNote);
backBtn.addEventListener('click', goHome);
titleInput.addEventListener('input', onTitleInput);
textInput.addEventListener('input', onTextInput);
searchInput.addEventListener('input', onSearchInput);
deleteBtn.addEventListener('click', deleteActiveNote);
renameTagBtn.addEventListener('click', renameActiveTag);

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && view === 'editor') goHome();
});

window.addEventListener('beforeunload', function () {
  clearTimeout(saveTimer);
  saveNotes();
});

notes = loadNotes();
render();