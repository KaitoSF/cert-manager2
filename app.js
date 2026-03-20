// ==========================================
// 1. Storage & State
// ==========================================
const STORE_KEY = 'certManagerData';
let certData = loadData();
let sortableInstances = [];

// Initial mock data if empty
if (certData.length === 0) {
    certData = [
        { id: generateId(), name: "AWS Certified Solutions Architect", issuer: "Amazon Web Services", parentId: "", exp: "2028-05-01", acq: "2025-05-01", url: "https://aws.amazon.com", notes: "基本資格", order: 0 },
        { id: generateId(), name: "AWS Certified Developer", issuer: "Amazon Web Services", parentId: "", exp: "2027-06-15", acq: "2024-06-15", url: "", notes: "", order: 1 }
    ];
    saveData(certData);
}

function loadData() {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : [];
}

function saveData(data) {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
    certData = data;
}

function generateId() {
    return 'cert_' + Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// ==========================================
// 2. DOM Elements
// ==========================================
const DOM = {
    // Controls
    controls: document.querySelectorAll('.control-box'),
    searchBox: document.getElementById('search-box'),
    searchInput: document.getElementById('search-input'),
    searchSuggest: document.getElementById('search-suggest'),
    
    filterBox: document.getElementById('filter-box'),
    filterType: document.getElementById('filter-type'),
    filterValue: document.getElementById('filter-value'),
    
    sortBox: document.getElementById('sort-box'),
    sortType: document.getElementById('sort-type'),
    
    // Lists
    certList: document.getElementById('cert-list'),
    emptyState: document.getElementById('empty-state'),
    
    // Buttons
    btnAdd: document.getElementById('btn-add'),
    
    // Modals
    modalDetail: document.getElementById('modal-detail'),
    modalForm: document.getElementById('modal-form'),
    modalConfirm: document.getElementById('modal-confirm'),
    
    // Form
    certForm: document.getElementById('cert-form'),
    formTitle: document.getElementById('form-title'),
    entryParent: document.getElementById('entry-parent'),
    
    // Detail View
    detName: document.getElementById('det-name'),
    detIssuer: document.getElementById('det-issuer'),
    detExp: document.getElementById('det-exp'),
    detAcq: document.getElementById('det-acq'),
    detUrl: document.getElementById('det-url'),
    detUrlRow: document.getElementById('det-url-row'),
    detNotes: document.getElementById('det-notes'),
};

let currentCertId = null; // Used for edit/delete

// ==========================================
// 3. UI Controls (Expandable icons)
// ==========================================
document.addEventListener('click', (e) => {
    // Handle opening control boxes
    const clickedBox = e.target.closest('.control-box');
    const clickedSuggest = e.target.closest('.suggest-list');
    
    if (clickedBox) {
        // Toggle this box
        const wasActive = clickedBox.classList.contains('active');
        
        // If clicking on outside the input/select part but inside box, just toggle active
        // Actually, let's keep it active if clicking inside
        if (!wasActive && e.target.closest('.icon-toggle')) {
            DOM.controls.forEach(b => b.classList.remove('active'));
            clickedBox.classList.add('active');
            if(clickedBox === DOM.searchBox) DOM.searchInput.focus();
        } else if (e.target.closest('.icon-toggle')) {
            clickedBox.classList.remove('active');
        }
    } else if (!clickedSuggest) {
        // Close all if clicked outside
        DOM.controls.forEach(b => b.classList.remove('active'));
    }
});

// ==========================================
// 4. Render Logic
// ==========================================

function getProcessedData() {
    let data = [...certData];
    
    // Filter
    const fType = DOM.filterType.value;
    const fVal = DOM.filterValue.value.toLowerCase();
    
    if (fType && fVal) {
        data = data.filter(c => {
            if (fType === 'name') return c.name.toLowerCase().includes(fVal);
            if (fType === 'issuer') return (c.issuer || '').toLowerCase().includes(fVal);
            if (fType === 'expYear') return (c.exp || '').startsWith(fVal);
            return true;
        });
    }
    
    // Sort
    const sType = DOM.sortType.value;
    if (sType !== 'manual') {
        const [field, dir] = sType.split('_');
        data.sort((a, b) => {
            let valA = a[field] || '';
            let valB = b[field] || '';
            if (valA < valB) return dir === 'asc' ? -1 : 1;
            if (valA > valB) return dir === 'asc' ? 1 : -1;
            return 0;
        });
    } else {
        // Manual sort respects the specific user order
        data.sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    
    return data;
}

function renderList() {
    const data = getProcessedData();
    DOM.certList.innerHTML = '';
    
    if (certData.length === 0) {
        DOM.emptyState.classList.remove('hidden');
        return;
    } else {
        DOM.emptyState.classList.add('hidden');
    }
    
    // Map data logically by parent
    const parentMap = {};
    const orphans = []; // items whose parent is not empty but parent doesn't exist
    
    // Build quick lookup
    const idMap = new Set(data.map(c => c.id));
    
    data.forEach(c => {
        if (!c.parentId || !idMap.has(c.parentId)) {
            orphans.push(c);
        } else {
            if(!parentMap[c.parentId]) parentMap[c.parentId] = [];
            parentMap[c.parentId].push(c);
        }
    });
    
    // Render
    orphans.forEach(cert => {
        const el = createCertElement(cert, parentMap[cert.id]);
        DOM.certList.appendChild(el);
    });
    
    // Initialize SortableJS
    // Destroy previous instances
    sortableInstances.forEach(inst => inst.destroy());
    sortableInstances = [];

    if (DOM.sortType.value === 'manual' && (!DOM.filterType.value || !DOM.filterValue.value)) {
        const containers = [DOM.certList, ...document.querySelectorAll('.children-container')];
        containers.forEach(container => {
            const inst = new Sortable(container, {
                animation: 150,
                handle: '.drag-handle',
                ghostClass: 'sortable-ghost',
                onEnd: function (evt) {
                    // Re-calculate order for this specific container
                    const currentContainer = evt.to;
                    const newOrderIds = Array.from(currentContainer.children).map(c => c.dataset.id);
                    // Update `order` in original certData array
                    newOrderIds.forEach((id, index) => {
                        const item = certData.find(c => c.id === id);
                        if(item) item.order = index;
                    });
                    saveData(certData);
                }
            });
            sortableInstances.push(inst);
        });
    }
}

function createCertElement(cert, children = []) {
    const group = document.createElement('div');
    group.className = 'cert-group';
    group.dataset.id = cert.id;
    
    // Has children?
    const hasChildren = children && children.length > 0;
    
    const wrapper = document.createElement('div');
    wrapper.className = 'cert-item';
    
    // Left Controls (Toggle & Drag)
    const leftControls = document.createElement('div');
    leftControls.className = 'cert-left-controls';
    
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'toggle-child ' + (hasChildren ? '' : 'hidden-icon');
    toggleBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    toggleBtn.title = "開閉トグル";
    
    const dragHandle = document.createElement('div');
    dragHandle.className = 'drag-handle';
    dragHandle.innerHTML = '<i class="fa-solid fa-grip-vertical"></i>';
    
    leftControls.appendChild(toggleBtn);
    leftControls.appendChild(dragHandle);
    wrapper.appendChild(leftControls);
    
    // Content
    const content = document.createElement('div');
    content.className = 'cert-content';
    
    const isParent = !cert.parentId;
    const childBadge = isParent ? `<span class="child-count-badge">子資格: ${children ? children.length : 0}</span>` : '';

    content.innerHTML = `
        <div class="cert-name-row">
            <div class="cert-name">${cert.name}</div>
            ${childBadge}
        </div>
        <div class="cert-meta">
            ${cert.issuer ? `<span><i class="fa-solid fa-building"></i> ${cert.issuer}</span>` : ''}
            ${cert.exp ? `<span><i class="fa-regular fa-clock"></i> ${cert.exp}</span>` : ''}
        </div>
    `;
    
    content.addEventListener('click', () => openDetail(cert));
    wrapper.appendChild(content);
    
    group.appendChild(wrapper);
    
    // Append children if any
    let childrenContainer = null;
    if (hasChildren) {
        childrenContainer = document.createElement('div');
        childrenContainer.className = 'children-container hidden';
        children.forEach(child => {
            const childEl = createCertElement(child, parentMapGlobalLookup(child.id));
            childrenContainer.appendChild(childEl);
        });
        group.appendChild(childrenContainer);
        
        toggleBtn.addEventListener('click', () => {
            toggleBtn.classList.toggle('expanded');
            childrenContainer.classList.toggle('hidden');
        });
    }
    
    return group;
}

function parentMapGlobalLookup(parentId) {
    return certData.filter(c => c.parentId === parentId);
}

// ==========================================
// 5. Search Logic (Suggest)
// ==========================================
DOM.searchInput.addEventListener('input', (e) => {
    const val = e.target.value.toLowerCase().trim();
    DOM.searchSuggest.innerHTML = '';
    
    if (!val) {
        DOM.searchSuggest.classList.add('hidden');
        renderList(); // reset view
        return;
    }
    
    const matches = certData.filter(c => c.name.toLowerCase().includes(val) || (c.issuer && c.issuer.toLowerCase().includes(val)));
    
    if (matches.length > 0) {
        matches.forEach(m => {
            const li = document.createElement('li');
            li.textContent = m.name + (m.issuer ? ` (${m.issuer})` : '');
            li.addEventListener('click', () => {
                DOM.searchInput.value = m.name;
                DOM.searchSuggest.classList.add('hidden');
                // Temporarily filter main view
                DOM.filterType.value = 'name';
                DOM.filterValue.value = m.name;
                renderList();
            });
            DOM.searchSuggest.appendChild(li);
        });
        DOM.searchSuggest.classList.remove('hidden');
    } else {
        DOM.searchSuggest.classList.add('hidden');
    }
    
    // Live simple filter
    DOM.filterType.value = 'name';
    DOM.filterValue.value = val;
    renderList();
});

// Other listeners for render update
DOM.filterType.addEventListener('change', renderList);
DOM.filterValue.addEventListener('input', renderList);
DOM.sortType.addEventListener('change', renderList);

// ==========================================
// 6. Modal Interactions
// ==========================================

function openDetail(cert) {
    currentCertId = cert.id;
    DOM.detName.textContent = cert.name;
    DOM.detIssuer.textContent = cert.issuer || '未登録';
    DOM.detExp.textContent = cert.exp || '無期限';
    DOM.detAcq.textContent = cert.acq || '未登録';
    
    if (cert.url) {
        DOM.detUrl.href = cert.url;
        DOM.detUrl.textContent = "リンクを開く";
        DOM.detUrlRow.classList.remove('hidden');
    } else {
        DOM.detUrlRow.classList.add('hidden');
    }
    
    DOM.detNotes.textContent = cert.notes || 'なし';
    
    DOM.modalDetail.classList.remove('hidden');
}

document.getElementById('btn-close-detail').addEventListener('click', () => {
    DOM.modalDetail.classList.add('hidden');
});

// Update Parent Dropdown options
function updateParentOptions(excludeId = null) {
    DOM.entryParent.innerHTML = '<option value="">なし</option>';
    certData.forEach(c => {
        if (c.id !== excludeId && !c.parentId) { // Prevent setting itself as parent and exclude sub-certs
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.name;
            DOM.entryParent.appendChild(opt);
        }
    });
}

// Add New
DOM.btnAdd.addEventListener('click', () => {
    // Check if adding the very first certification
    if (certData.length === 0) {
        // Just hide empty state visually and open modal
    }
    DOM.formTitle.textContent = "資格を追加";
    DOM.certForm.reset();
    document.getElementById('entry-id').value = '';
    updateParentOptions();
    DOM.modalForm.classList.remove('hidden');
});

// Edit
document.getElementById('btn-edit').addEventListener('click', () => {
    const cert = certData.find(c => c.id === currentCertId);
    if (!cert) return;
    
    DOM.formTitle.textContent = "資格を編集";
    document.getElementById('entry-id').value = cert.id;
    document.getElementById('entry-name').value = cert.name;
    document.getElementById('entry-issuer').value = cert.issuer || '';
    updateParentOptions(cert.id);
    document.getElementById('entry-parent').value = cert.parentId || '';
    document.getElementById('entry-exp').value = cert.exp || '';
    document.getElementById('entry-acq').value = cert.acq || '';
    document.getElementById('entry-url').value = cert.url || '';
    document.getElementById('entry-notes').value = cert.notes || '';
    
    DOM.modalDetail.classList.add('hidden');
    DOM.modalForm.classList.remove('hidden');
});

document.getElementById('btn-close-form').addEventListener('click', () => {
    DOM.modalForm.classList.add('hidden');
});

// Form Submit
DOM.certForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const idObj = document.getElementById('entry-id').value;
    const isEdit = !!idObj;
    
    const newDoc = {
        id: isEdit ? idObj : generateId(),
        name: document.getElementById('entry-name').value.trim(),
        issuer: document.getElementById('entry-issuer').value.trim(),
        parentId: document.getElementById('entry-parent').value,
        exp: document.getElementById('entry-exp').value,
        acq: document.getElementById('entry-acq').value,
        url: document.getElementById('entry-url').value.trim(),
        notes: document.getElementById('entry-notes').value.trim(),
    };
    
    if (isEdit) {
        // Preserver order
        const exist = certData.find(c => c.id === idObj);
        if(exist) newDoc.order = exist.order;
        certData = certData.map(c => c.id === idObj ? newDoc : c);
    } else {
        newDoc.order = certData.length;
        certData.push(newDoc);
    }
    
    saveData(certData);
    renderList();
    DOM.modalForm.classList.add('hidden');
});

// Delete Flow
document.getElementById('btn-delete').addEventListener('click', () => {
    DOM.modalConfirm.classList.remove('hidden');
});

document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
    DOM.modalConfirm.classList.add('hidden');
});

document.getElementById('btn-confirm-delete').addEventListener('click', () => {
    // Delete target and remove any parent bindings
    certData = certData.filter(c => c.id !== currentCertId);
    certData.forEach(c => {
        if (c.parentId === currentCertId) c.parentId = ""; // unorphan
    });
    
    saveData(certData);
    renderList();
    
    DOM.modalConfirm.classList.add('hidden');
    DOM.modalDetail.classList.add('hidden');
});

// ==========================================
// 7. PWA Status
// ==========================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('SW registered!', reg))
            .catch(err => console.log('SW registration failed', err));
    });
}

// Initial Render
renderList();
