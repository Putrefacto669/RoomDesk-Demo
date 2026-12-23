// Pantalla táctil (iPad, tablets): botones más grandes y sin depender del mouse (ver .touch en el CSS).
document.documentElement.classList.toggle('touch', matchMedia('(hover: none), (pointer: coarse)').matches || navigator.maxTouchPoints > 1);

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

    const sum = (list, fn) => list.reduce((t, x) => t + fn(x), 0);
    const money = n => `Q${Number(n).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // ============================================================
    // 2. DATOS DE EJEMPLO
    // ============================================================
    // Los hoteles de ejemplo vienen de hoteles.js, el mismo archivo del motor de reservas
    // (Booking-Roomdesk). Si no carga, la demo usa los datos de Hotel Ejemplo de abajo.
    const HOTELS = window.RD_HOTELS || null;
    // Cada hotel tiene su cuenta en el login; el login deja anotado cuál se usó.
    const readSession = k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
    const readPref = () => readSession('roomdesk_demo_hotel');
    const USER = readSession('roomdesk_demo_user') || 'admin';
    const HOTEL = HOTELS ? HOTELS.pick(readPref()) : null;
    const HOTEL_ID = HOTEL ? HOTEL.id : 'hotel-ejemplo';
    const HOTEL_NAME = HOTEL ? HOTEL.name : 'Hotel Ejemplo';

    // ---- Roles: cada puesto ve solo lo que usa ----
    // admin: todo. Recepción: reservas, huéspedes, cobros y cierre de caja. Limpieza: el tablero de limpieza.
    const ROLES = {
        admin: { name: 'Administración', sections: ['Dashboard', 'Reservaciones', 'Huéspedes', 'Habitaciones', 'Limpieza', 'Reportes', 'Consumo', 'Historial'],
            perms: ['delete', 'rooms', 'reports', 'channels', 'cash', 'inspect', 'front'] },
        recepcion: { name: 'Recepción', sections: ['Dashboard', 'Reservaciones', 'Huéspedes', 'Habitaciones', 'Limpieza', 'Reportes', 'Consumo'],
            perms: ['cash', 'inspect', 'front'] },
        limpieza: { name: 'Limpieza', sections: ['Limpieza'], perms: [] },
    };
    let ROLE_ID = ROLES[readSession('roomdesk_demo_role')] ? readSession('roomdesk_demo_role') : 'admin';
    const role = () => ROLES[ROLE_ID];
    const can = perm => role().perms.includes(perm);
    // Quién hizo cada cosa, para el historial: "admin · Recepción".
    const actor = () => `${USER} · ${role().name}`;

    // status: 'Disponible' o 'Mantenimiento'. "Ocupada" se calcula según las reservas.
    // clean: limpieza de la habitación (housekeeping), independiente de la ocupación.
    // Las habitaciones se guardan por hotel: lo que se edita acá lo usa el motor de reservas.
    let roomsData = HOTEL ? HOTELS.roomsOf(HOTEL) : [
        { id: 'r1', number: '101', type: 'Doble', price: 250, status: 'Disponible', clean: true },
        { id: 'r2', number: '102', type: 'Doble', price: 250, status: 'Disponible', clean: false },
        { id: 'r3', number: '103', type: 'Doble', price: 250, status: 'Disponible', clean: true },
        { id: 'r4', number: '201', type: 'Triple', price: 340, status: 'Disponible', clean: false },
        { id: 'r5', number: '202', type: 'Triple', price: 340, status: 'Mantenimiento', clean: false },
        { id: 'r6', number: '301', type: 'Cuádruple', price: 420, status: 'Disponible', clean: true },
        { id: 'r7', number: '302', type: 'Cuádruple', price: 420, status: 'Disponible', clean: true },
        { id: 'r8', number: 'S1', type: 'Suite', price: 580, status: 'Disponible', clean: true },
        { id: 'r9', number: 'Q1', type: 'Quíntuple', price: 500, status: 'Disponible', clean: true },
        { id: 'r10', number: 'D1', type: 'Dorm', price: 95, status: 'Disponible', clean: false },
        { id: 'r11', number: 'D2', type: 'Dorm', price: 95, status: 'Disponible', clean: true },
        { id: 'r12', number: 'SM1', type: 'Semi', price: 160, status: 'Disponible', clean: true },
    ];
    // Limpieza por pasos y bloqueos por fechas (los mismos que lee el motor de reservas).
    const HK_STATES = ['sucia', 'limpiando', 'limpia', 'inspeccionada'];
    const HK_NAMES = { sucia: 'Sucia', limpiando: 'Limpiando', limpia: 'Limpia', inspeccionada: 'Inspeccionada' };
    const isCleanHk = hk => hk === 'limpia' || hk === 'inspeccionada';
    roomsData.forEach(r => {
        if (!HK_STATES.includes(r.hk)) r.hk = r.clean === false ? 'sucia' : 'inspeccionada';
        r.clean = isCleanHk(r.hk);
        if (!Array.isArray(r.blocks)) r.blocks = [];
    });
    const blockOn = (room, checkin, checkout) => (room.blocks || []).find(b => b.from < checkout && checkin < b.to) || null;

    // Código telefónico por país: el huésped elige el país y escribe solo su número.
    const COUNTRIES = [
        ['GT', 'Guatemala', '+502'], ['SV', 'El Salvador', '+503'], ['HN', 'Honduras', '+504'], ['NI', 'Nicaragua', '+505'],
        ['CR', 'Costa Rica', '+506'], ['PA', 'Panamá', '+507'], ['BZ', 'Belice', '+501'], ['MX', 'México', '+52'],
        ['US', 'Estados Unidos', '+1'], ['CA', 'Canadá', '+1'], ['CU', 'Cuba', '+53'], ['DO', 'República Dominicana', '+1'],
        ['PR', 'Puerto Rico', '+1'], ['CO', 'Colombia', '+57'], ['VE', 'Venezuela', '+58'], ['EC', 'Ecuador', '+593'],
        ['PE', 'Perú', '+51'], ['BO', 'Bolivia', '+591'], ['CL', 'Chile', '+56'], ['AR', 'Argentina', '+54'],
        ['UY', 'Uruguay', '+598'], ['PY', 'Paraguay', '+595'], ['BR', 'Brasil', '+55'], ['ES', 'España', '+34'],
        ['FR', 'Francia', '+33'], ['DE', 'Alemania', '+49'], ['IT', 'Italia', '+39'], ['GB', 'Reino Unido', '+44'],
        ['NL', 'Países Bajos', '+31'], ['CH', 'Suiza', '+41'], ['BE', 'Bélgica', '+32'], ['PT', 'Portugal', '+351'],
        ['SE', 'Suecia', '+46'], ['IL', 'Israel', '+972'], ['IN', 'India', '+91'], ['CN', 'China', '+86'],
        ['JP', 'Japón', '+81'], ['KR', 'Corea del Sur', '+82'], ['AU', 'Australia', '+61'], ['NZ', 'Nueva Zelanda', '+64'],
    ];
    const dialOf = code => (COUNTRIES.find(c => c[0] === code) || COUNTRIES[0])[2];
    const phoneOf = g => g && g.phone ? `${dialOf(g.country)} ${g.phone}` : '';

    let guestsData = HOTEL ? HOTEL.guests.map(g => ({ ...g })) : [
        { id: 'g1', name: 'Edgar Josue López Urbina', email: 'josue.lopez@example.com', country: 'GT', phone: '5555 1234', docType: 'DPI', doc: '2456 78123 0101' },
        { id: 'g2', name: 'María Fernanda Castillo', email: 'maria.castillo@example.com', country: 'GT', phone: '5555 5678', docType: 'DPI', doc: '3012 45678 0101' },
        { id: 'g3', name: 'Carlos Ramírez', email: 'carlos.ramirez@example.com', country: 'MX', phone: '55 1234 9012', docType: 'Pasaporte', doc: 'G12345678' },
        { id: 'g4', name: 'Ana Sofía Morales', email: 'ana.morales@example.com', country: 'SV', phone: '7555 3456', docType: 'Pasaporte', doc: 'A0987654' },
        { id: 'g5', name: 'Luis Fernando Gómez', email: 'luis.gomez@example.com', country: 'GT', phone: '5555 7890', docType: 'DPI', doc: '1987 65432 1601' },
        { id: 'g6', name: 'Paola Hernández', email: 'paola.hernandez@example.com', country: 'US', phone: '305 555 0199', docType: 'Pasaporte', doc: '567812349' },
    ];

    // ---- CRM: visitas anteriores de ejemplo, preferencias y notas ----
    // Las visitas anteriores son de ejemplo (antes de la demo) y solo se ven en la ficha del huésped.
    const PREF_SAMPLES = ['Planta baja', 'Cama extra', 'Desayuno temprano', 'Sin gluten', 'Llega tarde', 'Almohada extra', 'Habitación tranquila', 'Vegetariano'];
    const NOTE_SAMPLES = ['Viene por trabajo: pide factura a nombre de la empresa.', 'Celebró su aniversario la última vez; le gustó la decoración.', 'Pregunta siempre por tours al amanecer.', 'Viaja con una mascota pequeña.', ''];
    function seedCrm(g, i) {
        if (g.crmSeeded) return;
        let h = 0; for (const c of `${HOTEL_ID}:${g.id}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        const rnd = () => (h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9E3779B9) >>> 0) / 4294967296;
        const count = rnd() < 0.55 ? 1 + Math.floor(rnd() * 3) : 0;
        const types = [...new Set(roomsData.map(r => r.type))];
        let day = -40 - Math.floor(rnd() * 60);
        g.visits = Array.from({ length: count }, () => {
            const n = 1 + Math.floor(rnd() * 4), type = types[Math.floor(rnd() * types.length)];
            const room = roomsData.find(r => r.type === type), price = room ? room.price : 250;
            const v = { checkin: iso(day - n), checkout: iso(day), type, channel: ['RoomBooking', 'Booking.com', 'Airbnb'][Math.floor(rnd() * 3)], total: Math.round(price * n * (1 + rnd() * 0.25)) };
            day -= n + 30 + Math.floor(rnd() * 120);
            return v;
        }).reverse();
        g.prefs = g.prefs || (count ? PREF_SAMPLES.filter(() => rnd() < 0.22).slice(0, 3) : []);
        g.notes = g.notes ?? (count ? NOTE_SAMPLES[Math.floor(rnd() * NOTE_SAMPLES.length)] : '');
        g.crmSeeded = true;
    }
    const normMail = s => String(s || '').trim().toLowerCase();
    const normDoc = s => String(s || '').replace(/[\s-]/g, '').toUpperCase();
    // Busca un huésped ya registrado por correo o documento.
    function findGuest(email, doc, exceptId) {
        const m = normMail(email), d = normDoc(doc);
        return guestsData.find(g => g.id !== exceptId && ((m && normMail(g.email) === m) || (d.length >= 4 && normDoc(g.doc) === d))) || null;
    }

    // Resumen del huésped: estadías (anteriores + las del panel), noches, gasto, última visita y canal preferido.
    function guestStats(g) {
        const visits = g.visits || [];
        const real = reservationsData.filter(r => r.guestId === g.id);
        const live = real.filter(r => r.status !== 'cancelled');
        const done = live.filter(r => r.checkedOut || r.checkout < iso(0));
        const stays = visits.length + live.length;
        const nightsN = sum(visits, v => daysBetween(v.checkin, v.checkout)) + sum(live, r => nights(r));
        const spent = sum(visits, v => v.total) + sum(real, r => Math.max(0, paidOf(r)));
        const lastDone = [...visits.map(v => v.checkout), ...done.map(r => r.checkout)].sort().pop() || '';
        const next = live.filter(r => r.checkin >= iso(0) && !r.checkedIn).sort((a, b) => a.checkin.localeCompare(b.checkin))[0] || null;
        const chans = {};
        [...visits, ...live].forEach(x => { chans[x.channel] = (chans[x.channel] || 0) + 1; });
        const fav = Object.entries(chans).sort((a, b) => b[1] - a[1])[0];
        const tags = [];
        if (stays >= 3) tags.push(['frequent', 'Frecuente']); else if (stays === 2) tags.push(['returning', 'Volvió']);
        if (spent >= 5000) tags.push(['vip', 'VIP']);
        if (real.some(r => r.status === 'cancelled')) tags.push(['cancelled', `${real.filter(r => r.status === 'cancelled').length} cancelada${real.filter(r => r.status === 'cancelled').length === 1 ? '' : 's'}`]);
        return { stays, nights: nightsN, spent, last: lastDone, next, fav: fav ? fav[0] : '', tags, visits, real };
    }
    const guestTags = g => guestStats(g).tags.map(([c, l]) => `<span class="guest-tag ${c}">${esc(l)}</span>`).join('');

    // Huésped y habitación van por id: así cualquier edición se refleja en todos lados.
    let reservationsData = HOTEL
        ? HOTEL.reservations.map(([id, guestId, roomId, price, a, b, channel, status]) => ({ id, guestId, roomId, price, checkin: iso(a), checkout: iso(b), channel, status }))
        : [
        { id: 'res1', guestId: 'g1', roomId: 'r1', price: 250, checkin: iso(0), checkout: iso(3), channel: 'RoomBooking', status: 'confirmed' },
        { id: 'res2', guestId: 'g2', roomId: 'r4', price: 340, checkin: iso(-2), checkout: iso(0), channel: 'Booking.com', status: 'confirmed' },
        { id: 'res3', guestId: 'g3', roomId: 'r7', price: 420, checkin: iso(-1), checkout: iso(2), channel: 'Airbnb', status: 'confirmed' },
        { id: 'res4', guestId: 'g4', roomId: 'r10', price: 95, checkin: iso(0), checkout: iso(1), channel: 'RoomBooking', status: 'confirmed' },
        { id: 'res5', guestId: 'g5', roomId: 'r3', price: 250, checkin: iso(4), checkout: iso(6), channel: 'Booking.com', status: 'pending' },
        { id: 'res6', guestId: 'g6', roomId: 'r8', price: 580, checkin: iso(7), checkout: iso(10), channel: 'RoomBooking', status: 'confirmed' },
    ];

    let billingData = HOTEL
        ? HOTEL.consumptions.map(([id, resId, item, category, amount, day]) => ({ id, resId, roomId: reservationsData.find(r => r.id === resId)?.roomId, item, category, amount, date: iso(day) }))
        : [
        { id: 'c1', resId: 'res1', roomId: 'r1', item: 'Cerveza Gallo x4', category: 'Minibar', amount: 80, date: iso(0) },
        { id: 'c2', resId: 'res2', roomId: 'r4', item: 'Desayuno Continental', category: 'Restaurante', amount: 150, date: iso(-1) },
        { id: 'c3', resId: 'res3', roomId: 'r7', item: 'Tour Volcán Pacaya', category: 'Actividades', amount: 320, date: iso(-1) },
        { id: 'c4', resId: 'res4', roomId: 'r10', item: 'Lavandería', category: 'Servicios', amount: 60, date: iso(0) },
    ];

    guestsData.forEach(seedCrm);

    let channelsData = [
        { id: 'ch1', name: 'RoomBooking', active: true },
        { id: 'ch2', name: 'Booking.com', active: true },
        { id: 'ch3', name: 'Airbnb', active: true },
    ];

    let idCounter = 100;
    const newId = prefix => `${prefix}${idCounter++}`;
    // Guardado: se activa recién después de cargar lo guardado (ver "GUARDADO DE LA DEMO").
    var stateReady = false, saveTimer;
    function queueSave() { if (!stateReady) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 400); }

    const guestOf = r => guestsData.find(g => g.id === r.guestId) || {};
    const roomNumber = r => roomsData.find(x => x.id === r.roomId)?.number || '—';
    const nights = r => daysBetween(r.checkin, r.checkout);
    const cleanLabel = room => HK_NAMES[room.hk] || (room.clean === false ? 'Sucia' : 'Limpia');
    const stayTotal = r => nights(r) * r.price;
    // Un consumo pertenece a una estadía: de ahí salen la habitación y el huésped.
    const resOf = b => reservationsData.find(r => r.id === b.resId);
    const consumerOf = b => guestOf(resOf(b) || {}).name || '—';
    // Alojado: hizo check-in y todavía no hizo check-out (lo marca la recepción, no las fechas).
    const inHouse = r => r.status === 'confirmed' && !!r.checkedIn && !r.checkedOut;

    function roomStatus(room) {
        if (room.status === 'Mantenimiento') return 'Mantenimiento';
        return reservationsData.some(r => r.roomId === room.id && inHouse(r)) ? 'Ocupada' : 'Disponible';
    }

    // Cuenta de cada estadía: hospedaje + consumos − pagos = saldo.
    const PAY_METHODS = ['Efectivo', 'Tarjeta', 'Transferencia', 'Depósito'];
    const chargesSum = r => sum(billingData.filter(b => b.resId === r.id), b => b.amount);
    const accountTotal = r => (r.status === 'cancelled' ? (r.penalty || 0) : stayTotal(r)) + chargesSum(r);
    const paidOf = r => sum(r.payments || [], p => p.amount);
    const balanceOf = r => Math.round((accountTotal(r) - paidOf(r)) * 100) / 100;
    const signed = n => n < 0 ? `−${money(-n)}` : money(n);
    const fmtWhen = s => { const d = new Date(s); return `${fmtDate(toIso(d))} ${d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}`; };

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
    const kind = () => ({ Dashboard: 'Reservaciones', Reportes: 'Config. Canal', Limpieza: 'Habitaciones' }[currentSection] || currentSection);

    document.querySelectorAll('.user-name').forEach(el => el.textContent = USER);
    document.title = `RoomDesk — Versión de prueba (${HOTEL_NAME})`;
    $('crud-title').textContent = `Bienvenido, ${USER}`;

    $('logout-btn').addEventListener('click', async () => {
        if (!await confirmAction('Tus cambios quedan guardados en este navegador. Para empezar de cero usá "Reiniciar demo".', { title: '¿Cerrar sesión?', okText: 'Cerrar sesión' })) return;
        saveState();
        try { ['roomdesk_demo_session', 'roomdesk_demo_hotel', 'roomdesk_demo_user', 'roomdesk_demo_role'].forEach(k => sessionStorage.removeItem(k)); } catch (e) { }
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
            const back = document.activeElement;
            overlay.style.display = 'flex';
            requestAnimationFrame(() => overlay.classList.add('open'));
            $('confirm-cancel').focus();
            trapFocus(overlay);

            closeConfirm = val => {
                overlay.classList.remove('open');
                overlay.style.display = 'none';
                closeConfirm = null;
                // El foco vuelve a donde estaba (si sigue en pantalla).
                if (back && document.contains(back) && back.getClientRects().length) back.focus();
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
            currentSection = btn.dataset.section || btn.querySelector('span').textContent.trim();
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
        try { localStorage.setItem('theme', t); } catch (e) { }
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
    const HK_BADGE = { sucia: 'hk-dirty', limpiando: 'hk-progress', limpia: 'hk-clean', inspeccionada: 'hk-inspected' };
    const cleanBadge = room => badge(HK_BADGE[room.hk] || 'hk-clean', cleanLabel(room));
    const channelBadge = c => c.active ? badge('channel', 'Activo') : badge('channel-inactive', 'Inactivo');
    const roomChip = r => `<span class="badge-channel" style="font-weight:700;">${esc(roomNumber(r))}</span>`;

    const actionsFull = id => `<td><div class="action-buttons"><button class="btn-icon edit-btn" data-id="${id}" aria-label="Editar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg></button>${can('delete') ? `<button class="btn-icon delete delete-btn" data-id="${id}" aria-label="Eliminar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>` : ''}</div></td>`;
    // Recepción no edita habitaciones (eso es de la administración) y nadie fuera de la administración borra registros.
    const actions = id => currentSection === 'Habitaciones' && !can('rooms') ? '<td><span class="cell-subtext">Solo lectura</span></td>' : actionsFull(id);

    function emptyRow(cols, text) {
        return `<tr class="row-empty"><td colspan="${cols}" class="table-empty"><span class="empty-icon"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/><path d="M8 11h6"/></svg></span><span>${text}</span></td></tr>`;
    }

    // Solo lo que pasa hoy: entradas, salidas y huéspedes alojados.
    function todayMovements() {
        const today = iso(0);
        const out = [];
        reservationsData.forEach(r => {
            if (r.status === 'cancelled') return;
            if (r.checkedOut) { if (toIso(new Date(r.checkedOut)) === today) out.push([r, badge('done', 'Salió hoy')]); return; }
            if (inHouse(r)) out.push([r, r.checkout <= today ? badge('departure', 'Sale hoy') : badge('inhouse', 'Alojado')]);
            else if (r.checkin <= today && today < r.checkout) out.push([r, badge('arrival', r.checkin === today ? 'Llega hoy' : 'Sin check-in')]);
        });
        return out;
    }

    // ============================================================
    // HISTORIAL DE MOVIMIENTOS
    // ============================================================
    const LOG_TYPE = { Reservaciones: 'Reservaciones', Huéspedes: 'Huéspedes', Habitaciones: 'Habitaciones', Consumo: 'Consumo', 'Config. Canal': 'Canales' };
    const LOG_TYPES = ['Huéspedes', 'Reservaciones', 'Pagos', 'Mensajes', 'Habitaciones', 'Limpieza', 'Tarifas', 'Consumo', 'Canales', 'Usuarios'];
    const ACTION_BADGE = { Alta: 'arrival', Edición: 'channel', Baja: 'departure', Voucher: 'pending', Ingreso: 'arrival', Salida: 'departure', 'Check-in': 'arrival', 'Check-out': 'departure', Pago: 'inhouse', Reembolso: 'departure', Cancelación: 'departure', Cierre: 'channel', Sucia: 'departure', Limpieza: 'pending', Limpia: 'arrival', Inspección: 'inhouse', Bloqueo: 'pending', Desbloqueo: 'arrival', Mensaje: 'channel', Factura: 'inhouse' };
    const roomStateName = s => s === 'Mantenimiento' ? 'En mantenimiento' : 'Disponible';
    const docOf = g => g.doc ? `${g.docType || 'Documento'} · ${g.doc}` : '—';
    const roomInfo = r => (HOTEL ? HOTELS.typeOf(HOTEL, r.type) : { name: r.type, cap: '', beds: '', size: '', perks: [], blurb: '' });
    const roomPhoto = (r, w = 330) => { const t = roomInfo(r); return HOTEL && t.photo ? HOTELS.photo(t.photo, w) : null; };
    const capText = t => t.perBed ? `Por cama · ${t.bedsPerRoom} camas` : t.cap ? `Hasta ${t.cap} ${t.cap === 1 ? 'persona' : 'personas'}` : '—';
    const DESCRIBE = {
        Reservaciones: r => `${guestOf(r).name || '—'} · Hab. ${roomNumber(r)} · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)}`,
        Huéspedes: g => g.name,
        Habitaciones: r => `Habitación ${r.number} (${r.type})`,
        Consumo: b => `${b.item} · ${money(b.amount)} · Hab. ${roomNumber(b)} (${consumerOf(b)})`,
        'Config. Canal': c => `Canal ${c.name}`,
    };
    // Campos que se comparan al editar, para anotar qué cambió.
    const DIFF = {
        Reservaciones: [['Huésped', r => guestOf(r).name], ['Habitación', roomNumber], ['Entrada', r => fmtDate(r.checkin)], ['Salida', r => fmtDate(r.checkout)], ['Tarifa', r => money(r.price)], ['Canal', r => r.channel], ['Estado', r => statusNames[r.status]]],
        Huéspedes: [['Nombre', g => g.name], ['Documento', docOf], ['Correo', g => g.email], ['Teléfono', g => phoneOf(g) || '—'], ['NIT', g => g.nit || 'CF'], ['Preferencias', g => (g.prefs || []).join(', ') || '—'], ['Notas', g => g.notes || '—']],
        Habitaciones: [['Número', r => r.number], ['Tipo', r => r.type], ['Tarifa', r => money(r.price)], ['Estado de la habitación', r => roomStateName(r.status)], ['Limpieza de la habitación', cleanLabel]],
        Consumo: [['Estadía', b => `Hab. ${roomNumber(b)} (${consumerOf(b)})`], ['Concepto', b => b.item], ['Categoría', b => b.category], ['Monto', b => money(b.amount)], ['Fecha', b => fmtDate(b.date)]],
        'Config. Canal': [['Nombre', c => c.name], ['Estado', c => c.active ? 'Activo' : 'Inactivo']],
    };
    let historyData = [];
    let historyFilter = 'Todos';
    // Lo cargado como ejemplo (fechas pasadas) lo hizo la administración.
    const BOOT = Date.now();
    const logEvent = (type, action, text, detail = '', at = new Date(), by = at.getTime() < BOOT - 60000 ? `${USER} · Administración` : actor()) => historyData.push({ id: newId('h'), at, type, action, text, detail, by });
    const at = (isoDay, hh, mm) => new Date(`${isoDay}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`);
    const before = (isoDay, n) => (isoDay < iso(0) ? addDays(isoDay, -n) : iso(-n));

    // Historial de ejemplo, coherente con los datos de la demo.
    reservationsData.forEach((r, i) => {
        const day = before(r.checkin, 3);
        logEvent('Huéspedes', 'Alta', guestOf(r).name, `${guestOf(r).email} · ${phoneOf(guestOf(r))}`, at(day, 9, 10 + i * 7));
        logEvent('Reservaciones', 'Alta', DESCRIBE.Reservaciones(r), `Canal: ${r.channel} · ${statusNames[r.status]}`, at(day, 9, 14 + i * 7));
    });
    logEvent('Habitaciones', 'Edición', 'Habitación 202 (Triple)', 'Estado: En servicio → Mantenimiento', at(iso(-1), 8, 32));
    billingData.forEach((b, i) => logEvent('Consumo', 'Alta', DESCRIBE.Consumo(b), b.category, at(b.date, 13 + i, 5 + i * 11)));
    logEvent('Reservaciones', 'Edición', DESCRIBE.Reservaciones(reservationsData[0]), 'Estado: Pendiente → Confirmada', at(iso(-1), 17, 48));
    // Sesiones de usuarios: ayer entró y salió la recepción; hoy entró la cuenta de este hotel.
    logEvent('Usuarios', 'Ingreso', `${USER} inició sesión`, 'Turno de la mañana', at(iso(-1), 7, 52));
    logEvent('Usuarios', 'Salida', `${USER} cerró sesión`, 'Fin del turno', at(iso(-1), 22, 6));
    logEvent('Usuarios', 'Ingreso', `${USER} inició sesión`, `${HOTEL_NAME} · desde este navegador`);

    // Ningún movimiento de ejemplo puede quedar en el futuro (por ejemplo, si se abre la demo temprano).
    historyData.forEach((h, i) => { if (h.at > new Date()) h.at = new Date(Date.now() - (historyData.length - i) * 6 * 60000); });

    // ============================================================
    // RESERVAS WEB — las del motor de reservas (Booking-Roomdesk)
    // Viven en el mismo sitio, así que se comparten por localStorage:
    // el huésped reserva allá, aparece acá; si acá se confirma o cancela,
    // el huésped lo ve al consultar su reserva.
    // ============================================================
    const WEB_KEY = 'roomdesk_reservas_web';
    const readAll = () => { try { const v = JSON.parse(localStorage.getItem(WEB_KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
    // Las reservas viejas, de antes de que hubiera varios hoteles, son de Hotel Ejemplo.
    const ofHotel = b => (b.hotel || 'hotel-ejemplo') === HOTEL_ID;
    const readWeb = () => readAll().filter(ofHotel);
    const webPay = b => b.paid ? 'pagada en línea (prueba)' : 'paga al llegar';
    function addWeb(b) {
        if (!roomsData.some(r => r.id === b.roomId) || reservationsData.some(r => r.webCode === b.code)) return null;
        const g = b.guest || {};
        // Si ya lo conocemos (mismo correo o documento), la reserva va a su ficha.
        const known = findGuest(g.email, g.doc);
        const gid = known ? known.id : 'gw-' + b.code;
        if (!known) guestsData.push({ id: gid, name: g.name || 'Huésped web', gender: g.gender || '', email: g.email || '', country: g.country || 'GT', phone: g.phone || '', docType: g.docType, doc: g.doc || '' });
        const n = Math.max(1, daysBetween(b.checkin, b.checkout));
        // En dormitorios el precio de la noche incluye todas las camas reservadas.
        const r = { id: 'web-' + b.code, webCode: b.code, guestId: gid, returning: !!known, roomId: b.roomId, price: Math.round(b.total / n * 100) / 100, checkin: b.checkin, checkout: b.checkout, channel: 'RoomBooking', status: b.status,
            payments: b.paid ? [{ id: 'pw-' + b.code, at: b.createdAt || new Date().toISOString(), amount: b.total, method: 'Tarjeta', note: 'Pagado en RoomBooking' }] : [] };
        if (b.status === 'cancelled') {
            r.penalty = b.penalty || 0;
            const back = (b.paid ? b.total : 0) - r.penalty;
            if (back > 0) r.payments.push({ id: 'rw-' + b.code, at: b.updatedAt || b.createdAt || new Date().toISOString(), amount: -back, method: 'Tarjeta', note: r.penalty ? 'Reembolso' : 'Reembolso automático (RoomBooking)' });
        }
        reservationsData.push(r);
        return r;
    }
    // Reservas web de ejemplo (las mismas que muestra "Mi reserva" en el motor).
    if (HOTELS && HOTELS.seedSamples) HOTELS.seedSamples();
    readWeb().forEach(b => {
        const r = addWeb(b);
        if (r) logEvent('Reservaciones', 'Alta', DESCRIBE.Reservaciones(r), `Reserva web ${b.code} · ${webPay(b)}`, new Date(b.createdAt || Date.now()));
    });
    // Estadías de ejemplo: los que llegaron antes de hoy ya hicieron check-in; los que se
    // fueron, check-out con la cuenta pagada. Algunas reservas futuras dejaron anticipo.
    reservationsData.forEach((r, i) => {
        r.payments = r.payments || [];
        if (r.status !== 'confirmed') return;
        const today = iso(0), pay = (amount, method, note, when) => r.payments.push({ id: newId('p'), at: when.toISOString(), amount: Math.round(amount * 100) / 100, method, note });
        if (r.checkin < today) r.checkedIn = at(r.checkin, 15, 5 + i * 3).toISOString();
        if (r.checkout < today) r.checkedOut = at(r.checkout, 10, 20 + i).toISOString();
        if (r.webCode) return; // las web traen su propio pago
        if (r.checkedOut) pay(accountTotal(r), 'Tarjeta', 'Pago al salir', at(r.checkout, 10, 15 + i));
        else if (r.checkedIn) pay(stayTotal(r) * 0.5, 'Transferencia', 'Anticipo 50%', at(before(r.checkin, 2), 11, 30));
        else if (i % 2 === 0) pay(stayTotal(r) * 0.3, 'Transferencia', 'Anticipo 30%', at(before(r.checkin, 3), 16, 40));
    });
    reservationsData.forEach(r => (r.payments || []).forEach(p => logEvent('Pagos', 'Pago', DESCRIBE.Reservaciones(r), `${money(p.amount)} · ${p.method}${p.note ? ' · ' + p.note : ''}`, new Date(p.at))));
    reservationsData.filter(r => r.checkedIn).forEach(r => logEvent('Reservaciones', 'Check-in', DESCRIBE.Reservaciones(r), '', new Date(r.checkedIn)));
    reservationsData.filter(r => r.checkedOut).forEach(r => logEvent('Reservaciones', 'Check-out', DESCRIBE.Reservaciones(r), 'Cuenta pagada', new Date(r.checkedOut)));
    historyData.forEach((h, i) => { if (h.at > new Date()) h.at = new Date(Date.now() - (historyData.length - i) * 6 * 60000); });

    // Lo que cambia en el panel (estado, fechas, habitación) vuelve al motor.
    function syncWeb() {
        const list = readAll();
        let changed = false;
        list.forEach(b => {
            if (!ofHotel(b)) return;
            const r = reservationsData.find(x => x.webCode === b.code);
            const upd = r
                ? { status: r.status, checkin: r.checkin, checkout: r.checkout, roomId: r.roomId, roomNumber: roomNumber(r), total: stayTotal(r), ...(r.status === 'cancelled' && (r.penalty || b.penalty !== undefined) ? { penalty: r.penalty || 0 } : {}) }
                : { status: 'cancelled' }; // la borraron en el panel
            if (Object.keys(upd).some(k => b[k] !== upd[k])) { Object.assign(b, upd, { updatedAt: new Date().toISOString() }); changed = true; }
        });
        if (changed) try { localStorage.setItem(WEB_KEY, JSON.stringify(list)); } catch (e) { }
    }
    // Si el huésped reserva o cancela con el panel abierto en otra pestaña, se ve al instante.
    window.addEventListener('storage', e => {
        if (e.key !== WEB_KEY) return;
        readWeb().forEach(b => {
            const r = reservationsData.find(x => x.webCode === b.code);
            if (!r) {
                const nr = addWeb(b);
                if (!nr) return;
                logEvent('Reservaciones', 'Alta', DESCRIBE.Reservaciones(nr), `Reserva web ${b.code} · ${webPay(b)}`);
                const st = guestStats(guestOf(nr));
                showToast(nr.returning ? `Nueva reserva web: ${guestOf(nr).name} vuelve (${st.stays} estadías) · Hab. ${roomNumber(nr)}` : `Nueva reserva web: ${b.guest?.name || 'huésped'} · Hab. ${roomNumber(nr)}`, 'info', 5000);
            } else if (b.status === 'cancelled' && r.status !== 'cancelled') {
                r.status = 'cancelled';
                logEvent('Reservaciones', 'Edición', DESCRIBE.Reservaciones(r), 'Estado: cancelada por el huésped desde la web');
                // El motor solo deja cancelar gratis (48 horas antes): se devuelve todo lo pagado.
                const back = paidOf(r);
                if (back > 0) {
                    r.payments.push({ id: newId('p'), at: new Date().toISOString(), amount: -back, method: 'Tarjeta', note: 'Reembolso automático (RoomBooking)' });
                    logEvent('Pagos', 'Reembolso', DESCRIBE.Reservaciones(r), `${money(back)} · Tarjeta · Reembolso automático (RoomBooking)`);
                }
                showToast(`${guestOf(r).name} canceló su reserva web (Hab. ${roomNumber(r)}).`, 'warning', 5000);
            }
        });
        render();
    });

    const fmtTime = d => d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' }).replace(/\s/g, ' ');
    const fmtStamp = d => fmtDate(toIso(d));

    const sections = {
        Dashboard: {
            subtitle: 'Resumen de ocupación para hoy.',
            title: 'Movimientos de hoy',
            empty: 'No hay entradas, salidas ni huéspedes alojados hoy.',
            head: ['Huésped', 'Habitación', 'Movimiento', 'Saldo', 'Canal', 'Acción'],
            rows: () => todayMovements().map(([r, b]) => [r.id, `<td><strong>${esc(guestOf(r).name)}</strong></td><td>${roomChip(r)}</td><td>${b}</td><td>${balanceCell(r)}</td><td>${badge('channel', r.channel)}</td><td>${stayButton(r)}</td>`]),
        },
        Reservaciones: {
            subtitle: 'Habitación, fechas, precio y canal.',
            empty: 'No hay reservaciones.',
            head: ['Huésped', 'Habitación', 'Check-In / Out', 'Precio', 'Canal', 'Estado', 'Contacto', 'Acciones'],
            rows: () => reservationsData.map(r => [r.id, `<td><strong>${esc(guestOf(r).name)}</strong></td><td>${roomChip(r)}</td><td>In: ${fmtDate(r.checkin)}<span class="cell-subtext">Out: ${fmtDate(r.checkout)}</span></td><td><strong>${money(r.price)}</strong><span class="cell-subtext">por noche</span></td><td>${badge('channel', r.channel)}</td><td>${statusBadge(r.status)}<span class="cell-subtext">${esc(ganttState(r)[1])} · ${balanceOf(r) > 0 ? `Saldo ${money(balanceOf(r))}` : 'Pagada'}</span></td><td>${esc(guestOf(r).email)}<span class="cell-subtext">${esc(phoneOf(guestOf(r)) || '—')}</span></td>${actions(r.id)}`]),
        },
        Huéspedes: {
            subtitle: 'Ficha de cada huésped: historial, gasto, preferencias y notas.',
            empty: 'No hay huéspedes registrados.',
            head: ['Huésped', 'Contacto', 'Historial', 'Total gastado', 'Acciones'],
            rows: () => guestsData.map(g => { const st = guestStats(g); return [g.id, `<td><strong>${esc(g.name)}</strong><span class="cell-subtext">${esc(docOf(g))}</span>${st.tags.length ? `<span class="guest-tags">${guestTags(g)}</span>` : ''}</td><td>${esc(g.email)}<span class="cell-subtext">${esc(phoneOf(g) || '—')}</span></td><td><strong>${st.stays} ${st.stays === 1 ? 'estadía' : 'estadías'}</strong><span class="cell-subtext">${st.last ? `Última: ${fmtDate(st.last)}` : st.next ? `Llega: ${fmtDate(st.next.checkin)}` : 'Primera visita'}</span></td><td><strong>${money(st.spent)}</strong>${st.fav ? `<span class="cell-subtext">Reserva por ${esc(st.fav)}</span>` : ''}</td>${actions(g.id)}`]; }),
        },
        Habitaciones: {
            subtitle: 'Inventario, tarifas y disponibilidad.',
            empty: 'No hay habitaciones registradas.',
            head: ['Habitación', 'Como la ve el huésped', 'Precio Base', 'Estado de la habitación', 'Limpieza de la habitación', 'Acciones'],
            rows: () => roomsData.map(r => [r.id, `<td><span class="room-cell">${roomPhoto(r) ? `<img class="room-thumb" src="${esc(roomPhoto(r).src)}" alt="" loading="lazy">` : ''}<strong>${esc(r.number)}</strong></span></td><td><strong>${esc(roomInfo(r).name)}</strong><span class="cell-subtext">${esc(r.type)} · ${esc(capText(roomInfo(r)))}</span></td><td><strong>${money(r.price)}</strong><span class="cell-subtext">por noche</span></td><td>${roomBadge(r)}</td><td>${cleanBadge(r)}</td>${actions(r.id)}`]),
        },
        Consumo: {
            subtitle: 'Gastos adicionales y minibar.',
            empty: 'No hay consumos registrados.',
            head: ['Habitación', 'Huésped', 'Concepto', 'Categoría', 'Fecha', 'Importe', 'Acciones'],
            rows: () => billingData.map(b => [b.id, `<td><strong>${esc(roomNumber(b))}</strong></td><td>${esc(consumerOf(b))}</td><td>${esc(b.item)}</td><td><span class="badge-channel">${esc(b.category)}</span></td><td>${fmtDate(b.date)}</td><td><strong style="color:var(--success-color);">${money(b.amount)}</strong></td>${actions(b.id)}`]),
        },
        'Config. Canal': {
            subtitle: 'Canales por los que llegan las reservas.',
            title: 'Canales de reserva',
            empty: 'No hay canales configurados.',
            head: ['Canal', 'Reservaciones', 'Estado', 'Acciones'],
            rows: () => channelsData.map(c => [c.id, `<td><strong>${esc(c.name)}</strong></td><td>${reservationsData.filter(r => r.channel === c.name).length}</td><td>${channelBadge(c)}</td>${actions(c.id)}`]),
        },
        Reportes: { subtitle: 'Reportes en PDF y canales de reserva.' },
        Limpieza: { subtitle: 'Qué habitación limpiar primero y en qué paso va cada una.' },
        Historial: {
            subtitle: 'Todo lo que se hizo en el panel, separado por tipo.',
            title: 'Historial de movimientos',
            empty: 'No hay movimientos de este tipo.',
            head: ['Fecha y hora', 'Tipo', 'Movimiento', 'Detalle', 'Usuario'],
            rows: () => [...historyData].sort((a, b) => b.at - a.at).filter(h => historyFilter === 'Todos' || h.type === historyFilter)
                .map(h => [null, `<td>${fmtStamp(h.at)}<span class="cell-subtext">${fmtTime(h.at)}</span></td><td><span class="badge-channel">${esc(h.type)}</span></td><td>${badge(ACTION_BADGE[h.action], h.action)}</td><td><strong>${esc(h.text)}</strong>${h.detail ? `<span class="cell-subtext">${esc(h.detail)}</span>` : ''}</td><td>${esc(h.by || USER)}</td>`]),
        },
    };

    function render() {
        syncWeb();
        queueSave();
        if (HOTEL) HOTELS.saveRooms(HOTEL_ID, roomsData);
        const isDashboard = currentSection === 'Dashboard';
        const isReports = currentSection === 'Reportes';
        const s = sections[currentSection];

        const isHk = currentSection === 'Limpieza';
        $('crud-subtitle').textContent = isReports && !can('reports') ? 'Cierre de caja del día.' : s.subtitle;
        $('reports-section').style.display = isReports ? 'block' : 'none';
        $('main-data-box').style.display = isReports || isHk ? 'none' : 'flex';
        $('hk-section').style.display = isHk ? 'flex' : 'none';
        if (isHk) renderHousekeeping();
        $('blocks-section').style.display = currentSection === 'Habitaciones' ? 'flex' : 'none';
        if (currentSection === 'Habitaciones') renderBlocks();
        $('dashboard-cards-section').style.display = isDashboard ? 'grid' : 'none';
        const isHistory = currentSection === 'Historial';
        $('crud-actions-panel').style.display = isDashboard || isReports || isHistory || isHk || (currentSection === 'Habitaciones' && !can('rooms')) ? 'none' : 'flex';
        $('accounts-section').style.display = currentSection === 'Consumo' ? 'flex' : 'none';
        const showRates = currentSection === 'Habitaciones' && HOTEL && can('rooms');
        $('rates-section').style.display = showRates ? 'flex' : 'none';
        if (showRates) renderRates();
        if (currentSection === 'Consumo') renderAccounts();
        $('history-filters').hidden = !isHistory;
        if (isHistory) renderHistoryFilters();

        if (isDashboard) renderCards();

        $('gantt-section').style.display = isDashboard ? 'flex' : 'none';
        if (isDashboard) renderGantt();
        const showMsgs = isDashboard && can('front');
        $('msg-section').style.display = showMsgs ? 'flex' : 'none';
        if (showMsgs) renderMsgSuggestions();
        const showTrends = isDashboard && can('reports');
        $('trends-section').style.display = showTrends ? 'flex' : 'none';
        if (showTrends) renderTrends();

        if (isHk) return;
        if (isReports) {
            fillTable(sections['Config. Canal'], $('channels-table-head'), $('channels-table-body'));
            renderCash();
            if ($('report-preview').style.display !== 'none') previewReport();
            return;
        }

        $('data-box-title').textContent = s.title || currentSection;
        $('crud-table-container').style.display = 'block';
        fillTable(s, tableHead, tableBody);
    }

    // ---- Tarjetas del Dashboard ----
    function setCard(id, number, sub, warn = false) {
        const card = $(id);
        card.querySelector('.card-number').textContent = number;
        const p = card.querySelector('.card-sub');
        p.textContent = sub;
        p.classList.toggle('warn', warn);
    }

    function renderCards() {
        const today = iso(0);
        const live = reservationsData.filter(r => r.status !== 'cancelled');
        const roomOf = r => roomsData.find(x => x.id === r.roomId);
        const roomList = list => [...new Set(list.map(roomNumber))].join(', ');

        // Ocupación: solo cuentan las habitaciones en servicio.
        const inService = roomsData.filter(r => r.status !== 'Mantenimiento');
        const occupied = inService.filter(r => roomStatus(r) === 'Ocupada').length;
        const maint = roomsData.length - inService.length;
        const pct = inService.length ? Math.round(occupied * 100 / inService.length) : 0;
        setCard('card-occupancy', `${pct}%`, `${occupied} de ${inService.length} hab.${maint ? ` · ${maint} en mant.` : ''}`);

        // Llegadas: avisa si la habitación todavía no está limpia.
        const arrivals = live.filter(r => r.checkin === today);
        const dirty = arrivals.filter(r => roomOf(r)?.clean === false);
        setCard('card-arrivals', arrivals.length,
            dirty.length ? `Hab. ${roomList(dirty)} sin limpiar` : arrivals.length ? `Hab. ${roomList(arrivals)}` : 'Sin llegadas hoy',
            dirty.length > 0);

        const departures = live.filter(r => r.checkout === today);
        setCard('card-departures', departures.length, departures.length ? `Hab. ${roomList(departures)}` : 'Sin salidas hoy');

        // Ingresos del mes: noches confirmadas dentro del mes + consumos del mes.
        const monthStart = `${today.slice(0, 7)}-01`;
        const monthEnd = addDays(monthStart, new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate());
        const nightsIn = r => Math.max(0, daysBetween(r.checkin > monthStart ? r.checkin : monthStart, r.checkout < monthEnd ? r.checkout : monthEnd));
        const lodging = sum(reservationsData.filter(r => r.status === 'confirmed'), r => nightsIn(r) * r.price);
        const extras = sum(billingData.filter(b => b.date >= monthStart && b.date < monthEnd), b => b.amount);
        setCard('card-revenue', `Q${Math.round(lodging + extras).toLocaleString('es-GT')}`, `Q${Math.round(extras).toLocaleString('es-GT')} en consumos`);
    }

    function fillTable(s, head, body) {
        // La sección queda marcada en la tabla: en tablet se ocultan columnas secundarias (ver CSS).
        const table = head.closest('table'); if (table && head === tableHead) table.dataset.section = currentSection;
        head.innerHTML = `<tr>${s.head.map(h => `<th>${h}</th>`).join('')}</tr>`;
        const rows = s.rows();
        body.innerHTML = rows.length
            ? rows.map(([id, cells]) => id ? `<tr data-record-id="${id}" tabindex="0">${cells}</tr>` : `<tr>${cells}</tr>`).join('')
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

    // ---- Tendencias: ocupación, ingresos, tarifa promedio (ADR), RevPAR y canales ----
    // Los meses anteriores a la demo son estadías de ejemplo generadas (siempre iguales para cada hotel).
    // Se suman a las reservas reales del panel; no aparecen en las tablas.
    const ARCHIVE_DAYS = 185;
    function seeded(str) {
        let h = 2166136261;
        for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
        return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    let archive = null;
    function buildArchive() {
        const rnd = seeded(HOTEL_ID), out = [];
        const chans = [['RoomBooking', 0.4], ['Booking.com', 0.37], ['Airbnb', 0.23]];
        const pickChan = () => { let x = rnd(); for (const [c, w] of chans) { if ((x -= w) < 0) return c; } return chans[0][0]; };
        const weekend = n => [5, 6].includes(new Date(`${iso(n)}T12:00:00`).getDay());
        roomsData.forEach(room => {
            const real = reservationsData.filter(r => r.roomId === room.id && r.status !== 'cancelled');
            const last = room.status === 'Mantenimiento' ? -14 : 0; // la que hoy está en mantenimiento dejó de venderse hace dos semanas
            let d = -ARCHIVE_DAYS;
            while (d < last) {
                const pct = HOTEL ? HOTELS.nightRate(HOTEL, room, iso(d)).pct : 0;
                const chance = 0.42 + (weekend(d) ? 0.18 : 0) + (pct > 0 && !weekend(d) ? 0.2 : pct < 0 ? -0.15 : 0);
                if (rnd() > chance) { d++; continue; }
                const len = 1 + Math.floor(rnd() * rnd() * 5);
                const ci = iso(d), co = iso(Math.min(d + len, last));
                if (co <= ci) break;
                const clash = real.find(r => r.checkin < co && ci < r.checkout);
                if (clash) { d = Math.max(d + 1, daysBetween(iso(0), clash.checkout)); continue; }
                const price = HOTEL ? HOTELS.stayQuote(HOTEL, room, ci, co).avg : room.price;
                out.push({ roomId: room.id, checkin: ci, checkout: co, price, units: room.type === 'Dorm' ? 1 + Math.floor(rnd() * 4) : 1, channel: pickChan(), extras: rnd() < 0.35 ? Math.round(40 + rnd() * 260) : 0 });
                d = daysBetween(iso(0), co);
            }
        });
        return out;
    }
    // Una fila por noche: habitaciones disponibles, ocupadas e ingresos.
    function nightly(fromN, toN) {
        archive = archive || buildArchive();
        const stays = [...archive, ...reservationsData.filter(r => r.status === 'confirmed').map(r => ({ roomId: r.roomId, checkin: r.checkin, checkout: r.checkout, price: r.price, units: 1, channel: r.channel, extras: 0 }))];
        const extrasByDay = {};
        archive.forEach(st => { if (st.extras) extrasByDay[addDays(st.checkout, -1)] = (extrasByDay[addDays(st.checkout, -1)] || 0) + st.extras; });
        billingData.forEach(b => { extrasByDay[b.date] = (extrasByDay[b.date] || 0) + b.amount; });
        const rows = [];
        for (let n = fromN; n <= toN; n++) {
            const day = iso(n);
            const avail = roomsData.filter(r => (r.status !== 'Mantenimiento' || n < -14) && !blockOn(r, day, addDays(day, 1))).length;
            const here = stays.filter(st => st.checkin <= day && day < st.checkout);
            const rooms = new Set(here.map(st => st.roomId));
            const byChannel = {};
            here.forEach(st => { const c = byChannel[st.channel] || (byChannel[st.channel] = { nights: 0, revenue: 0 }); c.nights++; c.revenue += st.price * st.units; });
            rows.push({ day, avail, occ: Math.min(rooms.size, avail), roomRev: sum(here, st => st.price * st.units), extras: extrasByDay[day] || 0, byChannel });
        }
        return rows;
    }
    function periodStats(rows) {
        const avail = sum(rows, r => r.avail), occ = sum(rows, r => r.occ), roomRev = sum(rows, r => r.roomRev), extras = sum(rows, r => r.extras);
        return { occPct: avail ? occ * 100 / avail : 0, adr: occ ? roomRev / occ : 0, revpar: avail ? roomRev / avail : 0, revenue: roomRev + extras, roomNights: occ };
    }
    let trendDays = 30, trendMetric = 'occ';
    // Tocar fuera del gráfico cierra su detalle (un solo listener, aunque el gráfico se redibuje).
    let trendHide = null;
    document.addEventListener('pointerdown', e => trendHide && trendHide(e));
    const qShort = n => `Q${Math.round(n).toLocaleString('es-GT')}`;
    const TREND_METRICS = {
        occ: { label: 'Ocupación', value: r => r.avail ? r.occ * 100 / r.avail : 0, fmt: n => `${Math.round(n)}%`, axis: n => `${Math.round(n)}%`, max: () => 100 },
        revenue: { label: 'Ingresos', value: r => r.roomRev + r.extras, fmt: qShort, axis: qShort },
        adr: { label: 'Tarifa promedio', value: r => r.occ ? r.roomRev / r.occ : null, fmt: qShort, axis: qShort },
    };
    // Compara con el período anterior: puntos para la ocupación, porcentaje para lo demás.
    function deltaHtml(now, before, points) {
        if (!before && !now) return '<span class="trend-delta flat">Sin cambios</span>';
        const diff = points ? now - before : before ? (now - before) * 100 / before : 100;
        const r = Math.round(diff);
        if (r === 0) return '<span class="trend-delta flat">= igual que antes</span>';
        const up = r > 0;
        return `<span class="trend-delta ${up ? 'up' : 'down'}"><span aria-hidden="true">${up ? '▲' : '▼'}</span> ${up ? '+' : '−'}${Math.abs(r)}${points ? ' pts' : '%'}</span>`;
    }
    function renderTrends() {
        const cur = nightly(-trendDays, -1), prev = nightly(-trendDays * 2, -trendDays - 1);
        const a = periodStats(cur), b = periodStats(prev);
        $('trends-range').textContent = `Del ${fmtDate(cur[0].day)} al ${fmtDate(cur[cur.length - 1].day)}, comparado con los ${trendDays} días anteriores.`;
        document.querySelectorAll('#trend-days [data-days]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.days === trendDays)));
        document.querySelectorAll('#trend-metric [data-metric]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.metric === trendMetric)));
        const kpi = (label, value, delta, hint) => `<div class="trend-kpi"><span class="trend-kpi-label">${label}</span><strong>${value}</strong>${delta}<small>${hint}</small></div>`;
        $('trend-kpis').innerHTML =
            kpi('Ocupación promedio', `${Math.round(a.occPct)}%`, deltaHtml(a.occPct, b.occPct, true), `${a.roomNights} noches vendidas`) +
            kpi('Tarifa promedio (ADR)', qShort(a.adr), deltaHtml(a.adr, b.adr), 'por noche vendida') +
            kpi('RevPAR', qShort(a.revpar), deltaHtml(a.revpar, b.revpar), 'ingreso por habitación disponible') +
            kpi('Ingresos', qShort(a.revenue), deltaHtml(a.revenue, b.revenue), 'hospedaje + consumos');
        drawTrendChart(cur, prev);
        // Canales: noches e ingresos del período.
        const ch = {};
        cur.forEach(r => Object.entries(r.byChannel).forEach(([k, v]) => { const c = ch[k] || (ch[k] = { nights: 0, revenue: 0 }); c.nights += v.nights; c.revenue += v.revenue; }));
        const list = Object.entries(ch).sort((x, y) => y[1].revenue - x[1].revenue);
        const total = sum(list, ([, v]) => v.revenue) || 1;
        const direct = ch.RoomBooking ? Math.round(ch.RoomBooking.revenue * 100 / total) : 0;
        $('trend-channels').innerHTML = `<h4>Ventas por canal</h4>${list.map(([k, v]) => {
            const pct = Math.round(v.revenue * 100 / total);
            return `<div class="ch-row" title="${esc(k)}: ${qShort(v.revenue)} · ${v.nights} noches · ${pct}%"><div class="ch-top"><strong>${esc(k)}</strong><span>${qShort(v.revenue)} · ${pct}%</span></div><div class="ch-track"><i style="width:${Math.max(2, pct)}%"></i></div><small>${v.nights} noches</small></div>`;
        }).join('') || '<p class="hk-empty">Sin ventas en el período.</p>'}<p class="ch-note">Ventas directas (RoomBooking): <strong>${direct}%</strong><span>Esas no pagan comisión a Booking.com ni a Airbnb.</span></p>`;
        // Tabla con los mismos datos (para leer sin el gráfico).
        $('trend-table').innerHTML = `<table class="crud-table"><thead><tr><th>Noche</th><th>Ocupación</th><th>Ocupadas</th><th>Tarifa promedio</th><th>Ingresos</th></tr></thead><tbody>${[...cur].reverse().map(r =>
            `<tr><td>${fmtDate(r.day)}</td><td>${Math.round(TREND_METRICS.occ.value(r))}%</td><td>${r.occ} de ${r.avail}</td><td>${r.occ ? qShort(r.roomRev / r.occ) : '—'}</td><td>${qShort(r.roomRev + r.extras)}</td></tr>`).join('')}</tbody></table>`;
    }
    function niceMax(v) {
        if (v <= 0) return 1;
        const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
        return (n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p;
    }
    function drawTrendChart(cur, prev) {
        const m = TREND_METRICS[trendMetric], box = $('trend-chart');
        const W = Math.max(280, box.clientWidth || 600), H = 240, L = 52, R = 12, T = 12, B = 28;
        const vals = cur.map(m.value), pvals = prev.map(m.value);
        const max = m.max ? m.max() : niceMax(Math.max(...vals.filter(v => v != null), ...pvals.filter(v => v != null), 1) * 1.05);
        const n = cur.length, x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1)), y = v => T + (H - T - B) * (1 - v / max);
        const path = list => list.map((v, i) => v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).reduce((acc, p) => { if (!p) { acc.gap = true; return acc; } acc.d += `${acc.d && !acc.gap ? 'L' : 'M'}${p}`; acc.gap = false; return acc; }, { d: '', gap: true }).d;
        const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `<line class="tc-grid" x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}"/><text class="tc-axis" x="${L - 8}" y="${y(max * f) + 4}" text-anchor="end">${m.axis(max * f)}</text>`).join('');
        // Una fecha cada ~56 px como mínimo, para que no se encimen en pantallas chicas.
        const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 56))));
        const xl = cur.map((r, i) => i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.8) ? `<text class="tc-axis" x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${fmtDate(r.day).slice(0, 5)}</text>` : '').join('');
        const curPath = path(vals);
        const firstI = vals.findIndex(v => v != null), lastI = vals.length - 1 - [...vals].reverse().findIndex(v => v != null);
        const area = firstI >= 0 && !vals.slice(firstI, lastI + 1).includes(null) ? `<path class="tc-area" d="${curPath}L${x(lastI)},${y(0)}L${x(firstI)},${y(0)}Z"/>` : '';
        box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(m.label)} por noche, últimos ${n} días comparados con los ${n} anteriores">
            ${grid}${xl}${area}<path class="tc-prev" d="${path(pvals)}"/><path class="tc-line" d="${curPath}"/>
            <line class="tc-cross" id="tc-cross" y1="${T}" y2="${H - B}" x1="0" x2="0" visibility="hidden"/><circle class="tc-dot" id="tc-dot" r="4.5" visibility="hidden"/>
            <rect class="tc-hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></svg><div class="tc-tip" id="tc-tip" hidden></div>`;
        const svg = box.querySelector('svg'), tip = $('tc-tip'), cross = $('tc-cross'), dot = $('tc-dot');
        const show = e => {
            const rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) * W / rect.width;
            const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / ((W - L - R) / Math.max(1, n - 1)))));
            const v = vals[i], pv = pvals[i];
            cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
            if (v != null) { dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(v)); dot.setAttribute('visibility', 'visible'); } else dot.setAttribute('visibility', 'hidden');
            tip.innerHTML = `<strong>${fmtDate(cur[i].day)}</strong><span><i class="tc-key cur"></i>${m.label}: ${v == null ? '—' : m.fmt(v)}</span><span><i class="tc-key prev"></i>${fmtDate(prev[i].day)}: ${pv == null ? '—' : m.fmt(pv)}</span><small>${cur[i].occ} de ${cur[i].avail} habitaciones ocupadas</small>`;
            tip.hidden = false;
            const left = x(i) * rect.width / W;
            tip.style.left = `${Math.min(Math.max(left, 80), rect.width - 80)}px`;
        };
        // Mouse o dedo: con el dedo se toca (o se arrastra de lado) y el detalle queda hasta tocar afuera.
        const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
        svg.addEventListener('pointermove', show);
        svg.addEventListener('pointerdown', show);
        svg.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') hide(); });
        trendHide = e => { if (!box.contains(e.target)) hide(); };
        $('trend-legend').innerHTML = `<span><i class="tc-key cur"></i>Últimos ${n} días</span><span><i class="tc-key prev"></i>${n} días anteriores</span>`;
    }
    $('trend-days').addEventListener('click', e => { const b = e.target.closest('[data-days]'); if (!b) return; trendDays = +b.dataset.days; renderTrends(); });
    $('trend-metric').addEventListener('click', e => { const b = e.target.closest('[data-metric]'); if (!b) return; trendMetric = b.dataset.metric; renderTrends(); });
    let trendResize;
    window.addEventListener('resize', () => { clearTimeout(trendResize); trendResize = setTimeout(() => { if (currentSection === 'Dashboard' && can('reports')) renderTrends(); }, 150); });

    // ---- Calendario Gantt: una fila por habitación, una barra por estadía ----
    const GANTT_DAYS = 14;
    let ganttOffset = -2; // primer día visible, respecto de hoy

    function ganttState(r) {
        const today = iso(0);
        if (r.status === 'pending') return ['pending', 'Pendiente'];
        if (r.checkedOut) return ['done', 'Salió'];
        if (r.checkedIn) return ['inhouse', r.checkout <= today ? 'Sale hoy' : 'Alojado'];
        if (r.checkout < today) return ['done', 'Finalizada'];
        if (r.checkin < today) return ['pending', 'Sin check-in'];
        return ['confirmed', r.checkin === today ? 'Llega hoy' : 'Confirmada'];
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

        const cells = days.map(d => `<i class="gantt-cell${dayCls(d)}${d < today ? ' past' : ''}"></i>`).join('');
        const header = `<div class="gantt-row gantt-header"><div class="gantt-room">Habitación</div><div class="gantt-track">${days.map(d =>
            `<div class="gantt-day${dayCls(d)}"><small>${d === today ? 'Hoy' : part(d, { weekday: 'short' })}</small><strong>${part(d, { day: 'numeric' })}</strong></div>`).join('')}</div></div>`;

        $('gantt').style.setProperty('--days', GANTT_DAYS);
        $('gantt').innerHTML = header + roomsData.map(room => {
            const maint = room.status === 'Mantenimiento';
            const lanes = ganttLanes(reservationsData.filter(r => r.roomId === room.id && r.status !== 'cancelled' && r.checkin < end && r.checkout >= start));
            const bars = lanes.map(l => `<div class="gantt-lane">${l.map((r, i) => ganttBar(r, l[i + 1], start)).join('')}</div>`).join('') || '<div class="gantt-lane"></div>';
            const dirty = room.clean === false;
            const hk = `<button type="button" class="hk-toggle${dirty ? ' dirty' : ''}" data-room-id="${room.id}" title="${dirty ? 'Marcar como limpia' : 'Marcar como sucia'}" aria-label="Habitación ${esc(room.number)}: ${cleanLabel(room).toLowerCase()}. ${dirty ? 'Marcar como limpia' : 'Marcar como sucia'}"><i class="hk-dot${dirty ? ' dirty' : ''}"></i>${cleanLabel(room)}</button>`;
            const pct = n => `${(n * 100 / GANTT_DAYS).toFixed(3)}%`;
            const blocks = (room.blocks || []).filter(b => b.from < end && b.to > start).map(b => {
                const a = Math.max(0, daysBetween(start, b.from) + 0.5), z = Math.min(GANTT_DAYS, daysBetween(start, b.to) + 0.5);
                const full = `Habitación ${room.number} bloqueada del ${fmtDate(b.from)} al ${fmtDate(lastNight(b))} · ${b.reason}${b.note ? ` · ${b.note}` : ''}`;
                return `<span class="gantt-block" title="${esc(full)}" style="left:${pct(a)};width:${pct(z - a)}"><span>Bloqueada · ${esc(b.reason)}</span></span>`;
            }).join('');
            return `<div class="gantt-row"><div class="gantt-room"><div class="gantt-room-top"><strong>${esc(room.number)}</strong>${hk}</div><small>${esc(room.type)}</small></div><div class="gantt-track${maint ? ' maint' : ' bookable'}" data-room-id="${room.id}"><div class="gantt-cells" aria-hidden="true">${cells}</div>${maint ? '<span class="gantt-maint">En mantenimiento</span>' : ''}${blocks}${bars}</div></div>`;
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
    // Noche bajo el puntero: cada noche va del mediodía de un día al mediodía del siguiente.
    function ganttSlot(e) {
        const track = e.target.closest('.gantt-track[data-room-id]');
        if (!track || e.target.closest('.gantt-bar')) return null;
        const rect = track.getBoundingClientRect();
        const i = Math.floor((e.clientX - rect.left) / rect.width * GANTT_DAYS - 0.5);
        const night = iso(ganttOffset + i);
        const room = roomsData.find(r => r.id === track.dataset.roomId);
        const taken = room.type !== 'Dorm' && reservationsData.some(r => r.roomId === room.id && r.status !== 'cancelled' && r.checkin <= night && night < r.checkout);
        const blocked = blockOn(room, night, addDays(night, 1));
        return { track, i, night, room, taken, blocked };
    }

    const ghost = document.createElement('div');
    ghost.className = 'gantt-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.textContent = '+ Reservar';

    $('gantt').addEventListener('mousemove', e => {
        const slot = ganttSlot(e);
        if (!slot || slot.i < 0 || slot.i >= GANTT_DAYS - 1 || slot.room.status === 'Mantenimiento' || slot.taken || slot.blocked || slot.night < iso(0) || !can('front')) {
            ghost.remove();
            return;
        }
        ghost.style.left = `${(slot.i + 0.5) * 100 / GANTT_DAYS}%`;
        ghost.style.width = `${100 / GANTT_DAYS}%`;
        if (ghost.parentNode !== slot.track) slot.track.appendChild(ghost);
    });
    $('gantt').addEventListener('mouseleave', () => ghost.remove());

    $('gantt').addEventListener('click', e => {
        const hk = e.target.closest('.hk-toggle');
        if (hk) {
            const room = roomsData.find(r => r.id === hk.dataset.roomId);
            setHk(room, room.clean ? 'sucia' : 'limpia');
            render();
            showToast(`Habitación ${room.number} marcada como ${cleanLabel(room).toLowerCase()}`, room.clean ? 'success' : 'info');
            return;
        }
        const bar = e.target.closest('.gantt-bar');
        if (bar) return openDetail(findRecord(bar.dataset.recordId));

        const slot = ganttSlot(e);
        if (!slot || slot.i < 0) return;
        if (slot.room.status === 'Mantenimiento') return showToast(`La habitación ${slot.room.number} está en mantenimiento.`, 'warning');
        if (slot.blocked) return showToast(`La habitación ${slot.room.number} está bloqueada esa noche (${slot.blocked.reason}).`, 'warning');
        if (slot.night < iso(0)) return showToast('No se pueden crear reservas en fechas pasadas.', 'warning');
        if (slot.taken) {
            const busy = reservationsData.find(r => r.roomId === slot.room.id && r.status !== 'cancelled' && r.checkin <= slot.night && slot.night < r.checkout);
            return showToast(`La habitación ${slot.room.number} ya está ocupada esa noche${busy ? ` por ${guestOf(busy).name}` : ''}. No se pueden guardar dos reservas encima.`, 'warning');
        }
        ghost.remove();
        openModal({ roomId: slot.room.id, price: HOTEL ? HOTELS.stayQuote(HOTEL, slot.room, slot.night, addDays(slot.night, 1)).avg : slot.room.price, checkin: slot.night, checkout: addDays(slot.night, 1) });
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
        if (kind() === 'Reservaciones' && billingData.some(b => b.resId === id)) {
            showToast('Esta reservación tiene consumos cargados. Elimínelos primero.', 'error');
            return;
        }
        if (kind() === 'Habitaciones' && (reservationsData.some(r => r.roomId === id) || billingData.some(b => b.roomId === id))) {
            showToast('Esta habitación tiene reservaciones o consumos. Elimínelos primero.', 'error');
            return;
        }
        if (kind() === 'Config. Canal' && reservationsData.some(r => r.channel === findRecord(id).name)) {
            showToast('Este canal tiene reservaciones. Puede marcarlo como inactivo.', 'error');
            return;
        }
        if (!await confirmAction('Esta acción no se puede deshacer.', { title: '¿Eliminar registro?', okText: 'Sí, eliminar' })) return;
        const list = listFor(kind());
        const gone = list.find(r => r.id === id);
        logEvent(LOG_TYPE[kind()], 'Baja', DESCRIBE[kind()](gone));
        list.splice(list.indexOf(gone), 1);
        render();
        showToast('Registro eliminado');
    }

    // ============================================================
    // 7. VENTANA: FICHA Y FORMULARIOS
    // ============================================================
    // Teclado: con una ventana abierta, Tab no sale de ella; al cerrarla, el foco vuelve al botón que la abrió.
    function trapFocus(box) {
        if (box.dataset.trap) return;
        box.dataset.trap = '1';
        box.addEventListener('keydown', e => {
            if (e.key !== 'Tab') return;
            const f = [...box.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && !x.hidden && x.getClientRects().length);
            if (!f.length) return;
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
    }
    let modalReturn = null;
    function showModal(title, isDetail) {
        if (!crudModal.classList.contains('open')) modalReturn = document.activeElement;
        trapFocus(crudModal);
        $('modal-title').textContent = title;
        btnSubmit.hidden = isDetail;
        btnEditDetail.hidden = !isDetail || (['Habitaciones', 'Config. Canal'].includes(kind()) && !can('rooms'));
        crudModal.classList.add('open');
        // Si nadie puso el foco adentro (fichas de detalle), va al botón de cerrar.
        requestAnimationFrame(() => { if (!crudModal.contains(document.activeElement)) $('btn-close-modal').focus(); });
    }
    const closeModal = () => {
        crudModal.classList.remove('open');
        const back = modalReturn; modalReturn = null;
        if (back && document.contains(back) && back.getClientRects().length) back.focus();
    };

    $('btn-close-modal').addEventListener('click', closeModal);
    $('btn-add-record').addEventListener('click', () => openModal());
    crudModal.addEventListener('click', e => { if (e.target === crudModal) closeModal(); });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (closeConfirm) closeConfirm(false); else closeModal();
    });

    function openDetail(r, as = kind()) {
        if (!r) return;
        const item = (label, html, full) => `<div class="detail-item${full ? ' detail-full' : ''}"><label>${label}</label><p>${html}</p></div>`;
        const views = {
            Reservaciones: () => ['Ficha de Reservación',
                item('Huésped', `${esc(guestOf(r).name)}${guestTags(guestOf(r))}<span class="detail-links"><button type="button" class="link-btn" data-open-guest="${esc(r.guestId)}">Ver ficha del huésped</button><button type="button" class="link-btn" data-res-msg="1">Enviar mensaje</button></span>`, true) +
                ((guestOf(r).prefs || []).length || guestOf(r).notes ? item('Para tener en cuenta', `${(guestOf(r).prefs || []).map(x => `<span class="perk">${esc(x)}</span>`).join(' ')}${guestOf(r).notes ? `<span class="cell-subtext">${esc(guestOf(r).notes)}</span>` : ''}`, true) : '') +
                item('Habitación', esc(roomNumber(r))) + item('Estado', statusBadge(r.status)) +
                item('Check-In', fmtDate(r.checkin)) + item('Check-Out', fmtDate(r.checkout)) +
                item('Tarifa por Noche', money(r.price)) + item(`Total (${nights(r)} ${nights(r) === 1 ? 'noche' : 'noches'})`, `<strong>${money(stayTotal(r))}</strong>`) +
                item('Canal', esc(r.channel)) + (r.webCode ? item('Código RoomBooking', `<strong>${esc(r.webCode)}</strong>`) : '') + item('Teléfono', esc(phoneOf(guestOf(r)) || '—')) + item('Correo', esc(guestOf(r).email), true) +
                item('Estadía', `${badge(ganttState(r)[0] === 'inhouse' ? 'inhouse' : ganttState(r)[0] === 'done' ? 'done' : 'arrival', ganttState(r)[1])}${r.checkedIn ? `<span class="cell-subtext">Check-in: ${fmtWhen(r.checkedIn)}</span>` : ''}${r.checkedOut ? `<span class="cell-subtext">Check-out: ${fmtWhen(r.checkedOut)}</span>` : ''}`, true) +
                `<div class="detail-item detail-full">${accountHtml(r)}</div>`],
            Huéspedes: () => {
                const st = guestStats(r);
                const row = (when, what, total, state) => `<li><span class="tl-when">${when}</span><span class="tl-what">${what}</span><span class="tl-total">${total}</span>${state ? `<span class="tl-state">${state}</span>` : ''}</li>`;
                const realRows = [...st.real].sort((a, b) => b.checkin.localeCompare(a.checkin)).map(x => row(`${fmtDate(x.checkin)} → ${fmtDate(x.checkout)}`, `Hab. ${esc(roomNumber(x))} · ${esc(x.channel)}`, money(x.status === 'cancelled' ? Math.max(0, paidOf(x)) : accountTotal(x)), badge(x.status === 'cancelled' ? 'cancelled' : ganttState(x)[0] === 'done' ? 'done' : ganttState(x)[0] === 'inhouse' ? 'inhouse' : 'confirmed', x.status === 'cancelled' ? 'Cancelada' : ganttState(x)[1])));
                const pastRows = [...st.visits].reverse().map(v => row(`${fmtDate(v.checkin)} → ${fmtDate(v.checkout)}`, `${esc(v.type)} · ${esc(v.channel)}`, money(v.total), badge('done', 'Visita anterior')));
                return ['Ficha del Huésped',
                    `<div class="detail-item detail-full guest-head"><p><strong>${esc(r.name)}</strong>${guestTags(r)}</p></div>` +
                    `<div class="detail-item detail-full"><div class="guest-kpis"><div><strong>${st.stays}</strong><span>${st.stays === 1 ? 'estadía' : 'estadías'}</span></div><div><strong>${st.nights}</strong><span>${st.nights === 1 ? 'noche' : 'noches'}</span></div><div><strong>${money(st.spent)}</strong><span>gastado</span></div><div><strong>${st.last ? fmtDate(st.last) : '—'}</strong><span>última visita</span></div></div></div>` +
                    (r.gender ? item('Género', esc(r.gender)) : '') + item('Documento', esc(docOf(r))) + item('Correo', esc(r.email)) + item('Teléfono', esc(phoneOf(r) || '—')) +
                    (st.fav ? item('Canal preferido', esc(st.fav)) : '') + item('NIT para factura', esc(r.nit || 'CF (Consumidor Final)')) +
                    item('Preferencias', (r.prefs || []).length ? r.prefs.map(x => `<span class="perk">${esc(x)}</span>`).join(' ') : '<span class="cell-subtext">Sin preferencias anotadas.</span>', true) +
                    item('Notas internas', r.notes ? esc(r.notes) : '<span class="cell-subtext">Sin notas.</span>', true) +
                    `<div class="detail-item detail-full"><label>Estadías</label><ul class="guest-timeline">${realRows.join('') + pastRows.join('') || '<li class="cell-subtext">Ninguna todavía.</li>'}</ul></div>` +
                    `<div class="detail-item detail-full detail-actions">${can('front') ? '<button type="button" class="btn-secondary" data-guest-act="book">Nueva reserva</button>' : ''}<button type="button" class="btn-secondary" data-guest-act="message">Enviar mensaje</button></div>`];
            },
            Habitaciones: () => {
                const t = roomInfo(r), p = roomPhoto(r, 500);
                return ['Ficha de Habitación',
                    (p ? `<div class="detail-item detail-full room-photo"><img src="${esc(p.src)}" alt="Foto de referencia: ${esc(t.name)}"></div>` : '') +
                    item('Nombre para el huésped', `<strong>${esc(t.name)}</strong>`, true) +
                    item('Número', esc(r.number)) + item('Tipología', esc(r.type)) +
                    item('Capacidad', esc(capText(t))) + item('Camas', esc(t.beds || '—')) +
                    item('Tamaño', esc(t.size || '—')) + item('Precio por Noche', money(r.price) + (t.perBed ? ' por cama' : '')) +
                    (t.perks && t.perks.length ? item('Comodidades', t.perks.map(x => `<span class="perk">${esc(x)}</span>`).join(' '), true) : '') +
                    (t.blurb ? item('Descripción', esc(t.blurb), true) : '') +
                    item('Estado de la habitación', roomBadge(r)) + item('Limpieza de la habitación', cleanBadge(r)) +
                    (HOTEL ? item('En RoomBooking', `<a href="../Booking-Roomdesk/?hotel=${esc(HOTEL_ID)}" target="_blank" rel="noopener">Ver cómo la ve el huésped</a>`, true) : '')];
            },
            'Config. Canal': () => ['Ficha del Canal',
                item('Nombre', esc(r.name)) + item('Estado', channelBadge(r))],
            Consumo: () => ['Detalle del Consumo',
                item('Concepto', esc(r.item), true) + item('Habitación', esc(roomNumber(r))) + item('Huésped', esc(consumerOf(r))) + item('Categoría', esc(r.category)) + item('Fecha', fmtDate(r.date)) + item('Importe', money(r.amount))],
        };
        const [title, html] = views[as]();
        fields.innerHTML = `<div class="detail-grid">${html}</div>`;
        btnEditDetail.onclick = () => openModal(r);
        modalMode = null; btnSubmit.textContent = 'Guardar Cambios';
        showModal(title, true);
        // El botón Editar solo sirve para el tipo de registro de la sección abierta.
        if (as !== kind()) btnEditDetail.hidden = true;
        fields.querySelectorAll('[data-guest-act]').forEach(b => b.addEventListener('click', () => {
            if (b.dataset.guestAct === 'book') { closeModal(); openNewBooking(r); }
            else openMessage(r, null);
        }));
        fields.querySelectorAll('[data-open-guest]').forEach(b => b.addEventListener('click', () => openDetail(guestsData.find(g => g.id === b.dataset.openGuest), 'Huéspedes')));
        fields.querySelectorAll('[data-res-msg]').forEach(b => b.addEventListener('click', () => openMessage(guestOf(r), r)));
    }

    // ============================================================
    // CIERRE DE CAJA DIARIO
    // ============================================================
    const cashClosures = [];
    const cashTotals = date => {
        const list = allPayments().filter(x => x.day === date), by = {};
        PAY_METHODS.forEach(m => { by[m] = { in: 0, out: 0 }; });
        list.forEach(({ p }) => { const b = by[p.method] || (by[p.method] = { in: 0, out: 0 }); if (p.amount > 0) b.in += p.amount; else b.out -= p.amount; });
        return { list, by };
    };
    function cashState() {
        const date = $('cash-date').value || iso(0), opening = parseFloat($('cash-opening').value) || 0;
        const counted = $('cash-counted').value === '' ? null : parseFloat($('cash-counted').value);
        const { list, by } = cashTotals(date);
        const netCash = by.Efectivo ? by.Efectivo.in - by.Efectivo.out : 0;
        const expected = Math.round((opening + netCash) * 100) / 100;
        const diff = counted === null || !Number.isFinite(counted) ? null : Math.round((counted - expected) * 100) / 100;
        const net = sum(Object.values(by), b => b.in - b.out);
        return { date, opening, counted, list, by, netCash, expected, diff, net };
    }
    function renderCash() {
        if (!$('cash-date').value) $('cash-date').value = iso(0);
        const c = cashState(), closed = cashClosures.find(x => x.date === c.date);
        $('cash-summary').innerHTML = `<table class="crud-table cash-table"><thead><tr><th>Forma de pago</th><th>Cobrado</th><th>Reembolsado</th><th>Neto</th></tr></thead><tbody>${
            Object.entries(c.by).filter(([m, b]) => PAY_METHODS.includes(m) || b.in || b.out).map(([m, b]) => `<tr><td><strong>${esc(m)}</strong></td><td>${money(b.in)}</td><td>${b.out ? '− ' + money(b.out) : money(0)}</td><td><strong>${money(b.in - b.out)}</strong></td></tr>`).join('')
        }<tr class="cash-total"><td>Total del día</td><td colspan="2">${c.list.length} ${c.list.length === 1 ? 'movimiento' : 'movimientos'}</td><td>${money(c.net)}</td></tr></tbody></table>
        <dl class="cash-check">
            <div><dt>Fondo inicial</dt><dd>${money(c.opening)}</dd></div>
            <div><dt>Efectivo del día (neto)</dt><dd>${money(c.netCash)}</dd></div>
            <div><dt>Efectivo esperado en caja</dt><dd><strong>${money(c.expected)}</strong></dd></div>
            <div class="${c.diff === null ? '' : c.diff === 0 ? 'ok' : 'bad'}"><dt>Diferencia</dt><dd>${c.diff === null ? 'Contá el efectivo' : c.diff === 0 ? 'Cuadra' : `${c.diff > 0 ? 'Sobran' : 'Faltan'} ${money(Math.abs(c.diff))}`}</dd></div>
        </dl>`;
        $('cash-status').innerHTML = closed ? badge('confirmed', `Cerrada por ${closed.by} · ${fmtWhen(closed.at).split(' ').slice(1).join(' ')}`) : badge('pending', 'Abierta');
        $('btn-cash-close').textContent = closed ? 'Cerrar de nuevo' : 'Cerrar caja';
        $('cash-closures').innerHTML = cashClosures.length ? `<h5>Cierres anteriores</h5><ul class="cash-list">${cashClosures.map(x => `<li><span><strong>${fmtDate(x.date)}</strong> · ${esc(x.by)} · ${fmtWhen(x.at)}</span><span>Neto ${money(x.net)} · ${x.diff === 0 ? 'Cuadró' : `${x.diff > 0 ? 'Sobraron' : 'Faltaron'} ${money(Math.abs(x.diff))}`}</span></li>`).join('')}</ul>` : '';
    }
    ['cash-date', 'cash-opening', 'cash-counted'].forEach(id => $(id).addEventListener('input', renderCash));
    const cashReport = c => {
        const r = { type: 'cash', from: c.date, to: c.date, period: fmtDate(c.date), ...buildReport('cash', c.date, c.date) };
        r.kpis = [...r.kpis, ['Efectivo esperado', money(c.expected)], ['Diferencia', c.diff === null ? '—' : money(c.diff)]];
        return r;
    };
    $('btn-cash-pdf').addEventListener('click', () => {
        if (!window.jspdf) return showToast('No se pudo cargar la librería de PDF. Revise su conexión y recargue la página.', 'error');
        savePdfReport(cashReport(cashState()));
    });
    $('btn-cash-close').addEventListener('click', async () => {
        const c = cashState();
        if (c.diff === null) { $('cash-counted').focus(); return showToast('Contá el efectivo de la caja y anotalo antes de cerrar.', 'warning'); }
        const prev = cashClosures.findIndex(x => x.date === c.date);
        if (prev >= 0 && !await confirmAction(`La caja del ${fmtDate(c.date)} ya se cerró. ¿Cerrarla otra vez con los datos de ahora?`, { title: 'Caja ya cerrada', okText: 'Cerrar de nuevo' })) return;
        if (c.diff !== 0 && !await confirmAction(`${c.diff > 0 ? 'Sobran' : 'Faltan'} ${money(Math.abs(c.diff))} en efectivo. ¿Cerrar la caja igual?`, { title: 'La caja no cuadra', okText: 'Cerrar igual' })) return;
        const closure = { id: newId('cc'), date: c.date, by: USER, at: new Date().toISOString(), opening: c.opening, counted: c.counted, expected: c.expected, diff: c.diff, net: c.net };
        if (prev >= 0) cashClosures.splice(prev, 1);
        cashClosures.unshift(closure);
        logEvent('Pagos', 'Cierre', `Cierre de caja del ${fmtDate(c.date)}`, `Neto ${money(c.net)} · Efectivo esperado ${money(c.expected)} · Contado ${money(c.counted)}${c.diff ? ` · ${c.diff > 0 ? 'Sobran' : 'Faltan'} ${money(Math.abs(c.diff))}` : ' · Cuadra'}`);
        if (window.jspdf) savePdfReport(cashReport(c));
        renderCash();
        showToast(`Caja del ${fmtDate(c.date)} cerrada.`);
    });

    // ============================================================
    // TARIFAS POR TEMPORADA (se guardan por hotel y las usa el booking)
    // ============================================================
    const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const mdLabel = md => `${+md.slice(3)} ${MONTHS_ES[+md.slice(0, 2) - 1]}`;
    const ruleText = r => `${r.pct > 0 ? '+' : ''}${r.pct}%`;
    let editingRate = null;
    function renderRates() {
        const rules = HOTELS.rulesOf(HOTEL);
        const types = [...new Set(roomsData.map(x => x.type))];
        $('rates-list').innerHTML = `<table class="crud-table rates-table"><thead><tr><th>Temporada</th><th>Fechas</th><th>Noches</th><th>Aplica a</th><th>Ajuste</th><th>Activa</th><th>Acciones</th></tr></thead><tbody>${rules.length ? rules.map(r => `<tr data-rate="${esc(r.id)}">
            <td><strong>${esc(r.name)}</strong></td>
            <td>${mdLabel(r.from)} → ${mdLabel(r.to)}<span class="cell-subtext">cada año</span></td>
            <td>${r.days === 'weekend' ? 'Viernes y sábado' : 'Todas'}</td>
            <td>${r.types && r.types.length ? r.types.map(t => esc(t)).join(', ') : 'Todas'}</td>
            <td><span class="rate-pct ${r.pct > 0 ? 'up' : 'down'}">${ruleText(r)}</span></td>
            <td><button type="button" class="rate-toggle" data-rate-act="toggle" aria-pressed="${r.active !== false}" aria-label="Activar o desactivar ${esc(r.name)}"><span></span></button></td>
            <td><div class="action-buttons"><button class="btn-icon" data-rate-act="edit" aria-label="Editar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg></button><button class="btn-icon delete" data-rate-act="delete" aria-label="Eliminar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button></div></td>
        </tr>`).join('') : `<tr><td colspan="7" class="table-empty">No hay temporadas: se cobra el precio base.</td></tr>`}</tbody></table>`;
        // Vista previa: precio de cada tipo en los próximos 14 días.
        const days = Array.from({ length: 14 }, (_, i) => iso(i));
        const head = days.map(d => { const dt = new Date(`${d}T12:00:00`); return `<th>${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][dt.getDay()]}<span>${dt.getDate()}</span></th>`; }).join('');
        const rows = types.map(t => {
            const room = roomsData.filter(x => x.type === t).sort((a, b) => a.price - b.price)[0];
            return `<tr><th>${esc(t)}<span>base ${money(room.price)}</span></th>${days.map(d => { const n = HOTELS.nightRate(HOTEL, room, d, rules); return `<td class="${n.pct > 0 ? 'up' : n.pct < 0 ? 'down' : ''}" title="${esc(n.rules.join(', ') || 'Precio base')}">${Math.round(n.price)}</td>`; }).join('')}</tr>`;
        }).join('');
        $('rate-preview').innerHTML = `<h4>Precio por noche, próximos 14 días</h4><div class="table-responsive"><table class="rate-grid"><thead><tr><th>Tipo</th>${head}</tr></thead><tbody>${rows}</tbody></table></div><p class="field-hint">En naranja, noches más caras; en verde, más baratas. Pasá el mouse para ver qué temporada aplica.</p>`;
    }
    function saveRatesAndLog(rules, action, rule, detail = '') {
        HOTELS.saveRules(HOTEL_ID, rules);
        logEvent('Tarifas', action, `Temporada ${rule.name}`, detail);
        render();
    }
    $('rates-list').addEventListener('click', async e => {
        const b = e.target.closest('[data-rate-act]');
        if (!b) return;
        const rules = HOTELS.rulesOf(HOTEL), rule = rules.find(x => x.id === b.closest('tr').dataset.rate);
        if (!rule) return;
        const act = b.dataset.rateAct;
        if (act === 'toggle') {
            rule.active = rule.active === false;
            saveRatesAndLog(rules, 'Edición', rule, rule.active ? 'Activada' : 'Desactivada');
            showToast(`${rule.name}: ${rule.active ? 'activada' : 'desactivada'}`, 'info');
        } else if (act === 'edit') openRate(rule);
        else if (act === 'delete') {
            if (!await confirmAction(`Se borra la temporada ${rule.name}. Las reservas ya hechas no cambian de precio.`, { title: '¿Eliminar temporada?', okText: 'Eliminar' })) return;
            saveRatesAndLog(rules.filter(x => x !== rule), 'Baja', rule);
            showToast('Temporada eliminada');
        }
    });
    $('btn-add-rate').addEventListener('click', () => openRate(null));
    function openRate(rule) {
        const v = rule || { name: '', from: iso(0).slice(5), to: iso(7).slice(5), pct: 20, days: 'all', types: [], active: true };
        const year = iso(0).slice(0, 4), types = [...new Set(roomsData.map(x => x.type))];
        editingRate = rule ? rule.id : null;
        modalMode = 'rate';
        fields.innerHTML = input('input-rate-name', 'Nombre de la temporada', 'text', v.name, 'maxlength="40" placeholder="Temporada alta, feria, festival…"') +
            row(input('input-rate-from', 'Desde', 'date', `${year}-${v.from}`), input('input-rate-to', 'Hasta', 'date', `${year}-${v.to}`)) +
            row(input('input-rate-pct', 'Ajuste (%)', 'number', v.pct, 'min="-90" max="300" step="1" inputmode="numeric"'),
                select('input-rate-days', 'Noches', [['all', 'Todas las noches'], ['weekend', 'Solo viernes y sábado']], v.days)) +
            `<fieldset class="rate-types"><legend>Aplica a</legend>${types.map(t => `<label><input type="checkbox" value="${esc(t)}"${!v.types.length || v.types.includes(t) ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>` +
            '<p class="field-hint">Se repite cada año (solo cuentan el día y el mes). Usá un número negativo para bajar el precio, por ejemplo −15. Las reservas ya hechas mantienen su precio.</p>';
        showModal(rule ? 'Editar temporada' : 'Nueva temporada', false);
        btnSubmit.textContent = rule ? 'Guardar temporada' : 'Añadir temporada';
        $('input-rate-name').focus();
    }
    function saveRate() {
        const name = $('input-rate-name').value.trim(), from = $('input-rate-from').value, to = $('input-rate-to').value, pct = Math.round(parseFloat($('input-rate-pct').value));
        const checked = [...fields.querySelectorAll('.rate-types input:checked')].map(x => x.value), all = fields.querySelectorAll('.rate-types input').length;
        const errors = {};
        if (name.length < 3) errors['input-rate-name'] = 'Ingrese el nombre de la temporada.';
        if (!from) errors['input-rate-from'] = 'Ingrese la fecha de inicio.';
        if (!to) errors['input-rate-to'] = 'Ingrese la fecha de fin.';
        if (!Number.isFinite(pct) || pct === 0 || pct <= -90 || pct > 300) errors['input-rate-pct'] = 'Use un porcentaje entre −89 y 300 (distinto de 0).';
        if (!checked.length) errors['input-rate-name'] = errors['input-rate-name'] || 'Marque al menos un tipo de habitación.';
        showErrors(errors);
        if (Object.keys(errors).length) return;
        const rules = HOTELS.rulesOf(HOTEL);
        const data = { name, from: from.slice(5), to: to.slice(5), pct, days: $('input-rate-days').value, types: checked.length === all ? [] : checked };
        let rule = rules.find(x => x.id === editingRate);
        if (rule) Object.assign(rule, data);
        else rules.push(rule = { id: `t-${Date.now().toString(36)}`, active: true, ...data });
        saveRatesAndLog(rules, editingRate ? 'Edición' : 'Alta', rule, `${mdLabel(rule.from)} → ${mdLabel(rule.to)} · ${ruleText(rule)}${rule.days === 'weekend' ? ' · viernes y sábado' : ''}`);
        modalMode = null; editingRate = null; btnSubmit.textContent = 'Guardar Cambios';
        closeModal();
        showToast(`Temporada ${rule.name} guardada. El booking ya la cobra.`);
    }
    // Si otra pestaña cambia las tarifas, se redibujan.
    window.addEventListener('storage', e => { if (HOTEL && e.key === HOTELS.KEY_RATES && currentSection === 'Habitaciones') renderRates(); });

    // ============================================================
    // MENSAJES AL HUÉSPED: plantillas para WhatsApp y correo
    // ============================================================
    // En la demo solo se abre WhatsApp o el correo con el texto listo: no se envía nada solo.
    const SPANISH = ['GT', 'SV', 'HN', 'NI', 'CR', 'PA', 'MX', 'CU', 'DO', 'PR', 'CO', 'VE', 'EC', 'PE', 'BO', 'CL', 'AR', 'UY', 'PY', 'ES'];
    const MSG_NAMES = { confirm: 'Confirmación de reserva', reminder: 'Recordatorio de llegada', balance: 'Saldo pendiente', thanks: 'Gracias y reseña', free: 'Mensaje libre' };
    const longDay = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-GT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
    const bookingUrl = () => { try { return new URL(`../Booking-Roomdesk/?hotel=${HOTEL_ID}`, location.href).href; } catch (e) { return ''; } };
    function msgText(tpl, g, r, lang) {
        const first = (g.name || '').split(' ')[0] || (lang === 'en' ? 'there' : '');
        const en = lang === 'en';
        const ci = HOTEL?.checkin || '14:00', co = HOTEL?.checkout || '11:00', place = HOTEL?.place || 'Guatemala';
        if (!r || tpl === 'free') return en ? `Hi ${first}, this is ${HOTEL_NAME}. ` : `Hola ${first}, te escribimos de ${HOTEL_NAME}. `;
        const n = nights(r), bal = balanceOf(r), room = roomsData.find(x => x.id === r.roomId);
        const roomName = room ? roomInfo(room).name : '';
        const code = r.webCode || r.id.toUpperCase();
        const prefs = (g.prefs || []).join(', ');
        if (tpl === 'confirm') return en
            ? `Hi ${first}! Your booking at ${HOTEL_NAME} is confirmed.\n\n📅 ${longDay(r.checkin, 'en')} to ${longDay(r.checkout, 'en')} (${n} ${n === 1 ? 'night' : 'nights'})\n🛏️ ${roomName} (room ${roomNumber(r)})\n🔖 Code: ${code}\n💳 ${bal > 0 ? `Balance due on arrival: ${money(bal)}` : 'Your stay is fully paid.'}\n\nCheck-in from ${ci}, check-out until ${co}. We’re in ${place}.\nSee you soon!`
            : `¡Hola ${first}! Tu reserva en ${HOTEL_NAME} está confirmada.\n\n📅 Del ${longDay(r.checkin)} al ${longDay(r.checkout)} (${n} ${n === 1 ? 'noche' : 'noches'})\n🛏️ ${roomName} (hab. ${roomNumber(r)})\n🔖 Código: ${code}\n💳 ${bal > 0 ? `Saldo a pagar al llegar: ${money(bal)}` : 'Tu estadía ya está pagada.'}\n\nEl check-in es desde las ${ci} y el check-out hasta las ${co}. Estamos en ${place}.\n¡Te esperamos!`;
        if (tpl === 'reminder') return en
            ? `Hi ${first}! We’re expecting you ${r.checkin === iso(1) ? 'tomorrow' : 'on'} ${longDay(r.checkin, 'en')} at ${HOTEL_NAME}. Check-in is from ${ci}.${bal > 0 ? ` Your balance is ${money(bal)}.` : ''}${prefs ? ` We’ve noted: ${prefs}.` : ''}\n\nIf you’re arriving late or need anything (transport, an extra bed), just reply to this message. Safe travels!`
            : `¡Hola ${first}! Te esperamos ${r.checkin === iso(1) ? 'mañana' : 'el'} ${longDay(r.checkin)} en ${HOTEL_NAME}. El check-in es desde las ${ci}.${bal > 0 ? ` Tu saldo es de ${money(bal)}.` : ''}${prefs ? ` Ya anotamos: ${prefs}.` : ''}\n\nSi llegás tarde o necesitás algo (transporte, cama extra), respondé este mensaje. ¡Buen viaje!`;
        if (tpl === 'balance') return en
            ? `Hi ${first}, this is ${HOTEL_NAME}. Your account has a pending balance of ${money(bal)}. You can pay it at the front desk or by bank transfer before check-out (${co}). Thank you!`
            : `Hola ${first}, te escribimos de ${HOTEL_NAME}. Tu cuenta tiene un saldo pendiente de ${money(bal)}. Podés pagarlo en recepción o por transferencia antes del check-out (${co}). ¡Gracias!`;
        return en
            ? `Thank you for staying with us, ${first}! We hope you enjoyed ${HOTEL?.short || 'your stay'}.\n\nIf you have a minute, a review helps us a lot. Next time, book direct with no fees:\n${bookingUrl()}`
            : `¡Gracias por quedarte con nosotros, ${first}! Esperamos que hayas disfrutado ${HOTEL?.short || 'tu estadía'}.\n\nSi tenés un minuto, tu reseña nos ayuda muchísimo. La próxima vez reservá directo y sin comisiones:\n${bookingUrl()}`;
    }
    // Plantilla que más conviene según en qué va la estadía.
    function msgDefault(r) {
        if (!r) return 'free';
        if (r.checkedOut || (r.checkout < iso(0) && r.status === 'confirmed')) return 'thanks';
        if (inHouse(r)) return balanceOf(r) > 0 ? 'balance' : 'free';
        if (r.checkin === iso(1)) return 'reminder';
        return 'confirm';
    }
    // Reserva de referencia para un huésped: la actual, la próxima o la última.
    const msgStay = g => {
        const list = reservationsData.filter(r => r.guestId === g.id && r.status !== 'cancelled');
        return list.find(inHouse) || list.filter(r => r.checkin >= iso(0) && !r.checkedIn).sort((a, b) => a.checkin.localeCompare(b.checkin))[0] || list.sort((a, b) => b.checkout.localeCompare(a.checkout))[0] || null;
    };
    let msgCtx = null;
    function openMessage(g, r, tpl) {
        if (!g) return;
        r = r || msgStay(g);
        const lang = SPANISH.includes(g.country || 'GT') ? 'es' : 'en';
        msgCtx = { g, r, tpl: tpl || msgDefault(r), lang };
        modalMode = 'message';
        const tpls = r ? ['confirm', 'reminder', 'balance', 'thanks', 'free'] : ['free'];
        const phone = (dialOf(g.country) + (g.phone || '')).replace(/\D/g, '');
        fields.innerHTML = `<div class="pay-summary"><strong>${esc(g.name)}</strong><span>${esc(phoneOf(g) || 'Sin teléfono')} · ${esc(g.email || 'Sin correo')}${r ? ` · Hab. ${esc(roomNumber(r))}, ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)}` : ''}</span></div>` +
            row(select('input-msg-tpl', 'Plantilla', tpls.map(k => [k, MSG_NAMES[k]]), msgCtx.tpl), select('input-msg-lang', 'Idioma del mensaje', [['es', 'Español'], ['en', 'English']], lang)) +
            group('input-msg-text', 'Mensaje (lo podés editar)', '<textarea id="input-msg-text" rows="10"></textarea>') +
            `<div class="msg-actions"><a class="btn-primary msg-wa" id="msg-wa" target="_blank" rel="noopener">Abrir WhatsApp</a><a class="btn-secondary" id="msg-mail">Enviar por correo</a><button type="button" class="btn-secondary" id="msg-copy">Copiar texto</button></div>` +
            '<p class="field-hint">En la demo se abre WhatsApp o el correo con el texto listo; nada se envía solo.</p>';
        const fill = () => { $('input-msg-text').value = msgText(msgCtx.tpl, g, r, msgCtx.lang); links(); };
        const links = () => {
            const text = $('input-msg-text').value, subject = `${HOTEL_NAME} · ${MSG_NAMES[msgCtx.tpl]}`;
            const wa = $('msg-wa'), mail = $('msg-mail');
            if (phone.length >= 8) { wa.href = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`; wa.removeAttribute('aria-disabled'); } else { wa.removeAttribute('href'); wa.setAttribute('aria-disabled', 'true'); }
            if (g.email) { mail.href = `mailto:${encodeURIComponent(g.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`; mail.removeAttribute('aria-disabled'); } else { mail.removeAttribute('href'); mail.setAttribute('aria-disabled', 'true'); }
        };
        $('input-msg-tpl').addEventListener('change', e => { msgCtx.tpl = e.target.value; fill(); });
        $('input-msg-lang').addEventListener('change', e => { msgCtx.lang = e.target.value; fill(); });
        $('input-msg-text').addEventListener('input', links);
        const sent = how => {
            if (r) { r.sent = r.sent || {}; r.sent[msgCtx.tpl] = new Date().toISOString(); }
            logEvent('Mensajes', 'Mensaje', g.name, `${MSG_NAMES[msgCtx.tpl]} · ${how}${r ? ` · Hab. ${roomNumber(r)}` : ''}`);
            if (currentSection === 'Dashboard') renderMsgSuggestions();
            queueSave();
        };
        $('msg-wa').addEventListener('click', e => { if (!e.currentTarget.href) { e.preventDefault(); return showToast('Este huésped no tiene teléfono registrado.', 'warning'); } sent('WhatsApp'); });
        $('msg-mail').addEventListener('click', e => { if (!e.currentTarget.href) { e.preventDefault(); return showToast('Este huésped no tiene correo registrado.', 'warning'); } sent('correo'); });
        $('msg-copy').addEventListener('click', async () => {
            try { await navigator.clipboard.writeText($('input-msg-text').value); showToast('Texto copiado. Pegalo donde quieras.'); }
            catch (err) { $('input-msg-text').select(); showToast('Seleccioné el texto: copialo con Ctrl+C.', 'info'); }
            sent('texto copiado');
        });
        fill();
        showModal(`Mensaje para ${g.name.split(' ')[0]}`, false);
        btnSubmit.hidden = true;
    }
    // Sugerencias del día: recordatorios, cobros, confirmaciones y agradecimientos que faltan.
    function msgSuggestions() {
        const today = iso(0), tomorrow = iso(1), list = [];
        const not = (r, k) => !(r.sent && r.sent[k]);
        reservationsData.filter(r => r.status !== 'cancelled').forEach(r => {
            if (r.checkin === tomorrow && !r.checkedIn && not(r, 'reminder')) list.push([r, 'reminder', 'Llega mañana: recordale la hora de check-in.', 1]);
            else if (inHouse(r) && balanceOf(r) > 0 && r.checkout <= tomorrow && not(r, 'balance')) list.push([r, 'balance', `Sale ${r.checkout <= today ? 'hoy' : 'mañana'} con saldo de ${money(balanceOf(r))}.`, 0]);
            else if (r.checkedOut && toIso(new Date(r.checkedOut)) >= iso(-4) && not(r, 'thanks')) list.push([r, 'thanks', 'Ya se fue: agradecele y pedile una reseña.', 3]);
            else if ((r.webCode || r.newHere) && r.status === 'confirmed' && r.checkin > tomorrow && not(r, 'confirm')) list.push([r, 'confirm', `Reserva nueva para el ${fmtDate(r.checkin)}: mandale la confirmación.`, 2]);
        });
        return list.sort((a, b) => a[3] - b[3]);
    }
    function renderMsgSuggestions() {
        const list = msgSuggestions();
        $('msg-count').textContent = list.length ? `${list.length} ${list.length === 1 ? 'pendiente' : 'pendientes'}` : '';
        $('msg-list').innerHTML = list.length ? list.slice(0, 6).map(([r, tpl, why]) => `<li><span class="msg-who"><strong>${esc(guestOf(r).name)}</strong>${guestTags(guestOf(r))}<small>${esc(why)}</small></span><span class="badge-status channel">${esc(MSG_NAMES[tpl])}</span><button type="button" class="btn-stay hk-next" data-msg-res="${esc(r.id)}" data-msg-tpl="${tpl}">Escribir</button></li>`).join('') +
            (list.length > 6 ? `<li class="cell-subtext">Y ${list.length - 6} más.</li>` : '') : '<li class="hk-empty">No hay mensajes pendientes por hoy.</li>';
    }
    $('msg-list').addEventListener('click', e => {
        const b = e.target.closest('[data-msg-res]');
        if (!b) return;
        const r = reservationsData.find(x => x.id === b.dataset.msgRes);
        if (r) openMessage(guestOf(r), r, b.dataset.msgTpl);
    });
    function openNewBooking(g) {
        const btn = [...navButtons].find(b => b.dataset.section === 'Reservaciones');
        if (btn && currentSection !== 'Reservaciones') btn.click();
        openModal({ guestId: g.id });
    }

    // ============================================================
    // LIMPIEZA (HOUSEKEEPING): sucia → limpiando → limpia → inspeccionada
    // ============================================================
    const HK_ACTION = { sucia: 'Sucia', limpiando: 'Limpieza', limpia: 'Limpia', inspeccionada: 'Inspección' };
    function setHk(room, hk, reason = '') {
        const prev = room.hk;
        if (prev === hk) return;
        room.hk = hk; room.clean = isCleanHk(hk);
        room.hkAt = new Date().toISOString(); room.hkBy = actor();
        logEvent('Limpieza', HK_ACTION[hk], `Habitación ${room.number}`, `${HK_NAMES[prev] || '—'} → ${HK_NAMES[hk]}${reason ? ` · ${reason}` : ''}`);
    }
    // Qué pasa hoy con la habitación: define la prioridad de limpieza.
    function roomToday(room) {
        const today = iso(0);
        if (room.status === 'Mantenimiento') return { key: 'maint', label: 'En mantenimiento', rank: 4 };
        const blk = blockOn(room, today, addDays(today, 1));
        if (blk) return { key: 'blocked', label: `Bloqueada · ${blk.reason}`, rank: 4 };
        const arrival = reservationsData.find(r => r.roomId === room.id && r.status !== 'cancelled' && r.checkin === today && !r.checkedIn);
        const stay = reservationsData.find(r => r.roomId === room.id && inHouse(r));
        if (arrival) return { key: 'arrive', label: `Llega hoy · ${guestOf(arrival).name}`, rank: 0 };
        if (stay && stay.checkout <= today) return { key: 'out', label: `Sale hoy · ${guestOf(stay).name}`, rank: 1 };
        if (stay) return { key: 'in', label: `Ocupada · ${guestOf(stay).name}`, rank: 2 };
        return { key: 'free', label: 'Libre', rank: 3 };
    }
    const hkSince = room => room.hkAt ? `${fmtTime(new Date(room.hkAt))}${room.hkBy ? ` · ${room.hkBy}` : ''}` : '';
    const HK_NEXT = {
        sucia: ['limpiando', 'Empezar limpieza'],
        limpiando: ['limpia', 'Terminar limpieza'],
        limpia: ['inspeccionada', 'Inspeccionar'],
    };
    function hkCard(room) {
        const t = roomToday(room), next = HK_NEXT[room.hk];
        const canNext = next && (room.hk !== 'limpia' || can('inspect'));
        const main = canNext ? `<button type="button" class="btn-stay hk-next" data-hk-room="${room.id}" data-hk="${next[0]}">${next[1]}</button>`
            : room.hk === 'limpia' ? '<span class="hk-wait">Esperando inspección</span>' : room.hk === 'inspeccionada' ? '<span class="hk-wait ok">Lista para el huésped</span>' : '';
        const back = room.hk !== 'sucia' ? `<button type="button" class="hk-back" data-hk-room="${room.id}" data-hk="sucia">Marcar sucia</button>` : '';
        const since = hkSince(room);
        return `<article class="hk-card ${t.key}" aria-label="Habitación ${esc(room.number)}">
            <div class="hk-card-top"><strong>${esc(room.number)}</strong><small>${esc(roomInfo(room).name || room.type)}</small></div>
            <p class="hk-today ${t.key}">${esc(t.label)}</p>
            ${since ? `<p class="hk-since">Desde las ${esc(since)}</p>` : ''}
            <div class="hk-card-actions">${main}${back}</div>
        </article>`;
    }
    function renderHousekeeping() {
        const rooms = [...roomsData].sort((a, b) => roomToday(a).rank - roomToday(b).rank || a.number.localeCompare(b.number, 'es', { numeric: true }));
        const count = hk => roomsData.filter(r => r.hk === hk).length;
        const late = roomsData.filter(r => roomToday(r).key === 'arrive' && !r.clean);
        $('hk-kpis').innerHTML = [['sucia', 'Por limpiar'], ['limpiando', 'Limpiando'], ['limpia', 'Esperando inspección'], ['inspeccionada', 'Listas']]
            .map(([k, l]) => `<div class="hk-kpi ${k}"><strong>${count(k)}</strong><span>${l}</span></div>`).join('');
        $('hk-alert').hidden = !late.length;
        $('hk-alert').textContent = late.length ? `Llegan hoy y todavía no están limpias: ${late.map(r => r.number).join(', ')}. Empezá por esas.` : '';
        $('hk-board').innerHTML = HK_STATES.map(k => {
            const list = rooms.filter(r => r.hk === k);
            return `<section class="hk-col ${k}" aria-label="${HK_NAMES[k]}"><h4><i class="hk-dot ${k}"></i>${HK_NAMES[k]}<span>${list.length}</span></h4>${list.map(hkCard).join('') || '<p class="hk-empty">Ninguna</p>'}</section>`;
        }).join('');
    }
    $('hk-board').addEventListener('click', e => {
        const b = e.target.closest('[data-hk-room]');
        if (!b) return;
        const room = roomsData.find(r => r.id === b.dataset.hkRoom);
        if (!room) return;
        const hk = b.dataset.hk;
        if (hk === 'inspeccionada' && !can('inspect')) return;
        setHk(room, hk);
        render();
        const msg = { limpiando: `Limpieza de la habitación ${room.number} en curso.`, limpia: `Habitación ${room.number} limpia. Falta la inspección.`, inspeccionada: `Habitación ${room.number} inspeccionada y lista.`, sucia: `Habitación ${room.number} marcada como sucia.` }[hk];
        showToast(msg, hk === 'sucia' ? 'info' : 'success');
    });

    // ============================================================
    // BLOQUEOS POR FECHAS: la habitación no se vende ni acá ni en RoomBooking
    // ============================================================
    const lastNight = b => addDays(b.to, -1);
    const BLOCK_REASONS = ['Mantenimiento', 'Remodelación', 'Uso propio', 'Evento privado', 'Otro'];
    let editingBlock = null; // { roomId, id }
    function renderBlocks() {
        const today = iso(0);
        const list = roomsData.flatMap(room => (room.blocks || []).filter(b => b.to > today).map(b => ({ room, b }))).sort((x, y) => x.b.from.localeCompare(y.b.from));
        $('btn-add-block').hidden = !can('rooms');
        const acts = can('rooms');
        $('blocks-list').innerHTML = `<table class="crud-table"><thead><tr><th>Habitación</th><th>Fechas</th><th>Noches</th><th>Motivo</th>${acts ? '<th>Acciones</th>' : ''}</tr></thead><tbody>${list.length ? list.map(({ room, b }) => `<tr data-block="${esc(b.id)}" data-room="${room.id}">
            <td><strong>${esc(room.number)}</strong><span class="cell-subtext">${esc(room.type)}</span></td>
            <td>${fmtDate(b.from)} → ${fmtDate(lastNight(b))}${b.from <= today ? '<span class="cell-subtext">En curso</span>' : ''}</td>
            <td>${daysBetween(b.from, b.to)}</td>
            <td><span class="badge-status room-maint">${esc(b.reason)}</span>${b.note ? `<span class="cell-subtext">${esc(b.note)}</span>` : ''}</td>
            ${acts ? `<td><div class="action-buttons"><button class="btn-icon" data-block-act="edit" aria-label="Editar"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg></button><button class="btn-icon delete" data-block-act="delete" aria-label="Quitar bloqueo"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button></div></td>` : ''}
        </tr>`).join('') : `<tr><td colspan="${acts ? 5 : 4}" class="table-empty">No hay habitaciones bloqueadas.</td></tr>`}</tbody></table>`;
    }
    $('blocks-list').addEventListener('click', async e => {
        const b = e.target.closest('[data-block-act]');
        if (!b || !can('rooms')) return;
        const tr = b.closest('tr'), room = roomsData.find(r => r.id === tr.dataset.room), blk = room && room.blocks.find(x => x.id === tr.dataset.block);
        if (!blk) return;
        if (b.dataset.blockAct === 'edit') return openBlock(room, blk);
        if (!await confirmAction(`La habitación ${room.number} vuelve a estar a la venta del ${fmtDate(blk.from)} al ${fmtDate(lastNight(blk))}.`, { title: '¿Quitar el bloqueo?', okText: 'Quitar bloqueo' })) return;
        room.blocks = room.blocks.filter(x => x !== blk);
        logEvent('Habitaciones', 'Desbloqueo', `Habitación ${room.number}`, `${fmtDate(blk.from)} al ${fmtDate(lastNight(blk))} · ${blk.reason}`);
        render();
        showToast(`Bloqueo quitado. La habitación ${room.number} se puede reservar otra vez.`);
    });
    $('btn-add-block').addEventListener('click', () => openBlock(null, null));
    function openBlock(room, blk, preset = {}) {
        const v = blk || { from: preset.from || iso(1), to: addDays(preset.from || iso(1), 2), reason: 'Mantenimiento', note: '' };
        editingBlock = blk ? { roomId: room.id, id: blk.id } : null;
        modalMode = 'block';
        fields.innerHTML = select('input-block-room', 'Habitación', roomsData.map(x => [x.id, `${x.number} — ${x.type}`]), room ? room.id : preset.roomId || roomsData[0]?.id) +
            row(input('input-block-from', 'Desde', 'date', v.from), input('input-block-to', 'Hasta (último día bloqueado)', 'date', lastNight(v))) +
            row(select('input-block-reason', 'Motivo', same(BLOCK_REASONS), v.reason), input('input-block-note', 'Nota (opcional)', 'text', v.note || '', 'maxlength="60" placeholder="Pintura, plomería, la usa el dueño…"')) +
            '<p class="field-hint">Mientras dure el bloqueo la habitación no se puede reservar, ni desde el panel ni en RoomBooking.</p>';
        showModal(blk ? 'Editar bloqueo' : 'Bloquear fechas', false);
        btnSubmit.textContent = blk ? 'Guardar bloqueo' : 'Bloquear';
        $('input-block-room').focus();
    }
    function saveBlock() {
        const val = x => $(x).value.trim();
        const room = roomsData.find(r => r.id === val('input-block-room')), from = val('input-block-from'), last = val('input-block-to');
        const errors = {};
        if (!room) errors['input-block-room'] = 'Seleccione una habitación.';
        if (!from) errors['input-block-from'] = 'Ingrese la fecha de inicio.';
        if (!last) errors['input-block-to'] = 'Ingrese el último día.';
        if (from && last && last < from) errors['input-block-to'] = 'El último día no puede ser antes del primero.';
        if (from && !editingBlock && from < iso(0)) errors['input-block-from'] = 'No se pueden bloquear fechas pasadas.';
        const to = last ? addDays(last, 1) : '';
        if (room && from && to && !Object.keys(errors).length) {
            const hit = reservationsData.find(r => r.roomId === room.id && r.status !== 'cancelled' && !r.checkedOut && r.checkin < to && from < r.checkout);
            if (hit) errors['input-block-from'] = `Choca con la reserva de ${guestOf(hit).name} (${fmtDate(hit.checkin)} al ${fmtDate(hit.checkout)}). Movela de habitación primero.`;
            const other = room.blocks.find(b => !(editingBlock && b.id === editingBlock.id) && b.from < to && from < b.to);
            if (!hit && other) errors['input-block-from'] = `Ya está bloqueada del ${fmtDate(other.from)} al ${fmtDate(lastNight(other))}.`;
        }
        showErrors(errors);
        if (Object.keys(errors).length) return;
        const data = { from, to, reason: val('input-block-reason'), note: val('input-block-note') };
        let blk;
        if (editingBlock) {
            const old = roomsData.find(r => r.id === editingBlock.roomId);
            blk = old.blocks.find(b => b.id === editingBlock.id);
            if (old !== room) { old.blocks = old.blocks.filter(b => b !== blk); room.blocks.push(blk); }
            Object.assign(blk, data);
        } else room.blocks.push(blk = { id: `b-${Date.now().toString(36)}`, ...data });
        logEvent('Habitaciones', editingBlock ? 'Edición' : 'Bloqueo', `Habitación ${room.number}`, `${fmtDate(from)} al ${fmtDate(last)} · ${data.reason}${data.note ? ` · ${data.note}` : ''}`);
        modalMode = null; editingBlock = null; btnSubmit.textContent = 'Guardar Cambios';
        closeModal();
        render();
        showToast(`Habitación ${room.number} bloqueada del ${fmtDate(from)} al ${fmtDate(last)}. RoomBooking ya no la ofrece esas noches.`);
    }

    // ============================================================
    // ROLES: el menú y los botones cambian según el puesto
    // ============================================================
    function applyRole() {
        const r = role();
        document.body.dataset.role = ROLE_ID;
        document.querySelectorAll('.user-role').forEach(el => el.textContent = `${r.name} · ${HOTEL_NAME}`);
        navButtons.forEach(b => { b.hidden = !r.sections.includes(b.dataset.section); });
        // Separadores del menú que quedan sin nada debajo.
        document.querySelectorAll('.menu-section-divider').forEach(d => {
            let n = d.nextElementSibling, any = false;
            while (n && !n.classList.contains('menu-section-divider')) { if (n.classList.contains('nav-btn') && !n.hidden) any = true; n = n.nextElementSibling; }
            d.hidden = !any;
        });
        document.querySelectorAll('[data-only]').forEach(el => { el.hidden = !el.dataset.only.split(' ').some(p => can(p)); });
        const sw = $('role-switch');
        if (sw) sw.value = ROLE_ID;
        if (!r.sections.includes(currentSection)) {
            const first = [...navButtons].find(b => !b.hidden);
            if (first) first.click();
        } else {
            setTimeout(() => updatePill(currentNav(), false), 0);
            render();
        }
    }
    $('role-switch')?.addEventListener('change', e => {
        if (!ROLES[e.target.value]) return;
        ROLE_ID = e.target.value;
        try { sessionStorage.setItem('roomdesk_demo_role', ROLE_ID); } catch (err) { }
        logEvent('Usuarios', 'Ingreso', `${USER} entró como ${role().name}`);
        applyRole();
        showToast(`Ahora ves el panel como ${role().name}.`, 'info');
        if (!tourSeen()) setTimeout(startTour, 500);
    });

    // ============================================================
    // CHECK-IN, CHECK-OUT Y PAGOS
    // ============================================================
    let modalMode = null, payThenCheckout = false;
    const balanceCell = r => balanceOf(r) > 0 ? `<strong>${money(balanceOf(r))}</strong>` : badge('confirmed', 'Pagada');
    // Botón según el momento de la estadía.
    function stayButton(r) {
        const today = iso(0);
        if (r.status === 'cancelled' || r.checkedOut) return '';
        if (inHouse(r)) return `<button type="button" class="btn-stay out" data-act="checkout" data-res="${r.id}">Check-out</button>`;
        if (r.checkin <= today && today < r.checkout) return `<button type="button" class="btn-stay in" data-act="checkin" data-res="${r.id}">Check-in</button>`;
        return '';
    }
    function accountHtml(r) {
        const bal = balanceOf(r), pays = [...(r.payments || [])].sort((a, b) => a.at.localeCompare(b.at));
        return `<div class="account-box">
            <h4>Cuenta de la estadía</h4>
            <dl class="account-lines">
                ${r.status === 'cancelled' ? `<div><dt>Penalidad por cancelación</dt><dd>${money(r.penalty || 0)}</dd></div>` : `<div><dt>Hospedaje (${nights(r)} ${nights(r) === 1 ? 'noche' : 'noches'})</dt><dd>${money(stayTotal(r))}</dd></div>`}
                <div><dt>Consumos</dt><dd>${money(chargesSum(r))}</dd></div>
                <div><dt>Pagado</dt><dd>− ${money(paidOf(r))}</dd></div>
                <div class="account-balance ${bal > 0 ? 'due' : 'paid'}"><dt>Saldo</dt><dd>${bal > 0 ? money(bal) : 'Pagada'}</dd></div>
            </dl>
            ${pays.length ? `<ul class="pay-list">${pays.map(p => `<li><span>${fmtWhen(p.at)} · ${esc(p.method)}${p.note ? ` · ${esc(p.note)}` : ''}</span><strong class="${p.amount < 0 ? 'neg' : ''}">${signed(p.amount)}</strong></li>`).join('')}</ul>` : '<p class="pay-empty">Sin pagos registrados.</p>'}
            ${r.status === 'cancelled' ? `<p class="pay-empty">Cancelada${r.penalty ? ` con penalidad de ${money(r.penalty)}` : ' sin penalidad'}.</p>` : ''}
            <div class="stay-actions">
                ${!r.checkedOut && bal > 0 ? `<button type="button" class="btn-secondary" data-act="pay" data-res="${r.id}">${r.status === 'cancelled' ? 'Cobrar penalidad' : 'Registrar pago'}</button>` : ''}
                ${stayButton(r)}
                ${r.status !== 'cancelled' && !r.checkedIn ? `<button type="button" class="btn-stay cancel" data-act="cancel" data-res="${r.id}">Cancelar reserva</button>` : ''}
                ${r.status === 'cancelled' && bal < 0 ? `<button type="button" class="btn-secondary" data-act="refund" data-res="${r.id}">Devolver ${money(-bal)}</button>` : ''}
                ${canInvoice(r) && can('cash') ? `<button type="button" class="btn-secondary${r.checkedOut ? ' btn-invoice-main' : ''}" data-act="invoice" data-res="${r.id}">${(r.invoices || []).length ? 'Factura' : r.checkedOut ? 'Emitir factura' : 'Factura'}</button>` : ''}
            </div>
            ${(r.invoices || []).length ? `<p class="pay-empty">Facturas: ${r.invoices.map(x => invoiceId(x.no)).join(', ')} (de prueba)</p>` : ''}
        </div>`;
    }
    fields.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (b) { e.preventDefault(); stayAction(b.dataset.act, reservationsData.find(r => r.id === b.dataset.res)); }
    });
    tableBody.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (b) { e.stopPropagation(); stayAction(b.dataset.act, reservationsData.find(r => r.id === b.dataset.res)); }
    }, true);
    function stayAction(act, r) {
        if (!r) return;
        if (act === 'checkin') return doCheckIn(r);
        if (act === 'checkout') return doCheckOut(r);
        if (act === 'pay') return openPayment(r, false);
        if (act === 'cancel') return openCancel(r);
        if (act === 'refund') return openRefund(r);
        if (act === 'invoice') return openInvoice(r);
    }

    // ---------- Cancelación con penalidad y reembolso ----------
    // Política: gratis hasta 48 horas antes de la llegada (14:00); después se cobra la primera noche.
    const hoursToArrival = r => (new Date(`${r.checkin}T14:00:00`) - new Date()) / 3600e3;
    const policyPenalty = r => hoursToArrival(r) >= 48 ? 0 : Math.min(stayTotal(r), r.price);
    const lastMethod = r => [...(r.payments || [])].filter(p => p.amount > 0).pop()?.method || 'Efectivo';
    function openCancel(r) {
        const paid = paidOf(r), pen = policyPenalty(r), h = hoursToArrival(r);
        modalMode = 'cancel';
        recordIdInput.value = r.id;
        fields.innerHTML = `<div class="pay-summary"><strong>${esc(guestOf(r).name)}</strong><span>Habitación ${esc(roomNumber(r))} · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)} · Pagado ${money(paid)}</span></div>` +
            `<p class="policy-note ${pen ? 'late' : 'free'}">${pen ? (h < 0 ? 'La fecha de llegada ya pasó: se cobra la primera noche.' : 'Faltan menos de 48 horas para la llegada: se cobra la primera noche.') : 'Faltan más de 48 horas para la llegada: la cancelación es gratis.'}</p>` +
            row(input('input-cancel-penalty', 'Penalidad (Q)', 'number', pen.toFixed(2), priceAttrs), select('input-cancel-method', 'Devolver por', same(PAY_METHODS), lastMethod(r))) +
            input('input-cancel-note', 'Motivo (opcional)', 'text', '', 'maxlength="60" placeholder="Cambio de planes, enfermedad…"') +
            '<p class="refund-line" id="refund-line"></p>';
        const upd = () => {
            const p = Math.max(0, parseFloat($('input-cancel-penalty').value) || 0), back = Math.max(0, Math.round((paid - p) * 100) / 100), owe = Math.max(0, Math.round((p - paid) * 100) / 100);
            $('refund-line').innerHTML = back > 0 ? `Se devuelven <strong>${money(back)}</strong> al huésped.` : owe > 0 ? `El huésped queda debiendo <strong>${money(owe)}</strong> de la penalidad.` : 'No hay nada que devolver.';
            btnSubmit.textContent = back > 0 ? `Cancelar y devolver ${money(back)}` : 'Cancelar reserva';
        };
        showModal('Cancelar reserva', false);
        $('input-cancel-penalty').addEventListener('input', upd);
        upd();
    }
    function saveCancel() {
        const r = reservationsData.find(x => x.id === recordIdInput.value);
        const pen = Math.round(parseFloat($('input-cancel-penalty').value) * 100) / 100;
        const errors = {};
        if (!(pen >= 0)) errors['input-cancel-penalty'] = 'Ingrese 0 o un monto mayor.';
        else if (pen > stayTotal(r)) errors['input-cancel-penalty'] = `La penalidad no puede pasar del total de la estadía (${money(stayTotal(r))}).`;
        showErrors(errors);
        if (Object.keys(errors).length) return;
        const before = statusNames[r.status], paid = paidOf(r), method = $('input-cancel-method').value, note = $('input-cancel-note').value.trim();
        r.status = 'cancelled';
        r.penalty = pen;
        r.cancelledAt = new Date().toISOString();
        const back = Math.max(0, Math.round((paid - pen) * 100) / 100);
        logEvent('Reservaciones', 'Cancelación', DESCRIBE.Reservaciones(r), `Estado: ${before} → Cancelada · Penalidad: ${money(pen)}${note ? ' · ' + note : ''}`);
        if (back > 0) {
            r.payments.push({ id: newId('p'), at: new Date().toISOString(), amount: -back, method, note: note ? `Reembolso · ${note}` : 'Reembolso' });
            logEvent('Pagos', 'Reembolso', DESCRIBE.Reservaciones(r), `${money(back)} · ${method}`);
        }
        modalMode = null; btnSubmit.textContent = 'Guardar Cambios';
        render();
        openDetail(r);
        showToast(back > 0 ? `Reserva cancelada. Se devolvieron ${money(back)}.` : pen > paid ? `Reserva cancelada. Queda un saldo de ${money(pen - paid)}.` : 'Reserva cancelada.', 'info');
    }
    // Si quedó plata a favor del huésped (por ejemplo, bajaron la penalidad después), se devuelve.
    function openRefund(r) {
        const back = -balanceOf(r);
        if (back <= 0) return;
        r.payments.push({ id: newId('p'), at: new Date().toISOString(), amount: -back, method: lastMethod(r), note: 'Reembolso' });
        logEvent('Pagos', 'Reembolso', DESCRIBE.Reservaciones(r), `${money(back)} · ${lastMethod(r)}`);
        render(); openDetail(r);
        showToast(`Se devolvieron ${money(back)}.`, 'info');
    }
    const isOpen = () => crudModal.classList.contains('open');
    async function doCheckIn(r) {
        const room = roomsData.find(x => x.id === r.roomId);
        if (room?.status === 'Mantenimiento') return showToast(`La habitación ${room.number} está en mantenimiento.`, 'warning');
        const busy = room && room.type !== 'Dorm' && reservationsData.find(x => x !== r && x.roomId === r.roomId && inHouse(x));
        if (busy) return showToast(`La habitación ${room.number} sigue ocupada por ${guestOf(busy).name}. Hacé primero su check-out.`, 'warning');
        if (room?.clean === false && !await confirmAction(`La habitación ${room.number} todavía está sucia. ¿Hacer el check-in igual?`, { title: 'Habitación sin limpiar', okText: 'Hacer check-in' })) return;
        if (r.status === 'pending') r.status = 'confirmed';
        r.checkedIn = new Date().toISOString();
        logEvent('Reservaciones', 'Check-in', DESCRIBE.Reservaciones(r), `Saldo: ${money(balanceOf(r))}`);
        render();
        if (isOpen()) openDetail(r);
        showToast(`Check-in de ${guestOf(r).name} en la habitación ${roomNumber(r)}`);
    }
    function doCheckOut(r) {
        // Con saldo pendiente, primero se cobra.
        if (balanceOf(r) > 0) return openPayment(r, true);
        finishCheckOut(r);
    }
    function finishCheckOut(r) {
        r.checkedOut = new Date().toISOString();
        const room = roomsData.find(x => x.id === r.roomId);
        if (room) setHk(room, 'sucia', 'Check-out'); // queda para limpieza
        logEvent('Reservaciones', 'Check-out', DESCRIBE.Reservaciones(r), `Cuenta cerrada: ${money(paidOf(r))} pagado`);
        render();
        if (isOpen()) openDetail(r);
        showToast(`Check-out de ${guestOf(r).name}. La habitación ${roomNumber(r)} queda por limpiar. Podés emitir la factura desde la cuenta.`);
    }
    function openPayment(r, checkout) {
        const bal = balanceOf(r);
        if (bal <= 0) { if (checkout) finishCheckOut(r); else showToast('Esta cuenta ya está pagada.', 'info'); return; }
        modalMode = 'payment'; payThenCheckout = checkout;
        recordIdInput.value = r.id;
        fields.innerHTML = `<div class="pay-summary"><strong>${esc(guestOf(r).name)}</strong><span>Habitación ${esc(roomNumber(r))} · Saldo ${money(bal)} · ${usd(bal)}</span></div>` +
            row(input('input-pay-amount', 'Monto (Q)', 'number', bal.toFixed(2), priceAttrs), select('input-pay-method', 'Forma de pago', same(PAY_METHODS), 'Efectivo')) +
            input('input-pay-note', 'Nota (opcional)', 'text', checkout ? 'Pago al salir' : '', 'maxlength="60" placeholder="Anticipo, saldo, número de recibo…"') +
            (checkout ? '<p class="field-hint">Al cobrar todo el saldo se hace el check-out y la habitación queda por limpiar.</p>' : '<p class="field-hint">Podés cobrar una parte: el resto queda como saldo.</p>');
        showModal(checkout ? 'Cobrar saldo y hacer check-out' : 'Registrar pago', false);
        btnSubmit.textContent = checkout ? 'Cobrar y hacer check-out' : 'Registrar pago';
        $('input-pay-amount').focus();
    }
    function savePayment() {
        const r = reservationsData.find(x => x.id === recordIdInput.value);
        const amount = Math.round(parseFloat($('input-pay-amount').value) * 100) / 100, bal = balanceOf(r);
        const errors = {};
        if (!(amount > 0)) errors['input-pay-amount'] = 'Ingrese un monto mayor que cero.';
        else if (amount > bal) errors['input-pay-amount'] = `El saldo es ${money(bal)}: no se puede cobrar de más.`;
        showErrors(errors);
        if (Object.keys(errors).length) return;
        const method = $('input-pay-method').value, note = $('input-pay-note').value.trim();
        r.payments = r.payments || [];
        r.payments.push({ id: newId('p'), at: new Date().toISOString(), amount, method, note });
        logEvent('Pagos', 'Pago', DESCRIBE.Reservaciones(r), `${money(amount)} · ${method}${note ? ' · ' + note : ''} · Saldo: ${money(balanceOf(r))}`);
        const out = payThenCheckout;
        modalMode = null; payThenCheckout = false; btnSubmit.textContent = 'Guardar Cambios';
        if (out && balanceOf(r) <= 0) { finishCheckOut(r); return; }
        render();
        openDetail(r);
        showToast(balanceOf(r) > 0 ? `Pago de ${money(amount)} registrado. Saldo: ${money(balanceOf(r))}` : `Pago de ${money(amount)} registrado. Cuenta pagada.`);
    }

    const options = (list, value) => list.map(([v, label, extra = '']) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}${extra}>${esc(label)}</option>`).join('');
    const same = list => list.map(x => [x, x]);
    const group = (id, label, control) => `<div class="form-group"><label for="${id}">${label}</label>${control}</div>`;
    const select = (id, label, list, value) => group(id, label, `<select id="${id}">${options(list, value)}</select>`);
    const input = (id, label, type, value, extra = '') => group(id, label, `<input type="${type}" id="${id}" value="${esc(value)}" ${extra}>`);
    const row = (...cells) => `<div class="form-row">${cells.join('')}</div>`;
    const priceAttrs = 'min="0" step="0.01" inputmode="decimal"';

    function openModal(r = null) {
        modalMode = null; payThenCheckout = false; btnSubmit.textContent = 'Guardar Cambios';
        const v = r || {};
        // Consumos: solo a estadías en curso (y la propia, si se está editando uno viejo).
        const stays = reservationsData.filter(x => inHouse(x) || x.id === v.resId).sort((a, b) => roomNumber(a).localeCompare(roomNumber(b), 'es', { numeric: true }));
        if (kind() === 'Consumo' && !r && !stays.length) {
            showToast('No hay habitaciones ocupadas hoy para cargarles consumos.', 'error');
            return;
        }
        const roomList = [['', 'Selecciona...'], ...roomsData.map(x => [x.id, `${x.number} — ${x.type} (Q${x.price})`])];
        const forms = {
            Reservaciones: () =>
                select('input-guest', 'Huésped', [['', 'Selecciona...'], ...guestsData.map(g => [g.id, g.name])], v.guestId) +
                row(select('input-room', 'Habitación', roomList, v.roomId), input('input-price', 'Precio/Noche (Q)', 'number', v.price, priceAttrs)) +
                row(input('input-checkin', 'Check-In', 'date', v.checkin || iso(0)), input('input-checkout', 'Check-Out', 'date', v.checkout || iso(1))) +
                row(select('input-channel', 'Canal', same(channelsData.filter(c => c.active || c.name === v.channel).map(c => c.name)), v.channel), select('input-status', 'Estado', Object.entries(statusNames), v.status)),
            Huéspedes: () =>
                input('input-guest-name', 'Nombre Completo', 'text', v.name) +
                row(select('input-guest-doctype', 'Documento', same(['DPI', 'Pasaporte', 'Otro']), v.docType || 'DPI'), input('input-guest-doc', 'Número de documento (opcional)', 'text', v.doc, 'autocomplete="off" placeholder="G12345678"')) +
                input('input-guest-email', 'Correo Electrónico', 'email', v.email) +
                `<div class="form-row phone-row">${select('input-guest-country', 'País', COUNTRIES.map(([c, n, d]) => [c, `${n} (${d})`]), v.country || 'GT')}${input('input-guest-phone', 'Teléfono (opcional)', 'tel', v.phone, 'inputmode="tel" autocomplete="tel-national" placeholder="5555 1234"')}</div>` +
                input('input-guest-nit', 'NIT para factura (opcional, vacío = CF)', 'text', v.nit || '', 'maxlength="15" autocomplete="off" placeholder="CF"') +
                input('input-guest-prefs', 'Preferencias (separadas por coma)', 'text', (v.prefs || []).join(', '), 'maxlength="160" placeholder="Planta baja, desayuno temprano, sin gluten"') +
                group('input-guest-notes', 'Notas internas (el huésped no las ve)', `<textarea id="input-guest-notes" rows="2" maxlength="300" placeholder="Viene por trabajo, celebra un aniversario…">${esc(v.notes || '')}</textarea>`),
            Habitaciones: () =>
                row(input('input-room-number', 'Número', 'text', v.number), select('input-room-type', 'Tipo', same(['Doble', 'Triple', 'Cuádruple', 'Quíntuple', 'Suite', 'Semi', 'Dorm']), v.type)) +
                input('input-room-price', 'Precio/Noche (Q)', 'number', v.price, priceAttrs) +
                // Dos cosas distintas: si se puede ocupar y si está limpia.
                row(select('input-room-status', 'Estado de la habitación', [['Disponible', 'Disponible'], ['Mantenimiento', 'En mantenimiento']], v.status === 'Mantenimiento' ? 'Mantenimiento' : 'Disponible'),
                    select('input-room-clean', 'Limpieza de la habitación', HK_STATES.map(k => [k, HK_NAMES[k]]), HK_STATES.includes(v.hk) ? v.hk : (v.clean === false ? 'sucia' : 'limpia'))) +
                '<p class="field-hint">"Ocupada" no se elige: sale sola cuando hay un huésped alojado. En mantenimiento la habitación no se puede reservar.</p>',
            'Config. Canal': () =>
                row(input('input-channel-name', 'Nombre', 'text', v.name), select('input-channel-active', 'Estado', [['1', 'Activo'], ['0', 'Inactivo']], v.active === false ? '0' : '1')),
            Consumo: () =>
                group('input-consumption-res', 'Habitación ocupada', `<select id="input-consumption-res">${options([['', 'Selecciona...'], ...stays.map(x => [x.id, `${roomNumber(x)} · ${guestOf(x).name}`])], v.resId)}</select><span class="field-hint">Solo aparecen las habitaciones con huésped alojado hoy.</span>`) +
                row(input('input-consumption-item', 'Concepto', 'text', v.item), select('input-consumption-category', 'Categoría', same(['Restaurante', 'Minibar', 'Actividades', 'Servicios']), v.category)) +
                row(input('input-consumption-amount', 'Monto (Q)', 'number', v.amount, priceAttrs), input('input-consumption-date', 'Fecha', 'date', v.date || iso(0))),
        };
        fields.innerHTML = forms[kind()]();
        recordIdInput.value = r?.id || '';
        // Precio sugerido con las tarifas por temporada (las mismas que cobra el booking).
        if (kind() === 'Reservaciones') {
            $('input-price').closest('.form-group').insertAdjacentHTML('beforeend', '<span class="field-hint" id="rate-hint"></span>');
            const suggest = (apply) => {
                const room = roomsData.find(x => x.id === $('input-room').value), ci = $('input-checkin').value, co = $('input-checkout').value;
                if (!room) return;
                if (!HOTEL || !ci || !co || co <= ci) { if (apply) $('input-price').value = room.price; $('rate-hint').textContent = ''; return; }
                const q = HOTELS.stayQuote(HOTEL, room, ci, co);
                if (apply) $('input-price').value = q.avg;
                $('rate-hint').textContent = q.adjusted
                    ? `Con temporada: ${HOTELS.groupNights(q).map(g => `${g.count} × ${money(g.price)}${g.rules.length ? ` (${g.rules.join(', ')})` : ''}`).join(' + ')} = ${money(q.total)}`
                    : `Precio base: ${money(room.price)} por noche`;
            };
            ['input-room', 'input-checkin', 'input-checkout'].forEach(id => $(id).addEventListener('change', () => suggest(true)));
            suggest(!r?.id);
            // Si el huésped ya vino antes, se ve de una: estadías, preferencias y notas.
            $('input-guest').closest('.form-group').insertAdjacentHTML('beforeend', '<span class="field-hint guest-hint" id="guest-hint"></span>');
            const hint = () => {
                const g = guestsData.find(x => x.id === $('input-guest').value), el = $('guest-hint');
                if (!g) { el.textContent = ''; return; }
                const st = guestStats(g), past = st.stays - (r?.id && reservationsData.some(x => x.id === r.id && x.status !== 'cancelled') ? 1 : 0);
                el.innerHTML = past > 0
                    ? `${guestTags(g)} ${past} ${past === 1 ? 'estadía' : 'estadías'} antes${st.last ? ` · última ${fmtDate(st.last)}` : ''}${(g.prefs || []).length ? ` · Prefiere: ${esc(g.prefs.join(', '))}` : ''}${g.notes ? `<br>${esc(g.notes)}` : ''}`
                    : 'Primera vez en el hotel.';
            };
            $('input-guest').addEventListener('change', hint);
            hint();
        }
        showModal(r?.id ? 'Editar Registro' : kind() === 'Reservaciones' ? 'Nueva Reservación' : 'Añadir Registro', false);
        fields.querySelector('input, select')?.focus();
    }

    // Devuelve [datos, errores]; los errores van por id de campo.
    function readForm(id) {
        const val = x => $(x).value.trim();
        const num = x => parseFloat($(x).value);
        const errors = {};
        const need = (x, msg) => { if (!val(x)) errors[x] = msg; };
        const positive = x => { if (!(num(x) > 0)) errors[x] = 'Ingrese un monto mayor que cero.'; };
        let data;

        if (kind() === 'Habitaciones') {
            data = { number: val('input-room-number'), type: val('input-room-type'), price: num('input-room-price'), status: val('input-room-status'), hk: val('input-room-clean'), clean: isCleanHk(val('input-room-clean')) };
            need('input-room-number', 'Ingrese el número de habitación.');
            positive('input-room-price');
            if (roomsData.some(r => r.id !== id && r.number.toLowerCase() === data.number.toLowerCase())) errors['input-room-number'] = 'Ya existe una habitación con ese número.';
        } else if (kind() === 'Consumo') {
            const stay = reservationsData.find(r => r.id === val('input-consumption-res'));
            data = { resId: val('input-consumption-res'), roomId: stay?.roomId, item: val('input-consumption-item'), category: val('input-consumption-category'), amount: num('input-consumption-amount'), date: val('input-consumption-date') };
            need('input-consumption-res', 'Seleccione una habitación ocupada.');
            need('input-consumption-item', 'Ingrese el concepto.');
            need('input-consumption-date', 'Ingrese la fecha.');
            positive('input-consumption-amount');
            if (stay && data.date && (data.date < stay.checkin || data.date > stay.checkout)) errors['input-consumption-date'] = `La estadía va del ${fmtDate(stay.checkin)} al ${fmtDate(stay.checkout)}.`;
        } else if (kind() === 'Config. Canal') {
            data = { name: val('input-channel-name'), active: val('input-channel-active') === '1' };
            need('input-channel-name', 'Ingrese el nombre del canal.');
            if (channelsData.some(c => c.id !== id && c.name.toLowerCase() === data.name.toLowerCase())) errors['input-channel-name'] = 'Ya existe un canal con ese nombre.';
        } else if (kind() === 'Huéspedes') {
            data = { name: val('input-guest-name'), docType: val('input-guest-doctype'), doc: val('input-guest-doc').replace(/\s+/g, ' '), email: val('input-guest-email'), country: val('input-guest-country'), phone: val('input-guest-phone').replace(/\s+/g, ' '),
                prefs: [...new Set(val('input-guest-prefs').split(',').map(x => x.trim()).filter(Boolean))].slice(0, 8), notes: val('input-guest-notes'),
                nit: normNit(val('input-guest-nit')) === 'CF' ? '' : normNit(val('input-guest-nit')) };
            if (val('input-guest-nit') && !validNit(normNit(val('input-guest-nit')))) errors['input-guest-nit'] = 'Use CF o un NIT válido, por ejemplo 1234567-8.';
            const twin = findGuest(data.email, data.doc, id);
            if (twin) errors[normMail(twin.email) === normMail(data.email) ? 'input-guest-email' : 'input-guest-doc'] = `Ya está registrado: ${twin.name}. Usá su ficha para no duplicarlo.`;
            if (data.doc && !/^[A-Za-z0-9][A-Za-z0-9 -]{3,19}$/.test(data.doc)) errors['input-guest-doc'] = 'Use de 4 a 20 letras o números.';
            need('input-guest-name', 'Ingrese el nombre.');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors['input-guest-email'] = 'Ingrese un correo válido.';
            const digits = data.phone.replace(/\D/g, '').length;
            if (data.phone.startsWith('+')) errors['input-guest-phone'] = 'Escriba solo el número: el código ya lo pone el país.';
            else if (data.phone && (!/^[\d\s()-]+$/.test(data.phone) || digits < 6 || digits > 12)) errors['input-guest-phone'] = 'Ingrese un teléfono válido (de 6 a 12 dígitos).';
        } else {
            data = { guestId: val('input-guest'), roomId: val('input-room'), price: num('input-price'), checkin: val('input-checkin'), checkout: val('input-checkout'), channel: val('input-channel'), status: val('input-status') };
            need('input-guest', 'Seleccione un huésped.');
            need('input-room', 'Seleccione una habitación.');
            need('input-checkin', 'Ingrese la fecha de entrada.');
            need('input-channel', 'Seleccione un canal.');
            need('input-checkout', 'Ingrese la fecha de salida.');
            positive('input-price');
            if (data.checkin && data.checkout && data.checkout <= data.checkin) errors['input-checkout'] = 'La salida debe ser posterior a la entrada.';

            const room = roomsData.find(r => r.id === data.roomId);
            // Los dormitorios se venden por cama, así que admiten varias reservas a la vez.
            if (room && room.type !== 'Dorm' && data.status !== 'cancelled' && !errors['input-checkin'] && !errors['input-checkout']) {
                const clash = reservationsData.find(r => r.id !== id && r.roomId === data.roomId && r.status !== 'cancelled' && data.checkin < r.checkout && r.checkin < data.checkout);
                if (clash) errors['input-room'] = `Ya está reservada del ${fmtDate(clash.checkin)} al ${fmtDate(clash.checkout)}.`;
            }
            const blocked = room && data.status !== 'cancelled' && !errors['input-checkout'] && data.checkin && data.checkout && blockOn(room, data.checkin, data.checkout);
            if (blocked && !errors['input-room']) errors['input-room'] = `Está bloqueada del ${fmtDate(blocked.from)} al ${fmtDate(lastNight(blocked))} (${blocked.reason}).`;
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
        if (modalMode === 'payment') return savePayment();
        if (modalMode === 'rate') return saveRate();
        if (modalMode === 'cancel') return saveCancel();
        if (modalMode === 'block') return saveBlock();
        if (modalMode === 'message') return;
        if (modalMode === 'invoice') return saveInvoice();
        const id = recordIdInput.value;
        const [data, errors] = readForm(id);
        showErrors(errors);
        if (Object.keys(errors).length) return;

        const k = kind(), list = listFor(k);
        if (id && k === 'Config. Canal') {
            const old = findRecord(id).name;
            reservationsData.forEach(r => { if (r.channel === old) r.channel = data.name; });
        }
        const prev = id ? { ...findRecord(id) } : null;
        // Cancelar desde el formulario: se guardan los otros cambios y se abre la cancelación (penalidad y reembolso).
        const toCancel = k === 'Reservaciones' && prev && prev.status !== 'cancelled' && data.status === 'cancelled';
        if (toCancel) data.status = prev.status;
        let rec;
        if (id) rec = Object.assign(list.find(r => r.id === id), data);
        else list.push(rec = { id: newId('n'), ...(k === 'Habitaciones' ? { blocks: [] } : {}), ...(k === 'Reservaciones' ? { newHere: true } : {}), ...data });
        if (k === 'Habitaciones' && (!prev || prev.hk !== rec.hk)) { rec.hkAt = new Date().toISOString(); rec.hkBy = actor(); }
        // Si una reserva cambia de habitación, sus consumos la acompañan.
        if (k === 'Reservaciones') billingData.forEach(b => { if (b.resId === rec.id) b.roomId = rec.roomId; });
        if (prev) {
            const changes = DIFF[k].map(([label, f]) => [label, f(prev), f(rec)]).filter(([, a, b]) => a !== b);
            if (changes.length) logEvent(LOG_TYPE[k], 'Edición', DESCRIBE[k](rec), changes.map(([l, a, b]) => `${l}: ${a} → ${b}`).join(' · '));
        } else logEvent(LOG_TYPE[k], 'Alta', DESCRIBE[k](rec), k === 'Huéspedes' ? `${rec.email}${rec.phone ? ' · ' + phoneOf(rec) : ''}` : '');
        closeModal();
        render();
        if (toCancel) { openCancel(rec); return; }
        showToast(id ? 'Cambios guardados' : 'Registro añadido');
    });

    // ============================================================
    // 8. REPORTES — PDF generado en el navegador con jsPDF
    // ============================================================
    const reportTitle = name => name === 'Cierre de caja' ? name : `Reporte de ${name}`;
    const reportNames = { reservations: 'Reservaciones', occupancy: 'Ocupación', guests: 'Huéspedes', revenue: 'Ingresos', consumptions: 'Consumos', channels: 'Canales', payments: 'Pagos', cash: 'Cierre de caja' };
    // Todos los pagos y reembolsos, con su día local.
    const allPayments = () => reservationsData.flatMap(r => (r.payments || []).map(p => ({ r, p, day: toIso(new Date(p.at)) })));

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
                rows: list.map(g => [g.name, g.email, phoneOf(g) || '—', stays(g)]),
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
        if (type === 'payments' || type === 'cash') {
            const list = allPayments().filter(x => inRange(x.day)).sort((a, b) => a.p.at.localeCompare(b.p.at));
            const inSum = sum(list.filter(x => x.p.amount > 0), x => x.p.amount), outSum = -sum(list.filter(x => x.p.amount < 0), x => x.p.amount);
            return {
                note: type === 'cash' ? 'Cobros y reembolsos del día, por forma de pago.' : 'Cobros y reembolsos registrados dentro del período.',
                headers: ['Fecha y hora', 'Hab.', 'Huésped', 'Forma', 'Detalle', 'Monto*'],
                rows: list.map(x => [fmtWhen(x.p.at), roomNumber(x.r), guestOf(x.r).name, x.p.method, x.p.note || (x.p.amount < 0 ? 'Reembolso' : 'Pago'), signed(x.p.amount)]),
                total: money(inSum - outSum),
                widths: [2.1, 0.8, 2.5, 1.5, 2.6, 1.5],
                kpis: [['Cobrado', money(inSum)], ['Reembolsado', money(outSum)], ['Neto', money(inSum - outSum)]],
                chart: { title: 'Neto por forma de pago', items: groupTotals(list, x => x.p.method, x => x.p.amount).filter(([, v]) => v > 0) },
            };
        }
        if (type === 'consumptions') {
            return {
                note: 'Consumos registrados dentro del período.',
                headers: ['Fecha', 'Hab.', 'Huésped', 'Concepto', 'Categoría', 'Monto*'],
                rows: charges.map(b => [fmtDate(b.date), roomNumber(b), consumerOf(b), b.item, b.category, money(b.amount)]),
                total: money(sum(charges, b => b.amount)),
                widths: [1.4, 0.9, 2.5, 2.6, 1.6, 1.6],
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
        if (!from || !to) { showToast('Elija la fecha inicial y la final.', 'error'); return null; }
        if (from > to) { showToast('La fecha inicial no puede ser posterior a la final.', 'error'); return null; }
        return { type, from, to, period: `${fmtDate(from)} al ${fmtDate(to)}`, ...buildReport(type, from, to) };
    }
    const isNum = h => h.endsWith('*');
    const headText = h => h.replace('*', '');

    function previewReport() {
        const r = currentReport();
        if (!r) return;
        const cls = i => isNum(r.headers[i]) ? ' class="num"' : '';
        $('preview-content').innerHTML = `<p><strong>${reportTitle(reportNames[r.type])}</strong> · ${r.period}<br>${r.note}</p>
            <div class="table-responsive"><table class="crud-table">
                <thead><tr>${r.headers.map((h, i) => `<th${cls(i)}>${headText(h)}</th>`).join('')}</tr></thead>
                <tbody>${r.rows.length ? r.rows.map(row => `<tr class="row-empty">${row.map((c, i) => `<td${cls(i)}>${esc(c)}</td>`).join('')}</tr>`).join('') : emptyRow(r.headers.length, 'No hay datos en este período.')}</tbody>
                ${r.total && r.rows.length ? `<tfoot><tr><td colspan="${r.headers.length - 1}">${r.totalLabel || 'Total'}</td><td class="num">${r.total}</td></tr></tfoot>` : ''}
            </table></div>`;
        $('report-preview').style.display = 'block';
    }

    // Gluten Black (licencia OFL), recortada a las letras de "RoomDesk" para el logo del PDF.
    const LOGO_FONT = 'AAEAAAAQAQAABAAAR0RFRgARAAgAAAEwAAAAFkdQT1MtMSX9AAADPAAAAUJHU1VCuPy46gAAAdAAAAAoT1MvMm7hWdgAAAJwAAAAYFNUQVTwm9klAAACMAAAAEBjbWFwAfoBuAAAAtAAAABsZ2FzcAAAABAAAAEUAAAACGdseWYpJZ7UAAAGrAAABaRoZWFkJSLG7QAAAfgAAAA2aGhlYQ+DBaQAAAGIAAAAJGhtdHgsqwFkAAABrAAAACRsb2NhBxYIjQAAARwAAAAUbWF4cAAZAYcAAAFIAAAAIG5hbWUuh1W+AAAEgAAAAixwb3N0/58AMgAAAWgAAAAgcHJlcGgGjIUAAAEMAAAAB7gB/4WwBI0AAAEAAf//AA8AAABOAJcBEAFlAd0CSAKAAtIC0gABAAAADAAAAAAAAAACAAEAAQAHAAEAAAABAAAACQDDAAcAwgAFAAEAAAAAAAAAAAAAAAAAAwABAAMAAAAAAAD/nAAyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAABQr+JQAADHT+TvsBDCgAAQAAAAAAAAAAAAAAAAAAAAkCYgBkBdoARgWlACAE7AAUBX0APgchABUFywAhBKgAEgLNAAAAAQAAAAoAJgAmAAJERkxUABJsYXRuAA4AAAAAAAQAAAAA//8AAAAAAAEAAAABTM3FcJ+DXw889QADB9AAAAAA3OlYqQAAAADeq9Zl/k793QwoCGoAAAAGAAIAAAAAAAAAAQABAAgAAgAAABQAAgAAACQAAnNsbnQBAQAAd2dodAEAAAEAEAAEAAEAAQAAAQoDhAAAAAEAAAACARQAAAAAAAQFMwOEAAUAAAUUBLAAAACWBRQEsAAAArwAMgH0AAAAAAAAAAAAAAAAoAAAf1AAAFsAAAAAAAAAAE5PTkUAwAAgAHMFCv4lAAAJWwImAAABkwAAAAADQQSPAAAAIAADAAAAAgAAAAMAAAAUAAMAAQAAABQABABYAAAAEgAQAAMAAgAgAEQAUgBlAGsAbQBvAHP//wAAACAARABSAGUAawBtAG8Ac////+j/vf+w/57/mf+Y/5f/lAABAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAKACQANAACREZMVAAObGF0bgAOAAQAAAAA//8AAQAAAAFrZXJuAAgAAAACAAAAAQACAIYABgACAAAAAQAIAAIASAAEAAAAZgBSAAcABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAQABAAcAAAABAAEABwABAAEAAAAAAAIAAAADAAEAAgAGAAYAAwACAAQAAQAFAAIACAABAAgAAgBMAAQAAABuAFwABgAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/YAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEABgABAAIABAAFAAYABwABAAEABgABAAEAAgADAAQAAgABAAIABgAFAAAAAgADAAEABAAAAAAADACWAAMAAQQJAAAArADqAAMAAQQJAAEAGADSAAMAAQQJAAIADgDEAAMAAQQJAAMALgCWAAMAAQQJAAQAGADSAAMAAQQJAAUAGgB8AAMAAQQJAAYAGABkAAMAAQQJAA4ANgAuAAMAAQQJAQAADAAiAAMAAQQJAQEACgAYAAMAAQQJAQoACgAOAAMAAQQJARQADgAAAEQAZQBmAGEAdQBsAHQAQgBsAGEAYwBrAFMAbABhAG4AdABXAGUAaQBnAGgAdABoAHQAdABwAHMAOgAvAC8AcwBjAHIAaQBwAHQAcwAuAHMAaQBsAC4AbwByAGcALwBPAEYATABHAGwAdQB0AGUAbgAtAEIAbABhAGMAawBWAGUAcgBzAGkAbwBuACAAMQAuADMAMAAwADEALgAzADAAMAA7AE4ATwBOAEUAOwBHAGwAdQB0AGUAbgAtAEIAbABhAGMAawBSAGUAZwB1AGwAYQByAEcAbAB1AHQAZQBuACAAQgBsAGEAYwBrAEMAbwBwAHkAcgBpAGcAaAB0ACAAMgAwADIAMAAgAFQAaABlACAARwBsAHUAdABlAG4AIABQAHIAbwBqAGUAYwB0ACAAQQB1AHQAaABvAHIAcwAgACgAaAB0AHQAcABzADoALwAvAGcAaQB0AGgAdQBiAC4AYwBvAG0ALwBFAHQAYwBlAHQAZQByAGEALQBUAHkAcABlAC0AQwBvAC8ARwBsAHUAdABlAG4AKQAFAGQAAAHABBIAAwAPABsAHwArAAAzESERJyc3JzcXNxcHFwcnAyc3JzcXNxcHFwcnAyERIRMnNyc3FzcXBxcHJ2QBXPYUS0sUS0sUS0sUS0sUS0sUS0sUS0sUS5cBKP7YTBRLSxRLSxRLSxRLBBL77lAUTEwUTEwUTEwUTAEGFExMFExMFExMFEz+LAPe/vwUTEwUTEwUTEwUTAACAEb/2wWoBNAAGAAvAAAFIiYmJyYmNTQ2NzY2MzIEHgIVFAYGBAQTMj4DNTQuAyMiBgcGBhUUFhcWAaZ4jUQMBgUQGSe4spgBF+uuYG7E/v3+02AiOSwfEA8eKjQfFhsIBAQDAwslOXhgL25Ai+5ej6FQia7AXmSzlGs6AhQPGB4dDA4gHhgPExUMHxQVJA4zAAIAIP/WBXsE0QBBAFgAAAUiJicuBDU0PgMzMh4CFRQOAgcGBhUUHgIXHgQVFAYGIyIuAicuAiMiDgIVFBQOAgcGBhMyPgM1NC4CIyIGBgcOAhUUFhYBkG2bKg8WDggDSIS3331s0atmIDdEJRUhOVJQFwoQDAgEUoFHOF9OQBoYMioLBQYCAQEDBAQUj/cQHxsUCxEeJhUaIBQHBgkEHjEqVEwcSldbWiis9KBbJjZplmBFWTcfCwYWEQw0REceDRoaGRoMP1csGTFLMi9PMQgQFQ0OJSgoJg9WPQL3CRMbJhcVIhcMDhcODBwiGBIaDQAAAgAU/6MExAPhACsAOwAABSIkJjU0PgIzMh4CFRQOAgcOAiMiBhUUFhcWFjMyNjYzMhYVFA4CAzI2NjU0JiMiDgIVFBYWAnSy/u2bY6/lgliwklgfOEssLIeLMx8aCQkLIxYzgpdUWm1kqdSYFz0uNh0UKSIVEyBdb+KrjdeTSxtBcFQ4UzwsEhIgFA0RChAFBwUmJkJiUnVJIgKfEyUaIg8NFx4RFBUHAAABAD7/ywUeBPEAVQAABSImJjU0NjY3PgM3NjYzMhYVFA4EFRQWMzI2Nz4ENzY2MzIWFRQGBwYGBwYVFBYXHgMXFhYVFAYGIyImJy4CJyYmIyIGBwYGBwYGASdeZSYIDgoLHSEmFCx5U3BLAgQFBAIIDA4fEAoZHSEkFCRfLlZtOT4dLQ8fFBATNDo4FxkfO2Q/OFkoHTo+JBYqFxkaBhEiFCReNVacZy1reD1EhnpnJE5jj3IZMTAuLSsVITAXFA0eISAfDRgZV0wwZikTIAwZEQsSCAkbIigXGTkiNFw5KSUbQEklGCMdEzRVIT08AAABABX/1gbkA4oASwAAFyImJjU0PgM3NjYzMhYWFxYWMzI2Nz4CMzIWFhUUDgIHBgYjIiYnLgQnLgIjIgYGBwYGIyImJy4CIyIGBw4CBwYG/FdlKwUMEhsRTdOPWHJFEhEtIiUuHBlRg2KUsE4ECA4KHGlZU2wdBgoIBwUCBREUDBAeGQsfXV9iYBEOFRYQDSAOChQRBhloI1WRWiBGR0dFII+FOFYuKj0gMy5VN4PsnidIQToZQ0tGOQwZGxsdDys0Fyk+IFdFWzsxOxoWFxEqLxlrUwAAAgAh/8IFbAQNABMAJQAABSIuAjU0PgIzMh4CFRQOAgMyPgI1NC4CIyIGBhUUFhYCyILzwXFrvfqQj/O0Y3LB8ZwkNSMSGCgxGiU8IyI7Pjd1uoSR4p1RRozRjHXFkVEB3BUlLhkbKBoNHDQkIjYfAAEAEv/VBGoEAwA6AAAFIiYmJyYmNTQ2MzIWFjMyNjY1NCYmJy4CNTQ+AjMyHgIVFAYGIyImIyIGBhUUFhceAhUUDgICN1qNby5GW1xaLlZiPiIuGBdISXGkWWKo0W9OoIdSP18xPWkaEBUJQFVWk1pQlM8rCxYRGkpLUmMTEwQODQ8REAsSTHxaVHRHIRMqRTNEUiMWBAkIDQ8ODUeAY1eDWS0=';
    const PDF = { cream: [245, 238, 221], soft: [250, 246, 236], brand: [134, 179, 207], blue: [43, 100, 136], ink: [36, 56, 74], muted: [94, 106, 117], line: [222, 214, 196] };
    // Logo "RoomDesk" con la letra Gluten, como en el panel.
    function pdfLogo(doc, size, x, y, align = 'left', color = PDF.brand) {
        doc.addFileToVFS('Gluten.ttf', LOGO_FONT);
        doc.addFont('Gluten.ttf', 'Gluten', 'normal');
        doc.setFont('Gluten', 'normal'); doc.setFontSize(size); doc.setTextColor(...color);
        doc.text('RoomDesk', x, y, { align });
    }
    const PDF_STATUS = {
        [statusNames.confirmed]: [[224, 235, 222], [52, 92, 60]],
        [statusNames.pending]: [[247, 230, 200], [118, 76, 12]],
        [statusNames.cancelled]: [[244, 219, 214], [150, 55, 47]],
    };

    function makePdf(r) {
        const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const title = reportTitle(reportNames[r.type]);
        doc.setProperties({ title: `${title} — ${HOTEL_NAME}`, creator: 'RoomDesk' });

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

        const logo = (size, ty) => pdfLogo(doc, size, left, ty);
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
        logo(28, 23.5);
        font(11, PDF.ink, 'bold'); rightText(HOTEL_NAME, right, 18);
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

    // ============================================================
    // CUENTAS ABIERTAS Y VOUCHER DE CONSUMO
    // ============================================================
    const DEFAULT_RATE = 7.75; // quetzales por dólar, solo de referencia
    let voucherSeq = 1;
    const rate = () => { const n = parseFloat($('exchange-rate').value); return n > 0 ? n : DEFAULT_RATE; };
    const usd = q => `US$${(q / rate()).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    // Cuentas abiertas: quien hizo check-in y todavía no hizo check-out.
    const openAccounts = () => reservationsData
        .filter(inHouse)
        .sort((a, b) => roomNumber(a).localeCompare(roomNumber(b), 'es', { numeric: true }));
    const chargesOf = r => billingData.filter(b => b.resId === r.id).sort((a, b) => a.date.localeCompare(b.date));

    function renderAccounts() {
        const list = openAccounts();
        $('exchange-rate').toggleAttribute('aria-invalid', !(parseFloat($('exchange-rate').value) > 0));
        $('accounts-grid').innerHTML = list.length ? list.map(r => {
            const charges = chargesOf(r), bal = balanceOf(r);
            const leaving = r.checkout <= iso(0);
            return `<article class="account-card">
                <div class="account-top">${roomChip(r)}${leaving ? badge('departure', 'Sale hoy') : badge('inhouse', 'Alojado')}</div>
                <h4>${esc(guestOf(r).name)}</h4>
                <p class="account-meta">${fmtDate(r.checkin)} al ${fmtDate(r.checkout)} · ${charges.length} ${charges.length === 1 ? 'consumo' : 'consumos'}</p>
                <dl class="account-lines">
                    <div><dt>Hospedaje</dt><dd>${money(stayTotal(r))}</dd></div>
                    <div><dt>Consumos</dt><dd>${money(chargesSum(r))}</dd></div>
                    <div><dt>Pagado</dt><dd>− ${money(paidOf(r))}</dd></div>
                </dl>
                <p class="account-total ${bal > 0 ? 'due' : 'paid'}"><strong>${bal > 0 ? money(bal) : 'Pagada'}</strong><span>${bal > 0 ? `Saldo · ${usd(bal)}` : 'Sin saldo'}</span></p>
                <div class="account-actions">
                    <button type="button" class="btn-secondary" data-act="pay" data-res="${r.id}"${bal > 0 ? '' : ' disabled'}>Cobrar</button>
                    <button type="button" class="btn-primary" data-act="checkout" data-res="${r.id}">Check-out</button>
                </div>
                <div class="account-actions"><button type="button" class="btn-secondary btn-voucher" data-res="${r.id}"${charges.length ? '' : ' disabled'}>${charges.length ? 'Imprimir voucher' : 'Sin consumos'}</button><button type="button" class="btn-secondary" data-act="invoice" data-res="${r.id}">Factura</button></div>
            </article>`;
        }).join('') : '<p class="account-empty">No hay huéspedes alojados hoy.</p>';
    }
    $('exchange-rate').addEventListener('input', renderAccounts);
    $('accounts-grid').addEventListener('click', e => {
        const act = e.target.closest('[data-act]');
        if (act) { stayAction(act.dataset.act, reservationsData.find(r => r.id === act.dataset.res)); return; }
        const btn = e.target.closest('.btn-voucher');
        if (btn) printVoucher(reservationsData.find(r => r.id === btn.dataset.res));
    });

    function printVoucher(r) {
        if (!window.jspdf) { showToast('No se pudo cargar la librería de PDF. Revise su conexión y recargue la página.', 'error'); return; }
        const charges = chargesOf(r), total = sum(charges, b => b.amount), fx = rate();
        const number = `V-${String(voucherSeq++).padStart(4, '0')}`;
        const W = 80, L = 6, R = W - 6;
        // Ticket de 80 mm de ancho, como el de una impresora térmica; el alto depende de los consumos.
        const probe = new window.jspdf.jsPDF({ unit: 'mm', format: [W, 200] });
        probe.setFontSize(9);
        const lines = charges.map(b => probe.splitTextToSize(b.item, 44));
        const H = 118 + sum(lines, l => l.length * 4 + 5);
        const doc = new window.jspdf.jsPDF({ unit: 'mm', format: [W, H] });
        doc.setProperties({ title: `Voucher ${number} — Hab. ${roomNumber(r)}`, creator: 'RoomDesk' });
        const ink = PDF.ink, muted = PDF.muted;
        const t = (text, x, y, size, color = ink, style = 'normal', align = 'left') => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); doc.text(String(text), x, y, { align }); };
        const dash = y => { doc.setDrawColor(...muted); doc.setLineWidth(.2); doc.setLineDashPattern([1, 1], 0); doc.line(L, y, R, y); doc.setLineDashPattern([], 0); };
        const now = new Date();

        pdfLogo(doc, 20, W / 2, 15, 'center', PDF.blue);
        t(HOTEL_NAME, W / 2, 21, 9, ink, 'bold', 'center');
        t('VOUCHER DE CONSUMO', W / 2, 27, 8, muted, 'bold', 'center');
        dash(31);
        let y = 37;
        const pair = (label, value) => { t(label, L, y, 8, muted); t(value, R, y, 8.5, ink, 'bold', 'right'); y += 5; };
        pair('Voucher', number);
        pair('Fecha', `${fmtDate(toIso(now))} ${fmtTime(now)}`);
        pair('Habitación', roomNumber(r));
        pair('Estadía', `${fmtDate(r.checkin)} al ${fmtDate(r.checkout)}`);
        t('Huésped', L, y, 8, muted); y += 4.5;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...ink);
        doc.splitTextToSize(guestOf(r).name || '—', R - L).forEach(l => { doc.text(l, L, y); y += 4.6; });
        y += 1; dash(y); y += 6;
        t('Detalle', L, y, 8, muted, 'bold'); t('Monto', R, y, 8, muted, 'bold', 'right'); y += 5;
        charges.forEach((b, i) => {
            t(fmtDate(b.date).slice(0, 5), L, y, 7.5, muted);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...ink);
            lines[i].forEach((l, n) => doc.text(l, L + 10, y + n * 4));
            t(money(b.amount), R, y, 9, ink, 'bold', 'right');
            y += lines[i].length * 4 + 1;
            t(b.category, L + 10, y, 7, muted);
            y += 4;
        });
        dash(y); y += 7;
        t('TOTAL', L, y, 9, ink, 'bold'); t(money(total), R, y, 13, ink, 'bold', 'right'); y += 6.5;
        t('Equivale a', L, y, 8, muted); t(usd(total), R, y, 11, PDF.blue, 'bold', 'right'); y += 5;
        t(`Tipo de cambio de referencia: Q${fx.toFixed(2)} por US$1`, L, y, 6.8, muted); y += 12;
        doc.setDrawColor(...ink); doc.setLineWidth(.3); doc.line(L + 8, y, R - 8, y); y += 4;
        t('Firma del huésped', W / 2, y, 7.5, muted, 'normal', 'center'); y += 8;
        t('¡Gracias por su visita!', W / 2, y, 8.5, ink, 'bold', 'center'); y += 4.5;
        t('Demo de RoomDesk con datos de ejemplo', W / 2, y, 6.5, muted, 'normal', 'center');

        doc.autoPrint({ variant: 'non-conform' });
        const url = doc.output('bloburl');
        // Se abre en otra pestaña con el diálogo de impresión; si el navegador lo bloquea, se descarga.
        if (!window.open(url, '_blank')) {
            const a = document.createElement('a');
            a.href = url; a.download = `voucher_${number}_hab${roomNumber(r)}.pdf`;
            document.body.appendChild(a); a.click(); a.remove();
        }
        logEvent('Consumo', 'Voucher', `Voucher ${number} · Hab. ${roomNumber(r)} (${guestOf(r).name})`, `Total ${money(total)} · ${usd(total)} a Q${fx.toFixed(2)} por US$1`);
        showToast(`Voucher ${number} listo para imprimir`);
    }

    // ============================================================
    // FACTURA SIMULADA (PDF): sin validez fiscal, no es FEL
    // ============================================================
    // Datos fiscales ficticios de cada hotel de ejemplo.
    const FISCAL = {
        'hotel-ejemplo': { razon: 'Hotel Ejemplo, S.A. (ficticia)', nit: '1234567-0' },
        'posada-ejemplo': { razon: 'Posada Ejemplo, S.A. (ficticia)', nit: '2345678-0' },
        'casa-lago-ejemplo': { razon: 'Casa del Lago Ejemplo, S.A. (ficticia)', nit: '3456789-0' },
        'lodge-selva-ejemplo': { razon: 'Lodge Selva Ejemplo, S.A. (ficticia)', nit: '4567890-0' },
    };
    const fiscal = () => ({ ...(FISCAL[HOTEL_ID] || FISCAL['hotel-ejemplo']), dir: HOTEL?.place || 'Guatemala' });
    const validNit = v => /^(CF|\d{4,12}-?[\dK])$/i.test(String(v || '').replace(/\s/g, ''));
    const normNit = v => { const t = String(v || '').replace(/\s/g, '').toUpperCase(); return t === 'C/F' || t === 'C.F.' || !t ? 'CF' : t; };
    const canInvoice = r => r && r.status !== 'pending' && accountTotal(r) > 0;
    const invoiceTotal = r => accountTotal(r);
    const nextInvoiceNo = () => 1 + Math.max(0, ...reservationsData.flatMap(r => (r.invoices || []).map(x => x.no)));
    const invoiceId = no => `F-${String(no).padStart(6, '0')}`;
    function openInvoice(r) {
        if (!canInvoice(r)) return showToast('Esta cuenta todavía no tiene nada para facturar.', 'info');
        const g = guestOf(r), last = (r.invoices || []).slice(-1)[0];
        modalMode = 'invoice'; recordIdInput.value = r.id;
        fields.innerHTML = `<div class="pay-summary"><strong>${esc(g.name)}</strong><span>Hab. ${esc(roomNumber(r))} · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)} · Total ${money(invoiceTotal(r))}</span></div>` +
            input('input-inv-name', 'Nombre en la factura', 'text', last?.name || g.name, 'maxlength="80" autocomplete="off"') +
            row(input('input-inv-nit', 'NIT', 'text', last?.nit || g.nit || 'CF', 'maxlength="15" autocomplete="off" placeholder="CF"'), input('input-inv-addr', 'Dirección', 'text', last?.addr || g.invoiceAddr || 'Ciudad', 'maxlength="80"')) +
            `<label class="check-line"><input type="checkbox" id="input-inv-save" checked> Guardar el NIT en la ficha del huésped</label>` +
            '<p class="field-hint">Si no da NIT, se factura a Consumidor Final (CF). Es un documento de prueba: no es una factura electrónica (FEL) ni se envía a la SAT.</p>' +
            (last ? `<p class="field-hint">Ya se emitió la ${invoiceId(last.no)}${last.total === invoiceTotal(r) ? '; si no cambió nada se reimprime con el mismo número.' : `; la cuenta cambió (${money(last.total)} → ${money(invoiceTotal(r))}), así que sale una nueva.`}</p>` : '');
        showModal('Factura', false);
        btnSubmit.textContent = last && last.total === invoiceTotal(r) ? `Reimprimir ${invoiceId(last.no)}` : 'Emitir factura';
        $('input-inv-nit').focus();
    }
    function saveInvoice() {
        const r = reservationsData.find(x => x.id === recordIdInput.value);
        if (!r) return;
        const name = $('input-inv-name').value.trim(), nit = normNit($('input-inv-nit').value), addr = $('input-inv-addr').value.trim() || 'Ciudad';
        const errors = {};
        if (name.length < 2) errors['input-inv-name'] = 'Ingrese el nombre para la factura.';
        if (!validNit(nit)) errors['input-inv-nit'] = 'Use CF o un NIT válido, por ejemplo 1234567-8.';
        showErrors(errors);
        if (Object.keys(errors).length) return;
        if (!window.jspdf) { showToast('No se pudo cargar la librería de PDF. Revise su conexión y recargue la página.', 'error'); return; }
        const g = guestOf(r), total = invoiceTotal(r);
        if ($('input-inv-save').checked && g.id) { g.nit = nit === 'CF' ? '' : nit; g.invoiceAddr = addr === 'Ciudad' ? '' : addr; }
        r.invoices = r.invoices || [];
        const last = r.invoices.slice(-1)[0];
        let inv;
        if (last && last.total === total && last.nit === nit && last.name === name) inv = last;
        else { inv = { no: nextInvoiceNo(), at: new Date().toISOString(), name, nit, addr, total }; r.invoices.push(inv); }
        invoicePdf(r, inv);
        logEvent('Pagos', 'Factura', `${invoiceId(inv.no)} · ${name}`, `NIT ${nit} · ${money(total)} · Hab. ${roomNumber(r)}${inv === last ? ' · reimpresión' : ''}`);
        modalMode = null; btnSubmit.textContent = 'Guardar Cambios';
        render(); openDetail(r, 'Reservaciones');
        showToast(`Factura ${invoiceId(inv.no)} lista (documento de prueba).`);
    }
    function invoicePdf(r, inv) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const W = 210, L = 18, R = W - 18, ink = PDF.ink, muted = PDF.muted, f = fiscal(), fx = rate();
        doc.setProperties({ title: `Factura ${invoiceId(inv.no)} — ${inv.name}`, creator: 'RoomDesk' });
        const t = (text, x, y, size, color = ink, style = 'normal', align = 'left') => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); doc.text(String(text), x, y, { align }); };
        const hr = (y, color = PDF.line) => { doc.setDrawColor(...color); doc.setLineWidth(.3); doc.line(L, y, R, y); };
        // Marca de agua: que no se confunda con una factura de verdad.
        try { doc.setGState(new doc.GState({ opacity: 0.1 })); } catch (e) { }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(58); doc.setTextColor(...PDF.blue);
        doc.text('DOCUMENTO DE PRUEBA', W / 2, 190, { align: 'center', angle: 35 });
        try { doc.setGState(new doc.GState({ opacity: 1 })); } catch (e) { }

        pdfLogo(doc, 24, L, 24, 'left', PDF.brand);
        t(f.razon, L, 33, 10.5, ink, 'bold');
        t(`NIT ${f.nit} · ${f.dir}`, L, 38.5, 8.5, muted);
        t(`Establecimiento: ${HOTEL_NAME}`, L, 43.5, 8.5, muted);
        t('FACTURA', R, 24, 20, PDF.blue, 'bold', 'right');
        t('SIMULADA · SIN VALIDEZ FISCAL', R, 30, 7.5, PDF.blue, 'bold', 'right');
        t(`Serie DEMO · No. ${invoiceId(inv.no)}`, R, 37, 9.5, ink, 'bold', 'right');
        t(`Fecha de emisión: ${fmtDate(toIso(new Date(inv.at)))} ${fmtTime(new Date(inv.at))}`, R, 42.5, 8.5, muted, 'normal', 'right');
        hr(50);
        // Cliente y estadía
        let y = 58;
        t('CLIENTE', L, y, 7.5, muted, 'bold'); t('ESTADÍA', 120, y, 7.5, muted, 'bold'); y += 5.5;
        t(inv.name, L, y, 10.5, ink, 'bold'); t(`Habitación ${roomNumber(r)}`, 120, y, 10, ink, 'bold'); y += 5.5;
        t(`NIT: ${inv.nit === 'CF' ? 'CF (Consumidor Final)' : inv.nit}`, L, y, 9); t(`${fmtDate(r.checkin)} al ${fmtDate(r.checkout)} · ${nights(r)} ${nights(r) === 1 ? 'noche' : 'noches'}`, 120, y, 9); y += 5;
        t(`Dirección: ${inv.addr}`, L, y, 9); t(`Canal: ${r.channel}${r.webCode ? ` · ${r.webCode}` : ''}`, 120, y, 9); y += 10;
        // Detalle
        const cols = [L, L + 16, R - 34, R];
        doc.setFillColor(...PDF.soft); doc.rect(L, y - 5, R - L, 8, 'F');
        t('Cant.', cols[0] + 2, y, 8, muted, 'bold'); t('Descripción', cols[1], y, 8, muted, 'bold'); t('Precio', cols[2], y, 8, muted, 'bold', 'right'); t('Total', cols[3] - 2, y, 8, muted, 'bold', 'right');
        y += 9;
        const room = roomsData.find(x => x.id === r.roomId);
        const lines = r.status === 'cancelled'
            ? [[1, `Penalidad por cancelación · Habitación ${roomNumber(r)} · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)}`, r.penalty || 0]]
            : [[nights(r), `Hospedaje · ${room ? roomInfo(room).name : 'Habitación'} (${roomNumber(r)}) · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)}`, r.price]];
        chargesOf(r).forEach(b => lines.push([1, `${b.item} · ${b.category} · ${fmtDate(b.date)}`, b.amount]));
        lines.forEach(([q, d, p]) => {
            const wrap = doc.setFontSize(9) && doc.splitTextToSize(d, cols[2] - cols[1] - 22);
            t(q, cols[0] + 2, y, 9); doc.setFont('helvetica', 'normal'); doc.setTextColor(...ink); wrap.forEach((l, i) => doc.text(l, cols[1], y + i * 4.4));
            t(money(p), cols[2], y, 9, ink, 'normal', 'right'); t(money(q * p), cols[3] - 2, y, 9, ink, 'bold', 'right');
            y += wrap.length * 4.4 + 3;
            if (y > 230) { doc.addPage(); y = 24; }
        });
        hr(y); y += 7;
        const total = inv.total, iva = Math.round(total * 12 / 112 * 100) / 100;
        const sumRow = (label, value, bold = false, size = 9.5) => { t(label, R - 60, y, size, bold ? ink : muted, bold ? 'bold' : 'normal'); t(value, R - 2, y, size, ink, bold ? 'bold' : 'normal', 'right'); y += size > 10 ? 8 : 6; };
        sumRow('Subtotal', money(total - iva));
        sumRow('IVA (12%, incluido)', money(iva));
        sumRow('TOTAL', money(total), true, 13);
        t(`Equivale a ${usd(total)} (referencia: Q${fx.toFixed(2)} por US$1)`, R - 2, y - 2, 8, muted, 'normal', 'right'); y += 8;
        // Pagos
        const pays = [...(r.payments || [])].sort((a, b) => a.at.localeCompare(b.at));
        t('PAGOS RECIBIDOS', L, y, 7.5, muted, 'bold'); y += 5.5;
        if (!pays.length) { t('Sin pagos registrados.', L, y, 9, muted); y += 6; }
        pays.forEach(p => { t(`${fmtWhen(p.at)} · ${p.method}${p.note ? ` · ${p.note}` : ''}`, L, y, 9); t(signed(p.amount), R - 2, y, 9, ink, 'bold', 'right'); y += 5.5; });
        const bal = balanceOf(r);
        y += 1; hr(y); y += 6;
        t(bal > 0 ? 'Saldo pendiente' : 'Cuenta pagada', L, y, 10, ink, 'bold'); t(bal > 0 ? money(bal) : money(0), R - 2, y, 10, ink, 'bold', 'right');
        // Pie
        const fy = 272;
        hr(fy - 6, PDF.blue);
        t('Documento de prueba sin validez fiscal. No es una Factura Electrónica en Línea (FEL) ni está certificada por la SAT.', W / 2, fy, 8, PDF.blue, 'bold', 'center');
        t('Generado con la demo de RoomDesk · empresa, NIT y huésped son datos ficticios.', W / 2, fy + 5, 7.5, muted, 'normal', 'center');
        const url = doc.output('bloburl');
        const name = `factura_${invoiceId(inv.no)}_hab${roomNumber(r)}.pdf`;
        if (!window.open(url, '_blank')) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
    }

    // ============================================================
    // FILTROS DEL HISTORIAL
    // ============================================================
    function renderHistoryFilters() {
        const count = type => type === 'Todos' ? historyData.length : historyData.filter(h => h.type === type).length;
        $('history-filters').innerHTML = ['Todos', ...LOG_TYPES].map(type =>
            `<button type="button" class="chip${type === historyFilter ? ' active' : ''}" data-type="${type}" aria-pressed="${type === historyFilter}">${type}<span>${count(type)}</span></button>`).join('');
    }
    $('history-filters').addEventListener('click', e => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        historyFilter = chip.dataset.type;
        render();
    });

    // ============================================================
    // BUSCADOR GENERAL
    // ============================================================
    const fold = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const SEARCH = [
        ['Reservaciones', () => reservationsData, r => [guestOf(r).name, roomNumber(r), r.channel, statusNames[r.status], fmtDate(r.checkin), fmtDate(r.checkout)],
            r => guestOf(r).name, r => `Hab. ${roomNumber(r)} · ${fmtDate(r.checkin)} al ${fmtDate(r.checkout)} · ${statusNames[r.status]}`],
        ['Huéspedes', () => guestsData, g => [g.name, g.doc, g.email, phoneOf(g), g.phone, (COUNTRIES.find(c => c[0] === g.country) || [])[1]],
            g => g.name, g => `${g.email}${g.phone ? ' · ' + phoneOf(g) : ''}`],
        ['Habitaciones', () => roomsData, r => [`hab ${r.number}`, r.number, r.type, roomStatus(r), cleanLabel(r)],
            r => `Habitación ${r.number}`, r => `${r.type} · ${money(r.price)} por noche · ${roomStatus(r)} · ${cleanLabel(r)}`],
        ['Consumo', () => billingData, b => [b.item, b.category, roomNumber(b), consumerOf(b), fmtDate(b.date)],
            b => b.item, b => `Hab. ${roomNumber(b)} · ${consumerOf(b)} · ${money(b.amount)}`],
    ];
    // Cómo se nombra lo que hay en cada categoría, para el contador del panel.
    const SEARCH_UNIT = { Reservaciones: ['reservación', 'reservaciones'], Huéspedes: ['registrado', 'registrados'], Habitaciones: ['habitación', 'habitaciones'], Consumo: ['consumo', 'consumos'] };
    const searchInput = $('global-search'), searchBox = $('search-results'), searchScope = $('search-scope'), searchList = $('search-list');
    const searchWrap = searchInput.closest('.global-search');
    const scope = new Set(SEARCH.map(([section]) => section)); // categorías marcadas
    let hits = [], hitIndex = -1;

    // Panel: "¿Qué quiere buscar?" con una casilla por categoría y cuántos datos tiene.
    // Con texto escrito, cada casilla muestra cuántos coinciden sobre el total.
    function runSearch() {
        const words = fold(searchInput.value).split(/\s+/).filter(Boolean);
        hits = []; hitIndex = -1;
        searchInput.removeAttribute('aria-activedescendant');
        const results = SEARCH.map(([section, list, keys, title, sub]) => {
            const all = list();
            const found = words.length ? all.filter(x => { const hay = fold(keys(x).join(' ')); return words.every(w => hay.includes(w)); }) : [];
            return { section, total: all.length, found, title, sub };
        });

        const allOn = scope.size === SEARCH.length;
        searchScope.innerHTML = `<legend>¿Qué quiere buscar?</legend>
            <div class="scope-grid">${results.map(({ section, total, found }) => {
                const [one, many] = SEARCH_UNIT[section];
                const count = words.length
                    ? `<span class="scope-count${found.length ? '' : ' none'}">${found.length}<small> de ${total}</small></span>`
                    : `<span class="scope-count">${total}<small> ${total === 1 ? one : many}</small></span>`;
                return `<label class="scope-opt${scope.has(section) ? ' on' : ''}"><input type="checkbox" data-section="${section}"${scope.has(section) ? ' checked' : ''}><span class="scope-name">${section}</span>${count}</label>`;
            }).join('')}</div>
            <button type="button" class="scope-all" data-all="${allOn ? 'none' : 'all'}">${allOn ? 'Desmarcar todo' : 'Marcar todo'}</button>`;

        const groups = results.filter(r => scope.has(r.section) && r.found.length).map(r => {
            const shown = r.found.slice(0, 5).map(x => { hits.push({ section: r.section, id: x.id }); return [hits.length - 1, r.title(x), r.sub(x)]; });
            return [r.section, shown, r.found.length - shown.length];
        });
        if (!scope.size) searchList.innerHTML = '<p class="search-none">Marque al menos una opción para buscar.</p>';
        else if (!words.length) searchList.innerHTML = '<p class="search-none">Escriba un nombre, número de habitación, correo, teléfono, país o concepto.</p>';
        else if (!groups.length) searchList.innerHTML = `<p class="search-none">No encontré nada con “${esc(searchInput.value.trim())}” en lo que marcaste.</p>`;
        else searchList.innerHTML = groups.map(([section, shown, more]) => `<div class="search-group" role="group" aria-label="${section}"><p>${section}</p>${shown.map(([i, title, sub]) =>
            `<button type="button" class="search-hit" role="option" id="hit-${i}" data-i="${i}" aria-selected="false" tabindex="-1"><strong>${esc(title)}</strong><span>${esc(sub)}</span></button>`).join('')}${more ? `<p class="search-more">y ${more} más: escribí algo más preciso.</p>` : ''}</div>`).join('');

        searchInput.placeholder = allOn ? 'Buscar huésped, habitación, reserva o consumo'
            : scope.size === 1 ? `Buscar en ${[...scope][0].toLowerCase()}` : scope.size ? `Buscar en ${[...scope].map(x => x.toLowerCase()).join(', ')}` : 'Marque qué quiere buscar';
        searchBox.hidden = false;
        searchInput.setAttribute('aria-expanded', 'true');
    }
    function closeSearch() {
        searchBox.hidden = true;
        searchInput.setAttribute('aria-expanded', 'false');
        searchInput.removeAttribute('aria-activedescendant');
    }
    function markHit(i) {
        hitIndex = (i + hits.length) % hits.length;
        searchList.querySelectorAll('.search-hit').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.i === hitIndex)));
        $(`hit-${hitIndex}`)?.scrollIntoView({ block: 'nearest' });
        searchInput.setAttribute('aria-activedescendant', `hit-${hitIndex}`);
    }
    // Abre la sección del resultado, resalta la fila y muestra su ficha.
    function openHit(i) {
        const hit = hits[i];
        if (!hit) return;
        closeSearch();
        searchInput.value = '';
        searchInput.blur();
        [...navButtons].find(b => (b.dataset.section || b.querySelector('span').textContent.trim()) === hit.section)?.click();
        const row = tableBody.querySelector(`tr[data-record-id="${hit.id}"]`);
        if (row) {
            row.classList.remove('row-flash'); void row.offsetWidth; row.classList.add('row-flash');
            row.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        openDetail(findRecord(hit.id));
    }
    searchInput.addEventListener('input', runSearch);
    searchInput.addEventListener('focus', runSearch);
    searchInput.addEventListener('click', () => { if (searchBox.hidden) runSearch(); });
    searchInput.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); markHit(hitIndex + 1); }
        else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); markHit(hitIndex - 1); }
        else if (e.key === 'Enter') { e.preventDefault(); if (hits.length) openHit(hitIndex >= 0 ? hitIndex : 0); }
    });
    // Escape cierra el panel desde el campo o desde las casillas.
    searchWrap.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        if (searchBox.hidden) searchInput.blur();
        else { closeSearch(); searchInput.focus(); }
    });
    searchScope.addEventListener('change', e => {
        const box = e.target.closest('input[data-section]');
        if (!box) return;
        if (box.checked) scope.add(box.dataset.section); else scope.delete(box.dataset.section);
        const keyboard = box.matches(':focus-visible');
        runSearch();
        // Con mouse se vuelve al campo para seguir escribiendo; con teclado se queda en la casilla.
        if (keyboard) searchScope.querySelector(`input[data-section="${box.dataset.section}"]`)?.focus();
        else searchInput.focus({ preventScroll: true });
    });
    searchScope.addEventListener('click', e => {
        const all = e.target.closest('.scope-all');
        if (!all) return;
        SEARCH.forEach(([section]) => all.dataset.all === 'all' ? scope.add(section) : scope.delete(section));
        runSearch();
        searchInput.focus({ preventScroll: true });
    });
    searchList.addEventListener('mousedown', e => e.preventDefault()); // no perder el foco antes del clic
    searchList.addEventListener('click', e => { const b = e.target.closest('.search-hit'); if (b) openHit(+b.dataset.i); });
    // Se cierra solo cuando el foco sale del buscador entero (no al tocar una casilla).
    searchWrap.addEventListener('focusout', e => { if (!searchWrap.contains(e.relatedTarget)) setTimeout(() => { if (!searchWrap.contains(document.activeElement)) closeSearch(); }, 0); });
    document.addEventListener('pointerdown', e => { if (!searchBox.hidden && !searchWrap.contains(e.target)) closeSearch(); });
    // Atajo: "/" o Ctrl+K enfocan el buscador.
    document.addEventListener('keydown', e => {
        const typing = e.target.closest('input, select, textarea, [contenteditable]');
        if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
            if (crudModal.classList.contains('open') || closeConfirm) return;
            e.preventDefault();
            searchInput.focus();
            searchInput.select();
        }
    });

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
            ? savedReports.map(s => `<tr class="row-empty"><td><strong>${reportTitle(s.name)}</strong></td><td>${s.period}</td><td>${s.date}</td><td>${s.size}</td><td class="report-actions-cell"><button class="btn-icon-sm btn-download" data-id="${s.id}" aria-label="Descargar">⬇</button><button class="btn-icon-sm btn-delete" data-id="${s.id}" aria-label="Quitar de la lista">✕</button></td></tr>`).join('')
            : emptyRow(5, 'No hay reportes generados');
    }
    function generateReport() {
        const r = currentReport();
        if (!r) return;
        if (!window.jspdf) { showToast('No se pudo cargar la librería de PDF. Revise su conexión y recargue la página.', 'error'); return; }
        savePdfReport(r);
    }
    function savePdfReport(r) {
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
    // ============================================================
    // RECORRIDO GUIADO: la primera vez que se entra con cada rol
    // ============================================================
    const TOUR_KEY = 'roomdesk_recorrido_visto';
    const MENU = '#btn-hamburger'; // en teléfono, lo del menú lateral está detrás de este botón
    function tourSteps() {
        const welcome = { title: `Bienvenido a ${HOTEL_NAME}`, text: 'Te muestro lo principal de RoomDesk en un minuto. Podés saltarlo cuando quieras y verlo de nuevo con "Recorrido", abajo en el menú.' };
        const end = { target: ['.role-switch', MENU], title: 'Probá cada puesto', text: 'Con "Ver como" cambiás a Recepción o Limpieza y ves qué le toca a cada uno. Lo que hagas queda guardado en este navegador; "Reiniciar demo" vuelve a los datos de ejemplo.' };
        if (ROLE_ID === 'limpieza') return [
            { ...welcome, text: 'Como Limpieza ves solo el tablero de habitaciones. Te muestro cómo se usa.' },
            { section: 'Limpieza', target: ['#hk-kpis'], title: 'Cómo va el día', text: 'Cuántas habitaciones faltan limpiar, cuántas están en curso y cuántas ya están listas.' },
            { section: 'Limpieza', target: ['#hk-board'], title: 'Un paso a la vez', text: 'Cada habitación pasa por Sucia → Limpiando → Limpia. Arriba van las que reciben huésped hoy. La inspección final la hace Recepción.' },
            end,
        ];
        const list = [
            welcome,
            { section: 'Dashboard', target: ['#dashboard-cards-section'], title: 'El día en cuatro números', text: 'Ocupación, llegadas, salidas e ingresos del mes. Si una habitación que recibe huésped hoy sigue sucia, te avisa acá.' },
            { section: 'Dashboard', target: ['#gantt-section'], title: 'El calendario', text: 'Cada barra es una estadía: tocala para ver la cuenta, cobrar o hacer el check-in. Tocá un día libre para reservar ahí mismo. Las rayas rojas son bloqueos.' },
            { section: 'Dashboard', target: ['#msg-section'], title: 'Mensajes para hoy', text: 'Recordatorios, cobros y agradecimientos que faltan. "Escribir" abre WhatsApp o el correo con el texto listo.' },
        ];
        if (can('reports')) list.push({ section: 'Dashboard', target: ['#trends-section'], title: 'Tendencias', text: 'Ocupación, tarifa promedio e ingresos de los últimos 7, 30 o 90 días, comparados con el período anterior, y cuánto vendés directo sin comisión.' });
        list.push(
            { target: ['.nav-btn[data-section="Huéspedes"]', MENU], title: 'Huéspedes', text: 'La ficha de cada huésped: cuántas veces vino, cuánto gastó, sus preferencias y notas. Si reserva de nuevo, lo reconoce solo.' },
            { target: ['.nav-btn[data-section="Limpieza"]', MENU], title: 'Limpieza', text: 'El tablero del personal de limpieza. El check-out deja la habitación sucia sola.' },
            { target: ['.nav-btn[data-section="Reportes"]', MENU], title: can('reports') ? 'Reportes y cierre de caja' : 'Cierre de caja', text: can('reports') ? 'Reportes en PDF y el cierre de caja del día: contás el efectivo y el panel te dice si cuadra.' : 'Al final del turno contás el efectivo y el panel te dice si cuadra.' },
            end,
        );
        return list;
    }
    let tour = null;
    function tourEls() {
        if ($('tour-layer')) return;
        document.body.insertAdjacentHTML('beforeend', `<div class="tour-layer" id="tour-layer" hidden>
            <div class="tour-spot" id="tour-spot" aria-hidden="true"></div>
            <div class="tour-card" id="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
                <p class="tour-count" id="tour-count"></p>
                <h3 id="tour-title"></h3>
                <p id="tour-text"></p>
                <div class="tour-actions"><button type="button" class="link-btn" id="tour-skip">Saltar recorrido</button><span><button type="button" class="btn-secondary" id="tour-prev">Anterior</button><button type="button" class="btn-primary" id="tour-next">Siguiente</button></span></div>
            </div></div>`);
        $('tour-next').addEventListener('click', () => tourGo(tour.i + 1));
        $('tour-prev').addEventListener('click', () => tourGo(tour.i - 1));
        $('tour-skip').addEventListener('click', () => endTour());
        $('tour-layer').addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endTour(); }
            else if (e.key === 'ArrowRight') tourGo(tour.i + 1);
            else if (e.key === 'ArrowLeft') tourGo(tour.i - 1);
        });
        trapFocus($('tour-card'));
        addEventListener('resize', () => tour && tourPlace());
        addEventListener('scroll', () => tour && tourPlace(), true);
    }
    // Visible y dentro de la pantalla (en teléfono el menú lateral queda afuera, a la izquierda).
    const shown = el => { if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth; };
    function tourTarget(step) {
        for (const sel of step.target || []) { const el = document.querySelector(sel); if (shown(el)) return el; }
        return null;
    }
    function tourPlace() {
        if (!tour) return; // se cerró mientras esperaba el próximo cuadro
        const step = tour.steps[tour.i], el = tourTarget(step), spot = $('tour-spot'), card = $('tour-card');
        if (!el) { spot.hidden = true; card.classList.add('center'); card.style.left = card.style.top = ''; return; }
        const r = el.getBoundingClientRect(), pad = 6, vw = innerWidth, vh = innerHeight;
        const top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad);
        spot.hidden = false;
        Object.assign(spot.style, { top: `${top}px`, left: `${left}px`, width: `${Math.min(vw - 8, r.width + pad * 2)}px`, height: `${Math.min(vh - top - 4, r.height + pad * 2)}px` });
        card.classList.remove('center');
        const cw = card.offsetWidth, ch = card.offsetHeight;
        // Debajo si entra; si no, arriba; si tampoco (bloques altos), adentro abajo.
        let y = r.bottom + 14;
        if (y + ch > vh - 8) y = r.top - ch - 14 >= 8 ? r.top - ch - 14 : Math.max(8, Math.min(vh - ch - 8, r.top + 16));
        const x = Math.min(Math.max(8, r.left + r.width / 2 - cw / 2), vw - cw - 8);
        card.style.left = `${x}px`; card.style.top = `${y}px`;
    }
    function tourGo(i) {
        if (!tour) return;
        if (i >= tour.steps.length) return endTour(true);
        if (i < 0) return;
        tour.i = i;
        const step = tour.steps[i];
        if (step.section && currentSection !== step.section) [...navButtons].find(b => b.dataset.section === step.section && !b.hidden)?.click();
        $('tour-count').textContent = `${i + 1} de ${tour.steps.length}`;
        $('tour-title').textContent = step.title;
        const viaMenu = tourTarget(step) === document.querySelector(MENU);
        $('tour-text').textContent = viaMenu ? `En el menú ☰: ${step.text}` : step.text;
        $('tour-prev').hidden = i === 0;
        $('tour-next').textContent = i === tour.steps.length - 1 ? 'Listo' : i === 0 ? 'Empezar' : 'Siguiente';
        const el = tourTarget(step);
        if (el) { const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) el.scrollIntoView({ block: r.height > innerHeight * 0.6 ? 'start' : 'center' }); }
        requestAnimationFrame(() => { if (!tour) return; tourPlace(); $('tour-next').focus(); });
    }
    function startTour() {
        if (tour) return;
        closeModal();
        document.getElementById('sidebar')?.classList.remove('open');
        document.getElementById('drawer-backdrop')?.classList.remove('open');
        tourEls();
        tour = { steps: tourSteps(), i: 0, back: document.activeElement };
        $('tour-layer').hidden = false;
        document.body.classList.add('tour-on');
        tourGo(0);
    }
    function endTour(done) {
        if (!tour) return;
        try { const v = JSON.parse(localStorage.getItem(TOUR_KEY) || '{}'); v[ROLE_ID] = new Date().toISOString(); localStorage.setItem(TOUR_KEY, JSON.stringify(v)); } catch (e) { }
        $('tour-layer').hidden = true;
        document.body.classList.remove('tour-on');
        const back = tour.back; tour = null;
        if (back && document.contains(back) && back.getClientRects().length) back.focus();
        if (done) showToast('¡Listo! Ya podés probar todo. Nada de lo que hagas acá es real.', 'success');
    }
    const tourSeen = () => { try { return !!JSON.parse(localStorage.getItem(TOUR_KEY) || '{}')[ROLE_ID]; } catch (e) { return true; } };
    $('btn-tour')?.addEventListener('click', startTour);

    // ============================================================
    // GUARDADO DE LA DEMO: lo que se hace en el panel queda en este navegador
    // ============================================================
    // Un estado por hotel. "Reiniciar demo" lo borra y vuelve a los datos de ejemplo.
    const STATE_KEY = 'roomdesk_demo_estado', STATE_V = 1;
    const readStates = () => { try { const v = JSON.parse(localStorage.getItem(STATE_KEY)); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
    let savedAt = null;
    const snapshot = () => JSON.stringify({ guests: guestsData, reservations: reservationsData, billing: billingData, channels: channelsData,
        history: historyData.map(h => ({ ...h, at: new Date(h.at).toISOString() })), cash: cashClosures });
    let lastSaved = '';
    // Solo guarda si algo cambió: abrir la demo sin tocar nada no deja nada guardado.
    function saveState() {
        const data = snapshot();
        if (data === lastSaved) return;
        const all = readStates();
        const at = new Date();
        all[HOTEL_ID] = { v: STATE_V, savedAt: at.toISOString(), idCounter, ...JSON.parse(data) };
        try { localStorage.setItem(STATE_KEY, JSON.stringify(all)); lastSaved = data; savedAt = at; } catch (e) { }
        renderSaveInfo();
    }
    window.addEventListener('beforeunload', () => { if (stateReady) saveState(); });
    function loadState() {
        const st = readStates()[HOTEL_ID];
        if (!st || st.v !== STATE_V || !Array.isArray(st.reservations) || !Array.isArray(st.guests)) return false;
        guestsData = st.guests; reservationsData = st.reservations;
        billingData = Array.isArray(st.billing) ? st.billing : billingData;
        channelsData = Array.isArray(st.channels) ? st.channels : channelsData;
        historyData = (st.history || []).map(h => ({ ...h, at: new Date(h.at) }));
        cashClosures.splice(0, cashClosures.length, ...(st.cash || []));
        idCounter = Math.max(idCounter, st.idCounter || 0);
        savedAt = st.savedAt ? new Date(st.savedAt) : null;
        return true;
    }
    function renderSaveInfo() {
        const el = $('save-info');
        if (el) el.textContent = savedAt ? `Guardado ${fmtDate(toIso(savedAt))} ${fmtTime(savedAt)}` : 'Sin cambios guardados';
    }
    $('btn-reset-demo')?.addEventListener('click', async () => {
        if (!await confirmAction(`Se borran las reservas, pagos, cierres y demás cambios de ${HOTEL_NAME} en este navegador, también las reservas hechas en RoomBooking para este hotel. Vuelven los datos de ejemplo.`, { title: '¿Reiniciar la demo?', okText: 'Reiniciar demo' })) return;
        clearTimeout(saveTimer);
        stateReady = false; // que no se vuelva a guardar al recargar
        const drop = (key, fn) => { try { const v = JSON.parse(localStorage.getItem(key)); if (v) localStorage.setItem(key, JSON.stringify(fn(v))); } catch (e) { } };
        drop(STATE_KEY, v => { delete v[HOTEL_ID]; return v; });
        if (HOTELS) {
            drop(HOTELS.KEY_ROOMS, v => { delete v[HOTEL_ID]; return v; });
            drop(HOTELS.KEY_RATES, v => { delete v[HOTEL_ID]; return v; });
        }
        drop(WEB_KEY, v => Array.isArray(v) ? v.filter(b => !ofHotel(b)) : v);
        try { sessionStorage.setItem('roomdesk_demo_reset', '1'); } catch (e) { }
        location.reload();
    });
    const restored = loadState();
    // Si hay un estado guardado, se respetan sus reservas web y solo se suman las nuevas.
    if (restored) syncWeb();
    lastSaved = snapshot();
    stateReady = true;

    renderSavedReports();
    applyRole();
    renderSaveInfo();
    if (!tourSeen()) setTimeout(startTour, 700);
    // Sin conexión: la demo sigue funcionando (sw.js guarda sus archivos y los datos están en el navegador).
    const netPill = $('offline-pill');
    const netState = (announce) => {
        const off = navigator.onLine === false;
        if (netPill) netPill.hidden = !off;
        if (announce) showToast(off ? 'Sin conexión: la demo sigue funcionando y guarda todo en este navegador. WhatsApp y el correo necesitan internet.' : 'Volvió la conexión.', off ? 'warning' : 'success', off ? 6000 : 3000);
    };
    addEventListener('offline', () => netState(true));
    addEventListener('online', () => netState(true));
    netState(false);
    if (readSession('roomdesk_demo_reset')) { try { sessionStorage.removeItem('roomdesk_demo_reset'); } catch (e) { } setTimeout(() => showToast('Demo reiniciada: volvieron los datos de ejemplo.', 'info'), 400); }
    else if (restored) setTimeout(() => showToast(`Seguís donde lo dejaste${savedAt ? ` (${fmtDate(toIso(savedAt))} ${fmtTime(savedAt)})` : ''}.`, 'info'), 400);
    const webPending = reservationsData.filter(r => r.webCode && r.status === 'pending').length;
    if (webPending && can('front')) setTimeout(() => showToast(`Tenés ${webPending} ${webPending === 1 ? 'reserva web pendiente' : 'reservas web pendientes'} de confirmar.`, 'info', 5000), 900);
});

// ==========================================================================
// MODO SIN CONEXIÓN: registra el service worker (sw.js) y le avisa qué se cargó
// ==========================================================================
(function () {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    const warm = () => navigator.serviceWorker.ready.then(reg => {
        const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(e => e.name)].filter(u => /^https?:/.test(u));
        reg.active && reg.active.postMessage({ type: 'warm', urls });
    }).catch(() => {});
    addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').then(warm).catch(() => {});
        setTimeout(warm, 8000); // fotos de habitaciones que cargan después
    });
})();
