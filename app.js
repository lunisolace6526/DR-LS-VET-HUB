/*
UX/UI Notes:
- Clinical + glassmorphism look, bold gradients, and clean spacing for vet clarity.
- Admin coding panel styled like an editor with tabs, line numbers, and preview.
- Comments explain the behavior for easy editing later.
*/

const API_BASE = 'http://localhost:3000/api';
const tokenKey = 'isVetHubToken';
const presetKey = 'isVetHubPresets';

const modules = [
  {
    title: 'Veterinary Disease Library',
    description: 'Browse diseases by animal, symptoms, causes, treatment, and prevention.',
    tags: ['Cow', 'Dog', 'Goat', 'Poultry']
  },
  {
    title: 'Veterinary Drug Information',
    description: 'Search drug details, dosage, animal type, and clinical use.',
    tags: ['Dosage', 'Use', 'Safety']
  },
  {
    title: 'Animal Breed Information',
    description: 'Explore origin, characteristics, and use for major breeds.',
    tags: ['Milk', 'Meat', 'Pet']
  },
  {
    title: 'Veterinary Study Notes',
    description: 'Subjects, chapters, topics, and PDF resources in one place.',
    tags: ['Notes', 'PDF', 'Revision']
  },
  {
    title: 'Feed Information Library',
    description: 'Understand feed types, nutrition value, uses, and suitable animals.',
    tags: ['Nutrition', 'Farm', 'Planning']
  }
];

const helpResponses = [
  {
    keywords: ['add disease', 'add a disease', 'disease add'],
    response: 'Open Admin, then use the Diseases form to add a new disease.'
  },
  {
    keywords: ['search drugs', 'find drug', 'drug search'],
    response: 'Go to the Drugs section, type in the search box, and click Search.'
  },
  {
    keywords: ['download', 'pdf', 'notes'],
    response: 'In Study Notes, select a subject and click Download PDF.'
  },
  {
    keywords: ['feed', 'nutrition'],
    response: 'Use the Feed Library to see nutrition value, uses, and suitable animals.'
  },
  {
    keywords: ['admin', 'login'],
    response: 'Quick access title opens Admin login. Use Google login.'
  }
];

const adminBotResponses = [
  {
    keywords: ['code panel', 'coding panel', 'json'],
    response: 'Use the Coding panel to paste JSON arrays and replace a dataset quickly.'
  },
  {
    keywords: ['no-code', 'form', 'add'],
    response: 'Use the No-code panel forms to add a single item without writing JSON.'
  },
  {
    keywords: ['template', 'sample'],
    response: 'Use Templates to insert a ready JSON item for each dataset.'
  },
  {
    keywords: ['preset', 'save'],
    response: 'Presets store your JSON drafts locally for quick reuse.'
  },
  {
    keywords: ['edit', 'update'],
    response: 'Click Edit next to an item to update it; changes save immediately.'
  },
  {
    keywords: ['delete', 'remove'],
    response: 'Use Delete in the list to remove an item from the system.'
  }
];

const state = {
  token: localStorage.getItem(tokenKey) || '',
  diseases: [],
  drugs: [],
  breeds: [],
  notes: [],
  feeds: []
};

const editorState = {
  activeFile: 'diseases',
  buffers: {
    diseases: '',
    drugs: '',
    breeds: '',
    notes: '',
    feeds: ''
  },
  tabs: ['diseases'],
  history: [],
  historyIndex: -1,
  errorLine: null
};

const templates = {
  disease: [
    {
      animal: 'Cow',
      name: 'Example disease',
      image: '',
      symptoms: 'List symptoms',
      causes: 'List causes',
      treatment: 'List treatments',
      prevention: 'List prevention steps'
    }
  ],
  drug: [
    {
      name: 'Example drug',
      use: 'Primary use',
      dosage: 'As prescribed by vet',
      animal: 'Cow/Dog/Goat',
      image: ''
    }
  ],
  breed: [
    {
      name: 'Example breed',
      origin: 'Origin region',
      characteristics: 'Key characteristics',
      use: 'Milk/Meat/Pet',
      image: ''
    }
  ],
  note: [
    {
      subject: 'Subject',
      chapter: 'Chapter',
      topic: 'Topic',
      pdf: ''
    }
  ],
  feed: [
    {
      name: 'Feed name',
      value: 'Nutritional value',
      uses: 'Uses',
      animals: 'Suitable animals',
      image: ''
    }
  ]
};

function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function captureTokenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (!token) return;
  state.token = token;
  localStorage.setItem(tokenKey, token);
  window.history.replaceState({}, document.title, window.location.pathname);
  unlockAdminUI();
}

function showApiStatus(message, isError = false) {
  const banner = document.getElementById('apiStatus');
  if (!banner) return;
  banner.textContent = message;
  banner.classList.toggle('is-error', isError);
  banner.classList.remove('is-hidden');
}

