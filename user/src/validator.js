const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginForm({ email, password }) {
  const errors = {};
  const trimmedEmail = String(email ?? '').trim();
  const rawPassword = String(password ?? '');

  if (!trimmedEmail) {
    errors.email = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Escribe un correo electrónico con formato válido.';
  }

  if (!rawPassword) {
    errors.password = 'La contraseña es obligatoria.';
  } else if (rawPassword.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData: {
      email: trimmedEmail.toLowerCase(),
      password: rawPassword
    }
  };
}

export function validateRegisterForm({
  nombre,
  paterno,
  materno,
  email,
  password,
  confirmPassword,
  secretQuestion,
  secretAnswer
}) {
  const errors = {};
  const n = String(nombre ?? '').trim();
  const p = String(paterno ?? '').trim();
  const m = String(materno ?? '').trim();
  const trimmedEmail = String(email ?? '').trim();
  const rawPass = String(password ?? '');
  const rawConfirm = String(confirmPassword ?? '');
  const question = String(secretQuestion ?? '').trim();
  const answer = String(secretAnswer ?? '').trim();

  if (!n) errors.regNombre = 'Ingresa tu nombre.';
  if (!p) errors.regPaterno = 'Ingresa tu apellido paterno.';
  if (!m) errors.regMaterno = 'Ingresa tu apellido materno.';

  if (!trimmedEmail) {
    errors.regEmail = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.regEmail = 'Ingresa un correo electrónico válido.';
  }

  if (!rawPass || rawPass.length < 8) {
    errors.regPassword = 'La contraseña debe tener al menos 8 caracteres.';
  }

  if (rawPass !== rawConfirm) {
    errors.regConfirmPassword = 'Las contraseñas no coinciden.';
  }

  if (!question) {
    errors.regSecretQuestion = 'Selecciona una pregunta secreta.';
  }

  if (!answer) {
    errors.regSecretAnswer = 'Ingresa la respuesta a tu pregunta secreta.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData: {
      name: `${n} ${p} ${m}`.trim(),
      email: trimmedEmail.toLowerCase(),
      password: rawPass,
      secretQuestion: question,
      secretAnswer: answer
    }
  };
}

export function validateRecoveryEmail(email) {
  const errors = {};
  const trimmedEmail = String(email ?? '').trim();

  if (!trimmedEmail) {
    errors.recoveryEmail = 'Ingresa tu correo electrónico.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.recoveryEmail = 'Ingresa un correo electrónico válido.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    email: trimmedEmail.toLowerCase()
  };
}

export function validateRecoveryReset({ secretAnswer, newPassword, confirmPassword }) {
  const errors = {};
  const answer = String(secretAnswer ?? '').trim();
  const pass = String(newPassword ?? '');
  const confirm = String(confirmPassword ?? '');

  if (!answer) {
    errors.recoveryAnswer = 'Ingresa la respuesta secreta.';
  }

  if (!pass || pass.length < 8) {
    errors.recoveryNewPassword = 'La nueva contraseña debe tener al menos 8 caracteres.';
  }

  if (pass !== confirm) {
    errors.recoveryConfirmPassword = 'Las contraseñas no coinciden.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData: {
      secretAnswer: answer,
      newPassword: pass
    }
  };
}

export function validateEditUserForm({ name, email, password }) {
  const errors = {};
  const trimmedName = String(name ?? '').trim();
  const trimmedEmail = String(email ?? '').trim();
  const rawPass = String(password ?? '');

  if (!trimmedName) errors.editName = 'El nombre es obligatorio.';

  if (!trimmedEmail) {
    errors.editEmail = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.editEmail = 'Ingresa un correo electrónico válido.';
  }

  if (rawPass && rawPass.length < 8) {
    errors.editPassword = 'Si cambias la contraseña, debe tener al menos 8 caracteres.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}
