// Pantalla táctil (iPad, tablets): campos de 16 px y botones más grandes (ver .touch en login.css).
document.documentElement.classList.toggle('touch', matchMedia('(hover: none), (pointer: coarse)').matches || navigator.maxTouchPoints > 1);
// ==========================================================================
// LOGIN DE LA DEMO — el yeti de RoomDesk
// ==========================================================================
// Una cuenta por hotel de ejemplo (los mismos hoteles del motor de reservas).
// Son de demostración y están a la vista en el login: no protegen nada real.
const ACCOUNTS = [
  { user: 'admin', pass: '1234', hotel: 'hotel-ejemplo', name: 'Hotel Ejemplo' },
  { user: 'posada', pass: '2345', hotel: 'posada-ejemplo', name: 'Posada Ejemplo' },
  { user: 'lago', pass: '3456', hotel: 'casa-lago-ejemplo', name: 'Casa del Lago Ejemplo' },
  { user: 'selva', pass: '4567', hotel: 'lodge-selva-ejemplo', name: 'Lodge Selva Ejemplo' },
];

// ==========================================================================
// 1. REFERENCIAS A ELEMENTOS DEL DOM
// ==========================================================================
const email = document.querySelector('#email');
const password = document.querySelector('#password');
const loginForm = document.querySelector('#loginForm');
const themeToggleBtn = document.querySelector('#themeToggle');
const togglePasswordBtn = document.querySelector('#toggle-password');
const mySVG = document.querySelector('.mySVG');

// ==========================================================================
// 2. ESTADOS DEL YETI
// Cada estado es una clase CSS en el SVG (ver login.css):
// is-welcome, is-typing, is-cover, is-happy, is-error, is-sleep
// ==========================================================================
const MAX_LOOK_X = 6;   // px que se mueven los ojos a los lados
const MAX_LOOK_Y = 4;   // px que se mueven hacia arriba/abajo
const SLEEP_AFTER = 20000; // ms sin actividad para que el yeti se duerma

function setState(name, on) {
  mySVG.classList.toggle(name, on);
}

function look(x, y) {
  mySVG.style.setProperty('--lx', `${x}px`);
  mySVG.style.setProperty('--ly', `${y}px`);
}

