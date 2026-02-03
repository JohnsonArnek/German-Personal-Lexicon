document.addEventListener('DOMContentLoaded', () => {
  initWorkspaces(); 

  // Main Controls
  document.getElementById('save-btn').addEventListener('click', addManualWord);
  document.getElementById('search-input').addEventListener('keyup', filterLibrary);
  
  // Workspace
  document.getElementById('workspace-select').addEventListener('change', changeWorkspace);
  document.getElementById('add-workspace-btn').addEventListener('click', createWorkspace);

  // Detail View
  document.getElementById('close-profile-btn').addEventListener('click', closeProfile);
  document.getElementById('save-profile-btn').addEventListener('click', saveProfileData);
  
  // Enter key support for inputs
  document.getElementById('english-input').addEventListener('keydown', (e) => {
    if(e.key === 'Enter') addManualWord();
  });
});

// ==========================================
// 1. WORKSPACE LOGIC (e.g. A1, A2, Travel)
// ==========================================
let currentWorkspace = "General";

function initWorkspaces() {
  chrome.storage.local.get(['workspaces', 'lastWorkspace'], (result) => {
    const workspaces = result.workspaces || ["General"];
    const lastUsed = result.lastWorkspace || "General";
    
    updateWorkspaceDropdown(workspaces, lastUsed);
    currentWorkspace = lastUsed;
    loadLibrary(); 
  });
}

function updateWorkspaceDropdown(list, selected) {
  const select = document.getElementById('workspace-select');
  select.innerHTML = '';
  list.forEach(ws => {
    const option = document.createElement('option');
    option.value = ws;
    option.textContent = ws;
    if (ws === selected) option.selected = true;
    select.appendChild(option);
  });
}

function changeWorkspace(e) {
  currentWorkspace = e.target.value;
  chrome.storage.local.set({ lastWorkspace: currentWorkspace });
  loadLibrary();
}

function createWorkspace() {
  const name = prompt("New Collection Name (e.g. 'Business German', 'Slang'):");
  if (!name) return;
  
  chrome.storage.local.get(['workspaces'], (result) => {
    const list = result.workspaces || ["General"];
    if (!list.includes(name)) {
      list.push(name);
      chrome.storage.local.set({ workspaces: list, lastWorkspace: name }, () => {
        currentWorkspace = name;
        updateWorkspaceDropdown(list, name);
        loadLibrary();
      });
    }
  });
}

// ==========================================
// 2. ADD WORD LOGIC
// ==========================================

function addManualWord() {
  const german = document.getElementById('german-input').value.trim();
  const english = document.getElementById('english-input').value.trim();
  const article = document.getElementById('article-select').value;
  const category = document.getElementById('category-input').value.trim();

  if (!german) {
    alert("Please enter a German word.");
    return;
  }

  // Generate a simple ID based on timestamp
  const newWord = {
    id: Date.now().toString(),
    german: german,
    english: english,
    article: article,
    category: category || "Unsorted",
    workspace: currentWorkspace,
    mastery: 1, // 1 to 5
    notes: "",
    lastReview: Date.now()
  };

  chrome.storage.local.get(['words'], (result) => {
    let words = result.words || [];
    words.push(newWord);
    
    chrome.storage.local.set({words: words}, () => {
      // Clear main inputs, leave category for rapid entry
      document.getElementById('german-input').value = '';
      document.getElementById('english-input').value = '';
      document.getElementById('article-select').value = '';
      document.getElementById('german-input').focus();
      
      loadLibrary();
    });
  });
}

// ==========================================
// 3. RENDER LIBRARY
// ==========================================

function loadLibrary() {
  chrome.storage.local.get(['words'], (result) => {
    const list = document.getElementById('library');
    list.innerHTML = '';
    
    const allWords = result.words || [];
    
    // Filter for current workspace
    const workspaceWords = allWords.filter(w => w.workspace === currentWorkspace);

    // Group by Category
    const categories = {};
    workspaceWords.forEach(w => {
      const cat = w.category || "Unsorted";
      if (!categories[cat]) categories[cat] = [];
      categories[cat].push(w);
    });

    // Render Groups
    Object.keys(categories).sort().forEach(catName => {
      const details = document.createElement('details');
      details.open = true;
      details.className = 'folder-group';
      
      const summary = document.createElement('summary');
      summary.textContent = `${catName} (${categories[catName].length})`;
      details.appendChild(summary);

      // Sort: Lowest Mastery first (Study priority), then Alphabetical
      const sortedWords = categories[catName].sort((a, b) => {
        if (a.mastery !== b.mastery) return a.mastery - b.mastery;
        return a.german.localeCompare(b.german);
      });

      sortedWords.forEach(word => {
        details.appendChild(createWordCard(word));
      });
      list.appendChild(details);
    });
    
    filterLibrary(); // Re-apply search if exists
  });
}

