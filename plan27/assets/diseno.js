/* Workshop 2027 · capa de diseño: fotos que cambian dentro de los iPhones y
   aparición al hacer scroll. No toca el registro (plan27.js). */
(function () {
  'use strict';
  document.querySelectorAll('.slides').forEach(function (sl, n) {
    var im = Array.prototype.slice.call(sl.children); if (im.length < 2) return; var i = 0;
    function go() {
      var p = im[i]; p.classList.remove('on'); p.classList.add('prev');
      setTimeout(function () { p.classList.remove('prev'); }, 900);
      i = (i + 1) % im.length; im[i].classList.add('on');
      if (im[i].tagName === 'VIDEO') { im[i].currentTime = 0; im[i].play(); }
      setTimeout(go, +(im[i].dataset.d || 2000));
    }
    setTimeout(go, +(im[0].dataset.d || 2000) + n * 1000);
  });
  var sel = '.seccion h2,.golpe,.llamado,.ficha,.fase,.cliente,.preguntas details,.bio-tx p,.logos,.eRows h2';
  var els = Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function (e) { return !e.closest('[data-paso]:not([data-paso=inicio])'); });
  if (!('IntersectionObserver' in window)) return;
  els.forEach(function (e) { e.classList.add('rv'); });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -22% 0px' });
  els.forEach(function (e) { io.observe(e); });
})();
