const express = require('express');
const router = express.Router();
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
const { obtenerContenido, actualizarContenido } = require('../controllers/contenidoController');

// Público: lectura para el Landing Page
router.get('/', obtenerContenido);

// Protegido (solo admin): actualizar una sección
router.put('/:seccion', verifyToken, isAdmin, actualizarContenido);

module.exports = router;
