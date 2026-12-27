/* LyM Desarrollo Web: reseñas del perfil de Google.
   Se cargan a mano, copiando el texto tal cual figura en Google. Nunca se inventa ni se corrige una reseña.
   Mientras "resenar" esté vacío, la sección de reseñas no se muestra. */
window.LYM_RESENAS = {
  perfil: 'https://g.page/r/CWSOmvpGhjllECE',   // enlace al perfil en Google Maps (https://...)
  resenar: 'https://g.page/r/CWSOmvpGhjllECE/review',  // enlace directo para dejar una reseña (https://...)
  // { nombre: 'Nombre', texto: 'Texto de la reseña', estrellas: 5, fecha: 'YYYY-MM' }
  items: [
    {
      nombre: 'María Inés Fantón',
      texto: 'Quiero recomendar de corazón a Loana y Marcos, quienes diseñaron mi página web.\n\n' +
        'Me escucharon, entendieron lo que quería transmitir y lograron una página cálida, clara y muy mía. Me acompañaron con paciencia en cada paso.\n\n' +
        'Si tenés un emprendimiento o un proyecto y querés darte a conocer con una página web profesional, no dudes en contactarlos. ¡Los recomiendo muchísimo! 🙌🏼💜\n\n' +
        'María Inés Fantón',
      estrellas: 5,
      fecha: '2026-12'
    }
  ]
};
