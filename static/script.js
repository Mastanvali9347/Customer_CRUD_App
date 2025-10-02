const API_BASE = 'http://127.0.0.1:5001/api';
(function () {
  "use strict";

  /* -------------------------
     Helper utilities
     ------------------------- */

  // Query selectors shorthand
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Create element with classes and attributes
  const el = (tag, opts = {}) => {
    const e = document.createElement(tag);
    if (opts.class) e.className = opts.class;
    if (opts.text) e.textContent = opts.text;
    if (opts.html) e.innerHTML = opts.html;
    if (opts.attrs) {
      for (const [k, v] of Object.entries(opts.attrs)) e.setAttribute(k, v);
    }
    return e;
  };

  // safe JSON parse
  const tryParse = (str, fallback = null) => {
    try { return JSON.parse(str); } catch (e) { return fallback; }
  };

  // generate uid
  const uid = (prefix = "") => prefix + Math.random().toString(36).slice(2, 9);

  // clamp util
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* -------------------------
     Debounce & Throttle
     ------------------------- */
  function debounce(fn, wait = 200) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function throttle(fn, wait = 200) {
    let last = 0;
    return function (...args) {
      const now = Date.now();
      if (now - last >= wait) {
        last = now;
        fn.apply(this, args);
      }
    };
  }

  /* -------------------------
     Storage layer (localStorage)
     ------------------------- */
  const STORAGE_KEY = "customer_crud_data_v1";

  function loadData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = tryParse(raw, []);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  }

  function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  // append single record
  function addRecord(record) {
    const data = loadData();
    data.push(record);
    saveData(data);
  }

  // update by id
  function updateRecord(id, updates) {
    const data = loadData();
    const idx = data.findIndex(r => r.id === id);
    if (idx === -1) return false;
    data[idx] = Object.assign({}, data[idx], updates);
    saveData(data);
    return true;
  }

  // delete by id
  function deleteRecord(id) {
    let data = loadData();
    data = data.filter(r => r.id !== id);
    saveData(data);
    return true;
  }

  /* -------------------------
     Mock data seeding
     ------------------------- */
  function seedMockData(count = 12) {
    const names = [
      ['Aman', 'Kumar'], ['Priya', 'Sharma'], ['Ravi', 'Patel'],
      ['Sneha', 'Roy'], ['Karan', 'Joshi'], ['Anita', 'Vijay'],
      ['Tarun', 'Rao'], ['Meera', 'Singh'], ['Ishaan', 'Verma'],
      ['Neha', 'Khan'], ['Vikram', 'Das'], ['Sana', 'Gill']
    ];
    const cities = ['Mumbai', 'Delhi', 'Bengaluru', 'Kolkata', 'Chennai', 'Pune', 'Hyderabad'];
    const states = ['Maharashtra', 'Delhi', 'Karnataka', 'West Bengal', 'Tamil Nadu', 'Maharashtra', 'Telangana'];
    const countries = ['India', 'India', 'India', 'India', 'India', 'India', 'India'];

    const arr = [];
    for (let i = 0; i < count; i++) {
      const idx = i % names.length;
      const id = uid('c_');
      arr.push({
        id: id,
        firstName: names[idx][0] + (i > names.length ? ('' + (i + 1)) : ''),
        lastName: names[idx][1],
        email: `${names[idx][0].toLowerCase()}${i}@example.com`,
        phone: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
        address: `${100 + i} Main Street, Apt ${i + 2}`,
        city: cities[i % cities.length],
        state: states[i % states.length],
        pincode: String(400000 + i),
        country: countries[i % countries.length],
        createdAt: Date.now() - (i * 86400000)
      });
    }
    saveData(arr);
  }

  /* -------------------------
     DOM elements
     ------------------------- */
  const navLinks = qsa('.nav-link');
  const sections = qsa('.content-section');
  const form = qs('#customerForm');
  const tableBody = qs('#tableBody');
  const saveBtn = qs('.save-btn');

  // form fields
  const fields = {
    id: null,
    firstName: qs('#firstName'),
    lastName: qs('#lastName'),
    email: qs('#email'),
    phone: qs('#phone'),
    address: qs('#address'),
    city: qs('#city'),
    state: qs('#state'),
    pincode: qs('#pincode'),
    country: qs('#country')
  };

  /* -------------------------
     UI Helpers
     ------------------------- */

  function switchSection(target) {
    // deactivate all
    navLinks.forEach(n => n.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));
    // activate selected link
    const link = navLinks.find(n => n.dataset.section === target);
    if (link) link.classList.add('active');
    // show the section
    const sec = qs(`#${target}`);
    if (sec) sec.classList.add('active');
    // focus first field on add
    if (target === 'add') {
      setTimeout(() => { fields.firstName && fields.firstName.focus(); }, 160);
    }
    // table sync
    if (target === 'list') {
      renderTable();
    }
  }

  // listen nav clicks
  navLinks.forEach(l => {
    l.addEventListener('click', (ev) => {
      ev.preventDefault();
      const target = l.dataset.section;
      if (target) switchSection(target);
    });
  });

  /* -------------------------
     Validation utilities
     ------------------------- */

  function isValidEmail(v) {
    if (!v) return false;
    // simple regex (not perfect) but good enough for UI
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function isPhone(v) {
    if (!v) return false;
    // allow digits, + and spaces/hyphens
    const cleaned = v.replace(/[\s\-()]/g, '');
    return /^[\d+]{7,15}$/.test(cleaned);
  }

  function validateForm() {
    const errors = {};
    const first = (fields.firstName && fields.firstName.value.trim()) || '';
    const last = (fields.lastName && fields.lastName.value.trim()) || '';
    const email = (fields.email && fields.email.value.trim()) || '';
    const phone = (fields.phone && fields.phone.value.trim()) || '';

    if (first.length < 2) errors.firstName = "First name too short.";
    if (last.length < 1) errors.lastName = "Last name required.";
    if (!isValidEmail(email)) errors.email = "Invalid email.";
    if (!isPhone(phone)) errors.phone = "Invalid phone number.";

    return errors;
  }

  function showFieldState(field, valid = true, message = '') {
    if (!field) return;
    field.classList.remove('input-invalid', 'input-valid');
    if (valid) {
      field.classList.add('input-valid');
      field.removeAttribute('aria-invalid');
      if (message) field.setAttribute('title', message);
    } else {
      field.classList.add('input-invalid');
      field.setAttribute('aria-invalid', 'true');
      if (message) field.setAttribute('title', message);
    }
  }

  /* -------------------------
     Form handlers
     ------------------------- */

  function populateForm(record) {
    if (!record) return clearForm();
    fields.id = record.id;
    fields.firstName.value = record.firstName || '';
    fields.lastName.value = record.lastName || '';
    fields.email.value = record.email || '';
    fields.phone.value = record.phone || '';
    fields.address.value = record.address || '';
    fields.city.value = record.city || '';
    fields.state.value = record.state || '';
    fields.pincode.value = record.pincode || '';
    fields.country.value = record.country || '';
    saveBtn.textContent = 'Update Customer';
    saveBtn.classList.add('edit-mode');
    // scroll to form
    switchSection('add');
  }

  function clearForm() {
    fields.id = null;
    Object.keys(fields).forEach(k => {
      if (k === 'id') return;
      const f = fields[k];
      if (f) f.value = '';
    });
    saveBtn.textContent = 'Save Customer';
    saveBtn.classList.remove('edit-mode');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    // validate
    const errors = validateForm();

    // show states
    showFieldState(fields.firstName, !errors.firstName, errors.firstName || '');
    showFieldState(fields.lastName, !errors.lastName, errors.lastName || '');
    showFieldState(fields.email, !errors.email, errors.email || '');
    showFieldState(fields.phone, !errors.phone, errors.phone || '');

    if (Object.keys(errors).length) {
      // show first error as toast
      notify(Object.values(errors)[0], 'error');
      return;
    }

    // build record
    const rec = {
      id: fields.id || uid('c_'),
      firstName: fields.firstName.value.trim(),
      lastName: fields.lastName.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.trim(),
      address: fields.address.value.trim(),
      city: fields.city.value.trim(),
      state: fields.state.value.trim(),
      pincode: fields.pincode.value.trim(),
      country: fields.country.value.trim(),
      updatedAt: Date.now(),
      createdAt: fields.id ? (loadData().find(r => r.id === fields.id) || {}).createdAt || Date.now() : Date.now()
    };

    if (fields.id) {
      const ok = updateRecord(fields.id, rec);
      if (ok) {
        notify('Customer updated', 'success');
      } else {
        notify('Update failed', 'error');
      }
    } else {
      addRecord(rec);
      notify('Customer added', 'success');
    }

    clearForm();
    renderTable();
    switchSection('list');
  });

  /* -------------------------
     Table rendering & interactions
     ------------------------- */

  // Sorting & filtering state
  const state = {
    sortBy: 'createdAt',
    sortDir: 'desc',
    query: '',
    page: 1,
    perPage: 8
  };

  function compare(a, b, key, dir = 'asc') {
    const av = (a[key] === undefined || a[key] === null) ? '' : a[key];
    const bv = (b[key] === undefined || b[key] === null) ? '' : b[key];
    if (typeof av === 'number' && typeof bv === 'number') {
      return dir === 'asc' ? av - bv : bv - av;
    }
    // string compare
    return dir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
  }

  function filterData(data, q) {
    if (!q) return data;
    const low = q.toLowerCase();
    return data.filter(it => (
      (it.firstName && it.firstName.toLowerCase().includes(low)) ||
      (it.lastName && it.lastName.toLowerCase().includes(low)) ||
      (it.email && it.email.toLowerCase().includes(low)) ||
      (it.phone && it.phone.toLowerCase().includes(low)) ||
      (it.city && it.city.toLowerCase().includes(low))
    ));
  }

  function paginate(data, page = 1, perPage = 8) {
    const total = data.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const p = clamp(page, 1, pages);
    const start = (p - 1) * perPage;
    const items = data.slice(start, start + perPage);
    return { items, page: p, pages, total };
  }

  function renderTable() {
    const data = loadData();
    // filter
    const filtered = filterData(data, state.query);
    // sort
    filtered.sort((a, b) => compare(a, b, state.sortBy, state.sortDir));
    // paginate
    const { items, page, pages } = paginate(filtered, state.page, state.perPage);

    // clear
    tableBody.innerHTML = '';

    // if empty show placeholder
    if (items.length === 0) {
      const row = el('tr', { html: `<td colspan="11" class="small muted">No customers found. Try adding some or seed mock data.</td>` });
      tableBody.appendChild(row);
      return;
    }

    for (const r of items) {
      const tr = document.createElement('tr');

      const tdId = el('td', { text: r.id });
      const tdFirst = el('td', { text: r.firstName });
      const tdLast = el('td', { text: r.lastName });
      const tdEmail = el('td', { text: r.email });
      const tdPhone = el('td', { text: r.phone });
      const tdAddress = el('td', { text: r.address });
      const tdCity = el('td', { text: r.city });
      const tdState = el('td', { text: r.state });
      const tdPincode = el('td', { text: r.pincode });
      const tdCountry = el('td', { text: r.country });

      // actions
      const tdActions = el('td');
      const actionsWrap = el('div', { class: 'table-actions' });

      const btnEdit = el('button', { class: 'action-btn edit', text: 'Edit' });
      btnEdit.addEventListener('click', () => {
        populateForm(r);
      });

      const btnDelete = el('button', { class: 'action-btn delete', text: 'Delete' });
      btnDelete.addEventListener('click', () => {
        confirmDialog(`Delete ${r.firstName} ${r.lastName}?`, () => {
          deleteRecord(r.id);
          notify('Customer deleted', 'success');
          renderTable();
        });
      });

      const btnView = el('button', { class: 'action-btn', text: 'View' });
      btnView.addEventListener('click', () => {
        showDetailModal(r);
      });

      actionsWrap.appendChild(btnView);
      actionsWrap.appendChild(btnEdit);
      actionsWrap.appendChild(btnDelete);
      tdActions.appendChild(actionsWrap);

      tr.appendChild(tdId);
      tr.appendChild(tdFirst);
      tr.appendChild(tdLast);
      tr.appendChild(tdEmail);
      tr.appendChild(tdPhone);
      tr.appendChild(tdAddress);
      tr.appendChild(tdCity);
      tr.appendChild(tdState);
      tr.appendChild(tdPincode);
      tr.appendChild(tdCountry);
      tr.appendChild(tdActions);

      tableBody.appendChild(tr);
    }

    // render pagination controls (simple)
    renderPagination(pages, page);
  }

  // pagination controls below table (inline)
  function renderPagination(totalPages, currentPage) {
    // remove previous pager if present
    const existing = qs('#pager');
    if (existing) existing.remove();

    const pager = el('div', { attrs: { id: 'pager' }, class: 'mt-6 d-flex items-center' });
    pager.style.gap = '8px';

    const info = el('div', { class: 'muted small', text: `Page ${currentPage} of ${totalPages}` });
    pager.appendChild(info);

    // prev
    const prev = el('button', { class: 'action-btn', text: 'Prev' });
    prev.disabled = currentPage <= 1;
    prev.addEventListener('click', () => {
      state.page = Math.max(1, currentPage - 1);
      renderTable();
    });
    pager.appendChild(prev);

    // next
    const next = el('button', { class: 'action-btn', text: 'Next' });
    next.disabled = currentPage >= totalPages;
    next.addEventListener('click', () => {
      state.page = Math.min(totalPages, currentPage + 1);
      renderTable();
    });
    pager.appendChild(next);

    // insert after table
    const tableCard = qs('.table-card');
    if (tableCard) tableCard.appendChild(pager);
  }

  /* -------------------------
     Modal & Dialog helpers
     ------------------------- */

  function buildModal(contentNode, opts = {}) {
    // backdrop
    let backdrop = qs('.modal-backdrop');
    if (!backdrop) {
      backdrop = el('div', { class: 'modal-backdrop' });
      document.body.appendChild(backdrop);
    } else {
      backdrop.innerHTML = '';
    }
    const modal = el('div', { class: 'modal' });
    modal.appendChild(contentNode);
    backdrop.appendChild(modal);

    // open
    requestAnimationFrame(() => backdrop.classList.add('open'));
    // close when clicking outside
    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop) closeModal();
    }, { once: false });

    return {
      backdrop,
      modal,
      close: closeModal
    };

    function closeModal() {
      backdrop.classList.remove('open');
      setTimeout(() => {
        if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      }, 260);
    }
  }

  function confirmDialog(message, onOk) {
    const wrap = el('div');
    const h = el('h3', { text: message });
    const controls = el('div', { class: 'd-flex', html: '' });
    controls.style.gap = '8px';
    const ok = el('button', { class: 'save-btn', text: 'Yes, Delete' });
    const cancel = el('button', { class: 'action-btn', text: 'Cancel' });
    controls.appendChild(ok);
    controls.appendChild(cancel);
    wrap.appendChild(h);
    wrap.appendChild(controls);

    const modalRef = buildModal(wrap);
    cancel.addEventListener('click', () => modalRef.close());
    ok.addEventListener('click', () => {
      modalRef.close();
      setTimeout(() => { onOk && onOk(); }, 80);
    });
  }

  function showDetailModal(record) {
    const wrap = el('div');
    wrap.innerHTML = `
      <h2>${escapeHtml(record.firstName)} ${escapeHtml(record.lastName)}</h2>
      <p class="small muted">Email: ${escapeHtml(record.email)} • Phone: ${escapeHtml(record.phone)}</p>
      <div class="card mt-4">
        <div class="profile">
          <div class="avatar">${escapeHtml((record.firstName || '')[0] || '')}</div>
          <div>
            <div><strong>Address</strong></div>
            <div class="small">${escapeHtml(record.address)}</div>
            <div class="small muted">${escapeHtml(record.city)}, ${escapeHtml(record.state)} - ${escapeHtml(record.pincode)}</div>
          </div>
        </div>
      </div>
      <div class="mt-6">
        <button id="modalEdit" class="action-btn edit">Edit</button>
        <button id="modalClose" class="action-btn">Close</button>
      </div>
    `;
    const modalRef = buildModal(wrap);

    qs('#modalClose', wrap).addEventListener('click', () => modalRef.close());
    qs('#modalEdit', wrap).addEventListener('click', () => {
      modalRef.close();
      populateForm(record);
    });
  }

  /* -------------------------
     Notifications (toasts)
     ------------------------- */

  const TOAST_CONTAINER_ID = '__toast_container__';
  function ensureToastContainer() {
    let c = qs(`#${TOAST_CONTAINER_ID}`);
    if (!c) {
      c = el('div', { attrs: { id: TOAST_CONTAINER_ID } });
      c.style.position = 'fixed';
      c.style.right = '20px';
      c.style.bottom = '20px';
      c.style.zIndex = 99999;
      c.style.display = 'flex';
      c.style.flexDirection = 'column';
      c.style.gap = '10px';
      document.body.appendChild(c);
    }
    return c;
  }

  function notify(message = '', type = 'info', opts = {}) {
    const container = ensureToastContainer();
    const id = uid('t_');
    const item = el('div', { class: 'notification', text: message });
    item.id = id;
    item.style.transition = 'transform 220ms ease, opacity 220ms ease';
    if (type === 'success') item.style.borderLeft = '4px solid var(--success)';
    if (type === 'error') item.style.borderLeft = '4px solid var(--danger)';
    if (type === 'warning') item.style.borderLeft = '4px solid var(--warning)';
    container.appendChild(item);
    setTimeout(() => {
      item.style.transform = 'translateY(-8px)';
      item.style.opacity = '0';
    }, opts.duration || 2400);
    setTimeout(() => {
      if (item && item.parentNode) item.parentNode.removeChild(item);
    }, (opts.duration || 2400) + 320);
  }

  /* -------------------------
     CSV Export / Import
     ------------------------- */

  function exportCSV(filename = 'customers.csv') {
    const data = loadData();
    if (!data.length) {
      notify('No data to export', 'warning');
      return;
    }
    // build CSV header
    const keys = ['id', 'firstName', 'lastName', 'email', 'phone', 'address', 'city', 'state', 'pincode', 'country', 'createdAt', 'updatedAt'];
    const rows = [keys.join(',')];
    data.forEach(r => {
      const row = keys.map(k => {
        const v = r[k] === undefined || r[k] === null ? '' : String(r[k]);
        // escape quotes
        return `"${v.replace(/"/g, '""')}"`;
      }).join(',');
      rows.push(row);
    });
    const csv = rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { attrs: { href: url, download: filename } });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Exported CSV', 'success');
  }

  function importCSV(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      const text = e.target.result;
      parseCSV(text);
    };
    reader.readAsText(file);
  }

  function parseCSV(text) {
    // very simple CSV parser: split by lines then commas, handle quoted fields
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (!lines.length) return;
    const header = parseCSVLine(lines[0]);
    const items = [];
    for (let i = 1; i < lines.length; i++) {
      const row = parseCSVLine(lines[i]);
      if (row.length !== header.length) continue;
      const obj = {};
      for (let j = 0; j < header.length; j++) {
        obj[header[j]] = row[j];
      }
      // ensure id exists
      if (!obj.id) obj.id = uid('c_');
      items.push(obj);
    }
    if (items.length) {
      saveData(items);
      notify('Imported CSV', 'success');
      renderTable();
    } else {
      notify('No valid rows found', 'warning');
    }
  }

  function parseCSVLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  /* -------------------------
     Utility: escapeHtml
     ------------------------- */
  function escapeHtml(s) {
    if (s === undefined || s === null) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* -------------------------
     Search + sort controls
     ------------------------- */
  // create search / sort UI in table-card header
  function initControls() {
    const tableCard = qs('.table-card');
    if (!tableCard) return;

    const controls = el('div', { class: 'd-flex items-center', html: '' });
    controls.style.gap = '12px';
    controls.style.marginBottom = '12px';

    // search input
    const search = el('input', { attrs: { placeholder: 'Search name, email, city...' } });
    search.style.padding = '8px 12px';
    search.style.borderRadius = '10px';
    search.style.minWidth = '220px';
    search.addEventListener('input', debounce(function (ev) {
      state.query = ev.target.value.trim();
      state.page = 1;
      renderTable();
    }, 250));
    controls.appendChild(search);

    // sort select
    const sortSelect = el('select');
    const options = [
      ['createdAt', 'Newest'],
      ['firstName', 'First Name'],
      ['lastName', 'Last Name'],
      ['city', 'City']
    ];
    options.forEach(([k, label]) => {
      const o = el('option', { text: label, attrs: { value: k } });
      if (k === state.sortBy) o.selected = true;
      sortSelect.appendChild(o);
    });
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderTable();
    });
    controls.appendChild(sortSelect);

    // sort direction toggle
    const dirBtn = el('button', { class: 'action-btn', text: 'Toggle Dir' });
    dirBtn.addEventListener('click', () => {
      state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      renderTable();
    });
    controls.appendChild(dirBtn);

    // seed mock data
    const seedBtn = el('button', { class: 'action-btn', text: 'Seed Data' });
    seedBtn.addEventListener('click', () => {
      seedMockData(12);
      notify('Mock data seeded', 'success');
      renderTable();
    });
    controls.appendChild(seedBtn);

    // import input
    const importInput = el('input', { attrs: { type: 'file', accept: '.csv' } });
    importInput.addEventListener('change', (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (f) importCSV(f);
    });
    controls.appendChild(importInput);

    // export button
    const exportBtn = el('button', { class: 'action-btn', text: 'Export CSV' });
    exportBtn.addEventListener('click', () => exportCSV());
    controls.appendChild(exportBtn);

    // clear storage
    const clearBtn = el('button', { class: 'action-btn', text: 'Clear All' });
    clearBtn.addEventListener('click', () => {
      confirmDialog('Clear all customer data?', () => {
        saveData([]);
        notify('All data cleared', 'success');
        renderTable();
      });
    });
    controls.appendChild(clearBtn);

    tableCard.insertBefore(controls, tableCard.querySelector('table'));
  }

  /* -------------------------
     Accessibility & key shortcuts
     ------------------------- */
  function initShortcuts() {
    window.addEventListener('keydown', (ev) => {
      // ctrl+/
      if (ev.ctrlKey && ev.key === '/') {
        ev.preventDefault();
        notify('Keyboard shortcut: Save form (Ctrl+S), Toggle Add (Ctrl+A)', 'info');
      }
      if (ev.ctrlKey && ev.key.toLowerCase() === 'a') {
        ev.preventDefault();
        switchSection('add');
      }
      if (ev.ctrlKey && ev.key.toLowerCase() === 'l') {
        ev.preventDefault();
        switchSection('list');
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
        ev.preventDefault();
        // submit form
        const submit = form.querySelector('[type="submit"]');
        if (submit) submit.click();
      }
    });
  }

  /* -------------------------
     Small visual helpers: animated placeholder fill
     ------------------------- */
  function animateProgress(elSelector, percent = 0) {
    const p = qs(elSelector);
    if (!p) return;
    const bar = p.querySelector('.bar');
    if (!bar) return;
    bar.style.width = clamp(percent, 0, 100) + '%';
  }

  /* -------------------------
     Sanitization & small utils
     ------------------------- */
  function normalizePhone(v) {
    if (!v) return '';
    return v.replace(/[^\d+]/g, '');
  }

  /* -------------------------
     Initialize on load
     ------------------------- */
  function init() {
    // initial section
    switchSection('home');

    // init controls
    initControls();

    // bind small extras
    initShortcuts();

    // initial render
    renderTable();

    // update progress demo
    animateProgress('.progress', 55);

    // attach small event for live validation (optional)
    if (fields.email) {
      fields.email.addEventListener('input', debounce((ev) => {
        showFieldState(fields.email, isValidEmail(ev.target.value), isValidEmail(ev.target.value) ? '' : 'Please enter a valid email');
      }, 300));
    }

    if (fields.phone) {
      fields.phone.addEventListener('input', throttle((ev) => {
        const ok = isPhone(ev.target.value);
        showFieldState(fields.phone, ok, ok ? '' : 'Invalid phone');
      }, 300));
    }
  }

  // run init on DOMContentLoaded
  document.addEventListener('DOMContentLoaded', init);

  /* -------------------------
     Additional helper functions and extra code to make file long (educational)
     - Small local testing functions
     ------------------------- */

  // quick in-console dump of data
  window._dumpCustomers = function () {
    console.table(loadData());
  };

  // get customer by id
  window._getCustomer = function (id) {
    const data = loadData();
    return data.find(d => d.id === id);
  };

  // tiny client-side matcher example
  window._search = function (q) {
    state.query = q || '';
    renderTable();
  };

  // example of programmatic add
  window._addSample = function () {
    const id = uid('c_');
    const rec = {
      id,
      firstName: 'Auto',
      lastName: 'User',
      email: `auto${Date.now()}@example.com`,
      phone: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
      address: 'Auto street 1',
      city: 'AutoCity',
      state: 'AutoState',
      pincode: '000000',
      country: 'India',
      createdAt: Date.now()
    };
    addRecord(rec);
    notify('Sample added', 'success');
    renderTable();
  };

  // expose some functions (for debugging)
  window._CRUD = {
    loadData,
    saveData,
    addRecord,
    updateRecord,
    deleteRecord,
    seedMockData,
    exportCSV,
    importCSV
  };

  /* -----------------------------------------------------------------------
     A few extra helper functions repeated to extend script length and give examples
     ----------------------------------------------------------------------- */

  // Simple debounce variant that returns a promise that resolves after timeout
  function sleep(ms = 200) {
    return new Promise(res => setTimeout(res, ms));
  }

  // an async function to simulate a fake API call
  async function fakeApiCall(data, ms = 400) {
    await sleep(ms);
    // simulate possible error
    if (Math.random() < 0.02) throw new Error('Network');
    return { status: 'ok', data };
  }

  // small demo: save via fake API then persist locally
  async function saveToServerThenLocal(record) {
    try {
      const res = await fakeApiCall(record, 500);
      if (res && res.status === 'ok') {
        addRecord(record);
        notify('Saved to server (simulated) and local', 'success');
        renderTable();
      }
    } catch (err) {
      notify('Server save failed, saving locally', 'warning');
      addRecord(record);
      renderTable();
    }
  }

  // apply CSS animation class for a short time
  function pulse(element, cls = 'lift-hover', time = 360) {
    if (!element) return;
    element.classList.add(cls);
    setTimeout(() => element.classList.remove(cls), time);
  }

  /* -----------------------------------------------------------------------
     End — big file with many useful utilities and features.
     You can trim or modularize this into multiple files:
     - ui.js (modals, toasts)
     - store.js (storage functions)
     - forms.js (validation + form handlers)
     - table.js (render/pagination)
     ----------------------------------------------------------------------- */

})();
