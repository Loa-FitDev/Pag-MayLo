/* LyM Desarrollo Web: reseñas del perfil de Google.
   Se cargan a mano, copiando el texto tal cual figura en Google. Nunca se inventa ni se corrige una reseña.
   Mientras "resenar" esté vacío, la sección de reseñas no se muestra.
   Cada reseña lleva:
     nombre, texto, estrellas (1 a 5) y fecha ('YYYY-MM'): obligatorios, copiados de Google. Los párrafos del texto se separan con \n\n.
     proyecto: opcional, el nombre de la web que hicimos para quien la escribió (va al lado del nombre).
     web: opcional, la dirección de esa web (https://...). Sin web no aparece el botón "Ver la web".
     captura: opcional, imagen de esa web dentro del sitio (assets/img/...). Sin web o sin captura no se muestra el marco con la imagen.
     subrayados: opcional, frases copiadas exactas del texto que se subrayan con el marcador. Si una frase no está tal cual, se ignora. */
window.LYM_RESENAS = {
  perfil: 'https://g.page/r/CWSOmvpGhjllECE',   // enlace al perfil en Google Maps (https://...)
  resenar: 'https://g.page/r/CWSOmvpGhjllECE/review',  // enlace directo para dejar una reseña (https://...)
  // { nombre: 'Nombre', texto: 'Texto de la reseña', estrellas: 5, fecha: 'YYYY-MM', proyecto: 'Nombre de la web', web: 'https://...', captura: 'assets/img/...', subrayados: ['frase exacta'] }
  items: [
    {
      nombre: 'María Inés Fantón',
      texto: 'Quiero recomendar de corazón a Loana y Marcos, quienes diseñaron mi página web.\n\n' +
        'Me escucharon, entendieron lo que quería transmitir y lograron una página cálida, clara y muy mía. Me acompañaron con paciencia en cada paso.\n\n' +
        'Si tenés un emprendimiento o un proyecto y querés darte a conocer con una página web profesional, no dudes en contactarlos. ¡Los recomiendo muchísimo! 🙌🏼💜\n\n' +
        'María Inés Fantón',
      estrellas: 5,
      fecha: '2026-12',
      proyecto: 'Sonrisas de Luz',
      web: 'https://terapias.mariainesfanton.com.ar/',
      captura: 'assets/img/proyectos/sonrisas-compu.webp',
      subrayados: ['diseñaron mi página web', 'cálida, clara y muy mía', 'con paciencia en cada paso']
    }
  ]
};
