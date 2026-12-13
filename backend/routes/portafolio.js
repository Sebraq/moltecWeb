const express = require('express');
const multer = require('multer');
const router = express.Router();
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
const {
  obtenerPortafolio,
  crearProyectoPortafolio,
  actualizarProyectoPortafolio,
  toggleVisibilidadPortafolio,
  eliminarProyectoPortafolio,
} = require('../controllers/contenidoController');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype && ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes JPG, PNG, WEBP o GIF'));
    }
  },
});

const handleUpload = (req, res, next) => {
  upload.array('imagenes', 4)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }
    next();
  });
};

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ success: false, error: 'ID de proyecto inválido' });
  }
  next();
});

// Público (Landing Page usa ?landing=true) y Admin
router.get('/', obtenerPortafolio);

// Protegidos (solo admin)
router.post('/', verifyToken, isAdmin, handleUpload, crearProyectoPortafolio);
router.put('/:id', verifyToken, isAdmin, handleUpload, actualizarProyectoPortafolio);
router.patch('/:id/visibilidad', verifyToken, isAdmin, toggleVisibilidadPortafolio);
router.delete('/:id', verifyToken, isAdmin, eliminarProyectoPortafolio);

module.exports = router;
