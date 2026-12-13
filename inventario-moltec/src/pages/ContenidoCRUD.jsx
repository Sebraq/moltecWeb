import React, { useState, useEffect } from 'react';
import {
  Globe,
  Save,
  Plus,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import contenidoApi from '../services/contenidoApi';
import './CRUDStyles2.css';

const MAX_LANDING = 6;
const REQUIRED_IMAGES = 4;
const MAX_IMAGE_MB = 5;

const styles = {
  card: {
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)',
    padding: '24px',
    marginBottom: '24px',
    boxShadow: 'var(--shadow-sm)',
  },
  sectionTitle: {
    margin: '0 0 18px 0',
    fontSize: '1.2rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '10px',
  },
  formGroup: {
    marginBottom: '16px',
  },
  label: {
    display: 'block',
    marginBottom: '8px',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-input, #132230)',
    color: 'var(--text-primary)',
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '16px',
  },
  toolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '16px',
  },
  counter: (limitReached) => ({
    display: 'inline-block',
    padding: '6px 14px',
    borderRadius: '20px',
    fontSize: '0.85rem',
    fontWeight: 600,
    background: limitReached ? 'rgba(237, 137, 54, 0.2)' : 'rgba(66, 153, 225, 0.2)',
    color: limitReached ? '#fbd38d' : '#90cdf4',
    border: `1px solid ${limitReached ? 'rgba(237, 137, 54, 0.4)' : 'rgba(66, 153, 225, 0.4)'}`,
  }),
  thumb: {
    width: '88px',
    height: '58px',
    minWidth: '88px',
    maxWidth: '88px',
    maxHeight: '58px',
    objectFit: 'cover',
    borderRadius: '8px',
    display: 'block',
    border: '1px solid rgba(255, 255, 255, 0.15)',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.65)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '16px',
  },
  modal: {
    background: '#1e293b',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '560px',
    padding: '24px',
    maxHeight: '90vh',
    overflowY: 'auto',
    color: '#f8fafc',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '18px',
  },
  previewGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '8px',
    marginTop: '10px',
  },
  previewImg: {
    width: '100%',
    height: '110px',
    objectFit: 'cover',
    borderRadius: '6px',
    border: '1px solid rgba(255, 255, 255, 0.15)',
  },
};