function createWordCard(word) {
  const div = document.createElement('div');
  
  // Determine border color based on mastery
  let masteryClass = 'mastery-low';
  if (word.mastery >= 3) masteryClass = 'mastery-mid';
  if (word.mastery >= 5) masteryClass = 'mastery-high';

  div.className = `word-card ${masteryClass}`;
  div.dataset.searchData = `${word.german} ${word.english} ${word.notes}`.toLowerCase();

  // Color code article
  let articleHtml = '';
  if (word.article) {
    articleHtml = `<span class="art-${word.article}">${word.article}</span> `;
  }

  div.innerHTML = `
    <div class="word-main">
      <div class="word-line">${articleHtml}${word.german}</div>
      <div class="translation-line">${word.english}</div>
      ${word.notes ? `<span class="example-line">📝 ${word.notes}</span>` : ''}
    </div>
    <div class="word-controls">
      <button class="icon-btn info-btn" title="Edit / Add Example">✏️</button>
      
      <select class="rank-select" title="Mastery Level">
        <option value="1" ${word.mastery == 1 ? 'selected' : ''}>1</option>
        <option value="2" ${word.mastery == 2 ? 'selected' : ''}>2</option>
        <option value="3" ${word.mastery == 3 ? 'selected' : ''}>3</option>
        <option value="4" ${word.mastery == 4 ? 'selected' : ''}>4</option>
        <option value="5" ${word.mastery == 5 ? 'selected' : ''}>5</option>
      </select>
      
      <button class="icon-btn delete-btn" title="Delete">×</button>
    </div>
  `;

  // Listeners
  div.querySelector('.info-btn').addEventListener('click', () => openProfile(word));
  
  div.querySelector('.rank-select').addEventListener('change', (e) => {
    updateWord(word.id, { mastery: parseInt(e.target.value), lastReview: Date.now() });
  });
  
  div.querySelector('.delete-btn').addEventListener('click', () => {
    if (confirm(`Delete "${word.german}"?`)) deleteWord(word.id);
  });

  return div;
}

// ==========================================
// 4. UTILITIES
// ==========================================

function updateWord(id, changes) {
  chrome.storage.local.get(['words'], (result) => {
    const words = result.words;
    const index = words.findIndex(w => w.id === id);
    if (index > -1) {
      words[index] = { ...words[index], ...changes };
      chrome.storage.local.set({words: words}, loadLibrary);
    }
  });
}

function deleteWord(id) {
  chrome.storage.local.get(['words'], (result) => {
    const words = result.words.filter(w => w.id !== id);
    chrome.storage.local.set({words: words}, loadLibrary);
  });
}

function filterLibrary() {
  const query = document.getElementById('search-input').value.toLowerCase();
  const groups = document.querySelectorAll('.folder-group');
  
  document.querySelectorAll('.word-card').forEach(el => {
    el.classList.toggle('hidden', !el.dataset.searchData.includes(query));
  });
  
  groups.forEach(g => {
    // Hide group if all children are hidden
    g.style.display = g.querySelectorAll('.word-card:not(.hidden)').length ? 'block' : 'none';
  });
}

// ==========================================
// 5. EDIT / PROFILE VIEW
// ==========================================
function openProfile(word) {
  document.getElementById('library-view').classList.add('hidden');
  document.getElementById('detail-view').classList.remove('hidden');
  
  document.getElementById('detail-id').value = word.id;
  document.getElementById('detail-german').value = word.german;
  document.getElementById('detail-english').value = word.english;
  document.getElementById('detail-article').value = word.article || "";
  document.getElementById('detail-notes').value = word.notes || "";
}

function closeProfile() {
  document.getElementById('detail-view').classList.add('hidden');
  document.getElementById('library-view').classList.remove('hidden');
}

function saveProfileData() {
  const id = document.getElementById('detail-id').value;
  updateWord(id, {
    german: document.getElementById('detail-german').value,
    english: document.getElementById('detail-english').value,
    article: document.getElementById('detail-article').value,
    notes: document.getElementById('detail-notes').value
  });
  closeProfile();
}