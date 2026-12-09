import {
  validateEditUserForm,
  validateLoginForm,
  validateRecoveryEmail,
  validateRecoveryReset,
  validateRegisterForm
} from './validator.js';
import {
  deleteUserRequest,
  getMeRequest,
  getRecoveryQuestionRequest,
  getUsersRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  resetPasswordRequest,
  updateUserRequest
} from './api.js';
import { createModalController } from './modal.js';

// Estado global del cliente (la autenticación sigue protegida en la cookie HttpOnly)
let currentUser = null;
let cachedUsers = [];
let recoveryEmailContext = '';

// Vistas principales
const authViewEl = document.querySelector('#auth-view');
const dashboardViewEl = document.querySelector('#dashboard-view');

// Pestañas de Auth
const authTabBtns = document.querySelectorAll('[data-auth-tab]');
const authPanels = {
  login: document.querySelector('#auth-panel-login'),
  register: document.querySelector('#auth-panel-register'),
  recovery: document.querySelector('#auth-panel-recovery')
};

const loginTitleEl = document.querySelector('#login-title');
const loginSubtitleEl = document.querySelector('#login-subtitle');

// Pestañas de Dashboard
const dashTabBtns = document.querySelectorAll('[data-dash-tab]');
const dashPanels = {
  home: document.querySelector('#dash-panel-home'),
  users: document.querySelector('#dash-panel-users'),
  edit: document.querySelector('#dash-panel-edit')
};

// Formularios
const loginFormEl = document.querySelector('#login-form');
const registroFormEl = document.querySelector('#registroFormulario');
const recoveryEmailFormEl = document.querySelector('#recovery-email-form');
const recoveryResetFormEl = document.querySelector('#recovery-reset-form');
const editUserFormEl = document.querySelector('#edit-user-form');

// Botones y enlaces
const submitBtnEl = document.querySelector('#submit-btn');
const registrarBtnEl = document.querySelector('#registrarUsuarioBtn');
const recoveryCheckBtnEl = document.querySelector('#recovery-check-btn');
const recoveryResetBtnEl = document.querySelector('#recovery-reset-btn');
const saveEditBtnEl = document.querySelector('#save-edit-btn');
const logoutBtnEl = document.querySelector('#logout-btn');

const registrarNuevoUsuarioLink = document.querySelector('#registrarNuevoUsuario');
const linkRegresar = document.querySelector('#linkRegresar');
const linkForgotPassword = document.querySelector('#link-forgot-password');
const recoveryChangeEmailBtn = document.querySelector('#recovery-change-email-btn');
const stepBadge1El = document.querySelector('#step-badge-1');
const stepBadge2El = document.querySelector('#step-badge-2');
const recoveryQuestionTextEl = document.querySelector('#recovery-question-text');

// Elementos del Dashboard
const topbarUserNameEl = document.querySelector('#topbar-user-name');
const topbarUserRoleEl = document.querySelector('#topbar-user-role');
const homeAvatarEl = document.querySelector('#home-avatar');
const sessionUserNameEl = document.querySelector('#session-user-name');
const sessionUserEmailEl = document.querySelector('#session-user-email');
const sessionUserIdEl = document.querySelector('#session-user-id');
const sessionUserRoleEl = document.querySelector('#session-user-role');
const sessionUserQuestionEl = document.querySelector('#session-user-question');
const homeGoUsersBtn = document.querySelector('#home-go-users-btn');
const homeEditSelfBtn = document.querySelector('#home-edit-self-btn');

const tableHeadRow = document.querySelector('.users-table thead tr');
const tableBody = document.querySelector('#users-table-body');
const usersCount = document.querySelector('#users-count');
const usersSearchInput = document.querySelector('#users-search-input');
const usersRefreshBtn = document.querySelector('#users-refresh-btn');
const editTargetBadgeEl = document.querySelector('#edit-target-badge');
const cancelEditBtnEl = document.querySelector('#cancel-edit-btn');

const modal = createModalController({
  backdropEl: document.querySelector('#feedback-modal'),
  cardEl: document.querySelector('#modal-card'),
  titleEl: document.querySelector('#modal-title'),
  messageEl: document.querySelector('#modal-message'),
  closeBtnEl: document.querySelector('#modal-close-btn'),
  cancelBtnEl: document.querySelector('#modal-cancel-btn')
});

