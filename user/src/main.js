import './styles.css';
import { validateLoginForm } from './validator.js';
import { loginRequest } from './api.js';
import { createModalController } from './modal.js';

const formEl = document.querySelector('#login-form');
const emailInputEl = document.querySelector('#email');
const passwordInputEl = document.querySelector('#password');
const submitBtnEl = document.querySelector('#submit-btn');
//NUEVAS REFERENCIAS FORMULARIO DE REGISTRO
const registroFormEl=document.querySelector('#registroFormulario');
const registrarNuevoUsuario=document.querySelector('#registrarNuevoUsuario');
const regresarPagina=document.querySelector('#linkRegresar');
const loginTitleEl=document.querySelector('#login-title');
const loginSubtituleEl=document.querySelector('.auth-header p');
const registrarNombreEl=document.querySelector('#registrarNombre');
const registrarApeidoPaternoEl=document.querySelector('#registrarApeidoPaterno');
const registrarApeidoMaternoEl=document.querySelector('#registrarApeidoMaterno');
const registrarCorreoEl=document.querySelector('#registrarCorreo');
const registrarContraseñaEl=document.querySelector('#registrarContraseña');
const confirmarContraseñaEl=document.querySelector('#confirmarContraseña');
const registrarBtnEl=document.querySelector('#registrarUsuarioBtn');
//FORMATOS DE TABLA
const tableBody = document.getElementById('users-table-body');
const usersCount = document.getElementById('users-count');

const modal = createModalController({
  backdropEl: document.querySelector('#feedback-modal'),
  cardEl: document.querySelector('#modal-card'),
  titleEl: document.querySelector('#modal-title'),
  messageEl: document.querySelector('#modal-message'),
  closeBtnEl: document.querySelector('#modal-close-btn')
});

function renderFieldErrors(errors = {}) {
  document.querySelectorAll('.field-error').forEach((span) => {
    const fieldName = span.dataset.errorFor;
    const message = errors[fieldName] || '';
    span.textContent = message;
    const input = formEl.querySelector(`[name="${fieldName}"]`);
    if (input) {
      input.classList.toggle('input-error', Boolean(message));
    }
  });
}

function setSubmittingState(isSubmitting) {
  submitBtnEl.disabled = isSubmitting;
  submitBtnEl.textContent = isSubmitting ? 'Validando...' : 'Entrar';
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  renderFieldErrors({});

  const rawValues = {
    email: emailInputEl.value,
    password: passwordInputEl.value
  };

  const { isValid, errors, sanitizedData } = validateLoginForm(rawValues);

  if (!isValid) {
    renderFieldErrors(errors);
    modal.open({
      title: 'Revisa el formulario',
      message: 'Hay campos que requieren corrección antes de enviar tu solicitud.',
      variant: 'error'
    });
    return;
  }

  setSubmittingState(true);

  try {
    const response = await loginRequest(sanitizedData);
    formEl.reset();
    modal.open({
      title: 'Acceso concedido',
      message: response.message,
      variant: 'success'
    });
  } catch (error) {
    modal.open({
      title: 'Error de autenticación',
      message: error.message || 'No fue posible conectar con el servidor.',
      variant: 'error'
    });
  } finally {
    setSubmittingState(false);
  }
});
//FUNCIÓN PARA DESPLAZARSE ENTRE FORMULARIOS
registrarNuevoUsuario.addEventListener('click', (event)=>
{
  event.preventDefault();
  formEl.classList.add('formularioOculto');
  registroFormEl.classList.remove('formularioOculto');
  if(loginTitleEl)loginTitleEl.textContent='Crear Cuenta';
  if(loginSubtituleEl)loginSubtituleEl.textContent='Ingrese su informacion:';
});
regresarPagina.addEventListener('click', (event)=>
{
  event.preventDefault();
  registroFormEl.classList.add('formularioOculto');
  formEl.classList.remove('formularioOculto');
  if(loginTitleEl) loginTitleEl.textContent='Iniciar sesión';
  if(loginSubtituleEl) loginSubtituleEl.textContent='Acceda a su Cuenta';
});

//FUNCIÓN PARA AGREGAR AL SERVIDOR EL REGISTRO

