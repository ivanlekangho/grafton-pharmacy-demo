// English / Chinese button. The Chinese text lives in zh.js.
(function () {
  var root = document.documentElement, button = document.getElementById('langToggle');
  var words = window.ZH || {}, saved = [];
  var tidy = function (s) { return s.replace(/\s+/g, ' ').trim(); };

  // Swaps the text of one element, keeping its links and line breaks in place
  function swapText(el) {
    var nodes = Array.prototype.slice.call(el.childNodes), parts = [], hasText = false;
    var key = tidy(nodes.map(function (n) {
      if (n.nodeType === 3) { if (n.data.trim()) hasText = true; return n.data; }
      if (n.nodeType === 1) { parts.push(n); return '{' + (parts.length - 1) + '}'; }
      return '';
    }).join(''));
    if (!hasText || !words[key]) return;
    saved.push(function () { el.replaceChildren.apply(el, nodes); });
    el.replaceChildren.apply(el, words[key].split(/(\{\d\})/).map(function (bit) {
      var m = /^\{(\d)\}$/.exec(bit);
      return m ? parts[m[1]] : document.createTextNode(bit);
    }));
  }

  function toChinese() {
    document.querySelectorAll('title, body *:not(script):not(svg):not(svg *)').forEach(function (el) {
      if (el.closest('.lang-toggle')) return;
      ['aria-label', 'alt', 'placeholder'].forEach(function (name) {
        var old = el.getAttribute(name);
        if (!old || !words[old]) return;
        saved.push(function () { el.setAttribute(name, old); });
        el.setAttribute(name, words[old]);
      });
      swapText(el);
    });
  }

  function setLanguage(zh) {
    if (zh) toChinese();
    else while (saved.length) saved.pop()();
    root.lang = zh ? 'zh-Hans' : 'en';
    root.classList.add('lang-ready');
    if (button) button.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文');
    window.dispatchEvent(new Event('resize')); // redraws the glass at the new sizes
  }

  if (root.lang !== 'en') setLanguage(true);
  if (button) button.addEventListener('click', function () {
    var zh = root.lang === 'en';
    setLanguage(zh);
    try { localStorage.setItem('lang', zh ? 'zh' : 'en'); } catch (e) {}
  });
})();

document.addEventListener('DOMContentLoaded', function () {
  // Phone menu
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');
  if (toggle && nav) {
    var setMenu = function (open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', function () {
      setMenu(!nav.classList.contains('open'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.site-header')) setMenu(false);
    });
  }

  // Lets iPhones show the pressed state on tiles and buttons
  document.addEventListener('touchstart', function () {}, { passive: true });

  // The glass bar turns more solid once the page scrolls, so its text
  // stays readable over pale content.
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('scrolled', window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Tiles: the highlight follows the pointer
  document.querySelectorAll('.hub-tile').forEach(function (tile) {
    tile.addEventListener('pointermove', function (e) {
      var r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', e.clientX - r.left + 'px');
      tile.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  });

  // Services tiles open pop-ups. Escape, the cross, or a click outside closes them.
  document.querySelectorAll('[data-dialog]').forEach(function (tile) {
    var dialog = document.getElementById(tile.dataset.dialog);
    if (!dialog) return;
    tile.addEventListener('click', function () { dialog.showModal(); });
    dialog.querySelector('.dialog-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  });

  bendGlass();
});

// Bends whatever sits behind each glass panel around its rounded edge.
// Only Chrome and Edge can use an SVG filter this way. Other browsers
// keep the plain frosted glass from styles.css.
function bendGlass() {
  var brands = navigator.userAgentData && navigator.userAgentData.brands;
  var isChromium = brands && brands.some(function (b) { return b.brand === 'Chromium'; });
  if (!isChromium || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('style', 'position:absolute;width:0;height:0');
  document.body.appendChild(svg);

  // Red and green in this image say how far to shift each pixel:
  // nothing in the middle, more towards the edge.
  function edgeMap(w, h, r, bevel) {
    var s = 0.5, W = Math.ceil(w * s), H = Math.ceil(h * s);
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H), data = img.data;
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var px = (i + 0.5) / s - w / 2, py = (j + 0.5) / s - h / 2;
      var qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), nx, ny, d;
      if (qx > 0 && qy > 0) { var len = Math.hypot(qx, qy); nx = qx / len; ny = qy / len; d = r - len; }
      else if (qx > qy) { nx = 1; ny = 0; d = r - qx; }
      else { nx = 0; ny = 1; d = r - qy; }
      var k = Math.max(0, 1 - Math.max(d, 0) / bevel); k = k * k;
      var p = (j * W + i) * 4;
      data[p] = 128 - 127 * k * nx * Math.sign(px);
      data[p + 1] = 128 - 127 * k * ny * Math.sign(py);
      data[p + 2] = 128; data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  function build() {
    svg.textContent = '';
    document.querySelectorAll('.gl').forEach(function (el, n) {
      var w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      var r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2, w / 2);
      var f = document.createElementNS(NS, 'filter');
      f.id = 'lens' + n;
      f.setAttribute('filterUnits', 'userSpaceOnUse');
      f.setAttribute('x', 0); f.setAttribute('y', 0);
      f.setAttribute('width', w); f.setAttribute('height', h);
      f.setAttribute('color-interpolation-filters', 'sRGB');
      f.innerHTML =
        '<feImage href="' + edgeMap(w, h, r, Math.min(46, h / 2)) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="m"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="m" scale="90" xChannelSelector="R" yChannelSelector="G"/>';
      svg.appendChild(f);
      el.style.backdropFilter = 'blur(2px) url(#lens' + n + ') blur(5px) saturate(135%)';
    });
  }

  build();
  if (document.fonts) document.fonts.ready.then(build);
  var timer;
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(build, 150); });
}