// ================= ENRUTADOR DE URL (HISTORY API) =================
function updateUrl(path, { replace = false } = {}) {
  const current = window.location.pathname + window.location.search;
  if (current === path) return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
}

function getAuthPath(tabName) {
  if (tabName === 'register') return '/register';
  if (tabName === 'recovery') return '/recovery';
  return '/login';
}

function getDashPath(tabName, targetEditId = null) {
  const uid = currentUser ? encodeURIComponent(currentUser.id) : '';
  if (!uid) return '/login';
  if (tabName === 'users') return `/app/${uid}/users`;
  if (tabName === 'edit') {
    if (targetEditId && String(targetEditId) !== String(currentUser.id)) {
      return `/app/${uid}/edit/${encodeURIComponent(targetEditId)}`;
    }
    return `/app/${uid}/edit`;
  }
  return `/app/${uid}`;
}

function parseAuthTabFromUrl() {
  const path = window.location.pathname;
  if (path.startsWith('/register')) return 'register';
  if (path.startsWith('/recovery')) return 'recovery';
  return 'login';
}

function parseDashTabFromUrl() {
  const path = window.location.pathname;
  if (path.includes('/users')) return 'users';
  if (path.includes('/edit')) return 'edit';
  return 'home';
}

// ================= UTILIDADES DE UI =================
function clearFormErrors(form) {
  form.querySelectorAll('.field-error').forEach((span) => {
    span.textContent = '';
  });
  form.querySelectorAll('.input-error').forEach((el) => {
    el.classList.remove('input-error');
  });
}

function renderFormErrors(form, errors = {}) {
  clearFormErrors(form);
  Object.entries(errors).forEach(([fieldName, message]) => {
    const span = form.querySelector(`.field-error[data-error-for="${fieldName}"]`);
    if (span) span.textContent = message;
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (input) input.classList.add('input-error');
  });
}

