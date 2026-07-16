
// DEV OVERLAY — drag, resize, delete, add, rotate, color, marker lines, save
(function () {
  var active = null;

  // ---- Tooltip ----
  var tooltip = document.createElement('div');
  tooltip.style.cssText = 'position:fixed;z-index:9998;background:rgba(0,0,0,0.85);color:#0f0;font:10px monospace;padding:4px 8px;border-radius:3px;pointer-events:none;display:none;white-space:pre;';
  document.body.appendChild(tooltip);

  // ---- Section marker lines ----
  var markerColors = ['#ff4444','#44aaff','#44ff88'];
  var markerLabels = ['about','work','certificate'];

  function createMarkerLines() {
    document.querySelectorAll('.dev-marker-line').forEach(function (l) { l.remove(); });
    var gallery = document.querySelector('.gallery');
    document.querySelectorAll('.gallery__marker').forEach(function (m, i) {
      var line = document.createElement('div');
      var color = markerColors[i] || '#fff';
      line.className = 'dev-marker-line';
      line.style.cssText = 'position:absolute;left:0;right:0;height:2px;background:' + color + ';z-index:5;pointer-events:none;opacity:0.6;top:' + m.offsetTop + 'px;';
      var label = document.createElement('span');
      label.textContent = '\u25BC ' + (markerLabels[i] || 'section ' + (i + 1));
      label.style.cssText = 'position:absolute;left:12px;top:-18px;font:bold 10px monospace;color:' + color + ';background:rgba(0,0,0,0.7);padding:1px 6px;border-radius:2px;';
      line.appendChild(label);
      gallery.appendChild(line);
    });
  }

  // Fixed threshold line (34vw — matches scroll trigger)
  var threshLine = document.createElement('div');
  threshLine.style.cssText = 'position:fixed;left:0;right:0;top:34vw;height:1px;background:rgba(255,255,0,0.3);z-index:9997;pointer-events:none;';
  var threshLabel = document.createElement('span');
  threshLabel.textContent = '34vw trigger';
  threshLabel.style.cssText = 'position:absolute;right:12px;top:-14px;font:9px monospace;color:rgba(255,255,0,0.5);';
  threshLine.appendChild(threshLabel);
  document.body.appendChild(threshLine);

  setTimeout(createMarkerLines, 500);

  // ---- Toolbar ----
  var toolbar = document.createElement('div');
  toolbar.style.cssText = 'position:fixed;top:12px;right:12px;z-index:9999;display:flex;gap:6px;';
  document.body.appendChild(toolbar);

  function mkBtn(text, fn) {
    var b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'background:#222;border:1px solid rgba(255,255,255,0.4);color:#0f0;padding:6px 12px;cursor:pointer;font:11px monospace;border-radius:3px;';
    b.onclick = fn;
    toolbar.appendChild(b);
    return b;
  }

  var saveBtn = mkBtn('Save', savePositions);
  mkBtn('+ Add', showAddPanel);

  // ---- Global mouse ----
  document.addEventListener('mousemove', function (e) {
    if (!active) return;
    tooltip.style.display = 'block';
    tooltip.style.left = (e.clientX + 14) + 'px';
    tooltip.style.top = (e.clientY + 14) + 'px';
    if (active.type === 'resize') {
      var vw = ((active.startW + (e.clientX - active.startX)) / window.innerWidth * 100).toFixed(1);
      active.el.style.width = vw + 'vw';
      tooltip.textContent = 'width: ' + vw + 'vw';
    } else if (active.type === 'drag') {
      var newLeft = active.startL + (e.clientX - active.startX);
      var newTop = active.startT + (e.clientY - active.startY);
      active.el.style.left = newLeft + 'px';
      active.el.style.top = newTop + 'px';
      var leftVw = (newLeft / window.innerWidth * 100).toFixed(1);
      var topVw = (newTop / window.innerWidth * 100).toFixed(1);
      tooltip.textContent = 'left: ' + leftVw + 'vw\ntop: ' + topVw + 'vw';
    }
  });
  document.addEventListener('mouseup', function () {
    if (active) { active = null; tooltip.style.display = 'none'; }
  });

  // ---- Per-image controls ----
  var scrollRotateTriggers = new Map();

  function getTop(el) { return parseFloat(el.style.top || getComputedStyle(el).top) || 0; }
  function getLeft(el) { return parseFloat(el.style.left || getComputedStyle(el).left) || 0; }

  function attachControls(el) {
    el.style.cursor = 'move';
    el.style.userSelect = 'none';
    el.style.position = 'relative';

    var bar = document.createElement('div');
    bar.className = 'dev-bar';
    bar.style.cssText = 'position:absolute;top:4px;left:4px;right:4px;display:flex;gap:4px;justify-content:flex-end;z-index:11;opacity:0;transition:opacity 0.15s;';
    el.appendChild(bar);
    el.addEventListener('mouseenter', function () { bar.style.opacity = '1'; });
    el.addEventListener('mouseleave', function () { if (!active) bar.style.opacity = '0'; });

    var bc = 'width:22px;height:22px;border:none;border-radius:50%;font:bold 12px sans-serif;line-height:22px;text-align:center;cursor:pointer;padding:0;';

    // Delete
    var del = document.createElement('button');
    del.textContent = '\u00D7';
    del.style.cssText = bc + 'background:rgba(200,40,40,0.85);color:#fff;';
    del.onclick = function (e) { e.stopPropagation(); if (confirm('Remove?')) { var t = scrollRotateTriggers.get(el); if (t) t.kill(); el.remove(); } };
    bar.appendChild(del);

    // Color toggle
    var imgEl = el.querySelector('img');
    var colorOn = el.hasAttribute('data-color');
    var colorBtn = document.createElement('button');
    colorBtn.textContent = '\uD83C\uDFA8';
    colorBtn.style.cssText = bc + 'background:' + (colorOn ? 'rgba(60,140,60,0.85)' : 'rgba(80,80,80,0.85)') + ';color:#fff;font-size:13px;';
    colorBtn.onclick = function (e) {
      e.stopPropagation();
      colorOn = !colorOn;
      if (imgEl) { imgEl.style.filter = colorOn ? 'none' : ''; }
      colorBtn.style.background = colorOn ? 'rgba(60,140,60,0.85)' : 'rgba(80,80,80,0.85)';
      if (colorOn) el.setAttribute('data-color', ''); else el.removeAttribute('data-color');
    };
    bar.appendChild(colorBtn);

    // Rotate toggle
    var hasFlip = el.hasAttribute('data-flip-scroll');
    var rotOn = hasFlip;
    var rotBtn = document.createElement('button');
    rotBtn.textContent = '\u21BB';
    rotBtn.style.cssText = bc + 'background:' + (rotOn ? 'rgba(60,60,200,0.85)' : 'rgba(80,80,80,0.85)') + ';color:#fff;font-size:15px;';
    if (hasFlip) { rotBtn.style.opacity = '0.5'; rotBtn.style.cursor = 'default'; }
    else {
      rotBtn.onclick = function (e) {
        e.stopPropagation();
        rotOn = !rotOn;
        rotBtn.style.background = rotOn ? 'rgba(60,60,200,0.85)' : 'rgba(80,80,80,0.85)';
        if (rotOn) {
          el.setAttribute('data-scroll-rotate', '');
          el.style.perspective = '800px';
          if (imgEl) {
            imgEl.style.transformStyle = 'preserve-3d'; imgEl.style.willChange = 'transform';
            var st = gsap.to(imgEl, { rotateY: 180, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 20%', scrub: 1 } });
            scrollRotateTriggers.set(el, st.scrollTrigger);
          }
        } else {
          el.removeAttribute('data-scroll-rotate');
          var ex = scrollRotateTriggers.get(el);
          if (ex) { ex.kill(); scrollRotateTriggers.delete(el); }
          if (imgEl) { gsap.set(imgEl, { rotateY: 0 }); imgEl.style.transformStyle = ''; imgEl.style.willChange = ''; }
          el.style.perspective = '';
        }
      };
    }
    bar.appendChild(rotBtn);

    // Resize handle
    var handle = document.createElement('div');
    handle.style.cssText = 'position:absolute;bottom:0;right:0;width:16px;height:16px;background:rgba(0,255,0,0.7);cursor:nwse-resize;z-index:10;border-top-left-radius:3px;';
    el.appendChild(handle);
    handle.addEventListener('mousedown', function (e) {
      e.preventDefault(); e.stopPropagation();
      active = { type: 'resize', el: el, startX: e.clientX, startW: el.offsetWidth };
    });

    // Drag
    el.addEventListener('mousedown', function (e) {
      if (e.target.closest('.dev-bar') || e.target.style.cursor === 'nwse-resize') return;
      e.preventDefault();
      active = { type: 'drag', el: el, startX: e.clientX, startY: e.clientY, startL: getLeft(el), startT: getTop(el) };
    });
  }

  document.querySelectorAll('.gallery__img').forEach(attachControls);

  // ---- Add Image panel ----
  function showAddPanel() {
    var existing = document.getElementById('dev-add-panel');
    if (existing) { existing.remove(); return; }
    var files = window.__ingestFiles || [];
    var panel = document.createElement('div');
    panel.id = 'dev-add-panel';
    panel.style.cssText = 'position:fixed;top:50px;right:12px;z-index:99999;background:#111;border:1px solid rgba(255,255,255,0.3);border-radius:6px;padding:12px;max-height:70vh;overflow-y:auto;width:180px;';
    var title = document.createElement('div');
    title.textContent = 'ingest/';
    title.style.cssText = 'color:#0f0;font:bold 11px monospace;margin-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:6px;';
    panel.appendChild(title);
    files.forEach(function (fn) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer;padding:4px;border-radius:3px;';
      row.onmouseenter = function () { row.style.background = 'rgba(255,255,255,0.05)'; };
      row.onmouseleave = function () { row.style.background = 'none'; };
      var thumb = document.createElement('img');
      thumb.src = 'ingest/' + fn;
      thumb.style.cssText = 'width:36px;height:36px;object-fit:cover;border-radius:2px;filter:grayscale(0.8);';
      var label = document.createElement('span');
      label.textContent = fn;
      label.style.cssText = 'color:#ccc;font:10px monospace;flex:1;overflow:hidden;text-overflow:ellipsis;';
      row.appendChild(thumb);
      row.appendChild(label);
      row.onclick = function () { addImageAtCenter(fn); panel.remove(); };
      panel.appendChild(row);
    });
    document.body.appendChild(panel);
  }

  function addImageAtCenter(filename) {
    var gallery = document.querySelector('.gallery');
    var viewCenter = window.scrollY + window.innerHeight / 2;
    var imgs = Array.from(gallery.querySelectorAll('.gallery__img'));
    var insertRef = gallery.querySelector('[style*="height:11vw"]') || gallery.querySelector('[style*="height:20vw"]');
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].offsetTop + imgs[i].offsetHeight / 2 > viewCenter) { insertRef = imgs[i]; break; }
    }
    var count = imgs.length + 1;
    var wrapper = document.createElement('div');
    wrapper.className = 'gallery__img gi--' + count;
    wrapper.style.cssText = 'width:18vw;margin-left:30%;position:relative;top:0vw;left:0vw;';
    var img = document.createElement('img');
    img.src = 'ingest/' + filename;
    img.alt = '';
    wrapper.appendChild(img);
    gallery.insertBefore(wrapper, insertRef);
    attachControls(wrapper);
    wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof gsap !== 'undefined') {
      gsap.from(wrapper, { opacity: 0, scale: 0.9, duration: 0.4, ease: 'power2.out' });
    }
  }

  // ---- Convert px to vw ----
  function toVw(px) {
    var val = parseFloat(px);
    if (isNaN(val)) return '0vw';
    return (val / window.innerWidth * 100).toFixed(1) + 'vw';
  }

  // ---- Save — writes directly to style.css and index.html ----
  function savePositions() {
    var cssLines = '/* Gallery image positions \u2014 exported from dev overlay */\n';
    var htmlLines = '';
    var gallery = document.querySelector('.gallery');
    var children = gallery.children;

    for (var i = 0; i < children.length; i++) {
      var node = children[i];
      if (node.classList.contains('gallery__marker')) {
        htmlLines += '    <div class="gallery__marker" data-section="' + node.dataset.section + '"></div>\n';
      } else if (node.classList.contains('gallery__img')) {
        var el = node;
        var cls = Array.from(el.classList).find(function (c) { return c.startsWith('gi--'); }) || 'gallery__img';
        var imgEl = el.querySelector('img');
        var src = imgEl ? imgEl.getAttribute('src') : '';
        var rawW = el.style.width || getComputedStyle(el).width;
        var rawMl = el.style.marginLeft || getComputedStyle(el).marginLeft;
        var rawT = el.style.top || getComputedStyle(el).top || '0px';
        var rawL = el.style.left || getComputedStyle(el).left || '0px';
        var w = rawW.indexOf('vw') > -1 || rawW.indexOf('%') > -1 ? rawW : toVw(rawW);
        var ml = rawMl.indexOf('vw') > -1 || rawMl.indexOf('%') > -1 ? rawMl : toVw(rawMl);
        var t = rawT.indexOf('vw') > -1 ? rawT : toVw(rawT);
        var l = rawL.indexOf('vw') > -1 ? rawL : toVw(rawL);
        var hasRotate = el.hasAttribute('data-scroll-rotate') || el.hasAttribute('data-flip-scroll');
        var hasColor = el.hasAttribute('data-color');

        cssLines += '.' + cls + '  { width: ' + w + '; margin-left: ' + ml + '; position: relative; top: ' + t + '; left: ' + l + ';';
        if (hasRotate) cssLines += ' perspective: 800px;';
        cssLines += ' }\n';
        if (hasRotate) cssLines += '.' + cls + ' img  { transform-style: preserve-3d; will-change: transform; backface-visibility: visible; }\n';

        var attrs = '';
        if (hasRotate) attrs += ' data-flip-scroll';
        if (hasColor) attrs += ' data-color';
        var fa = hasColor ? ' style="filter:none"' : '';
        htmlLines += '    <div class="gallery__img ' + cls + '"' + attrs + '><img src="' + src + '" alt=""' + fa + ' /></div>\n';
      }
    }

    saveBtn.textContent = 'Saving...';
    saveBtn.style.color = '#ff0';

    fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ css: cssLines, html: htmlLines })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data.ok) {
        saveBtn.textContent = '\u2713 Saved';
        saveBtn.style.color = '#0f0';
      } else {
        saveBtn.textContent = '\u2717 Error';
        saveBtn.style.color = '#f44';
        console.error(data.error);
      }
      setTimeout(function () { saveBtn.textContent = 'Save'; saveBtn.style.color = '#0f0'; }, 2000);
    }).catch(function (err) {
      saveBtn.textContent = '\u2717 Failed';
      saveBtn.style.color = '#f44';
      console.error(err);
      setTimeout(function () { saveBtn.textContent = 'Save'; saveBtn.style.color = '#0f0'; }, 2000);
    });
  }
})();