function hideApiStatus() {
  const banner = document.getElementById('apiStatus');
  if (!banner) return;
  banner.classList.add('is-hidden');
}

function imageOrPlaceholder(url, label) {
  if (url) return url;
  const text = encodeURIComponent(label || 'Vet');
  return `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='260'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='%230ea5a4'/><stop offset='100%' stop-color='%23f59e0b'/></linearGradient></defs><rect width='100%' height='100%' fill='url(%23g)'/><text x='50%' y='52%' font-size='24' text-anchor='middle' fill='white' font-family='Arial'>${text}</text></svg>`;
}

function normalizeText(value) {
  return (value || '').toLowerCase().trim();
}

function scoreMatch(haystack, needle) {
  if (!needle) return 0;
  if (haystack === needle) return 4;
  if (haystack.startsWith(needle)) return 3;
  if (haystack.includes(needle)) return 2;
  return 0;
}

function getBestMatch(items, getLabel, query) {
  let best = null;
  let bestScore = 0;
  items.forEach((item) => {
    const label = normalizeText(getLabel(item));
    const score = scoreMatch(label, query);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  });
  return best;
}

function buildHelpAnswer(text) {
  const query = normalizeText(text);
  if (!query) return 'Please type a question.';

  const canned = helpResponses.find((item) => item.keywords.some((key) => query.includes(key)));
  if (canned) return canned.response;

  const disease = getBestMatch(state.diseases, (d) => d.name, query);
  if (disease) {
    return `Disease: ${disease.name} (${disease.animal}). Symptoms: ${disease.symptoms}. Causes: ${disease.causes}. Treatment: ${disease.treatment}. Prevention: ${disease.prevention}.`;
  }

  const drug = getBestMatch(state.drugs, (d) => d.name, query);
  if (drug) {
    return `Drug: ${drug.name}. Use: ${drug.use}. Dosage: ${drug.dosage}. Animal: ${drug.animal}.`;
  }

  const breed = getBestMatch(state.breeds, (b) => b.name, query);
  if (breed) {
    return `Breed: ${breed.name}. Origin: ${breed.origin}. Characteristics: ${breed.characteristics}. Use: ${breed.use}.`;
  }

  const feed = getBestMatch(state.feeds, (f) => f.name, query);
  if (feed) {
    return `Feed: ${feed.name}. Nutritional value: ${feed.value}. Uses: ${feed.uses}. Suitable animals: ${feed.animals}.`;
  }

  const note = getBestMatch(state.notes, (n) => `${n.subject} ${n.chapter} ${n.topic}`, query);
  if (note) {
    return `Study note: ${note.subject} → ${note.chapter} → ${note.topic}.`;
  }

  return 'Try asking about a disease, drug, breed, feed, or study topic. You can also ask how to add data in admin.';
}

async function fetchJSON(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }
  return res.json();
}

function renderStats() {
  document.getElementById('statDiseases').textContent = String(state.diseases.length);
  document.getElementById('statDrugs').textContent = String(state.drugs.length);
  document.getElementById('statBreeds').textContent = String(state.breeds.length);
}

function renderModules() {
  const grid = document.getElementById('moduleGrid');
  grid.innerHTML = '';
  modules.forEach((module) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <h3>${module.title}</h3>
      <small>${module.description}</small>
      <div class="tag-row">
        ${module.tags.map((tag) => `<span class="tag">${tag}</span>`).join('')}
      </div>
    `;
    grid.appendChild(card);
  });
}

function renderQuickAccess() {
  const list = document.getElementById('quickAccess');
  list.innerHTML = '';
  const items = [
    ...state.diseases.map((d) => ({ title: d.name, subtitle: d.animal })),
    ...state.drugs.map((d) => ({ title: d.name, subtitle: d.use })),
    ...state.breeds.map((b) => ({ title: b.name, subtitle: b.origin }))
  ];

  if (!items.length) return;
  const limited = items.slice(0, 4);
  limited.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'focus-item';
    div.innerHTML = `<strong>${item.title}</strong><p>${item.subtitle}</p>`;
    list.appendChild(div);
  });
}
function renderDiseaseList() {
  const list = document.getElementById('diseaseList');
  const filter = document.getElementById('diseaseAnimalFilter').value;
  const query = document.getElementById('diseaseSearch').value.trim().toLowerCase();
  list.innerHTML = '';

  const filtered = state.diseases.filter((d) => {
    const matchesAnimal = filter === 'all' || d.animal === filter;
    const matchesSearch = !query || d.name.toLowerCase().includes(query);
    return matchesAnimal && matchesSearch;
  });

  filtered.forEach((disease) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `<strong>${disease.name}</strong><span class="muted">${disease.animal}</span>`;
    item.addEventListener('click', () => renderDiseaseDetail(disease));
    list.appendChild(item);
  });

  if (!filtered.length) {
    list.innerHTML = '<p class="muted">No diseases found for this filter.</p>';
  }
}

function renderDiseaseDetail(disease) {
  const panel = document.getElementById('diseaseDetail');
  panel.innerHTML = `
    <h3>${disease.name}</h3>
    <p class="muted">Animal: ${disease.animal}</p>
    <img src="${imageOrPlaceholder(disease.image, disease.name)}" alt="${disease.name}" />
    <p><strong>Symptoms:</strong> ${disease.symptoms}</p>
    <p><strong>Causes:</strong> ${disease.causes}</p>
    <p><strong>Treatment:</strong> ${disease.treatment}</p>
    <p><strong>Prevention:</strong> ${disease.prevention}</p>
  `;
}

function renderDrugs() {
  const grid = document.getElementById('drugGrid');
  const query = document.getElementById('drugSearch').value.trim().toLowerCase();
  grid.innerHTML = '';

  const filtered = state.drugs.filter((drug) => drug.name.toLowerCase().includes(query));
  filtered.forEach((drug) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <img src="${imageOrPlaceholder(drug.image, drug.name)}" alt="${drug.name}" />
      <h3>${drug.name}</h3>
      <small>${drug.use}</small>
      <p><strong>Dosage:</strong> ${drug.dosage}</p>
      <p><strong>Animal type:</strong> ${drug.animal}</p>
    `;
    grid.appendChild(card);
  });

  if (!filtered.length) {
    grid.innerHTML = '<p class="muted">No drugs match your search.</p>';
  }
}