function setButtonLoading(button, isLoading, loadingText, defaultText) {
  button.disabled = isLoading;
  button.textContent = isLoading ? loadingText : defaultText;
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// ================= CONTROL DE PESTAÑAS =================
function setRecoveryStep(step) {
  const isStep1 = step === 1;
  recoveryEmailFormEl.classList.toggle('formularioOculto', !isStep1);
  recoveryResetFormEl.classList.toggle('formularioOculto', isStep1);
  stepBadge1El.classList.toggle('is-active', isStep1);
  stepBadge2El.classList.toggle('is-active', !isStep1);
  clearFormErrors(recoveryEmailFormEl);
  clearFormErrors(recoveryResetFormEl);
}

function switchAuthTab(tabName, { syncUrl = true, replace = false, customUrl = null } = {}) {
  authViewEl.classList.remove('formularioOculto');
  dashboardViewEl.classList.add('formularioOculto');

  authTabBtns.forEach((btn) => {
    const active = btn.dataset.authTab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  Object.entries(authPanels).forEach(([key, panel]) => {
    panel.classList.toggle('formularioOculto', key !== tabName);
  });

  [loginFormEl, registroFormEl, recoveryEmailFormEl, recoveryResetFormEl].forEach(clearFormErrors);

  if (tabName === 'login') {
    loginTitleEl.textContent = 'Iniciar sesión';
    loginSubtitleEl.textContent = 'Ingresa tus credenciales para acceder al panel.';
  } else if (tabName === 'register') {
    loginTitleEl.textContent = 'Crear cuenta';
    loginSubtitleEl.textContent = 'Completa tus datos y configura tu pregunta secreta.';
  } else if (tabName === 'recovery') {
    loginTitleEl.textContent = 'Recuperar contraseña';
    loginSubtitleEl.textContent = 'Restablece tu acceso mediante tu pregunta secreta.';
    if (!recoveryEmailContext) {
      setRecoveryStep(1);
    }
  }

  if (syncUrl) {
    updateUrl(customUrl || getAuthPath(tabName), { replace });
  }
}

function switchDashTab(tabName, { syncUrl = true, replace = false, targetEditId = null } = {}) {
  dashTabBtns.forEach((btn) => {
    const active = btn.dataset.dashTab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  Object.entries(dashPanels).forEach(([key, panel]) => {
    panel.classList.toggle('formularioOculto', key !== tabName);
  });

  if (tabName === 'users') {
    loadUsers(usersSearchInput.value);
  } else if (tabName === 'edit' && currentUser && !document.querySelector('#edit-user-id').value) {
    populateEditForm(currentUser);
  }

  if (syncUrl) {
    updateUrl(getDashPath(tabName, targetEditId), { replace });
  }
}

function populateProfileView(user) {
  currentUser = user;
  topbarUserNameEl.textContent = user.name;
  topbarUserRoleEl.textContent = user.role;
  homeAvatarEl.textContent = getInitials(user.name);
  sessionUserNameEl.textContent = user.name;
  sessionUserEmailEl.textContent = user.email;
  sessionUserIdEl.textContent = String(user.id);
  sessionUserRoleEl.textContent = user.role;
  sessionUserQuestionEl.textContent = user.secretQuestion || 'No configurada';
}

function showDashboard(user, initialTab = 'home', { replace = false } = {}) {
  populateProfileView(user);
  authViewEl.classList.add('formularioOculto');
  dashboardViewEl.classList.remove('formularioOculto');
  switchDashTab(initialTab, { syncUrl: true, replace });
}

function clearSessionAndRedirect({ targetTab = 'login', replace = false } = {}) {
  currentUser = null;
  cachedUsers = [];
  recoveryEmailContext = '';
  document.querySelector('#edit-user-id').value = '';
  loginFormEl.reset();
  switchAuthTab(targetTab, { syncUrl: true, replace });
}

// Botones Atrás / Adelante del navegador
window.addEventListener('popstate', () => {
  if (currentUser) {
    const tab = parseDashTabFromUrl();
    if (tab === 'edit' && !document.querySelector('#edit-user-id').value) {
      populateEditForm(currentUser);
    }
    switchDashTab(tab, { syncUrl: false });
  } else {
    switchAuthTab(parseAuthTabFromUrl(), { syncUrl: false });
  }
});

// Eventos de pestañas
authTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.authTab === 'recovery') {
      recoveryEmailContext = '';
      recoveryEmailFormEl.reset();
      recoveryResetFormEl.reset();
      setRecoveryStep(1);
    }
    switchAuthTab(btn.dataset.authTab);
  });
});

dashTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetTab = btn.dataset.dashTab;
    if (targetTab === 'edit' && currentUser) {
      populateEditForm(currentUser);
    }
    switchDashTab(targetTab);
  });
});

// Mostrar / ocultar contraseñas
document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    const compact = btn.textContent.trim().length <= 4;
    btn.textContent = isHidden ? (compact ? 'Ocul' : 'Ocultar') : (compact ? 'Ver' : 'Mostrar');
  });
});

// Enlaces rápidos dentro de Auth
registrarNuevoUsuarioLink.addEventListener('click', (e) => {
  e.preventDefault();
  registroFormEl.reset();
  switchAuthTab('register');
});

linkRegresar.addEventListener('click', (e) => {
  e.preventDefault();
  switchAuthTab('login');
});

linkForgotPassword.addEventListener('click', (e) => {
  e.preventDefault();
  recoveryEmailContext = '';
  recoveryEmailFormEl.reset();
  recoveryResetFormEl.reset();
  setRecoveryStep(1);
  switchAuthTab('recovery');
});

recoveryChangeEmailBtn.addEventListener('click', () => {
  recoveryEmailContext = '';
  setRecoveryStep(1);
});

document.querySelectorAll('[data-back-login]').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    recoveryEmailContext = '';
    setRecoveryStep(1);
    switchAuthTab('login');
  });
});

// Botones rápidos en pestaña Mi Cuenta
homeGoUsersBtn.addEventListener('click', () => switchDashTab('users'));
homeEditSelfBtn.addEventListener('click', () => {
  if (!currentUser) return;
  populateEditForm(currentUser);
  switchDashTab('edit');
});

