const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getAuthHeaders = (isJson = true) => {
  const token = localStorage.getItem('token');
  const headers = {};
  if (isJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || data.message || `Error HTTP ${response.status}`);
  }
  return data;
};

const contenidoApi = {
  async obtenerContenido() {
    const res = await fetch(`${API_URL}/contenido`);
    return handleResponse(res);
  },

  async actualizarContenido(seccion, contenido) {
    const res = await fetch(`${API_URL}/contenido/${seccion}`, {
      method: 'PUT',
      headers: getAuthHeaders(true),
      body: JSON.stringify({ contenido }),
    });
    return handleResponse(res);
  },

  async obtenerPortafolio(soloLanding = false) {
    const query = soloLanding ? '?landing=true' : '';
    const res = await fetch(`${API_URL}/portafolio${query}`);
    return handleResponse(res);
  },

  async crearProyecto(formData) {
    const res = await fetch(`${API_URL}/portafolio`, {
      method: 'POST',
      headers: getAuthHeaders(false),
      body: formData,
    });
    return handleResponse(res);
  },

  async actualizarProyecto(id, formData) {
    const res = await fetch(`${API_URL}/portafolio/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(false),
      body: formData,
    });
    return handleResponse(res);
  },

  async toggleVisibilidad(id, mostrarLanding) {
    const res = await fetch(`${API_URL}/portafolio/${id}/visibilidad`, {
      method: 'PATCH',
      headers: getAuthHeaders(true),
      body: JSON.stringify({ mostrar_landing: mostrarLanding }),
    });
    return handleResponse(res);
  },

  async eliminarProyecto(id) {
    const res = await fetch(`${API_URL}/portafolio/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(true),
    });
    return handleResponse(res);
  },

  async obtenerCarrusel(soloLanding = false) {
    const query = soloLanding ? '?landing=true' : '';
    const res = await fetch(`${API_URL}/carrusel${query}`);
    return handleResponse(res);
  },

  async crearCarruselItem(formData) {
    const res = await fetch(`${API_URL}/carrusel`, {
      method: 'POST',
      headers: getAuthHeaders(false),
      body: formData,
    });
    return handleResponse(res);
  },

  async actualizarCarruselItem(id, formData) {
    const res = await fetch(`${API_URL}/carrusel/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(false),
      body: formData,
    });
    return handleResponse(res);
  },

  async toggleVisibilidadCarrusel(id, mostrarLanding) {
    const res = await fetch(`${API_URL}/carrusel/${id}/visibilidad`, {
      method: 'PATCH',
      headers: getAuthHeaders(true),
      body: JSON.stringify({ mostrar_landing: mostrarLanding }),
    });
    return handleResponse(res);
  },

  async eliminarCarruselItem(id) {
    const res = await fetch(`${API_URL}/carrusel/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(true),
    });
    return handleResponse(res);
  },
};

export default contenidoApi;