/** Calcula hacia dónde está el cursor de texto del campo de usuario y mira ahí. */
function lookAtCaret() {
  const mirror = document.createElement('span');
  const style = getComputedStyle(email);
  mirror.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${style.font};letter-spacing:${style.letterSpacing}`;
  mirror.textContent = email.value.substring(0, email.selectionEnd ?? email.value.length);
  document.body.appendChild(mirror);
  const textWidth = mirror.getBoundingClientRect().width;
  mirror.remove();

  const field = email.getBoundingClientRect();
  const svg = mySVG.getBoundingClientRect();
  const caretX = field.left + parseFloat(style.paddingLeft || 0) + Math.min(textWidth, field.width) - email.scrollLeft;
  const caretY = field.top + field.height / 2;
  const cx = svg.left + svg.width / 2;
  const cy = svg.top + svg.height * 0.42;
  const angle = Math.atan2(caretY - cy, caretX - cx);
  const reach = Math.min(1, Math.hypot(caretX - cx, caretY - cy) / 160);
  look(Math.cos(angle) * MAX_LOOK_X * reach, Math.sin(angle) * MAX_LOOK_Y);
}

function coverEyes() { setState('is-cover', true); }
function uncoverEyes() { setState('is-cover', false); }

// Saludo al entrar
setState('is-welcome', true);
setTimeout(() => setState('is-welcome', false), 2600);

// Se duerme si nadie lo atiende; cualquier actividad lo despierta
let sleepTimer;
function wake() {
  setState('is-sleep', false);
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => {
    if (document.activeElement !== email && document.activeElement !== password) {
      look(0, 0);
      setState('is-sleep', true);
    }
  }, SLEEP_AFTER);
}
['pointermove', 'keydown', 'pointerdown', 'focusin'].forEach((ev) =>
  document.addEventListener(ev, wake, { passive: true }));
wake();

// ==========================================================================
// 3. EVENTOS DE LOS CAMPOS
// ==========================================================================
function onEmailInput() {
  lookAtCaret();
  // Si escribe el usuario correcto, el yeti sonríe con la boca abierta
  setState('is-welcome', ACCOUNTS.some(a => a.user === email.value.trim().toLowerCase()));
}

function onEmailFocus(e) {
  e.target.parentElement.classList.add('focusWithText');
  setState('is-typing', true);
  lookAtCaret();
}

function onEmailBlur(e) {
  if (e.target.value === '') {
    e.target.parentElement.classList.remove('focusWithText');
  }
  setState('is-typing', false);
  setState('is-welcome', false);
  look(0, 0);
}

function onPasswordFocus() {
  // Con la contraseña visible el yeti sigue mirando.
  if (password.type === 'password') coverEyes();
}

function onPasswordBlur(event) {
  // El botón del ojo forma parte del mismo control: mantener los ojos cubiertos
  // cuando el foco pasa del campo al botón mediante teclado.
  if (event.relatedTarget === togglePasswordBtn) return;
  uncoverEyes();
}

function onTogglePasswordBlur(event) {
  if (event.relatedTarget !== password) uncoverEyes();
}

email.addEventListener('focus', onEmailFocus);
email.addEventListener('blur', onEmailBlur);
email.addEventListener('input', onEmailInput);
email.addEventListener('click', lookAtCaret);
email.addEventListener('keyup', lookAtCaret);
password.addEventListener('focus', onPasswordFocus);
password.addEventListener('blur', onPasswordBlur);

// ==========================================================================
// 4. MOSTRAR/OCULTAR CONTRASEÑA
// ==========================================================================

// Mantener el foco en el campo al pulsar el botón con ratón o pantalla táctil.
togglePasswordBtn?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
});
togglePasswordBtn?.addEventListener('blur', onTogglePasswordBlur);

togglePasswordBtn?.addEventListener('click', () => {
  const isHidden = password.type === 'password';
  password.type = isHidden ? 'text' : 'password';

  // Al mostrar la contraseña el yeti baja las patas; al ocultarla vuelve a taparse.
  if (isHidden) uncoverEyes(); else coverEyes();

  const show = togglePasswordBtn.querySelector('.eye-show');
  const hide = togglePasswordBtn.querySelector('.eye-hide');
  if (show) show.style.display = isHidden ? 'none' : 'block';
  if (hide) hide.style.display = isHidden ? 'block' : 'none';

  togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña');
  togglePasswordBtn.setAttribute('aria-pressed', String(isHidden));
});

// ==========================================================================
// 6. CONMUTADOR DE TEMAS (LIGHT/DARK MODE)
// ==========================================================================

// Cargar tema guardado
function readTheme() { try { return localStorage.getItem('theme'); } catch (err) { return null; } }
const savedTheme = readTheme();
if (savedTheme !== 'dark') {
  document.body.classList.add('light-mode');
}

themeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('light-mode');
  const newTheme = document.body.classList.contains('light-mode') ? 'light' : 'dark';
  try { localStorage.setItem('theme', newTheme); } catch (err) { }
});

// ==========================================================================
// 7. ACCESO DE LA DEMO
// Usuario y clave fijos, visibles en este archivo: sirve para mostrar el
// login, NO para proteger información real.
// ==========================================================================

/**
 * Muestra mensaje de error en el formulario
 */
function showLoginError(message) {
    // Remover errores anteriores
    const existingError = document.querySelector('.form-error-message');
    if (existingError) existingError.remove();
    
    // Marcar campos como error
    email.classList.add('error');
    password.classList.add('error');
    
    // Crear mensaje
    const errorMsg = document.createElement('div');
    errorMsg.className = 'form-error-message';
    errorMsg.textContent = message;
    errorMsg.style.cssText = `
        color: var(--error-color, #ef4444);
        text-align: center;
        margin-top: 12px;
        font-size: 0.85rem;
        font-weight: 500;
        animation: fadeIn 0.3s ease;
        background: rgba(239, 68, 68, 0.1);
        padding: 10px;
        border-radius: 8px;
    `;
    
    const submitBtn = document.querySelector('#login');
    submitBtn.parentElement.appendChild(errorMsg);
    
    // el yeti se preocupa (reiniciar la clase para repetir la animación)
    setState('is-error', false);
    void mySVG.getBoundingClientRect();
    setState('is-error', true);
    
    // Limpiar después de 3 segundos
    clearTimeout(showLoginError.timer);
    showLoginError.timer = setTimeout(() => {
        email.classList.remove('error');
        password.classList.remove('error');
        setState('is-error', false);
        if (errorMsg.parentElement) {
            errorMsg.remove();
        }
    }, 3000);
}

/**
 * Muestra animación de éxito y redirige
 */
function showLoginSuccess(userName) {
    // Limpiar errores
    email.classList.remove('error');
    password.classList.remove('error');
    const existingError = document.querySelector('.form-error-message');
    if (existingError) existingError.remove();
    
    // Mostrar mensaje de éxito
    const successMsg = document.createElement('div');
    successMsg.className = 'form-success-message';
    successMsg.textContent = `¡Bienvenido ${userName}!`;
    successMsg.style.cssText = `
        color: var(--accent);
        text-align: center;
        margin-top: 12px;
        font-size: 0.9rem;
        font-weight: 600;
        animation: fadeIn 0.3s ease;
    `;
    
    const submitBtn = document.querySelector('#login');
    submitBtn.parentElement.appendChild(successMsg);
    
    // Deshabilitar botón
    submitBtn.disabled = true;
    submitBtn.textContent = 'Iniciando sesión...';
    
    // el yeti celebra el check-in
    setState('is-error', false);
    setState('is-happy', true);
    
    // Redirigir al dashboard
    setTimeout(() => {
        window.location.href = 'panel.html';
    }, 1400);
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const user = email.value.trim().toLowerCase();
  const pass = password.value;

  if (!user || !pass) {
    showLoginError('Por favor completá todos los campos');
    return;
  }

  const account = ACCOUNTS.find(a => a.user === user && a.pass === pass);
  if (!account) {
    showLoginError('Usuario o contraseña incorrectos');
    uncoverEyes();
    password.value = '';
    password.focus();
    return;
  }

  try {
    sessionStorage.setItem('roomdesk_demo_session', '1');
    sessionStorage.setItem('roomdesk_demo_hotel', account.hotel);
    sessionStorage.setItem('roomdesk_demo_user', account.user);
    sessionStorage.setItem('roomdesk_demo_role', document.querySelector('input[name="demo-role"]:checked')?.value || 'admin');
  } catch (err) { }
  uncoverEyes();
  showLoginSuccess(`${account.user} · ${account.name}`);
});

// Botón "Completar por mí": llena los datos de la demo
document.querySelectorAll('.demo-fill[data-user]').forEach(btn => btn.addEventListener('click', () => {
  email.value = btn.dataset.user;
  email.parentElement.classList.add('focusWithText');
  password.value = btn.dataset.pass;
  onEmailInput();
  document.querySelector('#login').focus();
}));

// ==========================================================================
// 8. MANEJO DE TECLAS (ACCESIBILIDAD)
// ==========================================================================

// Permitir submit con Enter desde cualquier campo
password.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    loginForm.requestSubmit();
  }
});

// ==========================================================================
// VIDEO DE FONDO — se pausa si el usuario prefiere menos movimiento
// ==========================================================================
(function () {
  const videos = document.querySelectorAll('.bg-video, .panel-video');
  if (!videos.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const apply = () => videos.forEach(v => {
    if (reduce.matches || !v.src) v.pause();
    else v.play().catch(() => {});
  });
  // Una sola descarga para los dos videos. Con "ahorro de datos" se queda la foto fija.
  const src = document.querySelector('[data-src]')?.dataset.src;
  const saveData = navigator.connection && navigator.connection.saveData;
  if (src && !saveData) {
    fetch(src).then(r => (r.ok ? r.blob() : Promise.reject())).then(blob => {
      const url = URL.createObjectURL(blob);
      videos.forEach(v => { v.src = url; });
      apply();
    }).catch(() => { /* sin video: queda el póster */ });
  }
  reduce.addEventListener?.('change', apply);
})();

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
    setTimeout(warm, 8000); // fotos y video que cargan después
  });
})();
