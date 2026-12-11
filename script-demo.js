
document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);

    // ============================================================
    // 1. UTILIDADES
    // ============================================================

    // Fecha local (no UTC): en Guatemala, toISOString() adelanta un día desde las 18:00.
    const toIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const iso = (offsetDays) => {
        const d = new Date();
        d.setDate(d.getDate() + offsetDays);
        return toIso(d);
    };
    // Días entre dos fechas AAAA-MM-DD (en UTC para que no influya el cambio de hora).
    const dayNumber = s => Date.parse(`${s}T00:00:00Z`) / 86400000;
    const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);
    const addDays = (s, n) => new Date((dayNumber(s) + n) * 86400000).toISOString().slice(0, 10);
    const fmtDate = s => s ? s.split('-').reverse().join('/') : '—';

    const money = n => `Q${Number(n).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // ============================================================
    // 2. DATOS DE EJEMPLO — Hotel Oasis
    // ============================================================

    // status: 'Disponible' o 'Mantenimiento'. "Ocupada" se calcula según las reservas.
    let roomsData = [
        { id: 'r1', number: '101', type: 'Doble', price: 250, status: 'Disponible' },
        { id: 'r2', number: '102', type: 'Doble', price: 250, status: 'Disponible' },
        { id: 'r3', number: '103', type: 'Doble', price: 250, status: 'Disponible' },
        { id: 'r4', number: '201', type: 'Triple', price: 340, status: 'Disponible' },
        { id: 'r5', number: '202', type: 'Triple', price: 340, status: 'Mantenimiento' },
        { id: 'r6', number: '301', type: 'Cuádruple', price: 420, status: 'Disponible' },
        { id: 'r7', number: '302', type: 'Cuádruple', price: 420, status: 'Disponible' },
        { id: 'r8', number: 'S1', type: 'Suite', price: 580, status: 'Disponible' },
        { id: 'r9', number: 'Q1', type: 'Quíntuple', price: 500, status: 'Disponible' },
        { id: 'r10', number: 'D1', type: 'Dorm', price: 95, status: 'Disponible' },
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

    // Huésped y habitación van por id: así cualquier edición se refleja en todos lados.
    let reservationsData = [
        { id: 'res1', guestId: 'g1', roomId: 'r1', price: 250, checkin: iso(0), checkout: iso(3), channel: 'Directo Web', status: 'confirmed' },
        { id: 'res2', guestId: 'g2', roomId: 'r4', price: 340, checkin: iso(-2), checkout: iso(0), channel: 'Booking.com', status: 'confirmed' },
        { id: 'res3', guestId: 'g3', roomId: 'r7', price: 420, checkin: iso(-1), checkout: iso(2), channel: 'Airbnb', status: 'confirmed' },
        { id: 'res4', guestId: 'g4', roomId: 'r10', price: 95, checkin: iso(0), checkout: iso(1), channel: 'Directo Web', status: 'confirmed' },
        { id: 'res5', guestId: 'g5', roomId: 'r3', price: 250, checkin: iso(4), checkout: iso(6), channel: 'Booking.com', status: 'pending' },
        { id: 'res6', guestId: 'g6', roomId: 'r8', price: 580, checkin: iso(7), checkout: iso(10), channel: 'Directo Web', status: 'confirmed' },
    ];

    let billingData = [
        { id: 'c1', roomId: 'r1', item: 'Cerveza Gallo x4', category: 'Minibar', amount: 80, date: iso(0) },
        { id: 'c2', roomId: 'r4', item: 'Desayuno Continental', category: 'Restaurante', amount: 150, date: iso(-1) },
        { id: 'c3', roomId: 'r7', item: 'Tour Volcán Pacaya', category: 'Actividades', amount: 320, date: iso(-1) },
        { id: 'c4', roomId: 'r10', item: 'Lavandería', category: 'Servicios', amount: 60, date: iso(0) },
    ];

    let channelsData = [
        { id: 'ch1', name: 'Directo Web', active: true },
        { id: 'ch2', name: 'Booking.com', active: true },
        { id: 'ch3', name: 'Airbnb', active: true },
    ];

    let idCounter = 100;
    const newId = prefix => `${prefix}${idCounter++}`;

    const guestOf = r => guestsData.find(g => g.id === r.guestId) || {};
    const roomNumber = r => roomsData.find(x => x.id === r.roomId)?.number || '—';
    const nights = r => daysBetween(r.checkin, r.checkout);
    const stayTotal = r => nights(r) * r.price;

    function roomStatus(room) {
        if (room.status === 'Mantenimiento') return 'Mantenimiento';
        const today = iso(0);
        return reservationsData.some(r => r.roomId === room.id && r.status === 'confirmed' && r.checkin <= today && today < r.checkout)
            ? 'Ocupada' : 'Disponible';
    }

    // ============================================================
    // 3. ELEMENTOS DE LA PÁGINA
    // ============================================================
    const navButtons = document.querySelectorAll('.nav-btn');
    const tableBody = $('crud-table-body');
    const tableHead = $('crud-table-head');
    const crudModal = $('crud-modal');
    const crudForm = $('crud-form');
    const fields = $('modal-form-fields');
    const recordIdInput = $('record-id');
    const btnSubmit = $('btn-submit-form');
    const btnEditDetail = $('btn-edit-detail');
    const activePill = document.querySelector('.active-pill');

    let currentSection = 'Dashboard';
    // El Dashboard muestra reservaciones, así que comparte sus formularios y fichas;
    // Reportes hace lo mismo con los canales.
    const kind = () => ({ Dashboard: 'Reservaciones', Reportes: 'Config. Canal' }[currentSection] || currentSection);

    document.querySelectorAll('.user-name').forEach(el => el.textContent = 'admin');
    document.querySelectorAll('.user-role').forEach(el => el.textContent = 'Hotel Oasis');
    $('crud-title').textContent = 'Bienvenido, admin';

    $('logout-btn').addEventListener('click', async () => {
        if (!await confirmAction('Los cambios que hiciste en la demo se van a perder.', { title: '¿Cerrar sesión?', okText: 'Cerrar sesión' })) return;
        try { sessionStorage.removeItem('roomdesk_demo_session'); } catch (e) { }
        window.location.href = 'index.html';
    });

    // ============================================================
    // 4. AVISOS Y CONFIRMACIONES
    // ============================================================
    const toastIcons = { success: '✓', error: '!', warning: '⚠', info: 'ℹ' };
    function showToast(message, type = 'success', duration = 3500) {
        let container = $('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<span class="toast-icon" aria-hidden="true">${toastIcons[type]}</span><span class="toast-msg">${esc(message)}</span>`;
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 320);
        }, duration);
    }

    let closeConfirm = null;
    function confirmAction(message, { title = '¿Estás seguro?', okText = 'Eliminar' } = {}) {
        return new Promise(resolve => {
            const overlay = $('confirm-overlay');
            $('confirm-message').textContent = message;
            $('confirm-title').textContent = title;
            $('confirm-ok').textContent = okText;
            overlay.style.display = 'flex';
            requestAnimationFrame(() => overlay.classList.add('open'));
            $('confirm-cancel').focus();

            closeConfirm = val => {
                overlay.classList.remove('open');
                overlay.style.display = 'none';
                closeConfirm = null;
                resolve(val);
            };
            $('confirm-ok').onclick = () => closeConfirm?.(true);
            $('confirm-cancel').onclick = () => closeConfirm?.(false);
            overlay.onclick = e => { if (e.target === overlay) closeConfirm?.(false); };
        });
    }

    // ============================================================
    // 5. NAVEGACIÓN
    // ============================================================
    function updatePill(btn, smooth = true) {
        if (!btn || !activePill) return;
        activePill.style.transition = smooth
            ? 'transform .5s cubic-bezier(.34,1.2,.64,1), height .5s cubic-bezier(.34,1.2,.64,1), width .5s cubic-bezier(.34,1.2,.64,1)'
            : 'none';
        activePill.style.height = `${btn.offsetHeight}px`;
        activePill.style.width = 'auto';
        activePill.style.transform = `translateY(${btn.offsetTop}px)`;
    }
    const currentNav = () => document.querySelector('.nav-btn.active');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            navButtons.forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
            btn.classList.add('active');
            btn.setAttribute('aria-current', 'page');
            updatePill(btn);
            currentSection = btn.querySelector('span').textContent.trim();
            render();
        });
    });
    setTimeout(() => updatePill(currentNav(), false), 100);
    window.addEventListener('resize', () => updatePill(currentNav(), false));

    const nav = $('nav');
    const glare = $('glare');
    if (nav && glare) {
        nav.addEventListener('mousemove', e => {
            const rect = nav.getBoundingClientRect();
            glare.style.setProperty('--x', `${e.clientX - rect.left}px`);
            glare.style.setProperty('--y', `${e.clientY - rect.top}px`);
        });
    }

    $('theme-btn').addEventListener('click', () => {
        const root = document.documentElement;
        const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', t);
        try { localStorage.setItem('roomdesk_theme', t); } catch (e) { }
    });

    // ============================================================
    // 6. TABLAS
    // ============================================================
    const badge = (cls, label) => `<span class="badge-status ${cls}">${esc(label)}</span>`;
    const statusNames = { pending: 'Pendiente', confirmed: 'Confirmada', cancelled: 'Cancelada' };
    const statusBadge = s => badge(s, statusNames[s] || s);
    const roomBadge = room => {
        const s = roomStatus(room);
        return badge({ Ocupada: 'room-occupied', Mantenimiento: 'room-maint' }[s] || 'room-available', s);
    };
    const channelBadge = c => c.active ? badge('channel', 'Activo') : badge('channel-inactive', 'Inactivo');
    const roomChip = r => `<span class="badge-channel" style="font-weight:700;">${esc(roomNumber(r))}</span>`;

    const actions = id => `<td><div class="action-buttons"><button class="btn-icon edit-btn" data-id="${id}" aria-label="Editar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg></button><button class="btn-icon delete delete-btn" data-id="${id}" aria-label="Eliminar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button></div></td>`;

    function emptyRow(cols, text) {
        return `<tr class="row-empty"><td colspan="${cols}" class="table-empty"><span class="empty-icon"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/><path d="M8 11h6"/></svg></span><span>${text}</span></td></tr>`;
    }

    // Solo lo que pasa hoy: entradas, salidas y huéspedes alojados.
    function todayMovements() {
        const today = iso(0);
        const out = [];
        reservationsData.forEach(r => {
            if (r.status === 'cancelled') return;
            if (r.checkin === today) out.push([r, badge('arrival', 'Entrada hoy')]);
            else if (r.checkout === today) out.push([r, badge('departure', 'Salida hoy')]);
            else if (r.checkin < today && today < r.checkout) out.push([r, badge('inhouse', 'Alojado')]);
        });
        return out;
    }

    const sections = {
        Dashboard: {
            subtitle: 'Resumen de ocupación para hoy.',
            title: 'Movimientos de hoy',
            empty: 'No hay entradas, salidas ni huéspedes alojados hoy.',
            head: ['Huésped', 'Habitación', 'Movimiento', 'Estado', 'Canal'],
            rows: () => todayMovements().map(([r, b]) => [r.id, `<td><strong>${esc(guestOf(r).name)}</strong></td><td>${roomChip(r)}</td><td>${b}</td><td>${statusBadge(r.status)}</td><td>${badge('channel', r.channel)}</td>`]),
        },
        Reservaciones: {
            subtitle: 'Habitación, fechas, precio y canal.',
            empty: 'No hay reservaciones.',
            head: ['Huésped', 'Habitación', 'Check-In / Out', 'Precio', 'Canal', 'Estado', 'Contacto', 'Acciones'],
            rows: () => reservationsData.map(r => [r.id, `<td><strong>${esc(guestOf(r).name)}</strong></td><td>${roomChip(r)}</td><td>In: ${fmtDate(r.checkin)}<span class="cell-subtext">Out: ${fmtDate(r.checkout)}</span></td><td><strong>${money(r.price)}</strong><span class="cell-subtext">por noche</span></td><td>${badge('channel', r.channel)}</td><td>${statusBadge(r.status)}</td><td>${esc(guestOf(r).email)}<span class="cell-subtext">${esc(guestOf(r).phone || '—')}</span></td>${actions(r.id)}`]),
        },
        Huéspedes: {
            subtitle: 'Registro de nombre, correo y teléfono.',
            empty: 'No hay huéspedes registrados.',
            head: ['Nombre', 'Correo Electrónico', 'Teléfono', 'Acciones'],
            rows: () => guestsData.map(g => [g.id, `<td><strong>${esc(g.name)}</strong></td><td>${esc(g.email)}</td><td>${esc(g.phone || '—')}</td>${actions(g.id)}`]),
        },
        Habitaciones: {
            subtitle: 'Inventario, tarifas y disponibilidad.',
            empty: 'No hay habitaciones registradas.',
            head: ['Nº Habitación', 'Tipología', 'Precio Base', 'Estado Actual', 'Acciones'],
            rows: () => roomsData.map(r => [r.id, `<td><strong>${esc(r.number)}</strong></td><td>${esc(r.type)}</td><td><strong>${money(r.price)}</strong><span class="cell-subtext">por noche</span></td><td>${roomBadge(r)}</td>${actions(r.id)}`]),
        },
        Consumo: {
            subtitle: 'Gastos adicionales y minibar.',
            empty: 'No hay consumos registrados.',
            head: ['Habitación', 'Concepto', 'Categoría', 'Fecha', 'Importe', 'Acciones'],
            rows: () => billingData.map(b => [b.id, `<td><strong>${esc(roomNumber(b))}</strong></td><td>${esc(b.item)}</td><td><span class="badge-channel">${esc(b.category)}</span></td><td>${fmtDate(b.date)}</td><td><strong style="color:var(--success-color);">${money(b.amount)}</strong></td>${actions(b.id)}`]),
        },
        'Config. Canal': {
            subtitle: 'Canales por los que llegan las reservas.',
            title: 'Canales de reserva',
            empty: 'No hay canales configurados.',
            head: ['Canal', 'Reservaciones', 'Estado', 'Acciones'],
            rows: () => channelsData.map(c => [c.id, `<td><strong>${esc(c.name)}</strong></td><td>${reservationsData.filter(r => r.channel === c.name).length}</td><td>${channelBadge(c)}</td>${actions(c.id)}`]),
        },
        Reportes: { subtitle: 'Reportes en PDF y canales de reserva.' },
    };

    function render() {
        const isDashboard = currentSection === 'Dashboard';
        const isReports = currentSection === 'Reportes';
        const s = sections[currentSection];

        $('crud-subtitle').textContent = s.subtitle;
        $('reports-section').style.display = isReports ? 'block' : 'none';
        $('main-data-box').style.display = isReports ? 'none' : 'flex';
        $('dashboard-cards-section').style.display = isDashboard ? 'grid' : 'none';
        $('crud-actions-panel').style.display = isDashboard || isReports ? 'none' : 'flex';

        const cards = document.querySelectorAll('.card-number');
        cards[0].textContent = reservationsData.filter(r => r.status === 'confirmed' && r.checkout >= iso(0)).length;
        cards[1].textContent = guestsData.length;
        cards[2].textContent = roomsData.filter(r => roomStatus(r) === 'Disponible').length;

        $('gantt-section').style.display = isDashboard ? 'flex' : 'none';
        if (isDashboard) renderGantt();

        if (isReports) {
            fillTable(sections['Config. Canal'], $('channels-table-head'), $('channels-table-body'));
            if ($('report-preview').style.display !== 'none') previewReport();
            return;
        }

        $('data-box-title').textContent = s.title || currentSection;
        $('crud-table-container').style.display = 'block';
        fillTable(s, tableHead, tableBody);
    }

    function fillTable(s, head, body) {
        head.innerHTML = `<tr>${s.head.map(h => `<th>${h}</th>`).join('')}</tr>`;
        const rows = s.rows();
        body.innerHTML = rows.length
            ? rows.map(([id, cells]) => `<tr data-record-id="${id}" tabindex="0">${cells}</tr>`).join('')
            : emptyRow(s.head.length, s.empty);
    }

    [tableBody, $('channels-table-body')].forEach(body => {
        body.addEventListener('click', e => {
            const row = e.target.closest('tr[data-record-id]');
            if (!row) return;
            const id = row.dataset.recordId;
            if (e.target.closest('.edit-btn')) openModal(findRecord(id));
            else if (e.target.closest('.delete-btn')) removeRecord(id);
            else openDetail(findRecord(id));
        });
        body.addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.target.matches('tr[data-record-id]')) openDetail(findRecord(e.target.dataset.recordId));
        });
    });
    $('btn-add-channel').addEventListener('click', () => openModal());

    // ---- Calendario Gantt: una fila por habitación, una barra por estadía ----
    const GANTT_DAYS = 14;
    let ganttOffset = -2; // primer día visible, respecto de hoy

    function ganttState(r) {
        const today = iso(0);
        if (r.status === 'pending') return ['pending', 'Pendiente'];
        if (r.checkout < today) return ['done', 'Finalizada'];
        if (r.checkin <= today) return ['inhouse', r.checkout === today ? 'Sale hoy' : r.checkin === today ? 'Entra hoy' : 'Alojado'];
        return ['confirmed', 'Confirmada'];
    }

    // Reparte en renglones las estadías que se cruzan (dormitorios).
    function ganttLanes(list) {
        const lanes = [];
        [...list].sort((a, b) => a.checkin.localeCompare(b.checkin)).forEach(r => {
            const lane = lanes.find(l => l[l.length - 1].checkout <= r.checkin);
            if (lane) lane.push(r); else lanes.push([r]);
        });
        return lanes;
    }

    function ganttBar(r, next, start) {
        // La barra va del mediodía de la entrada al mediodía de la salida:
        // así una salida y una entrada el mismo día comparten la celda sin pisarse.
        const a = Math.max(0, daysBetween(start, r.checkin) + 0.5);
        const b = Math.min(GANTT_DAYS, daysBetween(start, r.checkout) + 0.5);
        const free = Math.min(GANTT_DAYS, next ? daysBetween(start, next.checkin) + 0.5 : GANTT_DAYS);
        const pct = n => `${(n * 100 / GANTT_DAYS).toFixed(3)}%`;
        const [state, label] = ganttState(r);
        const short = d => fmtDate(d).slice(0, 5);
        const name = guestOf(r).name || '—';
        const full = `${name} · Habitación ${roomNumber(r)} · Check-in ${fmtDate(r.checkin)} · Check-out ${fmtDate(r.checkout)} · ${label}`;
        const clip = `${daysBetween(start, r.checkin) < 0 ? ' clip-start' : ''}${daysBetween(start, r.checkout) >= GANTT_DAYS ? ' clip-end' : ''}`;
        return `<button type="button" class="gantt-bar ${state}${clip}" data-record-id="${r.id}" title="${esc(full)}" aria-label="${esc(full)}" style="left:${pct(a)};width:${pct(b - a)}">
            <span class="gantt-label" style="max-width:${((free - a) * 100 / (b - a)).toFixed(1)}%"><strong>${esc(name)}</strong><small>Hab. ${esc(roomNumber(r))} · ${short(r.checkin)} → ${short(r.checkout)}</small></span></button>`;
    }

    function renderGantt() {
        const start = iso(ganttOffset);
        const end = addDays(start, GANTT_DAYS);
        const today = iso(0);
        const days = Array.from({ length: GANTT_DAYS }, (_, i) => addDays(start, i));
        const part = (d, opts) => new Intl.DateTimeFormat('es-GT', { timeZone: 'UTC', ...opts }).format(new Date(dayNumber(d) * 86400000)).replace('.', '');
        const dayCls = d => `${d === today ? ' today' : ''}${[0, 6].includes(new Date(dayNumber(d) * 86400000).getUTCDay()) ? ' weekend' : ''}`;

        const long = { day: 'numeric', month: 'long', year: 'numeric' };
        $('gantt-range').textContent = `${part(start, { day: 'numeric', month: 'long' })} al ${part(days[GANTT_DAYS - 1], long)}`;

        const cells = days.map(d => `<i class="gantt-cell${dayCls(d)}"></i>`).join('');
        const header = `<div class="gantt-row gantt-header"><div class="gantt-room">Habitación</div><div class="gantt-track">${days.map(d =>
            `<div class="gantt-day${dayCls(d)}"><small>${d === today ? 'Hoy' : part(d, { weekday: 'short' })}</small><strong>${part(d, { day: 'numeric' })}</strong></div>`).join('')}</div></div>`;

        $('gantt').style.setProperty('--days', GANTT_DAYS);
        $('gantt').innerHTML = header + roomsData.map(room => {
            const maint = room.status === 'Mantenimiento';
            const lanes = ganttLanes(reservationsData.filter(r => r.roomId === room.id && r.status !== 'cancelled' && r.checkin < end && r.checkout >= start));
            const bars = lanes.map(l => `<div class="gantt-lane">${l.map((r, i) => ganttBar(r, l[i + 1], start)).join('')}</div>`).join('') || '<div class="gantt-lane"></div>';
            return `<div class="gantt-row"><div class="gantt-room"><strong>${esc(room.number)}</strong><small>${esc(room.type)}</small></div><div class="gantt-track${maint ? ' maint' : ''}"><div class="gantt-cells" aria-hidden="true">${cells}</div>${maint ? '<span class="gantt-maint">En mantenimiento</span>' : ''}${bars}</div></div>`;
        }).join('') + (roomsData.length ? '' : '<p class="gantt-range">No hay habitaciones registradas.</p>');
    }

    function moveGantt(offset) {
        ganttOffset = offset;
        renderGantt();
        $('gantt-scroll').scrollLeft = 0;
    }
    $('gantt-prev').addEventListener('click', () => moveGantt(ganttOffset - 7));
    $('gantt-next').addEventListener('click', () => moveGantt(ganttOffset + 7));
    $('gantt-today').addEventListener('click', () => moveGantt(-2));
    $('gantt').addEventListener('click', e => {
        const bar = e.target.closest('.gantt-bar');
        if (bar) openDetail(findRecord(bar.dataset.recordId));
    });

    function listFor(section) {
        return { Habitaciones: roomsData, Consumo: billingData, Huéspedes: guestsData, Reservaciones: reservationsData, 'Config. Canal': channelsData }[section];
    }
    const findRecord = id => listFor(kind()).find(r => r.id === id);

    async function removeRecord(id) {
        // No dejar reservas o consumos apuntando a algo que ya no existe.
        if (kind() === 'Huéspedes' && reservationsData.some(r => r.guestId === id)) {
            showToast('Este huésped tiene reservaciones. Eliminalas primero.', 'error');
            return;
        }
        if (kind() === 'Habitaciones' && (reservationsData.some(r => r.roomId === id) || billingData.some(b => b.roomId === id))) {
            showToast('Esta habitación tiene reservaciones o consumos. Eliminalos primero.', 'error');
            return;
        }
        if (kind() === 'Config. Canal' && reservationsData.some(r => r.channel === findRecord(id).name)) {
            showToast('Este canal tiene reservaciones. Podés marcarlo como inactivo.', 'error');
            return;
        }
        if (!await confirmAction('Esta acción no se puede deshacer.', { title: '¿Eliminar registro?', okText: 'Sí, eliminar' })) return;
        const list = listFor(kind());
        list.splice(list.findIndex(r => r.id === id), 1);
        render();
        showToast('Registro eliminado');
    }

    // ============================================================
    // 7. VENTANA: FICHA Y FORMULARIOS
    // ============================================================
    function showModal(title, isDetail) {
        $('modal-title').textContent = title;
        btnSubmit.hidden = isDetail;
        btnEditDetail.hidden = !isDetail;
        crudModal.classList.add('open');
    }
    const closeModal = () => crudModal.classList.remove('open');

    $('btn-close-modal').addEventListener('click', closeModal);
    $('btn-add-record').addEventListener('click', () => openModal());
    crudModal.addEventListener('click', e => { if (e.target === crudModal) closeModal(); });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (closeConfirm) closeConfirm(false); else closeModal();
    });

    function openDetail(r) {
        if (!r) return;
        const item = (label, html, full) => `<div class="detail-item${full ? ' detail-full' : ''}"><label>${label}</label><p>${html}</p></div>`;
        const views = {
            Reservaciones: () => ['Ficha de Reservación',
                item('Huésped', esc(guestOf(r).name), true) + item('Habitación', esc(roomNumber(r))) + item('Estado', statusBadge(r.status)) +
                item('Check-In', fmtDate(r.checkin)) + item('Check-Out', fmtDate(r.checkout)) +
                item('Tarifa por Noche', money(r.price)) + item(`Total (${nights(r)} ${nights(r) === 1 ? 'noche' : 'noches'})`, `<strong>${money(stayTotal(r))}</strong>`) +
                item('Canal', esc(r.channel)) + item('Teléfono', esc(guestOf(r).phone || '—')) + item('Correo', esc(guestOf(r).email), true)],
            Huéspedes: () => {
                const stays = reservationsData.filter(x => x.guestId === r.id);
                return ['Ficha del Huésped',
                    item('Nombre Completo', esc(r.name), true) + item('Correo', esc(r.email)) + item('Teléfono', esc(r.phone || '—')) +
                    item('Reservaciones', stays.map(x => `Hab. ${esc(roomNumber(x))}: ${fmtDate(x.checkin)} al ${fmtDate(x.checkout)} (${statusNames[x.status].toLowerCase()})`).join('<br>') || 'Ninguna', true)];
            },
            Habitaciones: () => ['Ficha de Habitación',
                item('Número', esc(r.number)) + item('Tipología', esc(r.type)) + item('Precio por Noche', money(r.price)) + item('Estado Actual', roomBadge(r))],
            'Config. Canal': () => ['Ficha del Canal',
                item('Nombre', esc(r.name)) + item('Estado', channelBadge(r))],
            Consumo: () => ['Detalle del Consumo',
                item('Concepto', esc(r.item), true) + item('Habitación', esc(roomNumber(r))) + item('Categoría', esc(r.category)) + item('Fecha', fmtDate(r.date)) + item('Importe', money(r.amount))],
        };
        const [title, html] = views[kind()]();
        fields.innerHTML = `<div class="detail-grid">${html}</div>`;
        btnEditDetail.onclick = () => openModal(r);
        showModal(title, true);
    }

    const options = (list, value) => list.map(([v, label, extra = '']) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}${extra}>${esc(label)}</option>`).join('');
    const same = list => list.map(x => [x, x]);
    const group = (id, label, control) => `<div class="form-group"><label for="${id}">${label}</label>${control}</div>`;
    const select = (id, label, list, value) => group(id, label, `<select id="${id}">${options(list, value)}</select>`);
    const input = (id, label, type, value, extra = '') => group(id, label, `<input type="${type}" id="${id}" value="${esc(value)}" ${extra}>`);
    const row = (...cells) => `<div class="form-row">${cells.join('')}</div>`;
    const priceAttrs = 'min="0" step="0.01" inputmode="decimal"';

    function openModal(r = null) {
        const v = r || {};
        const roomList = [['', 'Selecciona...'], ...roomsData.map(x => [x.id, `${x.number} — ${x.type} (Q${x.price})`])];
        const forms = {
            Reservaciones: () =>
                select('input-guest', 'Huésped', [['', 'Selecciona...'], ...guestsData.map(g => [g.id, g.name])], v.guestId) +
                row(select('input-room', 'Habitación', roomList, v.roomId), input('input-price', 'Precio/Noche (Q)', 'number', v.price, priceAttrs)) +
                row(input('input-checkin', 'Check-In', 'date', v.checkin || iso(0)), input('input-checkout', 'Check-Out', 'date', v.checkout || iso(1))) +
                row(select('input-channel', 'Canal', same(channelsData.filter(c => c.active || c.name === v.channel).map(c => c.name)), v.channel), select('input-status', 'Estado', Object.entries(statusNames), v.status)),
            Huéspedes: () =>
                input('input-guest-name', 'Nombre Completo', 'text', v.name) + input('input-guest-email', 'Correo Electrónico', 'email', v.email) + input('input-guest-phone', 'Teléfono (opcional)', 'tel', v.phone),
            Habitaciones: () =>
                row(input('input-room-number', 'Número', 'text', v.number), select('input-room-type', 'Tipo', same(['Doble', 'Triple', 'Cuádruple', 'Quíntuple', 'Suite', 'Semi', 'Dorm']), v.type)) +
                row(input('input-room-price', 'Precio/Noche (Q)', 'number', v.price, priceAttrs), select('input-room-status', 'Estado', [['Disponible', 'En servicio'], ['Mantenimiento', 'Mantenimiento']], v.status)),
            'Config. Canal': () =>
                row(input('input-channel-name', 'Nombre', 'text', v.name), select('input-channel-active', 'Estado', [['1', 'Activo'], ['0', 'Inactivo']], v.active === false ? '0' : '1')),
            Consumo: () =>
                select('input-consumption-room', 'Habitación', roomList, v.roomId) +
                row(input('input-consumption-item', 'Concepto', 'text', v.item), select('input-consumption-category', 'Categoría', same(['Restaurante', 'Minibar', 'Actividades', 'Servicios']), v.category)) +
                row(input('input-consumption-amount', 'Monto (Q)', 'number', v.amount, priceAttrs), input('input-consumption-date', 'Fecha', 'date', v.date || iso(0))),
        };
        fields.innerHTML = forms[kind()]();
        recordIdInput.value = r ? r.id : '';
        $('input-room')?.addEventListener('change', e => {
            const room = roomsData.find(x => x.id === e.target.value);
            if (room) $('input-price').value = room.price;
        });
        showModal(r ? 'Editar Registro' : 'Añadir Registro', false);
        fields.querySelector('input, select')?.focus();
    }

    // Devuelve [datos, errores]; los errores van por id de campo.
    function readForm(id) {
        const val = x => $(x).value.trim();
        const num = x => parseFloat($(x).value);
        const errors = {};
        const need = (x, msg) => { if (!val(x)) errors[x] = msg; };
        const positive = x => { if (!(num(x) > 0)) errors[x] = 'Ingresá un monto mayor que cero.'; };
        let data;

        if (kind() === 'Habitaciones') {
            data = { number: val('input-room-number'), type: val('input-room-type'), price: num('input-room-price'), status: val('input-room-status') };
            need('input-room-number', 'Ingresá el número de habitación.');
            positive('input-room-price');
            if (roomsData.some(r => r.id !== id && r.number.toLowerCase() === data.number.toLowerCase())) errors['input-room-number'] = 'Ya existe una habitación con ese número.';
        } else if (kind() === 'Consumo') {
            data = { roomId: val('input-consumption-room'), item: val('input-consumption-item'), category: val('input-consumption-category'), amount: num('input-consumption-amount'), date: val('input-consumption-date') };
            need('input-consumption-room', 'Seleccioná una habitación.');
            need('input-consumption-item', 'Ingresá el concepto.');
            need('input-consumption-date', 'Ingresá la fecha.');
            positive('input-consumption-amount');
        } else if (kind() === 'Config. Canal') {
            data = { name: val('input-channel-name'), active: val('input-channel-active') === '1' };
            need('input-channel-name', 'Ingresá el nombre del canal.');
            if (channelsData.some(c => c.id !== id && c.name.toLowerCase() === data.name.toLowerCase())) errors['input-channel-name'] = 'Ya existe un canal con ese nombre.';
        } else if (kind() === 'Huéspedes') {
            data = { name: val('input-guest-name'), email: val('input-guest-email'), phone: val('input-guest-phone') };
            need('input-guest-name', 'Ingresá el nombre.');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors['input-guest-email'] = 'Ingresá un correo válido.';
            if (data.phone && !/^\+?[\d\s()-]{8,20}$/.test(data.phone)) errors['input-guest-phone'] = 'Ingresá un teléfono válido.';
        } else {
            data = { guestId: val('input-guest'), roomId: val('input-room'), price: num('input-price'), checkin: val('input-checkin'), checkout: val('input-checkout'), channel: val('input-channel'), status: val('input-status') };
            need('input-guest', 'Seleccioná un huésped.');
            need('input-room', 'Seleccioná una habitación.');
            need('input-checkin', 'Ingresá la fecha de entrada.');
            need('input-channel', 'Seleccioná un canal.');
            need('input-checkout', 'Ingresá la fecha de salida.');
            positive('input-price');
            if (data.checkin && data.checkout && data.checkout <= data.checkin) errors['input-checkout'] = 'La salida debe ser posterior a la entrada.';

            const room = roomsData.find(r => r.id === data.roomId);
            // Los dormitorios se venden por cama, así que admiten varias reservas a la vez.
            if (room && room.type !== 'Dorm' && data.status !== 'cancelled' && !errors['input-checkin'] && !errors['input-checkout']) {
                const clash = reservationsData.find(r => r.id !== id && r.roomId === data.roomId && r.status !== 'cancelled' && data.checkin < r.checkout && r.checkin < data.checkout);
                if (clash) errors['input-room'] = `Ya está reservada del ${fmtDate(clash.checkin)} al ${fmtDate(clash.checkout)}.`;
            }
        }
        return [data, errors];
    }

    function showErrors(errors) {
        fields.querySelectorAll('.field-error').forEach(el => el.remove());
        fields.querySelectorAll('[aria-invalid]').forEach(el => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
        Object.entries(errors).forEach(([id, msg]) => {
            const el = $(id);
            el.setAttribute('aria-invalid', 'true');
            el.setAttribute('aria-describedby', `${id}-error`);
            el.insertAdjacentHTML('afterend', `<span class="field-error" id="${id}-error">${esc(msg)}</span>`);
        });
        fields.querySelector('[aria-invalid]')?.focus();
    }

    crudForm.addEventListener('submit', e => {
        e.preventDefault();
        if (btnSubmit.hidden) return;
        const id = recordIdInput.value;
        const [data, errors] = readForm(id);
        showErrors(errors);
        if (Object.keys(errors).length) return;

        const list = listFor(kind());
        if (id && kind() === 'Config. Canal') {
            const old = findRecord(id).name;
            reservationsData.forEach(r => { if (r.channel === old) r.channel = data.name; });
        }
        if (id) Object.assign(list.find(r => r.id === id), data);
        else list.push({ id: newId('n'), ...data });
        closeModal();
        render();
        showToast(id ? 'Cambios guardados' : 'Registro añadido');
    });

    // ============================================================
    // 8. REPORTES — PDF generado en el navegador con jsPDF
    // ============================================================
    const reportNames = { reservations: 'Reservaciones', occupancy: 'Ocupación', guests: 'Huéspedes', revenue: 'Ingresos', consumptions: 'Consumos', channels: 'Canales' };
    const sum = (list, fn) => list.reduce((t, x) => t + fn(x), 0);

    // Suma por grupo, de mayor a menor. Muestra cinco como máximo y junta el resto en "Otros".
    function groupTotals(list, keyOf, valueOf) {
        const totals = new Map();
        list.forEach(x => totals.set(keyOf(x), (totals.get(keyOf(x)) || 0) + valueOf(x)));
        const all = [...totals].sort((a, b) => b[1] - a[1]);
        return all.length <= 5 ? all : [...all.slice(0, 4), ['Otros', sum(all.slice(4), x => x[1])]];
    }

    // Devuelve { headers, rows, total, note } y, para el PDF, { widths, kpis, chart, barCol, statusCol }. Las columnas que terminan en "*" son numéricas.
    function buildReport(type, from, to) {
        const inRange = d => from <= d && d <= to;
        const end = addDays(to, 1);
        const overlaps = r => r.checkin < end && from < r.checkout;
        const byDate = (a, b) => a.checkin.localeCompare(b.checkin);

        if (type === 'reservations') {
            const list = reservationsData.filter(r => inRange(r.checkin)).sort(byDate);
            return {
                note: 'Reservaciones con entrada dentro del período. El total no incluye las canceladas.',
                headers: ['Huésped', 'Hab.', 'Check-In', 'Check-Out', 'Estado', 'Noches*', 'Total*'],
                rows: list.map(r => [guestOf(r).name, roomNumber(r), fmtDate(r.checkin), fmtDate(r.checkout), statusNames[r.status], nights(r), money(stayTotal(r))]),
                total: money(sum(list.filter(r => r.status !== 'cancelled'), stayTotal)),
                widths: [3.2, 1, 1.6, 1.6, 1.7, 1.1, 1.8], statusCol: 4,
                kpis: [['Reservaciones', list.length], ['Confirmadas', list.filter(r => r.status === 'confirmed').length], ['Pendientes', list.filter(r => r.status === 'pending').length], ['Valor total', money(sum(list.filter(r => r.status !== 'cancelled'), stayTotal))]],
            };
        }
        if (type === 'occupancy') {
            const days = daysBetween(from, end);
            const occupied = roomsData.map(room => {
                const set = new Set();
                reservationsData.filter(r => r.roomId === room.id && r.status === 'confirmed' && overlaps(r)).forEach(r => {
                    for (let n = dayNumber(r.checkin > from ? r.checkin : from); n < dayNumber(r.checkout < end ? r.checkout : end); n++) set.add(n);
                });
                return set.size;
            });
            const pct = (n, d) => `${d ? (n * 100 / d).toFixed(1) : '0.0'}%`;
            return {
                note: 'Noches con reservación confirmada dentro del período.',
                headers: ['Habitación', 'Tipo', 'Noches ocupadas*', 'Noches del período*', 'Ocupación*'],
                rows: roomsData.map((r, i) => [r.number, r.type, occupied[i], days, pct(occupied[i], days)]),
                total: pct(sum(occupied, x => x), days * roomsData.length), totalLabel: 'Ocupación promedio',
                widths: [1.4, 1.6, 1.6, 1.7, 3], barCol: 4,
                kpis: [['Ocupación promedio', pct(sum(occupied, x => x), days * roomsData.length)], ['Noches ocupadas', sum(occupied, x => x)], ['Noches disponibles', days * roomsData.length - sum(occupied, x => x)], ['Habitaciones', roomsData.length]],
            };
        }
        if (type === 'guests') {
            const stays = g => reservationsData.filter(r => r.guestId === g.id && r.status !== 'cancelled' && overlaps(r)).length;
            const list = guestsData.filter(stays);
            const total = sum(list, stays);
            return {
                note: 'Huéspedes con estadías dentro del período.',
                headers: ['Nombre', 'Correo', 'Teléfono', 'Estadías*'],
                widths: [2.6, 3, 1.8, 1.1],
                kpis: [['Huéspedes', list.length], ['Estadías', total], ['Estadías por huésped', list.length ? (total / list.length).toFixed(1) : '0.0']],
                rows: list.map(g => [g.name, g.email, g.phone || '—', stays(g)]),
            };
        }
        if (type === 'channels') {
            const list = reservationsData.filter(r => r.status === 'confirmed' && inRange(r.checkin));
            const all = sum(list, stayTotal);
            const rows = channelsData.map(c => {
                const own = list.filter(r => r.channel === c.name);
                return { name: c.active ? c.name : `${c.name} (inactivo)`, count: own.length, nights: sum(own, nights), total: sum(own, stayTotal) };
            }).sort((a, b) => b.total - a.total);
            return {
                note: 'Reservaciones confirmadas con entrada dentro del período, por canal.',
                headers: ['Canal', 'Reservaciones*', 'Noches*', 'Participación*', 'Hospedaje*'],
                rows: rows.map(c => [c.name, c.count, c.nights, `${all ? (c.total * 100 / all).toFixed(1) : '0.0'}%`, money(c.total)]),
                total: money(all),
                widths: [2.4, 1.6, 1.2, 2.8, 1.8], barCol: 3,
                kpis: [['Hospedaje', money(all)], ['Reservaciones', list.length], ['Noches', sum(list, nights)], ['Canal principal', all ? rows[0].name : '—']],
            };
        }
        const charges = billingData.filter(b => inRange(b.date)).sort((a, b) => a.date.localeCompare(b.date));
        if (type === 'consumptions') {
            return {
                note: 'Consumos registrados dentro del período.',
                headers: ['Fecha', 'Habitación', 'Concepto', 'Categoría', 'Monto*'],
                rows: charges.map(b => [fmtDate(b.date), roomNumber(b), b.item, b.category, money(b.amount)]),
                total: money(sum(charges, b => b.amount)),
                widths: [1.4, 1.3, 3.2, 2, 1.6],
                kpis: [['Total consumido', money(sum(charges, b => b.amount))], ['Consumos', charges.length], ['Consumo promedio', money(charges.length ? sum(charges, b => b.amount) / charges.length : 0)]],
                chart: { title: 'Consumo por categoría', items: groupTotals(charges, b => b.category, b => b.amount) },
            };
        }
        const entries = [
            ...reservationsData.filter(r => r.status === 'confirmed' && inRange(r.checkin)).map(r => [r.checkin, 'Hospedaje', `${guestOf(r).name} (${nights(r)} ${nights(r) === 1 ? 'noche' : 'noches'})`, roomNumber(r), stayTotal(r)]),
            ...charges.map(b => [b.date, 'Consumo', b.item, roomNumber(b), b.amount]),
        ].sort((a, b) => a[0].localeCompare(b[0]));
        return {
            note: 'Reservaciones confirmadas, por fecha de entrada, más consumos del período.',
            headers: ['Fecha', 'Origen', 'Detalle', 'Hab.', 'Monto*'],
            rows: entries.map(e => [fmtDate(e[0]), e[1], e[2], e[3], money(e[4])]),
            total: money(sum(entries, e => e[4])),
            widths: [1.4, 1.5, 4, 0.9, 1.7],
            kpis: [['Ingresos totales', money(sum(entries, e => e[4]))], ['Hospedaje', money(sum(entries.filter(e => e[1] === 'Hospedaje'), e => e[4]))], ['Consumos', money(sum(charges, b => b.amount))]],
            chart: { title: 'Ingresos por habitación', items: groupTotals(entries, e => `Hab. ${e[3]}`, e => e[4]) },
        };
    }

    function currentReport() {
        const type = $('report-type').value;
        const from = $('report-date-from').value;
        const to = $('report-date-to').value;
        if (!from || !to) { showToast('Elegí la fecha inicial y la final.', 'error'); return null; }
        if (from > to) { showToast('La fecha inicial no puede ser posterior a la final.', 'error'); return null; }
        return { type, from, to, period: `${fmtDate(from)} al ${fmtDate(to)}`, ...buildReport(type, from, to) };
    }
    const isNum = h => h.endsWith('*');
    const headText = h => h.replace('*', '');

    function previewReport() {
        const r = currentReport();
        if (!r) return;
        const cls = i => isNum(r.headers[i]) ? ' class="num"' : '';
        $('preview-content').innerHTML = `<p><strong>Reporte de ${reportNames[r.type]}</strong> · ${r.period}<br>${r.note}</p>
            <div class="table-responsive"><table class="crud-table">
                <thead><tr>${r.headers.map((h, i) => `<th${cls(i)}>${headText(h)}</th>`).join('')}</tr></thead>
                <tbody>${r.rows.length ? r.rows.map(row => `<tr class="row-empty">${row.map((c, i) => `<td${cls(i)}>${esc(c)}</td>`).join('')}</tr>`).join('') : emptyRow(r.headers.length, 'No hay datos en este período.')}</tbody>
                ${r.total && r.rows.length ? `<tfoot><tr><td colspan="${r.headers.length - 1}">${r.totalLabel || 'Total'}</td><td class="num">${r.total}</td></tr></tfoot>` : ''}
            </table></div>`;
        $('report-preview').style.display = 'block';
    }

    // Limelight (licencia OFL), recortada a las letras de "RoomDesk" para el logo del PDF.
    const LOGO_FONT = 'AAEAAAAPAIAAAwBwR0RFRgARAAkAAAEYAAAAFk9TLzJpGw1wAAACIAAAAGBjbWFwAfYBvAAAAuAAAABsY3Z0IBevCIoAAAG4AAAAMGZwZ21Bef+XAAAMeAAAB0lnYXNwAAAAEAAAAPwAAAAIZ2x5Zm73s84AAAaUAAAF4mhlYWQfj0RaAAAB6AAAADZoaGVhD78HSAAAAXAAAAAkaG10eCtfA70AAAGUAAAAJGxvY2EFbAcIAAABBAAAABRtYXhwARAIHAAAATAAAAAgbmFtZUUxYvcAAANMAAADRnBvc3T/lwBLAAABUAAAACBwcmVwAUUqKwAAAoAAAABgAAEAAf//AA8AAAAAAAAAXAEdAYAByQI7AoYC8QABAAAADAAAAAAAAAACAAEAAQAIAAEAAAABAAAACQCYAAcAAAAAAAIALgA5ADwAAACSB0kAAwAAAAMAAAAAAAD/lABLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAB0j9iwAAClv/hP9YCPAAAQAAAAAAAAAAAAAAAAAAAAkBmwAAAcgAAAYqALEF3QCxBRQAUQUiAK0IqQCtBRcAUQP/AF8AAAAAAAAAAAAAAAAAUQBJAFECHwBJAEoFlP/3BYcEPv/3/sAFmf/3Bh4EPv/3/q4AAQAAAAEAgwehCA9fDzz1IAkIAAAAAADLpmK1AAAAAMxXl1n/hP2ECPAHSAAAAAgAAgAAAAAAAAADBN0BkAAFAAAFmgUzAAABHwWaBTMAAAPRAFgCiAAAAgAAAAAAAAAAAIAAACcAAABKAAAAAAAAAABTVEMgAEAAIABzB0j9hgAAB0gCdSAAAJMAAAAABCwFhwAAACAAAUuwelJYsQEBjlm5CAAIAGMgsAEjRCCwAyNwsBVFICCwKGBmIIpVWLACJWGwAUVjI2KwAiNEswoLAwIrswwRAwIrsxIXAwIrWbIEKAdFUkSzDBEEAiu4Af+FsASNsQUARAAAAAIAAAADAAAAFAADAAEAAAAUAAQAWAAAABIAEAADAAIAIABEAFIAZQBrAG0AbwBz//8AAAAgAEQAUgBlAGsAbQBvAHP////h/77/sf+f/5r/mf+Y/5UAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAZgADAAEECQAAAeYA+gADAAEECQABABIA6AADAAEECQACAA4A2gADAAEECQADAEgAkgADAAEECQAEACIAcAADAAEECQAFABoAVgADAAEECQAGACIANAADAAEECQAOADQAAABoAHQAdABwADoALwAvAHMAYwByAGkAcAB0AHMALgBzAGkAbAAuAG8AcgBnAC8ATwBGAEwATABpAG0AZQBsAGkAZwBoAHQALQBSAGUAZwB1AGwAYQByAFYAZQByAHMAaQBvAG4AIAAxAC4AMAAwADIATABpAG0AZQBsAGkAZwBoAHQAIABSAGUAZwB1AGwAYQByAE4AaQBjAG8AbABlAEYAYQBsAGwAeQA6ACAATABpAG0AZQBsAGkAZwBoAHQAIABSAGUAZwB1AGwAYQByADoAIAAyADAAMQAxAFIAZQBnAHUAbABhAHIATABpAG0AZQBsAGkAZwBoAHQAQwBvAHAAeQByAGkAZwBoAHQAIAAoAGMAKQAgADIAMAAxADAAIABiAHkAIABTAG8AcgBrAGkAbgAgAFQAeQBwAGUAIABDAG8AIAB3AGkAdABoACAAUgBlAHMAZQByAHYAZQBkACAARgBvAG4AdAAgAE4AYQBtAGUAIABMAGkAbQBlAGwAaQBnAGgAdAAuAA0ADQBUAGgAaQBzACAARgBvAG4AdAAgAFMAbwBmAHQAdwBhAHIAZQAgAGkAcwAgAGwAaQBjAGUAbgBzAGUAZAAgAHUAbgBkAGUAcgAgAHQAaABlACAAUwBJAEwAIABPAHAAZQBuACAARgBvAG4AdAAgAEwAaQBjAGUAbgBzAGUALAAgAFYAZQByAHMAaQBvAG4AIAAxAC4AMQAuAA0AVABoAGkAcwAgAGwAaQBjAGUAbgBzAGUAIABpAHMAIABjAG8AcABpAGUAZAAgAGIAZQBsAG8AdwAsACAAYQBuAGQAIABpAHMAIABhAGwAcwBvACAAYQB2AGEAaQBsAGEAYgBsAGUAIAB3AGkAdABoACAAYQAgAEYAQQBRACAAYQB0ADoADQBoAHQAdABwADoALwAvAHMAYwByAGkAcAB0AHMALgBzAGkAbAAuAG8AcgBnAC8ATwBGAEwAAAACALEAAAXSBYcADwAdAE9ACh0cFBAPDQIABAgrS7ALUFhAGgADAwABACcAAAAOIgACAgEBACcAAQENASMEG0AaAAMDAAEAJwAAAAwiAAICAQEAJwABAQ0BIwRZsDsrEyEgFxYWFxYVEAcGBwYjISUWMzMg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sAAVIEewACNCsgABARUUEy6wESotsCAssQABFBOwEiotsCEssBQqLbAmLLAVKyMgLkawAiVGUlggPFkusQsBFCstsCkssBYriiAgPLAFI0KKOCMgLkawAiVGUlggPFkusQsBFCuwBUMusAsrLbAnLLAAFrAEJbAEJiAuRyNHI2GwASsjIDwgLiM4sQsBFCstsCQssQgEJUKwABawBCWwBCUgLkcjRyNhILAFI0KwASsgsGBQWCCwQFFYswMgBCAbswMmBBpZQkIjIEewBUOwgGJgILAAKyCKimEgsANDYGQjsARDYWRQWLADQ2EbsARDYFmwAyWwgGJhsAIlRmE4IyA8IzgbISAgRiNHsAArI2E4IVmxCwEUKy2wIyywCCNCsCIrLbAlLLAVKy6xCwEUKy2wKCywFishIyAgPLAFI0IjOLELARQrsAVDLrALKy2wIiywABZFIyAuIEaKI2E4sQsBFCstsCossBcrLrELARQrLbArLLAXK7AbKy2wLCywFyuwHCstsC0ssAAWsBcrsB0rLbAuLLAYKy6xCwEUKy2wLyywGCuwGystsDAssBgrsBwrLbAxLLAYK7AdKy2wMiywGSsusQsBFCstsDMssBkrsBsrLbA0LLAZK7AcKy2wNSywGSuwHSstsDYssBorLrELARQrLbA3LLAaK7AbKy2wOCywGiuwHCstsDkssBorsB0rLbA6LCstsDsssQAFRVRYsDoqsAEVMBsiWS0AAAA=';
    const PDF = { cream: [245, 238, 221], soft: [250, 246, 236], brand: [134, 179, 207], blue: [43, 100, 136], ink: [36, 56, 74], muted: [94, 106, 117], line: [222, 214, 196] };
    const PDF_STATUS = {
        [statusNames.confirmed]: [[224, 235, 222], [52, 92, 60]],
        [statusNames.pending]: [[247, 230, 200], [118, 76, 12]],
        [statusNames.cancelled]: [[244, 219, 214], [150, 55, 47]],
    };

    function makePdf(r) {
        const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        doc.addFileToVFS('Limelight.ttf', LOGO_FONT);
        doc.addFont('Limelight.ttf', 'Limelight', 'normal');
        const title = `Reporte de ${reportNames[r.type]}`;
        doc.setProperties({ title: `${title} — Hotel Oasis`, creator: 'RoomDesk' });

        const pageW = 210, left = 16, width = 178, right = left + width, bottom = 274;
        const fill = c => doc.setFillColor(...c);
        const stroke = (c, w) => { doc.setDrawColor(...c); doc.setLineWidth(w); };
        const font = (size, color, style = 'normal') => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); };
        const rightText = (t, x, ty) => doc.text(t, x, ty, { align: 'right' });
        const fit = (t, max) => {
            t = String(t);
            if (doc.getTextWidth(t) <= max) return t;
            while (t && doc.getTextWidth(`${t}…`) > max) t = t.slice(0, -1);
            return `${t}…`;
        };
        let y;

        const logo = (size, ty) => { doc.setFont('Limelight', 'normal'); doc.setFontSize(size); doc.setTextColor(...PDF.brand); doc.text('RoomDesk', left, ty); };
        const newPage = () => {
            doc.addPage();
            logo(15, 15);
            font(8.5, PDF.muted); rightText(`${title}  ·  ${r.period}`, right, 14.5);
            stroke(PDF.brand, 0.4); doc.line(left, 19, right, 19);
            y = 26;
        };

        // Encabezado
        fill(PDF.cream); doc.rect(0, 0, pageW, 36, 'F');
        fill(PDF.brand); doc.rect(0, 36, pageW, 1.4, 'F');
        logo(32, 23.5);
        font(11, PDF.ink, 'bold'); rightText('Hotel Oasis', right, 18);
        font(8.5, PDF.muted); rightText('Demo con datos de ejemplo', right, 23.5);

        font(21, PDF.ink, 'bold'); doc.text(title, left, 53);
        font(10, PDF.blue, 'bold'); doc.text(`Del ${r.period}`, left, 60.5);
        font(8.5, PDF.muted); doc.text(r.note, left, 66);
        y = 73;

        // Cifras principales
        const gap = 4, kpiW = (width - gap * (r.kpis.length - 1)) / r.kpis.length;
        r.kpis.forEach(([label, value], i) => {
            const x = left + i * (kpiW + gap);
            fill(i ? PDF.soft : PDF.blue); doc.roundedRect(x, y, kpiW, 21, 2.5, 2.5, 'F');
            font(8, i ? PDF.muted : [225, 237, 244]); doc.text(fit(label, kpiW - 8), x + 4, y + 7.5);
            font(14, i ? PDF.ink : [255, 255, 255], 'bold'); doc.text(fit(value, kpiW - 8), x + 4, y + 15.8);
        });
        y += 31;

        // Gráfico de barras
        if (r.chart && r.chart.items.length) {
            font(10.5, PDF.ink, 'bold'); doc.text(r.chart.title, left, y);
            y += 4;
            const max = Math.max(...r.chart.items.map(x => x[1])), barX = left + 36, barW = width - 36 - 30;
            r.chart.items.forEach(([label, value]) => {
                font(8.5, PDF.ink); doc.text(fit(label, 33), left, y + 4.2);
                fill(PDF.soft); doc.roundedRect(barX, y + 0.8, barW, 4.6, 1, 1, 'F');
                if (value > 0) { fill(PDF.brand); doc.roundedRect(barX, y + 0.8, Math.max(2, barW * value / max), 4.6, 1, 1, 'F'); }
                font(8.5, PDF.ink, 'bold'); rightText(money(value), right, y + 4.2);
                y += 7.6;
            });
            y += 8;
        }

        // Tabla
        const totalW = sum(r.widths, w => w);
        const colW = r.widths.map(w => width * w / totalW);
        const colX = colW.map((_, i) => left + sum(colW.slice(0, i), w => w));
        const cell = (t, i, ty) => isNum(r.headers[i]) ? rightText(t, colX[i] + colW[i] - 3, ty) : doc.text(t, colX[i] + 3, ty);
        const header = () => {
            font(8, PDF.ink, 'bold');
            const lines = r.headers.map((h, i) => doc.splitTextToSize(headText(h), colW[i] - 5));
            const h = Math.max(...lines.map(l => l.length)) * 3.4 + 5.2;
            fill(PDF.cream); doc.rect(left, y, width, h, 'F');
            stroke(PDF.brand, 0.6); doc.line(left, y + h, right, y + h);
            lines.forEach((l, i) => l.forEach((t, n) => cell(t, i, y + h - 3 - (l.length - 1 - n) * 3.4)));
            y += h;
        };
        const lineH = 3.9, totalH = r.total ? 14 : 0;

        header();
        if (!r.rows.length) { font(9, PDF.muted); doc.text('No hay datos en este período.', left + 3, y + 8); }
        r.rows.forEach((cells, ri) => {
            font(9, PDF.ink);
            const lines = cells.map((c, i) => doc.splitTextToSize(String(c), colW[i] - 5));
            const h = Math.max(...lines.map(l => l.length)) * lineH + 5;
            // La última fila se queda en la misma página que el total.
            if (y + h + (ri === r.rows.length - 1 ? totalH : 0) > bottom) { newPage(); header(); }
            lines.forEach((l, i) => {
                if (i === r.statusCol) {
                    const [bg, fg] = PDF_STATUS[cells[i]] || [PDF.soft, PDF.ink];
                    font(8, fg, 'bold'); fill(bg);
                    doc.roundedRect(colX[i] + 2, y + 1.7, doc.getTextWidth(cells[i]) + 5, 5.6, 2.8, 2.8, 'F');
                    doc.text(cells[i], colX[i] + 4.5, y + 5.6);
                    return;
                }
                if (i === r.barCol) {
                    const track = colW[i] - 22, part = Math.min(100, parseFloat(cells[i])) / 100;
                    fill(PDF.cream); doc.roundedRect(colX[i] + 3, y + 3, track, 3, 1, 1, 'F');
                    if (part > 0) { fill(PDF.brand); doc.roundedRect(colX[i] + 3, y + 3, Math.max(2, track * part), 3, 1, 1, 'F'); }
                }
                font(9, PDF.ink, i === 0 || i === cells.length - 1 ? 'bold' : 'normal');
                l.forEach((t, n) => cell(t, i, y + 5.7 + n * lineH));
            });
            y += h;
            stroke(PDF.line, 0.2); doc.line(left, y, right, y);
        });
        if (r.total && r.rows.length) {
            fill(PDF.blue); doc.roundedRect(left, y + 3, width, 10, 2, 2, 'F');
            font(10, [255, 255, 255], 'bold');
            doc.text(r.totalLabel || 'Total', left + 4, y + 9.4);
            rightText(r.total, right - 4, y + 9.4);
        }

        // Pie de página (toLocaleString puede traer espacios que la letra del PDF no tiene)
        const generated = new Date().toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'short' }).replace(/\s/g, ' ');
        const pages = doc.getNumberOfPages();
        for (let n = 1; n <= pages; n++) {
            doc.setPage(n);
            stroke(PDF.line, 0.3); doc.line(left, 282, right, 282);
            font(8, PDF.muted);
            doc.text(`Generado el ${generated}`, left, 287.5);
            rightText(`Página ${n} de ${pages}`, right, 287.5);
        }
        return doc.output('blob');
    }

    let savedReports = [];
    function download(report) {
        const a = document.createElement('a');
        a.href = report.url;
        a.download = report.file;
        document.body.appendChild(a);
        a.click();
        a.remove();
    }
    function renderSavedReports() {
        $('reports-table-body').innerHTML = savedReports.length
            ? savedReports.map(s => `<tr class="row-empty"><td><strong>Reporte de ${s.name}</strong></td><td>${s.period}</td><td>${s.date}</td><td>${s.size}</td><td class="report-actions-cell"><button class="btn-icon-sm btn-download" data-id="${s.id}" aria-label="Descargar">⬇</button><button class="btn-icon-sm btn-delete" data-id="${s.id}" aria-label="Quitar de la lista">✕</button></td></tr>`).join('')
            : emptyRow(5, 'No hay reportes generados');
    }
    function generateReport() {
        const r = currentReport();
        if (!r) return;
        if (!window.jspdf) { showToast('No se pudo cargar la librería de PDF. Revisá tu conexión y recargá.', 'error'); return; }
        const blob = makePdf(r);
        const report = {
            id: newId('rep'), name: reportNames[r.type], period: r.period,
            date: new Date().toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'short' }),
            size: `${Math.max(1, Math.round(blob.size / 1024))} KB`,
            file: `roomdesk_demo_${r.type}_${r.from}_${r.to}.pdf`, url: URL.createObjectURL(blob),
        };
        savedReports.unshift(report);
        renderSavedReports();
        download(report);
        showToast('PDF generado');
    }

    $('btn-generate-pdf').addEventListener('click', generateReport);
    $('btn-preview-report').addEventListener('click', previewReport);
    ['report-type', 'report-date-from', 'report-date-to'].forEach(id => $(id).addEventListener('change', () => {
        // Una vista previa abierta no debe mostrar filtros viejos.
        if ($('report-preview').style.display !== 'none') previewReport();
    }));
    $('reports-table-body').addEventListener('click', e => {
        const btn = e.target.closest('button[data-id]');
        if (!btn) return;
        const report = savedReports.find(s => s.id === btn.dataset.id);
        if (btn.classList.contains('btn-download')) { download(report); return; }
        URL.revokeObjectURL(report.url);
        savedReports = savedReports.filter(s => s !== report);
        renderSavedReports();
    });
    $('report-date-from').value = iso(-15);
    $('report-date-to').value = iso(15);

    // ============================================================
    // 9. INICIO
    // ============================================================
    renderSavedReports();
    render();
});
