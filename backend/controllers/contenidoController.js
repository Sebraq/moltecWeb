const db = require('../db');
const { uploadImageBuffer, deleteImage } = require('../helpers/cloudinary');
const { registrarEnBitacora } = require('../helpers/bitacoraHelper');

const getUserId = (req) => req.user?.pk_usuario_id || req.user?.id || 1;

const SECCIONES_VALIDAS = ['quienes_somos', 'mision_vision', 'footer'];
const SECCIONES_NOMBRES = {
  quienes_somos: 'Quiénes Somos',
  mision_vision: 'Misión y Visión',
  footer: 'Footer',
};
const MAX_LANDING_PROYECTOS = 6;
const MAX_IMAGES_PER_PROJECT = 4;
const MAX_TEXT_LENGTH = 150;

const parseJsonField = (value) => {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

const parseBoolean = (val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (typeof val === 'string') {
    return val.toLowerCase() === 'true' || val === '1';
  }
  return false;
};

const extractImageArrays = (row) => {
  const rawUrls = parseJsonField(row.imagenes);
  const urls = Array.isArray(rawUrls)
    ? rawUrls
    : row.imagen_url
    ? [row.imagen_url]
    : [];

  const rawPids = parseJsonField(row.imagenes_public_ids);
  const publicIds = Array.isArray(rawPids)
    ? rawPids
    : row.imagen_public_id
    ? [row.imagen_public_id]
    : [];

  return { urls, publicIds };
};

const formatProyectoRow = (row) => {
  const { urls } = extractImageArrays(row);
  return {
    id: row.id,
    titulo: row.titulo,
    ubicacion: row.ubicacion,
    imagen_url: row.imagen_url,
    imagenes: urls,
    mostrar_landing: Boolean(row.mostrar_landing),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

const uploadPortfolioImages = async (files) => {
  if (!files || files.length === 0) {
    return { urls: [], publicIds: [] };
  }
  const results = await Promise.all(
    files.map((file) => uploadImageBuffer(file.buffer, 'moltecImages'))
  );
  return {
    urls: results.map((r) => r.secure_url),
    publicIds: results.map((r) => r.public_id),
  };
};

const deleteCloudinaryImages = async (publicIds) => {
  if (!publicIds || publicIds.length === 0) return;
  await Promise.all(
    publicIds.map((pid) =>
      deleteImage(pid).catch((err) =>
        console.warn('No se pudo eliminar la imagen de Cloudinary:', err.message)
      )
    )
  );
};

const contarProyectosLanding = async (excludeId = null) => {
  let query = 'SELECT COUNT(*) AS total FROM portafolio_proyectos WHERE mostrar_landing = TRUE';
  const params = [];
  if (excludeId !== null) {
    query += ' AND id != ?';
    params.push(excludeId);
  }
  const [rows] = await db.query(query, params);
  return rows[0]?.total || 0;
};

// ==========================================
// CONTENIDO GENERAL DEL SITIO
// ==========================================

const obtenerContenido = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT seccion, contenido, updated_at FROM contenido_sitio');
    const resultado = {};
    for (const row of rows) {
      resultado[row.seccion] = parseJsonField(row.contenido);
    }
    res.json({ success: true, data: resultado });
  } catch (error) {
    console.error('Error al obtener contenido del sitio:', error);
    res.status(500).json({ success: false, error: 'Error al obtener el contenido del sitio' });
  }
};

const actualizarContenido = async (req, res) => {
  try {
    const { seccion } = req.params;
    if (!SECCIONES_VALIDAS.includes(seccion)) {
      return res.status(400).json({
        success: false,
        error: `Sección inválida. Debe ser una de: ${SECCIONES_VALIDAS.join(', ')}`,
      });
    }

    const contenido = req.body?.contenido ?? req.body;
    if (!contenido || typeof contenido !== 'object' || Array.isArray(contenido)) {
      return res.status(400).json({
        success: false,
        error: 'El cuerpo debe incluir un objeto de contenido válido',
      });
    }

    await db.query(
      `INSERT INTO contenido_sitio (seccion, contenido)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE contenido = VALUES(contenido)`,
      [seccion, JSON.stringify(contenido)]
    );

    await registrarEnBitacora(
      'CONTENIDO_ACTUALIZADO',
      getUserId(req),
      {
        seccion,
        seccionNombre: SECCIONES_NOMBRES[seccion] || seccion,
        descripcion: `Se modificó la sección: ${SECCIONES_NOMBRES[seccion] || seccion}`,
      },
      req
    );

    res.json({
      success: true,
      message: 'Contenido actualizado correctamente',
      data: { seccion, contenido },
    });
  } catch (error) {
    console.error('Error al actualizar contenido:', error);
    res.status(500).json({ success: false, error: 'Error al actualizar el contenido' });
  }
};

// ==========================================
// PORTAFOLIO DE PROYECTOS (LANDING PAGE)
// ==========================================

const obtenerPortafolio = async (req, res) => {
  try {
    const soloLanding = req.query.landing === 'true';
    let query = 'SELECT * FROM portafolio_proyectos';
    if (soloLanding) {
      query += ' WHERE mostrar_landing = TRUE ORDER BY updated_at DESC, id DESC LIMIT 6';
    } else {
      query += ' ORDER BY created_at DESC, id DESC';
    }
    const [rows] = await db.query(query);
    res.json({ success: true, data: rows.map(formatProyectoRow) });
  } catch (error) {
    console.error('Error al obtener portafolio:', error);
    res.status(500).json({ success: false, error: 'Error al obtener los proyectos del portafolio' });
  }
};

const crearProyectoPortafolio = async (req, res) => {
  try {
    const titulo = req.body.titulo?.trim();
    const ubicacion = req.body.ubicacion?.trim();
    const mostrarLanding = parseBoolean(req.body.mostrar_landing);

    if (!titulo || !ubicacion) {
      return res.status(400).json({
        success: false,
        error: 'El título y la ubicación son obligatorios',
      });
    }

    if (titulo.length > MAX_TEXT_LENGTH || ubicacion.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `El título y la ubicación no pueden exceder ${MAX_TEXT_LENGTH} caracteres`,
      });
    }

    const files = req.files || [];
    if (files.length > MAX_IMAGES_PER_PROJECT) {
      return res.status(400).json({
        success: false,
        error: `Máximo ${MAX_IMAGES_PER_PROJECT} imágenes por proyecto`,
      });
    }

    if (mostrarLanding && files.length !== MAX_IMAGES_PER_PROJECT) {
      return res.status(400).json({
        success: false,
        error: `Para mostrar el proyecto en el Landing Page debe tener exactamente ${MAX_IMAGES_PER_PROJECT} imágenes`,
      });
    }

    if (mostrarLanding) {
      const activos = await contarProyectosLanding();
      if (activos >= MAX_LANDING_PROYECTOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_LANDING_PROYECTOS} proyectos activos en el Landing Page. Desmarca uno antes de activar otro.`,
        });
      }
    }

    const { urls, publicIds } = await uploadPortfolioImages(files);

    try {
      const [result] = await db.query(
        `INSERT INTO portafolio_proyectos (titulo, ubicacion, imagen_url, imagen_public_id, imagenes, imagenes_public_ids, mostrar_landing)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          titulo,
          ubicacion,
          urls[0] || '',
          publicIds[0] || null,
          JSON.stringify(urls),
          JSON.stringify(publicIds),
          mostrarLanding,
        ]
      );

      const [created] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [result.insertId]);

      await registrarEnBitacora(
        'PORTAFOLIO_PROYECTO_CREADO',
        getUserId(req),
        {
          id: result.insertId,
          titulo,
          ubicacion,
          cantidadImagenes: urls.length,
          mostrarLanding,
        },
        req
      );

      res.status(201).json({
        success: true,
        message: 'Proyecto creado correctamente',
        data: formatProyectoRow(created[0]),
      });
    } catch (dbError) {
      await deleteCloudinaryImages(publicIds);
      throw dbError;
    }
  } catch (error) {
    console.error('Error al crear proyecto de portafolio:', error);
    res.status(500).json({ success: false, error: 'Error al crear el proyecto' });
  }
};