// =================  LOGIN =================
loginFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  const { isValid, errors, sanitizedData } = validateLoginForm({
    email: document.querySelector('#email').value,
    password: document.querySelector('#password').value
  });

  if (!isValid) {
    renderFormErrors(loginFormEl, errors);
    return;
  }

  clearFormErrors(loginFormEl);
  setButtonLoading(submitBtnEl, true, 'Validando...', 'Iniciar sesión');

  try {
    const response = await loginRequest(sanitizedData);
    loginFormEl.reset();
    showDashboard(response.user, 'home');
  } catch (error) {
    modal.open({
      title: 'Error de autenticación',
      message: error.message || 'No fue posible conectar con el servidor.',
      variant: 'error'
    });
  } finally {
    setButtonLoading(submitBtnEl, false, 'Validando...', 'Iniciar sesión');
  }
});

// ================= REGISTRO =================
registroFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  const { isValid, errors, sanitizedData } = validateRegisterForm({
    nombre: document.querySelector('#registrarNombre').value,
    paterno: document.querySelector('#registrarApeidoPaterno').value,
    materno: document.querySelector('#registrarApeidoMaterno').value,
    email: document.querySelector('#registrarCorreo').value,
    password: document.querySelector('#registrarContrasena').value,
    confirmPassword: document.querySelector('#confirmarContrasena').value,
    secretQuestion: document.querySelector('#registrarPregunta').value,
    secretAnswer: document.querySelector('#registrarRespuesta').value
  });

  if (!isValid) {
    renderFormErrors(registroFormEl, errors);
    return;
  }

  clearFormErrors(registroFormEl);
  setButtonLoading(registrarBtnEl, true, 'Registrando...', 'Crear cuenta');

  try {
    const response = await registerRequest(sanitizedData);
    const createdId = response.user?.id;
    registroFormEl.reset();
    modal.open({
      title: 'Registro exitoso (201)',
      message: response.message || 'Tu cuenta ha sido creada con éxito.',
      variant: 'success'
    });
    switchAuthTab('login', {
      customUrl: createdId ? `/login?registrado=${encodeURIComponent(createdId)}` : '/login'
    });
  } catch (error) {
    modal.open({
      title: `Error en el registro${error.status ? ` (${error.status})` : ''}`,
      message: error.message || 'No se pudo completar el registro.',
      variant: 'error'
    });
  } finally {
    setButtonLoading(registrarBtnEl, false, 'Registrando...', 'Crear cuenta');
  }
});

// ================= RECUPERACIÓN =================
recoveryEmailFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  const { isValid, errors, email } = validateRecoveryEmail(
    document.querySelector('#recovery-email').value
  );

  if (!isValid) {
    renderFormErrors(recoveryEmailFormEl, errors);
    return;
  }

  clearFormErrors(recoveryEmailFormEl);
  setButtonLoading(recoveryCheckBtnEl, true, 'Consultando...', 'Consultar pregunta secreta');

  try {
    const response = await getRecoveryQuestionRequest(email);
    recoveryEmailContext = email;
    recoveryQuestionTextEl.textContent = response.secretQuestion;
    recoveryResetFormEl.reset();
    setRecoveryStep(2);
  } catch (error) {
    modal.open({
      title: 'No se pudo continuar',
      message: error.message,
      variant: 'error'
    });
  } finally {
    setButtonLoading(recoveryCheckBtnEl, false, 'Consultando...', 'Consultar pregunta secreta');
  }
});

recoveryResetFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  const { isValid, errors, sanitizedData } = validateRecoveryReset({
    secretAnswer: document.querySelector('#recovery-answer').value,
    newPassword: document.querySelector('#recovery-new-password').value,
    confirmPassword: document.querySelector('#recovery-confirm-password').value
  });

  if (!isValid) {
    renderFormErrors(recoveryResetFormEl, errors);
    return;
  }

  clearFormErrors(recoveryResetFormEl);
  setButtonLoading(recoveryResetBtnEl, true, 'Actualizando...', 'Restablecer contraseña');

  try {
    const response = await resetPasswordRequest({
      email: recoveryEmailContext,
      ...sanitizedData
    });
    recoveryResetFormEl.reset();
    recoveryEmailContext = '';
    setRecoveryStep(1);
    modal.open({
      title: 'Contraseña actualizada',
      message: response.message,
      variant: 'success'
    });
    switchAuthTab('login');
  } catch (error) {
    modal.open({
      title: 'Error de recuperación',
      message: error.message,
      variant: 'error'
    });
  } finally {
    setButtonLoading(recoveryResetBtnEl, false, 'Actualizando...', 'Restablecer contraseña');
  }
});