function renderBreeds() {
  const grid = document.getElementById('breedGrid');
  const query = document.getElementById('breedSearch').value.trim().toLowerCase();
  grid.innerHTML = '';

  const filtered = state.breeds.filter((breed) => breed.name.toLowerCase().includes(query));
  filtered.forEach((breed) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <img src="${imageOrPlaceholder(breed.image, breed.name)}" alt="${breed.name}" />
      <h3>${breed.name}</h3>
      <small>${breed.origin}</small>
      <p>${breed.characteristics}</p>
      <div class="tag-row"><span class="tag">${breed.use}</span></div>
    `;
    grid.appendChild(card);
  });

  if (!filtered.length) {
    grid.innerHTML = '<p class="muted">No breeds match your search.</p>';
  }
}

function renderNotesList() {
  const list = document.getElementById('notesList');
  const query = document.getElementById('notesSearch').value.trim().toLowerCase();
  list.innerHTML = '';

  const filteredNotes = state.notes.filter((note) => {
    if (!query) return true;
    const haystack = `${note.subject} ${note.chapter} ${note.topic}`.toLowerCase();
    return haystack.includes(query);
  });
  const subjects = [...new Set(filteredNotes.map((n) => n.subject))];

  subjects.forEach((subject) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `<strong>${subject}</strong>`;
    item.addEventListener('click', () => renderNotesDetail(subject));
    list.appendChild(item);
  });

  if (!subjects.length) {
    list.innerHTML = '<p class="muted">No notes found for this search.</p>';
  }
}

function renderNotesDetail(subject) {
  const panel = document.getElementById('notesDetail');
  const notes = state.notes.filter((n) => n.subject === subject);
  panel.innerHTML = `
    <h3>${subject}</h3>
    ${notes
      .map(
        (note) => `
          <div class="detail-block">
            <p><strong>${note.chapter}</strong> - ${note.topic}</p>
            ${note.pdf ? `<a href="${note.pdf}" class="ghost-btn" target="_blank" rel="noreferrer">Download PDF</a>` : '<span class="muted">No PDF</span>'}
          </div>
        `
      )
      .join('')}
  `;
}

function renderFeeds() {
  const grid = document.getElementById('feedGrid');
  const query = document.getElementById('feedSearch').value.trim().toLowerCase();
  grid.innerHTML = '';

  const filtered = state.feeds.filter((feed) => feed.name.toLowerCase().includes(query));
  filtered.forEach((feed) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <img src="${imageOrPlaceholder(feed.image, feed.name)}" alt="${feed.name}" />
      <h3>${feed.name}</h3>
      <p><strong>Nutritional value:</strong> ${feed.value}</p>
      <p><strong>Uses:</strong> ${feed.uses}</p>
      <p><strong>Suitable animals:</strong> ${feed.animals}</p>
    `;
    grid.appendChild(card);
  });

  if (!filtered.length) {
    grid.innerHTML = '<p class="muted">No feed types match your search.</p>';
  }
}
function renderAdminLists() {
  const diseaseList = document.getElementById('diseaseAdminList');
  const drugList = document.getElementById('drugAdminList');
  const breedList = document.getElementById('breedAdminList');
  const notesList = document.getElementById('notesAdminList');
  const feedList = document.getElementById('feedAdminList');

  diseaseList.innerHTML = '';
  drugList.innerHTML = '';
  breedList.innerHTML = '';
  notesList.innerHTML = '';
  feedList.innerHTML = '';

  state.diseases.forEach((disease) => {
    addAdminRow(
      diseaseList,
      `${disease.name} (${disease.animal})`,
      () => editDisease(disease),
      () => deleteDisease(disease.id)
    );
  });

  state.drugs.forEach((drug) => {
    addAdminRow(
      drugList,
      `${drug.name} (${drug.animal})`,
      () => editDrug(drug),
      () => deleteDrug(drug.id)
    );
  });

  state.breeds.forEach((breed) => {
    addAdminRow(
      breedList,
      `${breed.name} (${breed.use})`,
      () => editBreed(breed),
      () => deleteBreed(breed.id)
    );
  });

  state.notes.forEach((note) => {
    addAdminRow(
      notesList,
      `${note.subject} - ${note.chapter}`,
      () => editNote(note),
      () => deleteNote(note.id)
    );
  });

  state.feeds.forEach((feed) => {
    addAdminRow(
      feedList,
      `${feed.name} (${feed.animals})`,
      () => editFeed(feed),
      () => deleteFeed(feed.id)
    );
  });
}

