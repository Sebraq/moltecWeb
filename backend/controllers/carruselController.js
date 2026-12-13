const db = require('../db');
const { uploadImageBuffer, deleteImage } = require('../helpers/cloudinary');
const { registrarEnBitacora } = require('../helpers/bitacoraHelper');

const getUserId = (req) => req.user?.pk_usuario_id || req.user?.id || 1;
const MIN_CARRUSEL_ACTIVOS = 4;
const MAX_CARRUSEL_ACTIVOS = 5;
const MAX_TITLE_LENGTH = 150;

const parseBoolean = (val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (typeof val === 'string') return val.toLowerCase() === 'true' || val === '1';
  return false;
};

const clampPercent = (val, fallback = 50) => {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
};

const contarCarruselActivos = async (excludeId = null) => {
  let query = 'SELECT COUNT(*) AS total FROM carrusel_items WHERE mostrar_landing = TRUE';
  const params = [];
  if (excludeId !== null) {
    query += ' AND id != ?';
    params.push(excludeId);
  }
  const [rows] = await db.query(query, params);
  return rows[0]?.total || 0;
};

const formatCarruselRow = (row) => ({
  id: row.id,
  titulo: row.titulo,
  subtitulo: row.subtitulo || '',
  imagen_url: row.imagen_url,
  posicion_x: row.posicion_x ?? 50,
  posicion_y: row.posicion_y ?? 50,
  mostrar_landing: Boolean(row.mostrar_landing),
  created_at: row.created_at,
  updated_at: row.updated_at,
});

const obtenerCarrusel = async (req, res) => {
  try {
    const soloLanding = req.query.landing === 'true';
    let query = 'SELECT * FROM carrusel_items';
    if (soloLanding) {
      query += ' WHERE mostrar_landing = TRUE ORDER BY updated_at DESC, id DESC LIMIT 5';
    } else {
      query += ' ORDER BY created_at DESC, id DESC';
    }
    const [rows] = await db.query(query);
    res.json({ success: true, data: rows.map(formatCarruselRow) });
  } catch (error) {
    console.error('Error al obtener carrusel:', error);
    res.status(500).json({ success: false, error: 'Error al obtener los elementos del carrusel' });
  }
};

const crearCarruselItem = async (req, res) => {
  try {
    const titulo = req.body.titulo?.trim();
    const subtitulo = (req.body.subtitulo || '').trim();
    const posicionX = clampPercent(req.body.posicion_x, 50);
    const posicionY = clampPercent(req.body.posicion_y, 50);
    const mostrarLanding =
      req.body.mostrar_landing !== undefined ? parseBoolean(req.body.mostrar_landing) : true;

    if (!titulo) {
      return res.status(400).json({ success: false, error: 'El título es obligatorio' });
    }
    if (titulo.length > MAX_TITLE_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `El título no puede exceder ${MAX_TITLE_LENGTH} caracteres`,
      });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'La imagen es obligatoria' });
    }

    if (mostrarLanding) {
      const activos = await contarCarruselActivos();
      if (activos >= MAX_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_CARRUSEL_ACTIVOS} entradas activas en el Carrusel. Desactiva una antes de activar otra.`,
        });
      }
    }

    const uploadResult = await uploadImageBuffer(req.file.buffer, 'carrousel');

    try {
      const [result] = await db.query(
        `INSERT INTO carrusel_items (titulo, subtitulo, imagen_url, imagen_public_id, posicion_x, posicion_y, mostrar_landing)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [titulo, subtitulo, uploadResult.secure_url, uploadResult.public_id, posicionX, posicionY, mostrarLanding]
      );

      const [created] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [result.insertId]);

      await registrarEnBitacora(
        'CARRUSEL_CREADO',
        getUserId(req),
        { id: result.insertId, titulo, mostrarLanding },
        req
      );

      res.status(201).json({
        success: true,
        message: 'Entrada de carrusel creada correctamente',
        data: formatCarruselRow(created[0]),
      });
    } catch (dbError) {
      await deleteImage(uploadResult.public_id).catch(() => {});
      throw dbError;
    }
  } catch (error) {
    console.error('Error al crear entrada de carrusel:', error);
    res.status(500).json({ success: false, error: 'Error al crear la entrada del carrusel' });
  }
};

