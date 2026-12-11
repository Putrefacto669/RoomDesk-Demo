// ==========================================================================
// LOGIN DE LA DEMO — yeti animado
// ==========================================================================
const DEMO_USER = 'admin';
const DEMO_PASS = '1234';

// Si el CDN de GSAP falla, el login sigue funcionando sin animación.
if (typeof gsap === 'undefined') {
  window.gsap = { to() { }, set() { }, killTweensOf() { } };
}


// ==========================================================================
// 1. REFERENCIAS A ELEMENTOS DEL DOM
// ==========================================================================
const email = document.querySelector('#email');
const password = document.querySelector('#password');
const loginForm = document.querySelector('#loginForm');
const themeToggleBtn = document.querySelector('#themeToggle');
// Elementos del avatar SVG
const mySVG = document.querySelector('.mySVG');
const armL = document.querySelector('.armL');
const armR = document.querySelector('.armR');
const eyeL = document.querySelector('.eyeL');
const eyeR = document.querySelector('.eyeR');
const nose = document.querySelector('.nose');
const mouth = document.querySelector('.mouth');
const mouthBG = document.querySelector('.mouthBG');
const mouthSmallBG = document.querySelector('.mouthSmallBG');
const mouthMediumBG = document.querySelector('.mouthMediumBG');
const mouthLargeBG = document.querySelector('.mouthLargeBG');
const mouthMaskPath = document.querySelector('#mouthMaskPath');
const mouthOutline = document.querySelector('.mouthOutline');
const tooth = document.querySelector('.tooth');
const tongue = document.querySelector('.tongue');
const chin = document.querySelector('.chin');
const face = document.querySelector('.face');
const eyebrow = document.querySelector('.eyebrow');
const outerEarL = document.querySelector('.earL .outerEar');
const outerEarR = document.querySelector('.earR .outerEar');
const earHairL = document.querySelector('.earL .earHair');
const earHairR = document.querySelector('.earR .earHair');
const hair = document.querySelector('.hair');

// ==========================================================================
// 2. CONSTANTES Y VARIABLES GLOBALES
// ==========================================================================
const eyeMaxHorizD = 20;
const eyeMaxVertD = 10;
const noseMaxHorizD = 23;
const noseMaxVertD = 10;

let caretPos, curEmailIndex, screenCenter, svgCoords, dFromC;
let mouthStatus = 'small';

// ==========================================================================
// 3. FUNCIONES DE ANIMACIÓN DEL AVATAR
// ==========================================================================

/**
 * Obtiene las coordenadas del caret y calcula las transformaciones faciales
 * @param {Event} e - Evento de input
 */