function addAdminRow(container, label, onEdit, onDelete) {
  const row = document.createElement('div');
  row.className = 'admin-item';
  row.innerHTML = `<span>${label}</span>`;
  const actions = document.createElement('div');
  actions.className = 'admin-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.textContent = 'Edit';
  editBtn.addEventListener('click', onEdit);

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.textContent = 'Delete';
  deleteBtn.addEventListener('click', onDelete);

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  row.appendChild(actions);
  container.appendChild(row);
}

async function loadAll() {
  const results = await Promise.allSettled([
    fetchJSON(`${API_BASE}/diseases`),
    fetchJSON(`${API_BASE}/drugs`),
    fetchJSON(`${API_BASE}/breeds`),
    fetchJSON(`${API_BASE}/notes`),
    fetchJSON(`${API_BASE}/feeds`)
  ]);

  const [diseases, drugs, breeds, notes, feeds] = results.map((result) =>
    result.status === 'fulfilled' ? result.value : []
  );

  if (results.some((r) => r.status === 'rejected')) {
    showApiStatus('Some data could not load. Check backend at http://localhost:3000.', true);
  } else {
    hideApiStatus();
  }

  state.diseases = diseases;
  state.drugs = drugs;
  state.breeds = breeds;
  state.notes = notes;
  state.feeds = feeds;

  renderStats();
  renderQuickAccess();
  renderDiseaseList();
  renderDrugs();
  renderBreeds();
  renderNotesList();
  renderFeeds();
  renderAdminLists();
}

function wireSearchButtons() {
  const buttons = [
    ['diseaseSearchBtn', renderDiseaseList],
    ['drugSearchBtn', renderDrugs],
    ['breedSearchBtn', renderBreeds],
    ['notesSearchBtn', renderNotesList],
    ['feedSearchBtn', renderFeeds]
  ];
  buttons.forEach(([id, fn]) => {
    document.getElementById(id).addEventListener('click', fn);
  });
}

function wireSearchEnter() {
  const map = {
    diseaseSearch: renderDiseaseList,
    drugSearch: renderDrugs,
    breedSearch: renderBreeds,
    notesSearch: renderNotesList,
    feedSearch: renderFeeds
  };
  Object.entries(map).forEach(([id, fn]) => {
    document.getElementById(id).addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        fn();
      }
    });
  });
}

function wireFilters() {
  document.getElementById('diseaseAnimalFilter').addEventListener('change', renderDiseaseList);
}

function wireNav() {
  document.querySelectorAll('.nav a').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const target = link.getAttribute('href');
      document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

function wireQuickAccess() {
  document.getElementById('shuffleQuick').addEventListener('click', () => {
    state.diseases = [...state.diseases].sort(() => Math.random() - 0.5);
    state.drugs = [...state.drugs].sort(() => Math.random() - 0.5);
    state.breeds = [...state.breeds].sort(() => Math.random() - 0.5);
    renderQuickAccess();
  });

  document.getElementById('jumpToModules').addEventListener('click', () => {
    document.getElementById('modules').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('quickAccessTitle').addEventListener('click', openAdminModal);
}

function wireTheme() {
  const toggle = document.getElementById('themeToggle');
  const saved = localStorage.getItem('isVetHubTheme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  toggle.textContent = saved === 'dark' ? 'Light mode' : 'Dark mode';

  toggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('isVetHubTheme', next);
    toggle.textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
  });
}

function openAdminModal() {
  document.getElementById('adminModal').classList.remove('is-hidden');
}

function closeAdminModal() {
  document.getElementById('adminModal').classList.add('is-hidden');
}

function unlockAdminUI() {
  document.getElementById('admin').classList.remove('is-hidden');
  document.getElementById('adminDashboard').classList.remove('is-hidden');
}

function lockAdminUI() {
  document.getElementById('admin').classList.add('is-hidden');
  document.getElementById('adminDashboard').classList.add('is-hidden');
  closeAdminModal();
}

function setAdminTab(tab) {
  const noCode = document.getElementById('adminNoCode');
  const code = document.getElementById('adminCode');
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  });
  if (tab === 'code') {
    noCode.classList.add('is-hidden');
    code.classList.remove('is-hidden');
  } else {
    noCode.classList.remove('is-hidden');
    code.classList.add('is-hidden');
  }
}