// =================  CERRAR SESIÓN =================
logoutBtnEl.addEventListener('click', async () => {
  setButtonLoading(logoutBtnEl, true, 'Cerrando...', 'Cerrar sesión');
  try {
    await logoutRequest();
  } catch {
    // Limpiar sesión local aunque falle la red
  } finally {
    setButtonLoading(logoutBtnEl, false, 'Cerrando...', 'Cerrar sesión');
    clearSessionAndRedirect({ targetTab: 'login' });
  }
});

// =================CRUD =================
function createCell(text) {
  const td = document.createElement('td');
  td.textContent = text ?? '';
  return td;
}

function createStatusCell(isActive) {
  const td = document.createElement('td');
  const badge = document.createElement('span');
  badge.className = `badge ${isActive ? 'badge-active' : 'badge-inactive'}`;
  badge.textContent = isActive ? 'Activo' : 'Inactivo';
  td.appendChild(badge);
  return td;
}

function showUserDetail(user) {
  const details = [
    `ID: ${user.id}`,
    `Nombre: ${user.name}`,
    `Correo: ${user.email}`,
    `Rol: ${user.role}`,
    `Estado: ${user.active ? 'Activo' : 'Inactivo'}`,
    `Pregunta secreta: ${user.secretQuestion || 'No configurada'}`
  ].join('\n');

  modal.open({
    title: 'Detalle de usuario',
    message: details,
    variant: 'info'
  });
}

function populateEditForm(user) {
  document.querySelector('#edit-user-id').value = user.id;
  document.querySelector('#edit-name').value = user.name;
  document.querySelector('#edit-email').value = user.email;
  document.querySelector('#edit-password').value = '';
  document.querySelector('#edit-secret-question').value = user.secretQuestion || '';
  document.querySelector('#edit-secret-answer').value = '';

  const isSelf = currentUser && String(currentUser.id) === String(user.id);
  editTargetBadgeEl.textContent = isSelf
    ? 'Editando tu propio perfil. Deja contraseña o respuesta vacías para conservar los hashes actuales.'
    : `Editando a ${user.name} (${user.email}). Deja contraseña o respuesta vacías para conservar los hashes actuales.`;

  clearFormErrors(editUserFormEl);
}

async function handleDeleteUser(user) {
  const confirmed = await modal.confirm({
    title: 'Confirmar eliminación',
    message: `¿Seguro que deseas eliminar al usuario "${user.name}" (${user.email})? Esta acción no se puede deshacer.`,
    confirmLabel: 'Eliminar',
    variant: 'error'
  });

  if (!confirmed) return;

  try {
    const response = await deleteUserRequest(user.id);
    modal.open({
      title: 'Usuario eliminado',
      message: response.message,
      variant: 'success'
    });

    if (currentUser && String(currentUser.id) === String(user.id)) {
      clearSessionAndRedirect({ targetTab: 'login' });
      return;
    }

    await loadUsers(usersSearchInput.value);
  } catch (error) {
    modal.open({
      title: 'No se pudo eliminar',
      message: error.message,
      variant: 'error'
    });
  }
}

function renderUsersTableHeader(isAdmin) {
  if (!tableHeadRow) return;
  const columns = isAdmin
    ? ['ID', 'Nombre', 'Correo', 'Rol', 'Estado', 'Acciones']
    : ['Nombre', 'Correo', 'Rol'];

  tableHeadRow.innerHTML = '';
  for (const title of columns) {
    const th = document.createElement('th');
    th.textContent = title;
    tableHeadRow.appendChild(th);
  }

  usersSearchInput.placeholder = isAdmin
    ? 'Buscar por ID, nombre o correo...'
    : 'Buscar por nombre, correo o rol...';
}