function getCoord(e) {
  const carPos = email.selectionEnd;
  const div = document.createElement('div');
  const span = document.createElement('span');
  const copyStyle = getComputedStyle(email);
  
  // Copiar estilos del input al div temporal
  Array.from(copyStyle).forEach(prop => {
    div.style[prop] = copyStyle[prop];
  });
  
  div.style.position = 'absolute';
  div.style.visibility = 'hidden';
  div.style.pointerEvents = 'none';
  document.body.appendChild(div);
  
  div.textContent = email.value.substring(0, carPos);
  span.textContent = email.value.substring(carPos) || '.';
  div.appendChild(span);
  
  // Obtener coordenadas
  const emailCoords = email.getBoundingClientRect();
  const caretCoords = span.getBoundingClientRect();
  const svgRect = mySVG.getBoundingClientRect();
  
  svgCoords = { x: svgRect.left, y: svgRect.top };
  screenCenter = svgCoords.x + (svgRect.width / 2);
  caretPos = caretCoords.x + emailCoords.x;
  dFromC = screenCenter - caretPos;
  
  // Calcular distancias para cada elemento facial
  const eyeLCoords = { x: svgCoords.x + 84, y: svgCoords.y + 76 };
  const eyeRCoords = { x: svgCoords.x + 113, y: svgCoords.y + 76 };
  const noseCoords = { x: svgCoords.x + 97, y: svgCoords.y + 81 };
  const mouthCoords = { x: svgCoords.x + 100, y: svgCoords.y + 100 };
  const targetX = emailCoords.x + caretCoords.x;
  const targetY = emailCoords.y + 25;
  
  // Ojos
  const eyeLAngle = getAngle(eyeLCoords.x, eyeLCoords.y, targetX, targetY);
  const eyeLX = Math.cos(eyeLAngle) * eyeMaxHorizD;
  const eyeLY = Math.sin(eyeLAngle) * eyeMaxVertD;
  
  const eyeRAngle = getAngle(eyeRCoords.x, eyeRCoords.y, targetX, targetY);
  const eyeRX = Math.cos(eyeRAngle) * eyeMaxHorizD;
  const eyeRY = Math.sin(eyeRAngle) * eyeMaxVertD;
  
  // Nariz
  const noseAngle = getAngle(noseCoords.x, noseCoords.y, targetX, targetY);
  const noseX = Math.cos(noseAngle) * noseMaxHorizD;
  const noseY = Math.sin(noseAngle) * noseMaxVertD;
  
  // Boca
  const mouthAngle = getAngle(mouthCoords.x, mouthCoords.y, targetX, targetY);
  const mouthX = Math.cos(mouthAngle) * noseMaxHorizD;
  const mouthY = Math.sin(mouthAngle) * noseMaxVertD;
  const mouthR = Math.cos(mouthAngle) * 6;
  
  // Barbilla
  const chinX = mouthX * 0.8;
  const chinY = mouthY * 0.5;
  let chinS = 1 - ((dFromC * 0.15) / 100);
  if (chinS > 1) { chinS = 1 - (chinS - 1); }
  
  // Cara
  const faceX = mouthX * 0.3;
  const faceY = mouthY * 0.4;
  const faceSkew = Math.cos(mouthAngle) * 5;
  const eyebrowSkew = Math.cos(mouthAngle) * 25;
  
  // Orejas y cabello
  const outerEarX = Math.cos(mouthAngle) * 4;
  const outerEarY = Math.cos(mouthAngle) * 5;
  const hairX = Math.cos(mouthAngle) * 6;
  const hairS = 1.2;
  
  // Animar con GSAP 3
  gsap.to(eyeL, { duration: 1, x: -eyeLX, y: -eyeLY, ease: 'expo.out' });
  gsap.to(eyeR, { duration: 1, x: -eyeRX, y: -eyeRY, ease: 'expo.out' });
  gsap.to(nose, { duration: 1, x: -noseX, y: -noseY, rotation: mouthR, transformOrigin: 'center center', ease: 'expo.out' });
  gsap.to(mouth, { duration: 1, x: -mouthX, y: -mouthY, rotation: mouthR, transformOrigin: 'center center', ease: 'expo.out' });
  gsap.to(chin, { duration: 1, x: -chinX, y: -chinY, scaleY: chinS, ease: 'expo.out' });
  gsap.to(face, { duration: 1, x: -faceX, y: -faceY, skewX: -faceSkew, transformOrigin: 'center top', ease: 'expo.out' });
  gsap.to(eyebrow, { duration: 1, x: -faceX, y: -faceY, skewX: -eyebrowSkew, transformOrigin: 'center top', ease: 'expo.out' });
  gsap.to(outerEarL, { duration: 1, x: outerEarX, y: -outerEarY, ease: 'expo.out' });
  gsap.to(outerEarR, { duration: 1, x: outerEarX, y: outerEarY, ease: 'expo.out' });
  gsap.to(earHairL, { duration: 1, x: -outerEarX, y: -outerEarY, ease: 'expo.out' });
  gsap.to(earHairR, { duration: 1, x: -outerEarX, y: outerEarY, ease: 'expo.out' });
  gsap.to(hair, { duration: 1, x: hairX, scaleY: hairS, transformOrigin: 'center bottom', ease: 'expo.out' });
  
  // Limpiar
  document.body.removeChild(div);
}

/**
 * Calcula el ángulo entre dos puntos
 */
function getAngle(x1, y1, x2, y2) {
  return Math.atan2(y1 - y2, x1 - x2);
}

/**
 * Cambia la expresión de la boca según el contenido del email
 */
