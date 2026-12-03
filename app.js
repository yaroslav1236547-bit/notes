let notes = [];
let activeId = null;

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

function createNote() {
  const now = Date.now();
  return { id: now, title: '', text: '', updatedAt: now };
}

function getActiveNote() {
  return notes.find(function (n) { return n.id === activeId; }) || null;
}

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function loadNotes() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  return JSON.parse(raw);
}

function addNote() {
  const note = createNote();
  notes.unshift(note);
  activeId = note.id;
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
  saveNotes();
  renderList();
}

function onTextInput() {
  const note = getActiveNote();
  if (!note) return;
  note.text = textInput.value;
  note.updatedAt = Date.now();
  saveNotes();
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

  notes.forEach(function (note) {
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
deleteBtn.addEventListener('click', deleteActiveNote);

notes = loadNotes();
activeId = notes.length > 0 ? notes[0].id : null;
render();