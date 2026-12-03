import { Router } from "express";
import { actualizarUsuario, authenticateUser, registrarNuevoUser, validateCredentialsPayload } from '../authService.js';
const router=Router();
router.post('/login', async (req, res) => {
  try {
    const validationErrors = validateCredentialsPayload(req.body);  //Cuerpo de la petición para tipos post
    if (validationErrors.length > 0) {  
      return res.status(400).json({ //Verifica si hay error
        success: false,
        message: validationErrors.join(' ')
      });
    }

    const { email, password } = req.body;
    const result = await authenticateUser(email, password);

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message,
      user: result.user
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error interno del servidor al procesar la sesión.'
    });
  }
});
//ENDPOINT para el registro de usuarios nuevos
router.post('/register', async(req, res)=>
{
  try{
    const{name, email, password}=req.body;
      if(!name ||!email || !password)
      {
        return res.status(400).json(
          {
            success:false,
            message:'Todos los campos deben de ser llenados'
          }
        );
      }
      const result=await registrarNuevoUser({name, email, password});
        if(!result.ok)
        {
          return res.status(result.status).json(
            {
              success:false,
              message: result.message
            }
          );
        }
      return res.status(201).json(
        {
          success:true,
          message:result.message,
          user: result.user
        }
      );
  }
  catch(error)
  {
    return res.status(500).json(
      {
        success:false,
        message:'Error interno en el servidor al registrar un nuevo Usuario.'
      }
    );
  }
});
//FUNCION PARA PROCESAR LA PETICION ACTUALIZAR DATOS
router.put('/api/users/:id', async(req, res)=>
{
  try{
    const resultado=await actualizarUsuario(req.params.id, req.body, req.user);
    return res.status(result.status).json(resultado);
  }
  catch(error){
    return res.status(500).json({ok:false, message:'Error al actualizar.'});
  }
});
export default router;