function updateMouthExpression(value) {
  curEmailIndex = value.length;
  
  if (curEmailIndex > 0) {
    if (value.trim().toLowerCase() === DEMO_USER) {
      // Boca grande (sorpresa/feliz) — escalado del grupo (sin plugin MorphSVG)
      mouthStatus = 'large';
      gsap.to(mouth, { duration: 1, scaleX: 1.55, scaleY: 1.75, transformOrigin: 'center center', ease: 'expo.out' });
      gsap.to(tooth, { duration: 1, x: 3, y: -2, ease: 'expo.out' });
      gsap.to(tongue, { duration: 1, y: 2, ease: 'expo.out' });
      gsap.to([eyeL, eyeR], { duration: 1, scaleX: 0.65, scaleY: 0.65, transformOrigin: 'center center', ease: 'expo.out' });
    } else {
      // Boca media — escalado del grupo (sin plugin MorphSVG)
      mouthStatus = 'medium';
      gsap.to(mouth, { duration: 1, scaleX: 1.3, scaleY: 1.35, transformOrigin: 'center center', ease: 'expo.out' });
      gsap.to(tooth, { duration: 1, x: 0, y: 0, ease: 'expo.out' });
      gsap.to(tongue, { duration: 1, x: 0, y: 1, ease: 'expo.out' });
      gsap.to([eyeL, eyeR], { duration: 1, scaleX: 0.85, scaleY: 0.85, ease: 'expo.out' });
    }
  } else {
    // Boca pequeña (normal) — escalado del grupo (sin plugin MorphSVG)
    mouthStatus = 'small';
    gsap.to(mouth, { duration: 1, scaleX: 1, scaleY: 1, transformOrigin: 'center center', ease: 'expo.out' });
    gsap.to(tooth, { duration: 1, x: 0, y: 0, ease: 'expo.out' });
    gsap.to(tongue, { duration: 1, y: 0, ease: 'expo.out' });
    gsap.to([eyeL, eyeR], { duration: 1, scaleX: 1, scaleY: 1, ease: 'expo.out' });
  }
}

/**
 * Cubre los ojos con los brazos (al hacer focus en password)
 */
function coverEyes() {
  // Evitar que una transición anterior deje los brazos en una posición intermedia.
  gsap.killTweensOf([armL, armR]);
  gsap.to(armL, { duration: 0.45, x: -93, y: 2, rotation: 0, ease: 'quad.out', overwrite: 'auto' });
  gsap.to(armR, { duration: 0.45, x: -93, y: 2, rotation: 0, ease: 'quad.out', delay: 0.1, overwrite: 'auto' });
}

/**
 * Descubre los ojos (al hacer blur en password)
 */
function uncoverEyes() {
  // Cancelar cualquier animación de cobertura antes de descubrir los ojos.
  gsap.killTweensOf([armL, armR]);
  gsap.to(armL, { duration: 0.7, x: -93, y: 220, rotation: 105, ease: 'quad.out', overwrite: 'auto' });
  gsap.to(armR, { duration: 0.7, x: -93, y: 220, rotation: -105, ease: 'quad.out', delay: 0.05, overwrite: 'auto' });
}

/**
 * Resetea la cara a su posición original
 */
function resetFace() {
  gsap.to([eyeL, eyeR], { duration: 1, x: 0, y: 0, ease: 'expo.out' });
  gsap.to(nose, { duration: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, ease: 'expo.out' });
  gsap.to(mouth, { duration: 1, x: 0, y: 0, rotation: 0, ease: 'expo.out' });
  gsap.to(chin, { duration: 1, x: 0, y: 0, scaleY: 1, ease: 'expo.out' });
  gsap.to([face, eyebrow], { duration: 1, x: 0, y: 0, skewX: 0, ease: 'expo.out' });
  gsap.to([outerEarL, outerEarR, earHairL, earHairR, hair], { duration: 1, x: 0, y: 0, scaleY: 1, ease: 'expo.out' });
}

// ==========================================================================
// 4. EVENT LISTENERS DEL AVATAR
// ==========================================================================

function onEmailInput(e) {
  getCoord(e);
  updateMouthExpression(e.target.value);
}

function onEmailFocus(e) {
  e.target.parentElement.classList.add('focusWithText');
  getCoord();
}

function onEmailBlur(e) {
  if (e.target.value === '') {
    e.target.parentElement.classList.remove('focusWithText');
  }
  resetFace();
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
  // Descubrir los ojos solo cuando el foco abandona todo el control de contraseña.
  if (event.relatedTarget !== password) uncoverEyes();
}

email.addEventListener('focus', onEmailFocus);
email.addEventListener('blur', onEmailBlur);
email.addEventListener('input', onEmailInput);
password.addEventListener('focus', onPasswordFocus);
password.addEventListener('blur', onPasswordBlur);

