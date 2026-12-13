const express = require('express');
const multer = require('multer');
const router = express.Router();
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
const {
  obtenerCarrusel,
  crearCarruselItem,
  actualizarCarruselItem,
  toggleVisibilidadCarrusel,
  eliminarCarruselItem,
} = require('../controllers/carruselController');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes JPG, PNG, WEBP o GIF'));
    }
  },
});

const handleUpload = (req, res, next) => {
  upload.single('imagen')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }
    next();
  });
};

router.param('id', (req, res, next, id) => {
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({ success: false, error: 'ID de carrusel inválido' });
  }
  next();
});

router.get('/', obtenerCarrusel);
router.post('/', verifyToken, isAdmin, handleUpload, crearCarruselItem);
router.put('/:id', verifyToken, isAdmin, handleUpload, actualizarCarruselItem);
router.patch('/:id/visibilidad', verifyToken, isAdmin, toggleVisibilidadCarrusel);
router.delete('/:id', verifyToken, isAdmin, eliminarCarruselItem);

module.exports = router;