function getDatasetByKey(key) {
  if (key === 'diseases') return state.diseases;
  if (key === 'drugs') return state.drugs;
  if (key === 'breeds') return state.breeds;
  if (key === 'notes') return state.notes;
  return state.feeds;
}
function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function syntaxHighlight(jsonText) {
  const escaped = escapeHtml(jsonText);
  return escaped.replace(
    /"(\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?=\s*:)|"(\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"|\b(true|false|null)\b|-?\d+(\.\d+)?([eE][+-]?\d+)?/g,
    (match) => {
      let cls = 'number';
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? 'key' : 'string';
      } else if (/true|false/.test(match)) {
        cls = 'boolean';
      } else if (/null/.test(match)) {
        cls = 'null';
      }
      return `<span class="${cls}">${match}</span>`;
    }
  );
}

function updateLineNumbers() {
  const editor = document.getElementById('codeEditor');
  const lines = document.getElementById('codeLines');
  if (!editor || !lines) return;
  const count = editor.value.split('\n').length || 1;
  const html = Array.from({ length: count }, (_, i) => {
    const lineNumber = i + 1;
    const isError = editorState.errorLine === lineNumber;
    return `<span class="${isError ? 'error-line' : ''}">${lineNumber}</span>`;
  }).join('');
  lines.innerHTML = html;
  lines.scrollTop = editor.scrollTop;
}

function updatePreview() {
  const preview = document.getElementById('codePreview');
  const editor = document.getElementById('codeEditor');
  if (!preview || !editor) return;
  preview.innerHTML = syntaxHighlight(editor.value);
}

function pushHistory(value) {
  if (editorState.history[editorState.historyIndex] === value) return;
  editorState.history = editorState.history.slice(0, editorState.historyIndex + 1);
  editorState.history.push(value);
  editorState.historyIndex = editorState.history.length - 1;
}

function setEditorValue(value, { push = true } = {}) {
  const editor = document.getElementById('codeEditor');
  if (!editor) return;
  editor.value = value;
  if (push) pushHistory(value);
  editorState.errorLine = null;
  updateLineNumbers();
  updatePreview();
}

function getErrorLineFromMessage(message) {
  const match = message.match(/position\s+(\d+)/i);
  if (!match) return null;
  const position = Number(match[1]);
  if (Number.isNaN(position)) return null;
  const text = document.getElementById('codeEditor')?.value || '';
  const slice = text.slice(0, position);
  return slice.split('\n').length || 1;
}

function validateJson() {
  const status = document.getElementById('codeStatus');
  try {
    const parsed = JSON.parse(document.getElementById('codeEditor').value || '[]');
    if (!Array.isArray(parsed)) throw new Error('JSON must be an array.');
    editorState.errorLine = null;
    updateLineNumbers();
    status.textContent = `Valid JSON (${parsed.length} items).`;
    return true;
  } catch (error) {
    editorState.errorLine = getErrorLineFromMessage(error.message);
    updateLineNumbers();
    status.textContent = `Invalid JSON: ${error.message}`;
    return false;
  }
}

function formatJson() {
  const status = document.getElementById('codeStatus');
  try {
    const parsed = JSON.parse(document.getElementById('codeEditor').value || '[]');
    const formatted = JSON.stringify(parsed, null, 2);
    setEditorValue(formatted);
    status.textContent = 'Formatted JSON.';
  } catch (error) {
    editorState.errorLine = getErrorLineFromMessage(error.message);
    updateLineNumbers();
    status.textContent = `Format failed: ${error.message}`;
  }
}

function renderTabs() {
  const tabs = document.getElementById('codeTabs');
  if (!tabs) return;
  tabs.innerHTML = '';
  editorState.tabs.forEach((file) => {
    const tab = document.createElement('span');
    tab.className = `code-tab ${file === editorState.activeFile ? 'is-active' : ''}`;
    tab.textContent = `${file}.json`;
    tab.dataset.file = file;
    tab.addEventListener('click', () => setActiveDataset(file));
    tabs.appendChild(tab);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'code-tab-close';
    closeBtn.type = 'button';
    closeBtn.textContent = 'x';
    closeBtn.dataset.close = file;
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(file);
    });
    tabs.appendChild(closeBtn);
  });
}

