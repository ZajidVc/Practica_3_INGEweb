import express from 'express';
import cors from 'cors';
import router from './routes/users.js';
import userRouter from './routes/users.js';
const app = express();
const PORT = 3001;

// Middlewares
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true
}));
app.use(express.json());

// Rutas
app.use('/api', userRouter);
// Iniciar servidor HTTP
app.listen(PORT, () => {
  console.log(`Servidor escuchando activamente en http://localhost:${PORT}`);
});