const actualizarProyectoPortafolio = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Proyecto no encontrado' });
    }
    const existing = existingRows[0];

    const titulo = req.body.titulo !== undefined ? req.body.titulo.trim() : existing.titulo;
    const ubicacion = req.body.ubicacion !== undefined ? req.body.ubicacion.trim() : existing.ubicacion;
    const mostrarLanding =
      req.body.mostrar_landing !== undefined
        ? parseBoolean(req.body.mostrar_landing)
        : Boolean(existing.mostrar_landing);

    if (!titulo || !ubicacion) {
      return res.status(400).json({
        success: false,
        error: 'El título y la ubicación son obligatorios',
      });
    }

    if (titulo.length > MAX_TEXT_LENGTH || ubicacion.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        success: false,
        error: `El título y la ubicación no pueden exceder ${MAX_TEXT_LENGTH} caracteres`,
      });
    }

    if (mostrarLanding && !existing.mostrar_landing) {
      const activos = await contarProyectosLanding(existing.id);
      if (activos >= MAX_LANDING_PROYECTOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_LANDING_PROYECTOS} proyectos activos en el Landing Page. Desmarca uno antes de activar otro.`,
        });
      }
    }

    const { urls: allExistingUrls, publicIds: allExistingPids } = extractImageArrays(existing);
    let baseUrls = allExistingUrls;
    let basePids = allExistingPids;
    const removedPids = [];

    if (req.body.imagenes_conservadas !== undefined) {
      const conservadas = parseJsonField(req.body.imagenes_conservadas);
      if (Array.isArray(conservadas)) {
        baseUrls = [];
        basePids = [];
        allExistingUrls.forEach((url, idx) => {
          if (conservadas.includes(url)) {
            baseUrls.push(url);
            if (allExistingPids[idx]) basePids.push(allExistingPids[idx]);
          } else if (allExistingPids[idx]) {
            removedPids.push(allExistingPids[idx]);
          }
        });
      }
    }

    const files = req.files || [];
    const totalImagenes = baseUrls.length + files.length;

    if (totalImagenes > MAX_IMAGES_PER_PROJECT) {
      return res.status(400).json({
        success: false,
        error: `El proyecto ya tiene ${baseUrls.length} imagen(es) y solo puedes tener máximo ${MAX_IMAGES_PER_PROJECT} en total`,
      });
    }

    if (mostrarLanding && totalImagenes !== MAX_IMAGES_PER_PROJECT) {
      return res.status(400).json({
        success: false,
        error: `Para mostrar el proyecto en el Landing Page debe tener exactamente ${MAX_IMAGES_PER_PROJECT} imágenes`,
      });
    }

    const { urls: newUrls, publicIds: newPublicIds } = await uploadPortfolioImages(files);
    const finalUrls = [...baseUrls, ...newUrls];
    const finalPids = [...basePids, ...newPublicIds];

    try {
      await db.query(
        `UPDATE portafolio_proyectos
         SET titulo = ?, ubicacion = ?, imagen_url = ?, imagen_public_id = ?, imagenes = ?, imagenes_public_ids = ?, mostrar_landing = ?
         WHERE id = ?`,
        [
          titulo,
          ubicacion,
          finalUrls[0] || '',
          finalPids[0] || null,
          JSON.stringify(finalUrls),
          JSON.stringify(finalPids),
          mostrarLanding,
          id,
        ]
      );

      const [updated] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [id]);
      await deleteCloudinaryImages(removedPids);

      await registrarEnBitacora(
        'PORTAFOLIO_PROYECTO_ACTUALIZADO',
        getUserId(req),
        {
          id: Number(id),
          titulo,
          ubicacion,
          cantidadImagenes: finalUrls.length,
          mostrarLanding,
        },
        req
      );

      res.json({
        success: true,
        message: 'Proyecto actualizado correctamente',
        data: formatProyectoRow(updated[0]),
      });
    } catch (dbError) {
      await deleteCloudinaryImages(newPublicIds);
      throw dbError;
    }
  } catch (error) {
    console.error('Error al actualizar proyecto de portafolio:', error);
    res.status(500).json({ success: false, error: 'Error al actualizar el proyecto' });
  }
};

const toggleVisibilidadPortafolio = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Proyecto no encontrado' });
    }
    const existing = existingRows[0];

    const nuevoEstado =
      req.body?.mostrar_landing !== undefined
        ? parseBoolean(req.body.mostrar_landing)
        : !Boolean(existing.mostrar_landing);

    if (nuevoEstado && !existing.mostrar_landing) {
      const { urls } = extractImageArrays(existing);
      if (urls.length !== MAX_IMAGES_PER_PROJECT) {
        return res.status(400).json({
          success: false,
          error: `El proyecto tiene ${urls.length} imagen(es). Debe tener exactamente ${MAX_IMAGES_PER_PROJECT} imágenes para mostrarse en el Landing Page.`,
        });
      }

      const activos = await contarProyectosLanding(existing.id);
      if (activos >= MAX_LANDING_PROYECTOS) {
        return res.status(400).json({
          success: false,
          error: `Ya existen ${MAX_LANDING_PROYECTOS} proyectos activos en el Landing Page. Desmarca uno antes de activar otro.`,
        });
      }
    }

    await db.query('UPDATE portafolio_proyectos SET mostrar_landing = ? WHERE id = ?', [
      nuevoEstado,
      id,
    ]);

    const [updated] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [id]);

    await registrarEnBitacora(
      'PORTAFOLIO_VISIBILIDAD_CAMBIADA',
      getUserId(req),
      {
        id: Number(id),
        titulo: existing.titulo,
        mostrarLanding: nuevoEstado,
      },
      req
    );

    res.json({
      success: true,
      message: nuevoEstado
        ? 'Proyecto activado en el Landing Page'
        : 'Proyecto ocultado del Landing Page',
      data: formatProyectoRow(updated[0]),
    });
  } catch (error) {
    console.error('Error al cambiar visibilidad del proyecto:', error);
    res.status(500).json({ success: false, error: 'Error al cambiar la visibilidad' });
  }
};

const eliminarProyectoPortafolio = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await db.query('SELECT * FROM portafolio_proyectos WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Proyecto no encontrado' });
    }
    const existing = existingRows[0];

    await db.query('DELETE FROM portafolio_proyectos WHERE id = ?', [id]);

    await registrarEnBitacora(
      'PORTAFOLIO_PROYECTO_ELIMINADO',
      getUserId(req),
      {
        id: Number(id),
        titulo: existing.titulo,
        ubicacion: existing.ubicacion,
      },
      req
    );

    const { publicIds } = extractImageArrays(existing);
    await deleteCloudinaryImages(publicIds);

    res.json({ success: true, message: 'Proyecto eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar proyecto de portafolio:', error);
    res.status(500).json({ success: false, error: 'Error al eliminar el proyecto' });
  }
};

module.exports = {
  obtenerContenido,
  actualizarContenido,
  obtenerPortafolio,
  crearProyectoPortafolio,
  actualizarProyectoPortafolio,
  toggleVisibilidadPortafolio,
  eliminarProyectoPortafolio,
};