const ContenidoCRUD = () => {
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState('');

  const [quienesSomos, setQuienesSomos] = useState({
    titulo: '¿QUIÉNES SOMOS?',
    parrafosText: '',
  });

  const [misionVision, setMisionVision] = useState({
    mision: '',
    vision: '',
  });

  const [footer, setFooter] = useState({
    emailsText: '',
    direccion: '',
    telefono: '',
  });

  const [proyectos, setProyectos] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProyecto, setEditingProyecto] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [formProyecto, setFormProyecto] = useState({
    titulo: '',
    ubicacion: '',
    mostrar_landing: false,
    imagenFiles: [],
    previewUrls: [],
  });

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [contRes, portRes] = await Promise.all([
        contenidoApi.obtenerContenido(),
        contenidoApi.obtenerPortafolio(false),
      ]);

      const data = contRes.data || {};
      if (data.quienes_somos) {
        const parrafos = Array.isArray(data.quienes_somos.parrafos)
          ? data.quienes_somos.parrafos.join('\n\n')
          : data.quienes_somos.descripcion || '';
        setQuienesSomos({
          titulo: data.quienes_somos.titulo || '¿QUIÉNES SOMOS?',
          parrafosText: parrafos,
        });
      }

      if (data.mision_vision) {
        setMisionVision({
          mision: data.mision_vision.mision || '',
          vision: data.mision_vision.vision || '',
        });
      }

      if (data.footer) {
        const emails = Array.isArray(data.footer.emails)
          ? data.footer.emails.join('\n')
          : data.footer.emails || '';
        setFooter({
          emailsText: emails,
          direccion: data.footer.direccion || '',
          telefono: data.footer.telefono || '',
        });
      }

      setProyectos(portRes.data || []);
    } catch (error) {
      toast.error(`Error al cargar contenido: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const activosEnLanding = proyectos.filter((p) => Boolean(p.mostrar_landing)).length;
  const limiteAlcanzado = activosEnLanding >= MAX_LANDING;

  const handleSaveQuienesSomos = async (e) => {
    e.preventDefault();
    setSavingSection('quienes_somos');
    try {
      const parrafos = quienesSomos.parrafosText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

      await contenidoApi.actualizarContenido('quienes_somos', {
        titulo: quienesSomos.titulo.trim(),
        parrafos,
      });
      toast.success('Sección "Quiénes Somos" actualizada');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingSection('');
    }
  };

  const handleSaveMisionVision = async (e) => {
    e.preventDefault();
    setSavingSection('mision_vision');
    try {
      await contenidoApi.actualizarContenido('mision_vision', {
        mision: misionVision.mision.trim(),
        vision: misionVision.vision.trim(),
      });
      toast.success('Sección "Misión y Visión" actualizada');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingSection('');
    }
  };

  const handleSaveFooter = async (e) => {
    e.preventDefault();
    setSavingSection('footer');
    try {
      const emails = footer.emailsText
        .split(/\n|,/)
        .map((em) => em.trim())
        .filter(Boolean);

      await contenidoApi.actualizarContenido('footer', {
        emails,
        direccion: footer.direccion.trim(),
        telefono: footer.telefono.trim(),
      });
      toast.success('Datos del Footer actualizados');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingSection('');
    }
  };

  const openNewModal = () => {
    setEditingProyecto(null);
    setFormProyecto({
      titulo: '',
      ubicacion: '',
      mostrar_landing: false,
      imagenFiles: [],
      previewUrls: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (proyecto) => {
    setEditingProyecto(proyecto);
    const existingImages = Array.isArray(proyecto.imagenes) && proyecto.imagenes.length > 0
      ? proyecto.imagenes
      : [proyecto.imagen_url].filter(Boolean);

    setFormProyecto({
      titulo: proyecto.titulo,
      ubicacion: proyecto.ubicacion,
      mostrar_landing: Boolean(proyecto.mostrar_landing),
      imagenFiles: [],
      previewUrls: existingImages,
    });
    setModalOpen(true);
  };

  const addImageFiles = (files) => {
    if (!files || files.length === 0) return;

    const currentTotal = formProyecto.previewUrls.length;
    if (currentTotal + files.length > REQUIRED_IMAGES) {
      toast.error(`Solo puedes tener máximo ${REQUIRED_IMAGES} imágenes en total (ya tienes ${currentTotal})`);
      return;
    }

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        toast.error('Todos los archivos deben ser imágenes válidas');
        return;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        toast.error(`Cada imagen debe pesar máximo ${MAX_IMAGE_MB} MB`);
        return;
      }
    }

    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setFormProyecto((prev) => ({
      ...prev,
      imagenFiles: [...prev.imagenFiles, ...files],
      previewUrls: [...prev.previewUrls, ...newPreviews],
    }));
  };

  const handleImagesChange = (e) => {
    const files = Array.from(e.target.files || []);
    addImageFiles(files);
    e.target.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    addImageFiles(files);
  };

  const handleRemovePreviewImage = (indexToRemove) => {
    setFormProyecto((prev) => {
      const existingCount = prev.previewUrls.length - prev.imagenFiles.length;
      const newPreviewUrls = prev.previewUrls.filter((_, idx) => idx !== indexToRemove);
      let newImagenFiles = prev.imagenFiles;
      if (indexToRemove >= existingCount) {
        const fileIdx = indexToRemove - existingCount;
        newImagenFiles = prev.imagenFiles.filter((_, idx) => idx !== fileIdx);
      }
      return {
        ...prev,
        previewUrls: newPreviewUrls,
        imagenFiles: newImagenFiles,
      };
    });
  };

  const handleSubmitProyecto = async (e) => {
    e.preventDefault();
    if (!formProyecto.titulo.trim() || !formProyecto.ubicacion.trim()) {
      toast.error('El título y la ubicación son obligatorios');
      return;
    }

    const totalImages = formProyecto.previewUrls.length;
    if (formProyecto.mostrar_landing && totalImages !== REQUIRED_IMAGES) {
      toast.error(`Para mostrar el proyecto en el Landing Page debe tener exactamente ${REQUIRED_IMAGES} imágenes`);
      return;
    }

    setSavingSection('proyecto');
    try {
      const fd = new FormData();
      fd.append('titulo', formProyecto.titulo.trim());
      fd.append('ubicacion', formProyecto.ubicacion.trim());
      fd.append('mostrar_landing', String(formProyecto.mostrar_landing));
      if (editingProyecto) {
        const existingUrls = formProyecto.previewUrls.slice(
          0,
          formProyecto.previewUrls.length - formProyecto.imagenFiles.length
        );
        fd.append('imagenes_conservadas', JSON.stringify(existingUrls));
      }
      formProyecto.imagenFiles.forEach((file) => {
        fd.append('imagenes', file);
      });

      if (editingProyecto) {
        const res = await contenidoApi.actualizarProyecto(editingProyecto.id, fd);
        setProyectos((prev) =>
          prev.map((p) => (p.id === editingProyecto.id ? res.data : p))
        );
        toast.success('Proyecto actualizado correctamente');
      } else {
        const res = await contenidoApi.crearProyecto(fd);
        setProyectos((prev) => [res.data, ...prev]);
        toast.success('Proyecto creado correctamente');
      }
      setModalOpen(false);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingSection('');
    }
  };

  const handleToggleLanding = async (proyecto) => {
    const nuevoEstado = !proyecto.mostrar_landing;
    if (nuevoEstado && limiteAlcanzado) {
      toast.warning(`Máximo ${MAX_LANDING} proyectos activos en el Landing Page`);
      return;
    }

    try {
      const res = await contenidoApi.toggleVisibilidad(proyecto.id, nuevoEstado);
      setProyectos((prev) =>
        prev.map((p) => (p.id === proyecto.id ? res.data : p))
      );
      toast.success(res.message);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDeleteProyecto = async (proyecto) => {
    if (!window.confirm(`¿Eliminar el proyecto "${proyecto.titulo}"? Esta acción también borrará sus imágenes.`)) {
      return;
    }
    try {
      await contenidoApi.eliminarProyecto(proyecto.id);
      setProyectos((prev) => prev.filter((p) => p.id !== proyecto.id));
      toast.success('Proyecto eliminado');
    } catch (error) {
      toast.error(error.message);
    }
  };

  if (loading) {
    return (
      <div className="crud-container">
        <p>Cargando configuración de contenido...</p>
      </div>
    );
  }

  return (
    <div className="crud-container">
      <div className="crud-header">
        <div className="crud-title-section">
          <h1 className="crud-title">
            <Globe size={28} />
            Gestión de Contenido
          </h1>
          <p className="crud-subtitle">
            Administra la información pública del Landing Page y los proyectos del Portafolio.
          </p>
        </div>
      </div>

      {/* 1. QUIÉNES SOMOS */}
      <form style={styles.card} onSubmit={handleSaveQuienesSomos}>
        <h2 style={styles.sectionTitle}>Quiénes Somos</h2>
        <div style={styles.formGroup}>
          <label style={styles.label}>Título de la sección</label>
          <input
            type="text"
            style={styles.input}
            value={quienesSomos.titulo}
            onChange={(e) => setQuienesSomos({ ...quienesSomos, titulo: e.target.value })}
            required
          />
        </div>
        <div style={styles.formGroup}>
          <label style={styles.label}>Párrafos principales (separa cada párrafo con una línea en blanco)</label>
          <textarea
            rows={7}
            style={styles.input}
            value={quienesSomos.parrafosText}
            onChange={(e) => setQuienesSomos({ ...quienesSomos, parrafosText: e.target.value })}
            required
          />
        </div>
        <button
          type="submit"
          className="crud-btn crud-btn-primary"
          disabled={savingSection === 'quienes_somos'}
        >
          <Save size={18} />
          {savingSection === 'quienes_somos' ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      {/* 2. MISIÓN Y VISIÓN */}
      <form style={styles.card} onSubmit={handleSaveMisionVision}>
        <h2 style={styles.sectionTitle}>Misión y Visión</h2>
        <div style={styles.grid}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Misión</label>
            <textarea
              rows={5}
              style={styles.input}
              value={misionVision.mision}
              onChange={(e) => setMisionVision({ ...misionVision, mision: e.target.value })}
              required
            />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Visión</label>
            <textarea
              rows={5}
              style={styles.input}
              value={misionVision.vision}
              onChange={(e) => setMisionVision({ ...misionVision, vision: e.target.value })}
              required
            />
          </div>
        </div>
        <button
          type="submit"
          className="crud-btn crud-btn-primary"
          disabled={savingSection === 'mision_vision'}
        >
          <Save size={18} />
          {savingSection === 'mision_vision' ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      {/* 3. PORTAFOLIO (PROYECTOS) */}
      <div style={styles.card}>
        <div style={styles.toolbar}>
          <div>
            <h2 style={{ ...styles.sectionTitle, borderBottom: 'none', paddingBottom: 0, marginBottom: '8px' }}>
              Portafolio (Proyectos)
            </h2>
            <span style={styles.counter(limiteAlcanzado)}>
              Proyectos activos en Landing: {activosEnLanding} / {MAX_LANDING}
            </span>
          </div>
          <button type="button" className="crud-btn crud-btn-primary" onClick={openNewModal}>
            <Plus size={18} />
            Nuevo Proyecto
          </button>
        </div>

        <div className="crud-table-container">
          <table className="crud-table">
            <thead>
              <tr>
                <th>Imagen</th>
                <th>Título</th>
                <th>Ubicación</th>
                <th>Mostrar en Landing</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {proyectos.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: '#718096' }}>
                    No hay proyectos cargados aún.
                  </td>
                </tr>
              ) : (
                proyectos.map((proy) => {
                  const isChecked = Boolean(proy.mostrar_landing);
                  const disabled = !isChecked && limiteAlcanzado;
                  return (
                    <tr key={proy.id}>
                      <td>
                        <img
                          src={proy.imagen_url}
                          alt={proy.titulo}
                          style={styles.thumb}
                        />
                      </td>
                      <td><strong>{proy.titulo}</strong></td>
                      <td>{proy.ubicacion}</td>
                      <td>
                        <label
                          className={`switch-label ${disabled ? 'disabled' : ''}`}
                          title={
                            disabled
                              ? `Se alcanzó el límite de ${MAX_LANDING} proyectos en el Landing`
                              : 'Activar/desactivar en Landing Page'
                          }
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={disabled}
                            onChange={() => handleToggleLanding(proy)}
                          />
                          <span>{isChecked ? 'Visible' : 'Oculto'}</span>
                        </label>
                      </td>
                      <td>
                        <div className="crud-actions" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="crud-btn crud-btn-icon crud-btn-warning"
                            title="Editar"
                            onClick={() => openEditModal(proy)}
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            type="button"
                            className="crud-btn crud-btn-icon crud-btn-danger"
                            title="Eliminar"
                            onClick={() => handleDeleteProyecto(proy)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. FOOTER */}
      <form style={styles.card} onSubmit={handleSaveFooter}>
        <h2 style={styles.sectionTitle}>Footer</h2>
        <div style={styles.formGroup}>
          <label style={styles.label}>Correos electrónicos (uno por línea)</label>
          <textarea
            rows={2}
            style={styles.input}
            value={footer.emailsText}
            onChange={(e) => setFooter({ ...footer, emailsText: e.target.value })}
            required
          />
        </div>
        <div style={styles.grid}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Dirección</label>
            <input
              type="text"
              style={styles.input}
              value={footer.direccion}
              onChange={(e) => setFooter({ ...footer, direccion: e.target.value })}
              required
            />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Teléfono</label>
            <input
              type="text"
              style={styles.input}
              value={footer.telefono}
              onChange={(e) => setFooter({ ...footer, telefono: e.target.value })}
              required
            />
          </div>
        </div>
        <button
          type="submit"
          className="crud-btn crud-btn-primary"
          disabled={savingSection === 'footer'}
        >
          <Save size={18} />
          {savingSection === 'footer' ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>

      {/* MODAL NUEVO / EDITAR PROYECTO */}
      {modalOpen && (
        <div className="crud-modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="crud-modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 className="crud-modal-title" style={{ margin: 0 }}>
                {editingProyecto ? 'Editar Proyecto' : 'Nuevo Proyecto'}
              </h2>
              <button
                type="button"
                className="crud-btn crud-btn-icon crud-btn-light"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form className="crud-modal-form" onSubmit={handleSubmitProyecto}>
              <div className="crud-modal-full-width" style={styles.formGroup}>
                <label style={styles.label}>Título *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={formProyecto.titulo}
                  onChange={(e) => setFormProyecto({ ...formProyecto, titulo: e.target.value })}
                  placeholder="Ej. OFICINAS CORPORATIVAS PERGAMINOS"
                  required
                />
              </div>

              <div className="crud-modal-full-width" style={styles.formGroup}>
                <label style={styles.label}>Ubicación *</label>
                <input
                  type="text"
                  style={styles.input}
                  value={formProyecto.ubicacion}
                  onChange={(e) => setFormProyecto({ ...formProyecto, ubicacion: e.target.value })}
                  placeholder="Ej. Zona 12, Cdad. de Guatemala"
                  required
                />
              </div>

              <div className="crud-modal-full-width" style={styles.formGroup}>
                <label style={styles.label}>
                  Imágenes ({formProyecto.previewUrls.length} / {REQUIRED_IMAGES}, máx. {MAX_IMAGE_MB} MB c/u)
                </label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  style={{
                    border: `2px dashed ${isDragging ? 'var(--color-primary, #4299e1)' : 'var(--border-color)'}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '18px',
                    textAlign: 'center',
                    background: isDragging ? 'rgba(66, 153, 225, 0.1)' : 'var(--bg-input, #132230)',
                    transition: 'all 0.2s',
                  }}
                >
                  <p style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Arrastra y suelta tus imágenes aquí, o selecciónalas desde tu dispositivo
                  </p>
                  <input type="file" accept="image/*" multiple onChange={handleImagesChange} />
                </div>
                {formProyecto.previewUrls.length > 0 && (
                  <div style={styles.previewGrid}>
                    {formProyecto.previewUrls.map((url, idx) => (
                      <div key={idx} style={{ position: 'relative' }}>
                        <img src={url} alt={`Vista previa ${idx + 1}`} style={styles.previewImg} />
                        <button
                          type="button"
                          onClick={() => handleRemovePreviewImage(idx)}
                          title="Eliminar imagen"
                          style={{
                            position: 'absolute',
                            top: '6px',
                            right: '6px',
                            zIndex: 10,
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(220, 38, 38, 0.95)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                            boxShadow: '0 2px 4px rgba(0,0,0,0.4)',
                          }}
                        >
                          <X size={14} color="#ffffff" strokeWidth={2.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="crud-modal-full-width" style={styles.formGroup}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#cbd5e1' }}>
                  <input
                    type="checkbox"
                    checked={formProyecto.mostrar_landing}
                    disabled={
                      !formProyecto.mostrar_landing &&
                      limiteAlcanzado &&
                      !editingProyecto?.mostrar_landing
                    }
                    onChange={(e) =>
                      setFormProyecto({ ...formProyecto, mostrar_landing: e.target.checked })
                    }
                  />
                  <span>Mostrar en página principal</span>
                </label>
              </div>

              <div className="crud-modal-actions">
                <button
                  type="button"
                  className="crud-btn crud-btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="crud-btn crud-btn-primary"
                  disabled={savingSection === 'proyecto'}
                >
                  {savingSection === 'proyecto'
                    ? 'Guardando...'
                    : editingProyecto
                    ? 'Actualizar'
                    : 'Crear Proyecto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContenidoCRUD;
