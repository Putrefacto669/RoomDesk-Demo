
document.addEventListener('DOMContentLoaded', () => {

    // ============================================================
    // 1. DATOS DE EJEMPLO — Hotel Oasis
    // ============================================================
    const today = new Date();
    const iso = (offsetDays) => {
        const d = new Date(today);
        d.setDate(d.getDate() + offsetDays);
        return d.toISOString().split('T')[0];
    };

    let roomsData = [
        { id: 'r1', number: '101', type: 'Doble', price: 250, status: 'Ocupada' },
        { id: 'r2', number: '102', type: 'Doble', price: 250, status: 'Disponible' },
        { id: 'r3', number: '103', type: 'Doble', price: 250, status: 'Disponible' },
        { id: 'r4', number: '201', type: 'Triple', price: 340, status: 'Ocupada' },
        { id: 'r5', number: '202', type: 'Triple', price: 340, status: 'Mantenimiento' },
        { id: 'r6', number: '301', type: 'Cuádruple', price: 420, status: 'Disponible' },
        { id: 'r7', number: '302', type: 'Cuádruple', price: 420, status: 'Ocupada' },
        { id: 'r8', number: 'S1', type: 'Suite', price: 580, status: 'Disponible' },
        { id: 'r9', number: 'Q1', type: 'Quíntuple', price: 500, status: 'Disponible' },
        { id: 'r10', number: 'D1', type: 'Dorm', price: 95, status: 'Ocupada' },
        { id: 'r11', number: 'D2', type: 'Dorm', price: 95, status: 'Disponible' },
        { id: 'r12', number: 'SM1', type: 'Semi', price: 160, status: 'Disponible' },
    ];

    let guestsData = [
        { id: 'g1', name: 'Edgar Josue López Urbina', email: 'josue.lopez@example.com', phone: '+502 5555 1234' },
        { id: 'g2', name: 'María Fernanda Castillo', email: 'maria.castillo@example.com', phone: '+502 5555 5678' },
        { id: 'g3', name: 'Carlos Ramírez', email: 'carlos.ramirez@example.com', phone: '+502 5555 9012' },
        { id: 'g4', name: 'Ana Sofía Morales', email: 'ana.morales@example.com', phone: '+502 5555 3456' },
        { id: 'g5', name: 'Luis Fernando Gómez', email: 'luis.gomez@example.com', phone: '+502 5555 7890' },
        { id: 'g6', name: 'Paola Hernández', email: 'paola.hernandez@example.com', phone: '+502 5555 2345' },
    ];

    let guestsReservationsData = [
        { id: 'res1', guestId: 'g1', name: 'Edgar Josue López Urbina', room: '101', price: 250, checkin: iso(0), checkout: iso(3), channel: 'Directo Web', email: 'josue.lopez@example.com', phone: '+502 5555 1234', status: 'confirmed' },
        { id: 'res2', guestId: 'g2', name: 'María Fernanda Castillo', room: '201', price: 340, checkin: iso(-2), checkout: iso(0), channel: 'Booking.com', email: 'maria.castillo@example.com', phone: '+502 5555 5678', status: 'confirmed' },
        { id: 'res3', guestId: 'g3', name: 'Carlos Ramírez', room: '302', price: 420, checkin: iso(-1), checkout: iso(2), channel: 'Airbnb', email: 'carlos.ramirez@example.com', phone: '+502 5555 9012', status: 'confirmed' },
        { id: 'res4', guestId: 'g4', name: 'Ana Sofía Morales', room: 'D1', price: 95, checkin: iso(0), checkout: iso(1), channel: 'Directo Web', email: 'ana.morales@example.com', phone: '+502 5555 3456', status: 'confirmed' },
        { id: 'res5', guestId: 'g5', name: 'Luis Fernando Gómez', room: '103', price: 250, checkin: iso(4), checkout: iso(6), channel: 'Booking.com', email: 'luis.gomez@example.com', phone: '+502 5555 7890', status: 'pending' },
        { id: 'res6', guestId: 'g6', name: 'Paola Hernández', room: 'S1', price: 580, checkin: iso(7), checkout: iso(10), channel: 'Directo Web', email: 'paola.hernandez@example.com', phone: '+502 5555 2345', status: 'confirmed' },
    ];

    let billingData = [
        { id: 'c1', room: '101', item: 'Cerveza Gallo x4', category: 'Minibar', amount: 80, date: iso(0) },
        { id: 'c2', room: '201', item: 'Desayuno Continental', category: 'Restaurante', amount: 150, date: iso(-1) },
        { id: 'c3', room: '302', item: 'Tour Volcán Pacaya', category: 'Actividades', amount: 320, date: iso(-1) },
        { id: 'c4', room: 'D1', item: 'Lavandería', category: 'Servicios', amount: 60, date: iso(0) },
    ];

    let idCounter = 100;
    const newId = (prefix) => `${prefix}${idCounter++}`;

    // ============================================================
    // 2. UI — nombre de usuario fijo para la demo
    // ============================================================
    document.querySelectorAll('.user-name').forEach(el => el.textContent = 'Erick (Demo)');
    const userRoleEl = document.querySelector('.user-role');
    if (userRoleEl) userRoleEl.textContent = 'Administrador · Hotel Oasis';
    const crudTitle = document.getElementById('crud-title');
    if (crudTitle) crudTitle.textContent = 'Bienvenido, Erick';

    // Logout en modo demo — solo recarga la página
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (confirm('¿Reiniciar la demo? Se perderán los cambios que hiciste.')) {
                window.location.reload();
            }
        });
    }

    // ============================================================
    // 3. VARIABLES DE DOM (igual que el script.js real)
    // ============================================================
    const navButtons = document.querySelectorAll('.nav-btn');
    const themeBtn = document.getElementById('theme-btn');
    const crudSubtitle = document.getElementById('crud-subtitle');
    const crudActionsPanel = document.getElementById('crud-actions-panel');
    const btnAddRecord = document.getElementById('btn-add-record');
    const dashboardCardsSection = document.getElementById('dashboard-cards-section');
    const mainDataBox = document.getElementById('main-data-box');
    const dataBoxTitle = document.getElementById('data-box-title');
    const dashboardPlaceholder = document.getElementById('dashboard-placeholder');
    const crudTableContainer = document.getElementById('crud-table-container');
    const crudTableHead = document.getElementById('crud-table-head');
    const tableBody = document.getElementById('crud-table-body');
    const crudModal = document.getElementById('crud-modal');
    const crudForm = document.getElementById('crud-form');
    const modalTitle = document.getElementById('modal-title');
    const modalFormFields = document.getElementById('modal-form-fields');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const recordIdInput = document.getElementById('record-id');

    let activePill = document.querySelector('.active-pill');
    let currentSection = 'Dashboard';

    // ============================================================
    // 4. PÍLDORA DE NAVEGACIÓN
    // ============================================================
    function updatePill(btn, smooth = true) {
        if (!btn || !activePill) return;
        activePill.style.transition = smooth
            ? 'transform .5s cubic-bezier(.34,1.2,.64,1), height .5s cubic-bezier(.34,1.2,.64,1), width .5s cubic-bezier(.34,1.2,.64,1)'
            : 'none';
        if (window.innerWidth <= 768) {
            activePill.style.height = `${btn.offsetHeight}px`;
            activePill.style.width = `${btn.offsetWidth}px`;
            activePill.style.transform = `translateX(${btn.offsetLeft}px)`;
        } else {
            activePill.style.height = `${btn.offsetHeight}px`;
            activePill.style.width = 'auto';
            activePill.style.transform = `translateY(${btn.offsetTop}px)`;
        }
    }

    if (navButtons.length > 0) {
        const initialActive = document.querySelector('.nav-btn.active');
        if (initialActive) setTimeout(() => updatePill(initialActive, false), 100);
        navButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                navButtons.forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
                btn.classList.add('active');
                btn.setAttribute('aria-current', 'page');
                updatePill(btn);
                currentSection = btn.querySelector('span').textContent.trim();
                renderDynamicModule();
            });
        });
    }

    const nav = document.getElementById('nav');
    const glare = document.getElementById('glare');
    if (nav && glare) {
        nav.addEventListener('mousemove', e => {
            const rect = nav.getBoundingClientRect();
            glare.style.setProperty('--x', `${e.clientX - rect.left}px`);
            glare.style.setProperty('--y', `${e.clientY - rect.top}px`);
        });
    }

    // ============================================================
    // 5. RENDER
    // ============================================================
    function renderStatusBadge(status) {
        const map = {
            pending: { label: 'Pendiente', style: 'background:rgba(255,159,10,0.15); color:var(--warning-color);' },
            confirmed: { label: 'Confirmada', style: 'background:rgba(26,204,60,0.15);  color:var(--success-color);' },
            cancelled: { label: 'Cancelada', style: 'background:rgba(255,55,95,0.15);  color:var(--danger-color);' }
        };
        const { label, style } = map[status] || map.pending;
        return `<span class="badge-channel" style="${style} border:none; font-weight:700;">${label}</span>`;
    }

    function editBtn(id) { return `<button class="btn-icon edit-btn" data-id="${id}" aria-label="Editar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg></button>`; }
    function deleteBtn(id) { return `<button class="btn-icon delete delete-btn" data-id="${id}" aria-label="Eliminar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>`; }
    function emptyRow(cols, msg) { return `<tr class="row-empty"><td colspan="${cols}" style="text-align:center; color:var(--text-sub); padding:32px;">${msg}</td></tr>`; }

    function updateDashboardCards() {
        const cards = document.querySelectorAll('.card-number');
        const active = guestsReservationsData.filter(r => r.status === 'confirmed').length;
        const available = roomsData.filter(r => r.status === 'Disponible').length;
        if (cards[0]) cards[0].textContent = active;
        if (cards[1]) cards[1].textContent = guestsData.length;
        if (cards[2]) cards[2].textContent = available;
    }

    function renderDynamicModule() {
        if (!tableBody || !crudTableHead) return;
        tableBody.innerHTML = '';
        crudTableHead.innerHTML = '';

        const reportsSection = document.getElementById('reports-section');
        if (reportsSection) reportsSection.style.display = 'none';
        if (mainDataBox) mainDataBox.style.display = 'flex';

        updateDashboardCards();

        if (currentSection === 'Dashboard') {
            if (crudSubtitle) crudSubtitle.textContent = 'Resumen de ocupación para hoy.';
            if (dataBoxTitle) dataBoxTitle.textContent = 'Check-ins / Check-outs de hoy';
            if (dashboardCardsSection) dashboardCardsSection.style.display = 'grid';
            if (crudActionsPanel) crudActionsPanel.style.display = 'none';
            if (crudTableContainer) crudTableContainer.style.display = 'block';
            crudTableHead.innerHTML = '<tr><th>Huésped</th><th>Habitación</th><th>Estado</th><th>Canal</th><th>Detalles</th></tr>';
            const todayStr = iso(0);
            if (guestsReservationsData.length === 0) {
                tableBody.innerHTML = emptyRow(5, 'No hay reservaciones para hoy.');
            } else {
                guestsReservationsData.forEach(g => {
                    let badge = '';
                    if (g.checkin === todayStr) badge = `<span class="badge-channel" style="background:rgba(26,204,60,0.15); color:var(--success-color); border:none;">➡ Entrada Hoy</span>`;
                    else if (g.checkout === todayStr) badge = `<span class="badge-channel" style="background:rgba(255,55,95,0.15);  color:var(--danger-color);  border:none;">⬅ Salida Hoy</span>`;
                    else badge = `<span class="badge-channel" style="color:var(--text-sub);">En Curso</span>`;
                    const tr = document.createElement('tr');
                    tr.innerHTML = `<td><strong>${g.name}</strong></td><td><span class="badge-channel" style="font-weight:700;">${g.room}</span></td><td>${badge}</td><td><span class="badge-channel" style="background:rgba(10,132,255,0.12);">${g.channel}</span></td><td style="color:var(--text-sub); font-size:12px;">Click para ver ficha</td>`;
                    tableBody.appendChild(tr);
                });
            }
            attachRowEventListeners();
            return;
        }

        if (dashboardCardsSection) dashboardCardsSection.style.display = 'none';
        if (crudTableContainer) crudTableContainer.style.display = 'block';
        if (dataBoxTitle) dataBoxTitle.textContent = `Registros en Módulo ${currentSection}`;

        switch (currentSection) {
            case 'Reservaciones':
                if (crudSubtitle) crudSubtitle.textContent = 'Habitación, fechas, precio y canal.';
                if (crudActionsPanel) crudActionsPanel.style.display = 'flex';
                crudTableHead.innerHTML = '<tr><th>Huésped</th><th>Habitación</th><th>Check-In / Out</th><th>Precio</th><th>Canal</th><th>Estado</th><th>Contacto</th><th>Acciones</th></tr>';
                if (guestsReservationsData.length === 0) { tableBody.innerHTML = emptyRow(8, 'No hay reservaciones.'); break; }
                guestsReservationsData.forEach(g => {
                    const tr = document.createElement('tr'); tr.setAttribute('data-record-id', g.id);
                    tr.innerHTML = `<td><strong>${g.name}</strong></td><td><span class="badge-channel" style="font-weight:700;">${g.room}</span></td><td>In: ${g.checkin}<span class="cell-subtext">Out: ${g.checkout}</span></td><td><strong>Q${g.price}</strong>/Noche</td><td><span class="badge-channel" style="background:rgba(10,132,255,0.12);">${g.channel}</span></td><td>${renderStatusBadge(g.status)}</td><td>${g.email}<span class="cell-subtext">${g.phone}</span></td><td><div class="action-buttons">${editBtn(g.id)}${deleteBtn(g.id)}</div></td>`;
                    tableBody.appendChild(tr);
                });
                break;

            case 'Huéspedes':
                if (crudSubtitle) crudSubtitle.textContent = 'Registro de nombre, correo y teléfono.';
                if (crudActionsPanel) crudActionsPanel.style.display = 'flex';
                crudTableHead.innerHTML = '<tr><th>Nombre</th><th>Correo Electrónico</th><th>Teléfono</th><th>Acciones</th></tr>';
                if (guestsData.length === 0) { tableBody.innerHTML = emptyRow(4, 'No hay huéspedes registrados.'); break; }
                guestsData.forEach(g => {
                    const tr = document.createElement('tr'); tr.setAttribute('data-record-id', g.id);
                    tr.innerHTML = `<td><strong>${g.name}</strong></td><td>${g.email}</td><td>${g.phone || '—'}</td><td><div class="action-buttons">${editBtn(g.id)}${deleteBtn(g.id)}</div></td>`;
                    tableBody.appendChild(tr);
                });
                break;

            case 'Habitaciones':
                if (crudSubtitle) crudSubtitle.textContent = 'Inventario, tarifas y disponibilidad.';
                if (crudActionsPanel) crudActionsPanel.style.display = 'flex';
                crudTableHead.innerHTML = '<tr><th>Nº Habitación</th><th>Tipología</th><th>Precio Base</th><th>Estado Actual</th><th>Acciones</th></tr>';
                if (roomsData.length === 0) { tableBody.innerHTML = emptyRow(5, 'No hay habitaciones registradas.'); break; }
                roomsData.forEach(r => {
                    const ss = { 'Disponible': 'background:rgba(26,204,60,0.15); color:var(--success-color);', 'Ocupada': 'background:rgba(10,132,255,0.15); color:#0a84ff;', 'Mantenimiento': 'background:rgba(255,55,95,0.15); color:var(--danger-color);' };
                    const tr = document.createElement('tr'); tr.setAttribute('data-record-id', r.id);
                    tr.innerHTML = `<td><strong>${r.number}</strong></td><td>${r.type}</td><td><strong>Q${r.price}</strong>/Noche</td><td><span class="badge-channel" style="${ss[r.status] || ss['Disponible']} border:none;">${r.status}</span></td><td><div class="action-buttons">${editBtn(r.id)}${deleteBtn(r.id)}</div></td>`;
                    tableBody.appendChild(tr);
                });
                break;

            case 'Consumo':
                if (crudSubtitle) crudSubtitle.textContent = 'Gastos adicionales y minibar.';
                if (crudActionsPanel) crudActionsPanel.style.display = 'flex';
                crudTableHead.innerHTML = '<tr><th>Habitación</th><th>Concepto</th><th>Categoría</th><th>Fecha</th><th>Importe</th><th>Acciones</th></tr>';
                if (billingData.length === 0) { tableBody.innerHTML = emptyRow(6, 'No hay consumos registrados.'); break; }
                billingData.forEach(item => {
                    const tr = document.createElement('tr'); tr.setAttribute('data-record-id', item.id);
                    tr.innerHTML = `<td><strong>${item.room || '—'}</strong></td><td>${item.item}</td><td><span class="badge-channel">${item.category}</span></td><td>${item.date}</td><td><strong style="color:var(--success-color);">Q${item.amount.toFixed(2)}</strong></td><td><div class="action-buttons">${editBtn(item.id)}${deleteBtn(item.id)}</div></td>`;
                    tableBody.appendChild(tr);
                });
                break;

            case 'Reportes':
                if (crudSubtitle) crudSubtitle.textContent = 'Genera reportes de ejemplo (PDF local).';
                if (reportsSection) reportsSection.style.display = 'block';
                if (crudTableContainer) crudTableContainer.style.display = 'none';
                if (mainDataBox) mainDataBox.style.display = 'none';
                if (dashboardCardsSection) dashboardCardsSection.style.display = 'none';
                if (crudActionsPanel) crudActionsPanel.style.display = 'none';
                break;
        }
        attachRowEventListeners();
    }

    // ============================================================
    // 6. MODAL — abrir / cerrar / guardar (todo en memoria)
    // ============================================================
    function injectFormFields() {
        if (!modalFormFields) return;
        if (currentSection === 'Reservaciones' || currentSection === 'Dashboard') {
            const go = guestsData.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
            const ro = roomsData.map(r => `<option value="${r.number}" data-price="${r.price}">${r.number} — ${r.type} (Q${r.price})</option>`).join('');
            modalFormFields.innerHTML = `<div class="form-group"><label>Huésped</label><select id="input-guest" required><option value="">Selecciona...</option>${go}</select></div><div class="form-row"><div class="form-group"><label>Habitación</label><select id="input-room" required><option value="">Selecciona...</option>${ro}</select></div><div class="form-group"><label>Precio/Noche (Q)</label><input type="number" id="input-price" required></div></div><div class="form-row"><div class="form-group"><label>Check-In</label><input type="date" id="input-checkin" required></div><div class="form-group"><label>Check-Out</label><input type="date" id="input-checkout" required></div></div><div class="form-row"><div class="form-group"><label>Canal</label><select id="input-channel" required><option value="Booking.com">Booking.com</option><option value="Airbnb">Airbnb</option><option value="Directo Web">Directo Web</option></select></div><div class="form-group"><label>Estado</label><select id="input-status" required><option value="pending">Pendiente</option><option value="confirmed">Confirmada</option><option value="cancelled">Cancelada</option></select></div></div>`;
            const rs = document.getElementById('input-room'); const pi = document.getElementById('input-price');
            if (rs && pi) rs.addEventListener('change', () => { const p = rs.options[rs.selectedIndex]?.getAttribute('data-price'); if (p) pi.value = p; });
        } else if (currentSection === 'Huéspedes') {
            modalFormFields.innerHTML = `<div class="form-group"><label>Nombre Completo</label><input type="text" id="input-guest-name" required></div><div class="form-group"><label>Correo Electrónico</label><input type="email" id="input-guest-email" required></div><div class="form-group"><label>Teléfono</label><input type="tel" id="input-guest-phone"></div>`;
        } else if (currentSection === 'Habitaciones') {
            modalFormFields.innerHTML = `<div class="form-row"><div class="form-group"><label>Número</label><input type="text" id="input-room-number" required></div><div class="form-group"><label>Tipo</label><select id="input-room-type" required><option value="Doble">Doble</option><option value="Triple">Triple</option><option value="Cuádruple">Cuádruple</option><option value="Quíntuple">Quíntuple</option><option value="Suite">Suite</option><option value="Semi">Semi</option><option value="Dorm">Dorm</option></select></div></div><div class="form-row"><div class="form-group"><label>Precio/Noche (Q)</label><input type="number" id="input-room-price" required></div><div class="form-group"><label>Estado</label><select id="input-room-status" required><option value="Disponible">Disponible</option><option value="Ocupada">Ocupada</option><option value="Mantenimiento">Mantenimiento</option></select></div></div>`;
        } else if (currentSection === 'Consumo') {
            const ro = roomsData.map(r => `<option value="${r.number}">${r.number} — ${r.type}</option>`).join('');
            modalFormFields.innerHTML = `<div class="form-group"><label>Habitación</label><select id="input-consumption-room" required><option value="">Selecciona...</option>${ro}</select></div><div class="form-row"><div class="form-group"><label>Concepto</label><input type="text" id="input-consumption-item" required></div><div class="form-group"><label>Categoría</label><select id="input-consumption-category" required><option value="Restaurante">Restaurante</option><option value="Minibar">Minibar</option><option value="Actividades">Actividades</option><option value="Servicios">Servicios</option></select></div></div><div class="form-group"><label>Monto (Q)</label><input type="number" id="input-consumption-amount" required></div>`;
        }
    }

    function readFormData() {
        if (currentSection === 'Habitaciones') return { number: document.getElementById('input-room-number')?.value || '', type: document.getElementById('input-room-type')?.value || 'Doble', price: parseFloat(document.getElementById('input-room-price')?.value || 0), status: document.getElementById('input-room-status')?.value || 'Disponible' };
        if (currentSection === 'Consumo') return { room: document.getElementById('input-consumption-room')?.value || '', item: document.getElementById('input-consumption-item')?.value || '', category: document.getElementById('input-consumption-category')?.value || 'Restaurante', amount: parseFloat(document.getElementById('input-consumption-amount')?.value || 0), date: iso(0) };
        if (currentSection === 'Huéspedes') return { name: document.getElementById('input-guest-name')?.value || '', email: document.getElementById('input-guest-email')?.value || '', phone: document.getElementById('input-guest-phone')?.value || '' };
        const guestSel = document.getElementById('input-guest');
        const guest = guestsData.find(g => g.id === guestSel?.value);
        return { guestId: guestSel?.value || '', name: guest?.name || '', email: guest?.email || '', phone: guest?.phone || '', room: document.getElementById('input-room')?.value || '', price: parseFloat(document.getElementById('input-price')?.value || 0), checkin: document.getElementById('input-checkin')?.value || '', checkout: document.getElementById('input-checkout')?.value || '', channel: document.getElementById('input-channel')?.value || 'Directo Web', status: document.getElementById('input-status')?.value || 'pending' };
    }

    function fillFormForEdit(r) {
        if (currentSection === 'Habitaciones') { ['number', 'type', 'price', 'status'].forEach(k => { const el = document.getElementById(`input-room-${k}`); if (el) el.value = r[k] || ''; }); return; }
        if (currentSection === 'Consumo') { document.getElementById('input-consumption-room') && (document.getElementById('input-consumption-room').value = r.room || ''); document.getElementById('input-consumption-item') && (document.getElementById('input-consumption-item').value = r.item || ''); document.getElementById('input-consumption-category') && (document.getElementById('input-consumption-category').value = r.category || 'Restaurante'); document.getElementById('input-consumption-amount') && (document.getElementById('input-consumption-amount').value = r.amount || ''); return; }
        if (currentSection === 'Huéspedes') { document.getElementById('input-guest-name') && (document.getElementById('input-guest-name').value = r.name || ''); document.getElementById('input-guest-email') && (document.getElementById('input-guest-email').value = r.email || ''); document.getElementById('input-guest-phone') && (document.getElementById('input-guest-phone').value = r.phone || ''); return; }
        if (document.getElementById('input-guest')) document.getElementById('input-guest').value = r.guestId || '';
        ['room', 'price', 'checkin', 'checkout', 'channel', 'status'].forEach(k => { const el = document.getElementById(`input-${k}`); if (el) el.value = r[k] || ''; });
    }

    function openModal(record = null) {
        if (!crudModal) return;
        injectFormFields();
        crudModal.classList.add('open');
        if (record && modalTitle && recordIdInput) { modalTitle.textContent = 'Editar Registro'; recordIdInput.value = record.id; fillFormForEdit(record); }
        else if (modalTitle && crudForm) { modalTitle.textContent = 'Añadir Registro'; if (crudForm.reset) crudForm.reset(); if (recordIdInput) recordIdInput.value = ''; }
    }
    function closeModal() { if (crudModal) crudModal.classList.remove('open'); }
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeModal);
    if (btnAddRecord) btnAddRecord.addEventListener('click', () => openModal());
    if (crudModal) crudModal.addEventListener('click', e => { if (e.target === crudModal) closeModal(); });

    function findRecordById(id) {
        if (currentSection === 'Habitaciones') return roomsData.find(r => r.id == id);
        if (currentSection === 'Consumo') return billingData.find(b => b.id == id);
        if (currentSection === 'Huéspedes') return guestsData.find(g => g.id == id);
        return guestsReservationsData.find(g => g.id == id);
    }

    function attachRowEventListeners() {
        document.querySelectorAll('#crud-table-body tr:not(.row-empty)').forEach(row => {
            row.addEventListener('click', e => {
                if (e.target.closest('.btn-icon')) return;
            });
        });
        document.querySelectorAll('.edit-btn').forEach(btn => {
            btn.addEventListener('click', e => { e.stopPropagation(); const rec = findRecordById(btn.getAttribute('data-id')); if (rec) openModal(rec); });
        });
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                e.stopPropagation();
                if (!confirm('¿Eliminar este registro de la demo?')) return;
                const id = btn.getAttribute('data-id');
                if (currentSection === 'Habitaciones') roomsData = roomsData.filter(r => r.id != id);
                else if (currentSection === 'Consumo') billingData = billingData.filter(b => b.id != id);
                else if (currentSection === 'Huéspedes') guestsData = guestsData.filter(g => g.id != id);
                else guestsReservationsData = guestsReservationsData.filter(g => g.id != id);
                renderDynamicModule();
            });
        });
    }

    if (crudForm) {
        crudForm.addEventListener('submit', e => {
            e.preventDefault();
            const id = recordIdInput?.value || null;
            const data = readFormData();

            if (currentSection === 'Habitaciones') {
                if (id) { const idx = roomsData.findIndex(r => r.id == id); if (idx !== -1) roomsData[idx] = { ...roomsData[idx], ...data }; }
                else roomsData.push({ id: newId('r'), ...data });
            } else if (currentSection === 'Consumo') {
                if (id) { const idx = billingData.findIndex(b => b.id == id); if (idx !== -1) billingData[idx] = { ...billingData[idx], ...data }; }
                else billingData.push({ id: newId('c'), ...data });
            } else if (currentSection === 'Huéspedes') {
                if (id) { const idx = guestsData.findIndex(g => g.id == id); if (idx !== -1) guestsData[idx] = { ...guestsData[idx], ...data }; }
                else guestsData.push({ id: newId('g'), ...data });
            } else {
                if (id) { const idx = guestsReservationsData.findIndex(g => g.id == id); if (idx !== -1) guestsReservationsData[idx] = { ...guestsReservationsData[idx], ...data }; }
                else guestsReservationsData.push({ id: newId('res'), ...data });
            }
            closeModal();
            renderDynamicModule();
        });
    }

    // ============================================================
    // 7. TEMA
    // ============================================================
    const root = document.documentElement;
    root.setAttribute('data-theme', 'light');
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', t);
            setTimeout(() => { const a = document.querySelector('.nav-btn.active'); if (a) updatePill(a); }, 150);
        });
    }
    window.addEventListener('resize', () => { const a = document.querySelector('.nav-btn.active'); if (a) updatePill(a, false); });

    // ============================================================
    // 9. REPORTES — PDF generado localmente con jsPDF (sin servidor)
    // ============================================================
    function generateDemoPDF() {
        if (typeof window.jspdf === 'undefined') {
            alert('La librería de PDF todavía está cargando, esperá un segundo e intentá de nuevo.');
            return;
        }
        const type = document.getElementById('report-type')?.value || 'reservations';
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const names = { reservations: 'Reservaciones', occupancy: 'Ocupación', guests: 'Huéspedes', revenue: 'Ingresos', consumptions: 'Consumos' };

        doc.setFillColor(10, 132, 255);
        doc.roundedRect(14, 14, 182, 14, 3, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14); doc.setFont('helvetica', 'bold');
        doc.text('RoomDesk (Demo)', 18, 23.5);

        doc.setTextColor(30, 30, 30);
        doc.setFontSize(16); doc.setFont('helvetica', 'bold');
        doc.text(`Reporte de ${names[type] || type}`, 14, 40);
        doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(120, 120, 120);
        doc.text(`Generado: ${new Date().toLocaleString('es-GT')} — datos de ejemplo`, 14, 46);

        let headers = [], rows = [];
        if (type === 'guests') {
            headers = ['Nombre', 'Correo', 'Teléfono'];
            rows = guestsData.map(g => [g.name, g.email, g.phone || '—']);
        } else if (type === 'occupancy') {
            headers = ['Habitación', 'Tipo', 'Precio', 'Estado'];
            rows = roomsData.map(r => [r.number, r.type, `Q${r.price}`, r.status]);
        } else if (type === 'consumptions') {
            headers = ['Habitación', 'Concepto', 'Categoría', 'Monto'];
            rows = billingData.map(b => [b.room, b.item, b.category, `Q${b.amount}`]);
        } else {
            headers = ['Huésped', 'Habitación', 'Check-In', 'Check-Out', 'Monto'];
            rows = guestsReservationsData.map(g => [g.name, g.room, g.checkin, g.checkout, `Q${g.price}`]);
        }

        let y = 54;
        doc.setFillColor(30, 30, 30);
        doc.rect(14, y, 182, 9, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(8); doc.setFont('helvetica', 'bold');
        const colW = 182 / headers.length;
        headers.forEach((h, i) => doc.text(h, 16 + colW * i, y + 6));
        y += 9;

        doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 40);
        rows.forEach((row, ri) => {
            if (ri % 2 === 0) { doc.setFillColor(245, 247, 250); doc.rect(14, y, 182, 8, 'F'); }
            row.forEach((cell, i) => doc.text(String(cell), 16 + colW * i, y + 5.5));
            y += 8;
        });

        doc.save(`demo_reporte_${type}.pdf`);
    }

    const btnGenerate = document.getElementById('btn-generate-pdf');
    if (btnGenerate) btnGenerate.addEventListener('click', generateDemoPDF);

    const reportDateFrom = document.getElementById('report-date-from');
    const reportDateTo = document.getElementById('report-date-to');
    if (reportDateFrom) reportDateFrom.value = iso(-30);
    if (reportDateTo) reportDateTo.value = iso(0);

    // ============================================================
    // 10. INICIALIZACIÓN
    // ============================================================
    renderDynamicModule();
});
