/* Chargé en tête de page (très court) : applique le thème choisi avant l'affichage et signale que JavaScript est actif. */
(function () {
  var r = document.documentElement;
  r.className += ' js';
  try { var t = localStorage.getItem('ech_page_theme'); if (t === 'dark' || t === 'light') r.setAttribute('data-theme', t); } catch (e) {}
})();