const actualizarCarruselItem = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Entrada no encontrada' });
    }
    const existing = existingRows[0];

    const titulo = req.body.titulo !== undefined ? req.body.titulo.trim() : existing.titulo;
    const subtitulo = req.body.subtitulo !== undefined ? req.body.subtitulo.trim() : existing.subtitulo;
    const posicionX =
      req.body.posicion_x !== undefined ? clampPercent(req.body.posicion_x, 50) : existing.posicion_x;
    const posicionY =
      req.body.posicion_y !== undefined ? clampPercent(req.body.posicion_y, 50) : existing.posicion_y;
    const mostrarLanding =
      req.body.mostrar_landing !== undefined
        ? parseBoolean(req.body.mostrar_landing)
        : Boolean(existing.mostrar_landing);

    if (!titulo) {
      return res.status(400).json({ success: false, error: 'El título es obligatorio' });
    }
    if (titulo.length > MAX_TITLE_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `El título no puede exceder ${MAX_TITLE_LENGTH} caracteres`,
      });
    }

    if (mostrarLanding && !existing.mostrar_landing) {
      const activos = await contarCarruselActivos(existing.id);
      if (activos >= MAX_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_CARRUSEL_ACTIVOS} entradas activas en el Carrusel.`,
        });
      }
    } else if (!mostrarLanding && existing.mostrar_landing) {
      const activos = await contarCarruselActivos(existing.id);
      if (activos < MIN_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `Debe haber al menos ${MIN_CARRUSEL_ACTIVOS} entradas activas en el Carrusel.`,
        });
      }
    }

    let imagenUrl = existing.imagen_url;
    let imagenPublicId = existing.imagen_public_id;
    let newPublicId = null;

    if (req.file) {
      const uploadResult = await uploadImageBuffer(req.file.buffer, 'carrousel');
      imagenUrl = uploadResult.secure_url;
      imagenPublicId = uploadResult.public_id;
      newPublicId = uploadResult.public_id;
    }

    try {
      await db.query(
        `UPDATE carrusel_items
         SET titulo = ?, subtitulo = ?, imagen_url = ?, imagen_public_id = ?, posicion_x = ?, posicion_y = ?, mostrar_landing = ?
         WHERE id = ?`,
        [titulo, subtitulo, imagenUrl, imagenPublicId, posicionX, posicionY, mostrarLanding, id]
      );

      if (newPublicId && existing.imagen_public_id) {
        await deleteImage(existing.imagen_public_id).catch(() => {});
      }

      const [updated] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [id]);

      await registrarEnBitacora(
        'CARRUSEL_ACTUALIZADO',
        getUserId(req),
        { id: Number(id), titulo, mostrarLanding },
        req
      );

      res.json({
        success: true,
        message: 'Entrada de carrusel actualizada correctamente',
        data: formatCarruselRow(updated[0]),
      });
    } catch (dbError) {
      if (newPublicId) {
        await deleteImage(newPublicId).catch(() => {});
      }
      throw dbError;
    }
  } catch (error) {
    console.error('Error al actualizar entrada de carrusel:', error);
    res.status(500).json({ success: false, error: 'Error al actualizar la entrada del carrusel' });
  }
};

const toggleVisibilidadCarrusel = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Entrada no encontrada' });
    }
    const existing = existingRows[0];

    const nuevoEstado =
      req.body?.mostrar_landing !== undefined
        ? parseBoolean(req.body.mostrar_landing)
        : !Boolean(existing.mostrar_landing);

    if (nuevoEstado && !existing.mostrar_landing) {
      const activos = await contarCarruselActivos(existing.id);
      if (activos >= MAX_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_CARRUSEL_ACTIVOS} entradas activas en el Carrusel.`,
        });
      }
    } else if (!nuevoEstado && existing.mostrar_landing) {
      const activos = await contarCarruselActivos(existing.id);
      if (activos < MIN_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `Debe haber al menos ${MIN_CARRUSEL_ACTIVOS} entradas activas en el Carrusel.`,
        });
      }
    }

    await db.query('UPDATE carrusel_items SET mostrar_landing = ? WHERE id = ?', [nuevoEstado, id]);
    const [updated] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [id]);

    await registrarEnBitacora(
      'CARRUSEL_VISIBILIDAD_CAMBIADA',
      getUserId(req),
      { id: Number(id), titulo: existing.titulo, mostrarLanding: nuevoEstado },
      req
    );

    res.json({
      success: true,
      message: nuevoEstado ? 'Entrada activada en el Carrusel' : 'Entrada ocultada del Carrusel',
      data: formatCarruselRow(updated[0]),
    });
  } catch (error) {
    console.error('Error al cambiar visibilidad del carrusel:', error);
    res.status(500).json({ success: false, error: 'Error al cambiar la visibilidad' });
  }
};

const eliminarCarruselItem = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM carrusel_items WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Entrada no encontrada' });
    }
    const existing = existingRows[0];

    if (existing.mostrar_landing) {
      const activos = await contarCarruselActivos(existing.id);
      if (activos < MIN_CARRUSEL_ACTIVOS) {
        return res.status(400).json({
          success: false,
          error: `No puedes eliminar esta entrada porque quedarían menos de ${MIN_CARRUSEL_ACTIVOS} activas en el Carrusel.`,
        });
      }
    }

    await db.query('DELETE FROM carrusel_items WHERE id = ?', [id]);

    await registrarEnBitacora(
      'CARRUSEL_ELIMINADO',
      getUserId(req),
      { id: Number(id), titulo: existing.titulo },
      req
    );

    if (existing.imagen_public_id) {
      await deleteImage(existing.imagen_public_id).catch(() => {});
    }

    res.json({ success: true, message: 'Entrada de carrusel eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar entrada de carrusel:', error);
    res.status(500).json({ success: false, error: 'Error al eliminar la entrada del carrusel' });
  }
};

module.exports = {
  obtenerCarrusel,
  crearCarruselItem,
  actualizarCarruselItem,
  toggleVisibilidadCarrusel,
  eliminarCarruselItem,
};
