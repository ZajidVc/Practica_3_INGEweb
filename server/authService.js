import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { json } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { use } from 'react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const USERS_PATH = path.join(__dirname, 'data', 'users.json');
const KEY_LENGTH = 64;

export async function readUsers() 
{
  try{
  const raw = await fs.readFile(USERS_PATH, 'utf-8');
  return JSON.parse(raw);
  }

catch(error)
{
  console.error('Error al leer: ',error.message);
  throw error;
}
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derivedKey = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }

  const [salt, originalHex] = storedHash.split(':');
  const originalBuffer = Buffer.from(originalHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, KEY_LENGTH);

  if (originalBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(originalBuffer, derivedBuffer);
}

export function validateCredentialsPayload(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    return ['El cuerpo de la solicitud no es válido.'];
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    errors.push('Ingresa un correo electrónico válido.');
  }

  if (!password || password.length < 8) {
    errors.push('La contraseña debe tener al menos 8 caracteres.');
  }

  return errors;
}

export async function authenticateUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((entry) => entry.email.toLowerCase() === normalizedEmail);

  if (!user) {
    return { ok: false, status: 401, message: 'Credenciales incorrectas.' };
  }

  if (!user.active) {
    return { ok: false, status: 403, message: 'La cuenta se encuentra inactiva.' };
  }

  const isPasswordValid = verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return { ok: false, status: 401, message: 'Credenciales incorrectas.' };
  }

  return {
    ok: true,
    status: 200,
    message: `Bienvenido, ${user.name}.`,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
}
//FUNCION PARA AGREGAR UN NUEVO USUARIO
export async function crearUsuario(users) {
  try {
    console.log('Escribiendo usuarios en la ruta:', USERS_PATH);
    await fs.writeFile(USERS_PATH, JSON.stringify(users, null, 2), 'utf-8');
    console.log('¡Escritura completada con éxito!');
  } catch (error) {
    console.error('Error al escribir: ', error.message);
    throw error;
  }
}
export async function registrarNuevoUser(userData)
{
  const {name, email, password}=userData;
  const normalizedEmail=email.trim().toLowerCase();
  const users = await readUsers();

  //Compara con el servidor para ver si ya existe el correo
  const usuarioExistente=users.some((entry)=>entry.email.toLowerCase()===normalizedEmail);
    if(usuarioExistente)
    {
      return{ok: false, status:400, message:'El correo electronico ya se encuentra registrado.'};
    }

//USO DE HASH PARA GENERAR DATOS SENSIBLES
const nuevoUser=
{
  id: crypto.randomUUID(),
  name: name.trim(),
  email:normalizedEmail,
  passwordHash: hashPassword(password),
  role:'user',
  active: true,
  createdAt: new Date().toISOString()
};

users.push(nuevoUser);
await crearUsuario(users);

return{
  ok: true,
  status: 201,
  message:'Usuario guardado exitosamente.',
    user:
    {
      id:nuevoUser.id,
      name: nuevoUser.name,
      email: nuevoUser.email,
      role: nuevoUser.role
    }
};

}

//FUNCION PARA MODIFICAR DATOS

export async function actualizarUsuario(idUsuarioEditar, datosNuevos, usuarioAutenticado)
{
  const users= await readUsers();
    //Primero Revisa si existe el usuario
    const index= users.findIndex((u)=>u.id===idUsuarioEditar);
    if(index===-1)
    {
      return{ok:false, status:404, message:'El usuario no existe.'};
    }
    //FUNCION PARA QUE SOLO EL MISMO USUARIO PUEDA MODIFICAR SUS DATOS
    const mismoUsuario=usuarioAutenticado.id===idUsuarioEditar;
    //FUNCION PARA QUE UN ADMINISTRADOR PUEDA MODIFICAR DATOS DE OTROS USUARIOS
    const adminsitrador= usuarioAutenticado.role==='admin';

    if(!mismoUsuario && !adminsitrador)
    {
      return{ok:false, status:403, message:'No tiene permisos.'};
    }
    const usuarioActual= users[index];
    //FUNCION PARA ACTUALIZAR LA CONTRASEÑA
    let updatePasswordHash=usuarioActual.passwordHash;
      if(datosNuevos.password && datosNuevos.password.trim()!=='')
      {
        updatePasswordHash=hashPassword(datosNuevos.password);
      }
    //FUNCION PARA RESPUESTA SECRETA
    let updateSecretRespondeHash=usuarioActual.SecretRespondeHash;
      if(datosNuevos.secretResponse && datosNuevos.secretResponse.trim()!=='')
      {
        updatePasswordHash=hashPassword(datosNuevos.secretResponse);
      }
  //FUNCIÓN PARA ACTUALIZAR USUARIO COMPLETO
  const usuarioModificado=
  {
    ...usuarioActual,
    name:datosNuevos.name? datosNuevos.name.trim():usuarioActual.name,
    email:datosNuevos.email? datosNuevos.email.trim():usuarioActual.email,
    passwordHash:updatePasswordHash,
    SecretRespondeHash: updateSecretRespondeHash,
    updateAt: new Date().toISOString()
  };
  users[index]=usuarioModificado;
  //Espera a guardar  en USERS:JSON
  await crearUsuario(users);

  return{
    ok:true,
    status:200,
    message:'Información actualizada.',
      user:{
        id: usuarioModificado.id,
        name:usuarioModificado.name,
        email:usuarioModificado.email,
        role:usuarioModificado.role
      }
  };


}
  //FUNCION PARA ELIMINAR USUARIO

export async function eliminarUsuario(idUsuarioEliminar, usuarioAutenticado)
{
  const users=await readUsers();
  //BUSCA SI EL USUARIO EXISTE
  const usuarioExistente = users.find((u) => u.id === idUsuarioEliminar);
  if (!usuarioExistente) {
    return { ok: false, status: 404, message: 'El usuario a eliminar no existe.' };
  }
  //VARIABÑE PARA QUE EL MISMO USUARIO PUEDA ELIMINAR SU CUENTA
  const mismoUsuario = usuarioAutenticado.id === idUsuarioEliminar; 
  //VARIABLE PARA PARA QUE EL ADMINISTRADOR PUEDA ELIMINAR SU CUENTA U OTRAS
  const adminsitrador=usuarioAutenticado.role==='admin';
    if(!mismoUsuario && !adminsitrador)
    {
      return{ok:false, status:403, message:'No tiene permisos para eliminar el usuario.'};
    }
    const filtrarUsuarios= users.filter((u)=>u.id !== idUsuarioEliminar);
    //ESPERAR A QUE EL ARCHIVO USERS.JSON SE REESCRIBA.
    await crearUsuario(filtrarUsuarios);

    return{
      ok:true,
      status:200,
      message:'Usuario Eliminado Correctamente.'
    };
}