function openTab(file) {
  if (!editorState.tabs.includes(file)) editorState.tabs.push(file);
  renderTabs();
}

function closeTab(file) {
  if (editorState.tabs.length === 1) return;
  editorState.tabs = editorState.tabs.filter((tab) => tab !== file);
  if (editorState.activeFile === file) {
    editorState.activeFile = editorState.tabs[0];
    loadDatasetIntoEditor(editorState.activeFile);
  }
  renderTabs();
}

function syncSidebar(file) {
  document.querySelectorAll('.code-file').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.file === file);
  });
  const select = document.getElementById('codeDataset');
  if (select) select.value = file;
}

function loadDatasetIntoEditor(file) {
  const data = getDatasetByKey(file);
  const buffer = editorState.buffers[file];
  const value = buffer || JSON.stringify(data, null, 2);
  setEditorValue(value);
}

function setActiveDataset(file) {
  const editor = document.getElementById('codeEditor');
  if (editor) {
    editorState.buffers[editorState.activeFile] = editor.value;
  }
  editorState.activeFile = file;
  openTab(file);
  syncSidebar(file);
  loadDatasetIntoEditor(file);
}

function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(presetKey) || '{}');
  } catch {
    return {};
  }
}

function savePresets(presets) {
  localStorage.setItem(presetKey, JSON.stringify(presets));
}

function refreshPresetList() {
  const presetList = document.getElementById('presetList');
  if (!presetList) return;
  presetList.innerHTML = '';
  const presets = loadPresets();
  const names = Object.keys(presets);
  if (!names.length) {
    const option = document.createElement('option');
    option.textContent = 'No presets';
    option.value = '';
    presetList.appendChild(option);
    return;
  }
  names.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    presetList.appendChild(option);
  });
}

function wireAdminTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setAdminTab(btn.dataset.tab));
  });
}
function wireCodePanel() {
  const datasetSelect = document.getElementById('codeDataset');
  const editor = document.getElementById('codeEditor');
  const status = document.getElementById('codeStatus');
  const importInput = document.getElementById('importFile');

  const debouncedPreview = debounce(() => {
    updatePreview();
    updateLineNumbers();
  }, 120);

  const debouncedHistory = debounce(() => {
    pushHistory(editor.value);
  }, 200);

  document.getElementById('loadDataset').addEventListener('click', () => {
    const key = datasetSelect.value;
    setActiveDataset(key);
    status.textContent = `Loaded ${getDatasetByKey(key).length} items.`;
  });

  document.getElementById('saveDataset').addEventListener('click', async () => {
    status.textContent = 'Saving...';
    try {
      const key = datasetSelect.value;
      const parsed = JSON.parse(editor.value || '[]');
      if (!Array.isArray(parsed)) {
        throw new Error('JSON must be an array.');
      }
      const confirmReplace = window.confirm('Replace all data in this dataset?');
      if (!confirmReplace) {
        status.textContent = 'Save canceled.';
        return;
      }
      await replaceDataset(key, parsed);
      status.textContent = 'Dataset saved.';
      editorState.errorLine = null;
      updateLineNumbers();
    } catch (error) {
      editorState.errorLine = getErrorLineFromMessage(error.message);
      updateLineNumbers();
      status.textContent = error.message;
    }
  });

  document.getElementById('formatJson').addEventListener('click', formatJson);
  document.getElementById('validateJson').addEventListener('click', validateJson);

  document.getElementById('undoEdit').addEventListener('click', () => {
    if (editorState.historyIndex <= 0) return;
    editorState.historyIndex -= 1;
    setEditorValue(editorState.history[editorState.historyIndex], { push: false });
  });

  document.getElementById('redoEdit').addEventListener('click', () => {
    if (editorState.historyIndex >= editorState.history.length - 1) return;
    editorState.historyIndex += 1;
    setEditorValue(editorState.history[editorState.historyIndex], { push: false });
  });

  document.getElementById('importJson').addEventListener('click', () => {
    importInput.click();
  });

  importInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setEditorValue(reader.result || '');
      status.textContent = 'Imported JSON.';
    };
    reader.readAsText(file);
  });

  document.getElementById('exportJson').addEventListener('click', () => {
    const blob = new Blob([editor.value], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${editorState.activeFile}.json`;
    link.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('savePreset').addEventListener('click', () => {
    const name = document.getElementById('presetName').value.trim();
    if (!name) {
      status.textContent = 'Enter a preset name.';
      return;
    }
    const presets = loadPresets();
    presets[name] = { dataset: editorState.activeFile, content: editor.value };
    savePresets(presets);
    refreshPresetList();
    status.textContent = `Preset saved: ${name}`;
  });

  document.getElementById('loadPreset').addEventListener('click', () => {
    const presetList = document.getElementById('presetList');
    const name = presetList.value;
    if (!name) return;
    const presets = loadPresets();
    if (!presets[name]) return;
    setActiveDataset(presets[name].dataset);
    setEditorValue(presets[name].content);
    status.textContent = `Preset loaded: ${name}`;
  });

  document.getElementById('deletePreset').addEventListener('click', () => {
    const presetList = document.getElementById('presetList');
    const name = presetList.value;
    if (!name) return;
    const presets = loadPresets();
    delete presets[name];
    savePresets(presets);
    refreshPresetList();
    status.textContent = `Preset deleted: ${name}`;
  });

  document.querySelectorAll('.code-file').forEach((fileBtn) => {
    fileBtn.addEventListener('click', () => {
      setActiveDataset(fileBtn.dataset.file);
    });
  });

  document.querySelectorAll('.code-templates .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.template;
      const template = templates[key] || [];
      const value = JSON.stringify(template, null, 2);
      const merged = editor.value.trim();
      setEditorValue(merged ? `${merged}\n\n${value}` : value);
      status.textContent = `Inserted ${key} template.`;
    });
  });

  datasetSelect.addEventListener('change', () => setActiveDataset(datasetSelect.value));

  editor.addEventListener('input', () => {
    editorState.buffers[editorState.activeFile] = editor.value;
    debouncedPreview();
    debouncedHistory();
  });

  editor.addEventListener('scroll', updateLineNumbers);

  setActiveDataset(editorState.activeFile);
  refreshPresetList();
}

async function replaceDataset(key, items) {
  const existing = getDatasetByKey(key);
  for (const item of existing) {
    await deleteRecord(key, item.id);
  }
  for (const item of items) {
    await createRecord(key, item);
  }
}
function wireAdminBot() {
  const input = document.getElementById('adminBotInput');
  const answer = document.getElementById('adminBotAnswer');

  function respond() {
    const text = input.value.trim().toLowerCase();
    if (!text) {
      answer.textContent = 'Please type a question.';
      return;
    }
    const match = adminBotResponses.find((item) => item.keywords.some((key) => text.includes(key)));
    answer.textContent = match ? match.response : 'Try asking about templates, presets, code panel, or no-code forms.';
  }

  document.getElementById('adminBotAsk').addEventListener('click', respond);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      respond();
    }
  });
}

function wireAdminAuth() {
  const status = document.getElementById('adminAuthStatus');

  document.getElementById('googleLoginBtn').addEventListener('click', () => {
    status.textContent = 'Redirecting to Google login...';
    window.location.href = `${API_BASE}/auth/google`;
  });

  document.getElementById('adminLogout').addEventListener('click', () => {
    state.token = '';
    localStorage.removeItem(tokenKey);
    lockAdminUI();
  });

  document.getElementById('closeAdminModal').addEventListener('click', closeAdminModal);
}

function wireHelpBot() {
  const input = document.getElementById('helpInput');
  const answer = document.getElementById('helpAnswer');

  function respond() {
    answer.textContent = buildHelpAnswer(input.value);
  }

  document.getElementById('helpAskBtn').addEventListener('click', respond);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      respond();
    }
  });

  document.querySelectorAll('#helpChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      input.value = chip.getAttribute('data-question') || '';
      respond();
    });
  });
}

function wireHelpFloat() {
  const panel = document.getElementById('helpFloatPanel');
  const btn = document.getElementById('helpFloatBtn');
  const closeBtn = document.getElementById('helpFloatClose');
  const input = document.getElementById('helpFloatInput');
  const answer = document.getElementById('helpFloatAnswer');

  function respond() {
    answer.textContent = buildHelpAnswer(input.value);
  }

  btn.addEventListener('click', () => {
    const isHidden = panel.classList.contains('is-hidden');
    panel.classList.toggle('is-hidden', !isHidden);
    panel.classList.toggle('is-open', isHidden);
  });

  closeBtn.addEventListener('click', () => {
    panel.classList.add('is-hidden');
    panel.classList.remove('is-open');
  });

  document.getElementById('helpFloatAsk').addEventListener('click', respond);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      respond();
    }
  });

  document.querySelectorAll('#helpFloatChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      input.value = chip.getAttribute('data-question') || '';
      respond();
    });
  });
}

async function createRecord(path, payload) {
  await fetchJSON(`${API_BASE}/${path}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  await loadAll();
}

async function updateRecord(path, id, payload) {
  await fetchJSON(`${API_BASE}/${path}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  await loadAll();
}

async function deleteRecord(path, id) {
  await fetchJSON(`${API_BASE}/${path}/${id}`, { method: 'DELETE' });
  await loadAll();
}

function wireAdminForms() {
  document.getElementById('diseaseForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    await createRecord('diseases', {
      animal: form.animal.value.trim(),
      name: form.name.value.trim(),
      image: form.image.value.trim(),
      symptoms: form.symptoms.value.trim(),
      causes: form.causes.value.trim(),
      treatment: form.treatment.value.trim(),
      prevention: form.prevention.value.trim()
    });
    form.reset();
  });

  document.getElementById('drugForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    await createRecord('drugs', {
      name: form.name.value.trim(),
      use: form.use.value.trim(),
      dosage: form.dosage.value.trim(),
      animal: form.animal.value.trim(),
      image: form.image.value.trim()
    });
    form.reset();
  });

  document.getElementById('breedForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    await createRecord('breeds', {
      name: form.name.value.trim(),
      origin: form.origin.value.trim(),
      characteristics: form.characteristics.value.trim(),
      use: form.use.value.trim(),
      image: form.image.value.trim()
    });
    form.reset();
  });

  document.getElementById('notesForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    await createRecord('notes', {
      subject: form.subject.value.trim(),
      chapter: form.chapter.value.trim(),
      topic: form.topic.value.trim(),
      pdf: form.pdf.value.trim()
    });
    form.reset();
  });

  document.getElementById('feedForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    await createRecord('feeds', {
      name: form.name.value.trim(),
      value: form.value.value.trim(),
      uses: form.uses.value.trim(),
      animals: form.animals.value.trim(),
      image: form.image.value.trim()
    });
    form.reset();
  });
}

function editDisease(disease) {
  updateRecord('diseases', disease.id, {
    animal: prompt('Animal', disease.animal) || disease.animal,
    name: prompt('Disease name', disease.name) || disease.name,
    image: prompt('Image URL', disease.image || '') || disease.image,
    symptoms: prompt('Symptoms', disease.symptoms) || disease.symptoms,
    causes: prompt('Causes', disease.causes) || disease.causes,
    treatment: prompt('Treatment', disease.treatment) || disease.treatment,
    prevention: prompt('Prevention', disease.prevention) || disease.prevention
  });
}

function editDrug(drug) {
  updateRecord('drugs', drug.id, {
    name: prompt('Drug name', drug.name) || drug.name,
    use: prompt('Use', drug.use) || drug.use,
    dosage: prompt('Dosage', drug.dosage) || drug.dosage,
    animal: prompt('Animal type', drug.animal) || drug.animal,
    image: prompt('Image URL', drug.image || '') || drug.image
  });
}

function editBreed(breed) {
  updateRecord('breeds', breed.id, {
    name: prompt('Breed name', breed.name) || breed.name,
    origin: prompt('Origin', breed.origin) || breed.origin,
    characteristics: prompt('Characteristics', breed.characteristics) || breed.characteristics,
    use: prompt('Use', breed.use) || breed.use,
    image: prompt('Image URL', breed.image || '') || breed.image
  });
}

function editNote(note) {
  updateRecord('notes', note.id, {
    subject: prompt('Subject', note.subject) || note.subject,
    chapter: prompt('Chapter', note.chapter) || note.chapter,
    topic: prompt('Topic', note.topic) || note.topic,
    pdf: prompt('PDF URL', note.pdf || '') || note.pdf
  });
}

function editFeed(feed) {
  updateRecord('feeds', feed.id, {
    name: prompt('Feed type', feed.name) || feed.name,
    value: prompt('Nutritional value', feed.value) || feed.value,
    uses: prompt('Uses', feed.uses) || feed.uses,
    animals: prompt('Suitable animals', feed.animals) || feed.animals,
    image: prompt('Image URL', feed.image || '') || feed.image
  });
}

function deleteDisease(id) {
  deleteRecord('diseases', id);
}

function deleteDrug(id) {
  deleteRecord('drugs', id);
}

function deleteBreed(id) {
  deleteRecord('breeds', id);
}

function deleteNote(id) {
  deleteRecord('notes', id);
}

function deleteFeed(id) {
  deleteRecord('feeds', id);
}

function init() {
  renderModules();
  captureTokenFromUrl();
  wireNav();
  wireSearchButtons();
  wireSearchEnter();
  wireFilters();
  wireQuickAccess();
  wireTheme();
  wireAdminAuth();
  wireAdminForms();
  wireAdminTabs();
  wireCodePanel();
  wireAdminBot();
  wireHelpBot();
  wireHelpFloat();

  if (state.token) {
    unlockAdminUI();
  }

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'z') {
      openAdminModal();
    }
  });

  loadAll().catch((error) => {
    console.error(error);
  });
}

window.addEventListener('DOMContentLoaded', init);