function renderUsers(users) {
  const isAdmin = currentUser?.role === 'admin';
  const colCount = isAdmin ? 6 : 3;

  renderUsersTableHeader(isAdmin);
  tableBody.innerHTML = '';
  usersCount.textContent = `${users.length} ${users.length === 1 ? 'usuario' : 'usuarios'}`;

  if (users.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = colCount;
    td.textContent = 'No se encontraron usuarios con ese criterio.';
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const user of users) {
    const tr = document.createElement('tr');

    if (!isAdmin) {
      tr.append(
        createCell(user.name),
        createCell(user.email),
        createCell(user.role)
      );
    } else {
      const actionsTd = document.createElement('td');

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'btn-table btn-view';
      viewBtn.textContent = 'Ver';
      viewBtn.addEventListener('click', () => showUserDetail(user));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-table btn-edit';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        populateEditForm(user);
        switchDashTab('edit', { targetEditId: user.id });
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-table btn-delete';
      deleteBtn.textContent = 'Eliminar';
      deleteBtn.addEventListener('click', () => handleDeleteUser(user));

      actionsTd.append(viewBtn, editBtn, deleteBtn);

      tr.append(
        createCell(user.id),
        createCell(user.name),
        createCell(user.email),
        createCell(user.role),
        createStatusCell(user.active),
        actionsTd
      );
    }

    fragment.appendChild(tr);
  }

  tableBody.appendChild(fragment);
}

async function loadUsers(searchQuery = '') {
  const isAdmin = currentUser?.role === 'admin';
  try {
    const data = await getUsersRequest(searchQuery);
    cachedUsers = data.users || [];
    renderUsers(cachedUsers);
  } catch (error) {
    if (error.status === 401) {
      clearSessionAndRedirect({ targetTab: 'login', replace: true });
      return;
    }
    renderUsersTableHeader(isAdmin);
    usersCount.textContent = '0 usuarios';
    tableBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = isAdmin ? 6 : 3;
    td.textContent = error.message;
    tr.appendChild(td);
    tableBody.appendChild(tr);
  }
}

usersSearchInput.addEventListener('input', () => {
  loadUsers(usersSearchInput.value);
});

usersRefreshBtn.addEventListener('click', () => {
  loadUsers(usersSearchInput.value);
});

cancelEditBtnEl.addEventListener('click', () => {
  switchDashTab('users');
});

editUserFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  const id = document.querySelector('#edit-user-id').value;
  const payload = {
    name: document.querySelector('#edit-name').value,
    email: document.querySelector('#edit-email').value,
    password: document.querySelector('#edit-password').value,
    secretQuestion: document.querySelector('#edit-secret-question').value,
    secretAnswer: document.querySelector('#edit-secret-answer').value
  };

  const { isValid, errors } = validateEditUserForm(payload);
  if (!isValid) {
    renderFormErrors(editUserFormEl, errors);
    return;
  }

  clearFormErrors(editUserFormEl);
  setButtonLoading(saveEditBtnEl, true, 'Guardando...', 'Guardar cambios');

  try {
    const response = await updateUserRequest(id, payload);

    if (currentUser && String(currentUser.id) === String(id)) {
      populateProfileView(response.user);
    }

    modal.open({
      title: 'Usuario actualizado',
      message: response.message,
      variant: 'success'
    });
    switchDashTab('users');
  } catch (error) {
    modal.open({
      title: 'Error al actualizar',
      message: error.message,
      variant: 'error'
    });
  } finally {
    setButtonLoading(saveEditBtnEl, false, 'Guardando...', 'Guardar cambios');
  }
});

// ================= INICIALIZACIÓN =================
async function initApp() {
  try {
    const data = await getMeRequest();
    const user = data.user && data.authenticated !== false ? data.user : null;

    if (user) {
      showDashboard(user, parseDashTabFromUrl(), { replace: true });
    } else {
      clearSessionAndRedirect({ targetTab: parseAuthTabFromUrl(), replace: true });
    }
  } catch {
    clearSessionAndRedirect({ targetTab: parseAuthTabFromUrl(), replace: true });
  }
}

initApp();
