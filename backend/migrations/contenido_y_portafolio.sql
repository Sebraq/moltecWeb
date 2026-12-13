-- Migración para el Módulo de Contenido y Portafolio (Landing Page)
-- Motor: MySQL / TiDB

CREATE TABLE IF NOT EXISTS portafolio_proyectos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  ubicacion VARCHAR(150) NOT NULL,
  imagen_url TEXT NOT NULL,
  imagen_public_id VARCHAR(255) DEFAULT NULL,
  imagenes JSON DEFAULT NULL,
  imagenes_public_ids JSON DEFAULT NULL,
  mostrar_landing BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS carrusel_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  subtitulo VARCHAR(255) DEFAULT NULL,
  imagen_url TEXT NOT NULL,
  imagen_public_id VARCHAR(255) DEFAULT NULL,
  posicion_x INT NOT NULL DEFAULT 50,
  posicion_y INT NOT NULL DEFAULT 50,
  mostrar_landing BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS contenido_sitio (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seccion VARCHAR(50) NOT NULL UNIQUE,
  contenido JSON NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Datos iniciales (respaldo equivalente al contenido actual del Landing Page)
INSERT INTO contenido_sitio (seccion, contenido) VALUES
(
  'quienes_somos',
  JSON_OBJECT(
    'titulo', '¿QUIÉNES SOMOS?',
    'parrafos', JSON_ARRAY(
      'Nuestra historia comenzó en 2002 como "Constructora Motta", fundada por un ingeniero civil con la visión de atender un nicho poco explorado en el sector de la construcción. Iniciamos con obras civiles y trabajos especializados en geosintéticos, creciendo gracias al trabajo bien hecho y las recomendaciones de nuestros clientes.',
      'A lo largo de los años hemos evolucionado constantemente, ampliando nuestros servicios y adoptando prácticas sostenibles con compromiso ambiental y social. En 2013 nos formalizamos como Constructora MOLTEC S.A., expandiendo a más de 8 líneas de servicio especializadas.',
      'Hoy somos especialistas en remodelaciones High End para sectores comerciales, residenciales y corporativos. Construimos desde cero residencias desde 100m² y bodegas industriales de hasta 1,000m², ofreciendo servicios de llave en mano, administración, Project Management y asesorías de ingeniería. Contamos con una red de aliados especialistas que nos permite ofrecer soluciones integrales de alta calidad con capacidad operativa para ejecutar proyectos desde 20m² hasta 1,500m².'
    )
  )
),
(
  'mision_vision',
  JSON_OBJECT(
    'mision', 'Brindamos soluciones integrales en construcción, remodelación y mantenimiento, superando expectativas mediante calidad, innovación y un equipo comprometido. Nos destacamos por cumplir plazos, resolver con eficiencia y generar valor sostenible, con comunicación, honestidad y respeto por el entorno como pilares fundamentales.',
    'vision', 'Ser la empresa referente en Guatemala y Centroamérica en proyectos de construcción y renovación, destacando por nuestra excelencia operativa, compromiso ambiental y enfoque humano y la innovación en sus procesos constructivos. Aspiramos a liderar el sector mediante prácticas sostenibles, fortaleciendo la seguridad, la responsabilidad social y los valores dentro y fuera de la organización.'
  )
),
(
  'footer',
  JSON_OBJECT(
    'emails', JSON_ARRAY('admin@grupomolet.info', 'ingenieriamoltec@grupomolet.info'),
    'direccion', 'Zona 11, Ciudad de Guatemala, Guatemala',
    'telefono', '+502 2212-4880',
    'instagram', 'https://www.instagram.com/constructora.moltec/',
    'facebook', 'https://www.facebook.com/profile.php?id=100064695862060',
    'whatsapp', 'https://wa.me/50242164631?text=Hola%20Moltec,%20me%20gustaría%20obtener%20más%20información%20sobre%20sus%20servicios',
    'copyright', '© 2025 Constructora MOLTEC S.A. Todos los derechos reservados.'
  )
)
ON DUPLICATE KEY UPDATE seccion = VALUES(seccion);
