import express from 'express';
import cors from 'cors';
import userRouter from './routes/users.js';

const app = express();
const PORT = 3001;

// Middlewares
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
  allowedHeaders:['Content-Type', 'Authorization']
}));
app.use(express.json());

// Rutas
app.use('/api', userRouter);

// Manejo de JSON malformado o errores no controlados
app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'El JSON enviado no tiene un formato válido.'
    });
  }
  console.error('Error no controlado:', err);
  return res.status(500).json({
    success: false,
    message: 'Error interno del servidor.'
  });
});
// Iniciar servidor HTTP
app.listen(PORT, () => {
  console.log(`Servidor escuchando activamente en http://localhost:${PORT}`);
});