// ==========================================================================
// 5.1 TOGGLE MOSTRAR/OCULTAR CONTRASEÑA
// ==========================================================================
const togglePasswordBtn = document.querySelector('#toggle-password');

// Mantener el foco en el campo: evita disparar blur/uncover y luego focus/cover
// al pulsar el botón con el ratón o una pantalla táctil.
togglePasswordBtn?.addEventListener('pointerdown', (event) => {
  event.preventDefault();
});

// Si se usa Tab, mantener la animación mientras el foco esté en el campo
// o en el botón de visibilidad.
togglePasswordBtn?.addEventListener('blur', onTogglePasswordBlur);

togglePasswordBtn?.addEventListener('click', () => {
  const isHidden = password.type === 'password';
  password.type = isHidden ? 'text' : 'password';

  // Sincronizar la expresión del Yeti con el estado de visibilidad:
  // al mostrar la contraseña descubre los ojos; al ocultarla vuelve a cubrirlos.
  if (isHidden) {
    uncoverEyes();
  } else {
    coverEyes();
  }

  const show = togglePasswordBtn.querySelector('.eye-show');
  const hide = togglePasswordBtn.querySelector('.eye-hide');
  if (show) show.style.display = isHidden ? 'none' : 'block';
  if (hide) hide.style.display = isHidden ? 'block' : 'none';

  togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña');
  togglePasswordBtn.setAttribute('aria-pressed', String(isHidden));
  // No llamar password.focus(): el foco se conserva desde mousedown.
});

// ==========================================================================
// 5. INICIALIZACIÓN DE BRAZOS
// ==========================================================================
gsap.set(armL, { x: -93, y: 220, rotation: 105, transformOrigin: 'top left' });
gsap.set(armR, { x: -93, y: 220, rotation: -105, transformOrigin: 'top right' });

// ==========================================================================
// 6. CONMUTADOR DE TEMAS (LIGHT/DARK MODE)
// ==========================================================================

// Cargar tema guardado
function readTheme() { try { return localStorage.getItem('roomdesk_theme'); } catch (err) { return null; } }
const savedTheme = readTheme();
if (savedTheme !== 'dark') {
  document.body.classList.add('light-mode');
}

themeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('light-mode');
  const newTheme = document.body.classList.contains('light-mode') ? 'light' : 'dark';
  try { localStorage.setItem('roomdesk_theme', newTheme); } catch (err) { }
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
        color: var(--error-color);
        text-align: center;
        margin-top: 12px;
        font-size: 0.85rem;
        font-weight: 500;
        animation: fadeIn 0.3s ease;
        background: rgba(176, 72, 62, 0.1);
        padding: 10px;
        border-radius: 8px;
    `;
    
    const submitBtn = document.querySelector('#login');
    submitBtn.parentElement.appendChild(errorMsg);
    
    // Animar error en el avatar
    gsap.to(mySVG, { 
        duration: 0.15, 
        x: 10, 
        repeat: 3, 
        yoyo: true, 
        ease: 'power2.inOut' 
    });
    
    // Limpiar después de 3 segundos
    clearTimeout(showLoginError.timer);
    showLoginError.timer = setTimeout(() => {
        email.classList.remove('error');
        password.classList.remove('error');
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
        color: var(--success);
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
    
    // Animación de éxito en el avatar
    gsap.to(mySVG, { 
        duration: 0.5, 
        scale: 1.1, 
        ease: 'back.out' 
    });
    gsap.to(mySVG, { 
        duration: 0.5, 
        scale: 1, 
        delay: 0.3, 
        ease: 'back.in' 
    });
    
    // Redirigir al dashboard
    setTimeout(() => {
        window.location.href = 'panel.html';
    }, 800);
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const user = email.value.trim().toLowerCase();
  const pass = password.value;

  if (!user || !pass) {
    showLoginError('Por favor completa todos los campos');
    return;
  }

  if (user !== DEMO_USER || pass !== DEMO_PASS) {
    showLoginError('Usuario o contraseña incorrectos');
    uncoverEyes();
    password.value = '';
    password.focus();
    return;
  }

  try { sessionStorage.setItem('roomdesk_demo_session', '1'); } catch (err) { }
  uncoverEyes();
  showLoginSuccess('admin');
});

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