registroFormEl.addEventListener('submit', async(event)=>
{
  //LA CONFIRMACIÓN ES DISTINTA DE LA CONTRASEÑA
  event.preventDefault();
  
  if(registrarNombreEl.value.trim() === '')
  {
    modal.open
    (
      {
        title:'Error. Campo vacío.',
        message:'Debe de ingresar un nombre',
        variant:'error'
      }
    );
    return;
  }
  if(registrarApeidoPaternoEl.value.trim() === '')
  {
    modal.open
    (
      {
        title:'Error. Campo vacío.',
        message:'Debe de ingresar su Apeido Paterno',
        variant:'error'
      }
    );
    return;
  }
  if(registrarApeidoMaternoEl.value.trim() === '')
  {
    modal.open
    (
      {
        title:'Error. Campo vacío.',
        message:'Debe de ingresar su Apeido Materno',
        variant:'error'
      }
    );
    return;
  }
    if(registrarCorreoEl.value.trim() === '')
  {
    modal.open
    (
      {
        title:'Error. Campo vacío.',
        message:'Debe de ingresar un correo electronico',
        variant:'error'
      }
    );
    return;
  }
//BLOQUEO DE 8 DIGITOS
  if(registrarContraseñaEl.value.length !==8)
  {
    modal.open
    (
      {
        title: 'Contraseña no Valida',
        message: 'La contraseña debe tener una longitud de 8 caracteres',
        variant: 'error'
      }
    );
    return;
  }
  if(registrarContraseñaEl.value !== confirmarContraseñaEl.value)
  {
  modal.open(
    {
      title:'Error. Contraseñas incorrectas',
      message:'Las contraseñas deben de coincidir.',
      variant:'error'
    } 
  );
  return;
  }
  const nuevoUsuario=
  {
    name: `${registrarNombreEl.value} ${registrarApeidoPaternoEl.value} ${registrarApeidoMaternoEl.value}`.trim(),
    email: registrarCorreoEl.value.trim(),
    password: registrarContraseñaEl.value
  };
  try
  {
    const response=await fetch('http://localhost:3001/api/register',{
      method:'POST',
      headers:{'Content-Type': 'application/json'},
      body: JSON.stringify(nuevoUsuario)
    });
    const textoRespuesta= await response.text();
    let data;
      try{
        data=JSON.parse(textoRespuesta);
      }catch(e){
        throw new Error(`Servidor respondio (${response.status}): ${textoRespuesta.slice(0,100)}`);
      }
      if(!response.ok||!data.success)
      {
        throw new Error(data.message||'Error al registrar el nuevo usuario.');
      }
    modal.open
    (
      {
        title:'Registro Exitoso',
        message:'La cuenta ah sido creada con Exito',
        variant: 'success'
      }
    );
    registroFormEl.reset();

  }
  
  catch(error)
  {
    modal.open
    (
      {
        title:'Error en el registro',
        message:error.message || 'Error al completar el registro.',
        variant:'error'
      }
    );
  }
});

//FUNCIÓN PARA CREAR TABLA DE USUARIOS
function creatCell(text) {
  const td = document.createElement('td');
  td.textContent = text ?? '';
  return td;
}

function creatStatusCell(state) {
  const td = document.createElement('td');
  const badge = document.createElement('span');
  const sanitized = String(state ?? '').trim().toLowerCase();

  badge.className = 'badge';
  const isActive = state === true || String(state).toLowerCase() === 'activo' || String(state).toLowerCase() === 'active' || String(state).toLowerCase() === 'true';
  if (isActive) {
    badge.classList.add('badge-active');
    badge.textContent = 'Activo';
  } else {
    badge.classList.add('badge-inactive');
    badge.textContent = 'Inactivo';
  }

  td.appendChild(badge);
  return td;

}

function renderUsers(users) {
  tableBody.innerHTML = '';
  usersCount.textContent = `${users.length} ${users.length === 1 ? 'usuario' : 'usuarios'}`;

  if (users.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.textContent = 'No hay usuarios registrados.';
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const user of users) {
    const tr = document.createElement('tr');
    tr.append(
      creatCell(user.id),
      creatCell(user.name),
      creatCell(user.email),
      creatCell(user.role),
      creatStatusCell(user.active)
    );
    fragment.appendChild(tr);
  }

  tableBody.appendChild(fragment);
}

async function loadUsers() {
  try {
    const response = await fetch('http://localhost:3001/api/users');
    if (!response.ok) {
      throw new Error(`Error al cargar usuarios (${response.status})`);
    }
    const data = await response.json();
    const users = Array.isArray(data) ? data : data.users ?? [];
    renderUsers(users);
  } catch (error) {
    usersCount.textContent = '0 usuarios';
    tableBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.textContent = error.message;
    tr.appendChild(td);
    tableBody.appendChild(tr);
  }
}

loadUsers();
