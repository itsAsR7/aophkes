import * as THREE from './lib/three.min.js';

(function () {
  "use strict";

  /* ========== THREE.JS DEPTH-PARALLAX 3D ========== */

  var canvas = document.getElementById("heroCanvas");
  var sourceImg = document.getElementById("heroSource");
  if (!canvas || !sourceImg) return;

  var W = function () { return window.innerWidth; };
  var H = function () { return window.innerHeight; };

  var scene3d = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(50, W() / H(), 0.1, 100);
  camera.position.z = 2.2;

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.setClearColor(0x000000);

  function createDepthMap(img) {
    var c = document.createElement("canvas");
    var w = Math.min(img.naturalWidth, 1024);
    var h = Math.round(w * (img.naturalHeight / img.naturalWidth));
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    ctx.filter = "blur(16px) grayscale(100%) contrast(180%) brightness(110%)";
    ctx.drawImage(img, -20, -20, w + 40, h + 40);
    return c;
  }

  var uniforms = {
    uTexture: { value: null },
    uDepth:   { value: null },
    uTime:    { value: 0 },
    uMouse:   { value: new THREE.Vector2(0, 0) }
  };

  var vertexShader = [
    "uniform float uTime;",
    "uniform sampler2D uDepth;",
    "uniform vec2 uMouse;",
    "varying vec2 vUv;",
    "varying float vDepth;",
    "",
    "void main() {",
    "  vUv = uv;",
    "  float d = texture2D(uDepth, uv).r;",
    "  vDepth = d;",
    "  vec3 pos = position;",
    "  pos.z += d * 0.25;",
    "  pos.z += sin(pos.x * 0.8 + uTime * 0.2) * 0.01;",
    "  pos.z += cos(pos.y * 1.2 + uTime * 0.15) * 0.008;",
    "  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);",
    "}"
  ].join("\n");

  var fragmentShader = [
    "uniform sampler2D uTexture;",
    "uniform sampler2D uDepth;",
    "uniform vec2 uMouse;",
    "uniform float uTime;",
    "varying vec2 vUv;",
    "varying float vDepth;",
    "",
    "void main() {",
    "  float depth = texture2D(uDepth, vUv).r;",
    "  vec2 parallax = uMouse * (depth - 0.15) * 0.05;",
    "  vec2 uv = vUv - parallax;",
    "  uv = clamp(uv, 0.005, 0.995);",
    "  float dist = length(uv - 0.5);",
    "  float aberr = dist * 0.005;",
    "  float r = texture2D(uTexture, uv + vec2(aberr, 0.0)).r;",
    "  float g = texture2D(uTexture, uv).g;",
    "  float b = texture2D(uTexture, uv - vec2(aberr, 0.0)).b;",
    "  vec3 color = vec3(r, g, b);",
    "  float blur = (1.0 - depth) * 0.002;",
    "  vec3 dof = vec3(0.0);",
    "  dof += texture2D(uTexture, uv + vec2(blur, 0.0)).rgb;",
    "  dof += texture2D(uTexture, uv - vec2(blur, 0.0)).rgb;",
    "  dof += texture2D(uTexture, uv + vec2(0.0, blur)).rgb;",
    "  dof += texture2D(uTexture, uv - vec2(0.0, blur)).rgb;",
    "  dof *= 0.25;",
    "  color = mix(color, dof, (1.0 - depth) * 0.5);",
    "  float dL = texture2D(uDepth, vUv + vec2(-0.005, 0.0)).r;",
    "  float dR = texture2D(uDepth, vUv + vec2(0.005, 0.0)).r;",
    "  float dU = texture2D(uDepth, vUv + vec2(0.0, 0.005)).r;",
    "  float dD = texture2D(uDepth, vUv + vec2(0.0, -0.005)).r;",
    "  float ao = 1.0 - clamp(abs(dL - dR) + abs(dU - dD), 0.0, 0.3) * 0.6;",
    "  color *= ao;",
    "  float vig = length(vUv - 0.5) * 1.3;",
    "  color *= 1.0 - vig * vig * 0.55;",
    "  float grain = fract(sin(dot(gl_FragCoord.xy + uTime * 0.3, vec2(12.9898, 78.233))) * 43758.5453);",
    "  color += (grain - 0.5) * 0.045;",
    "  gl_FragColor = vec4(color, 1.0);",
    "}"
  ].join("\n");

  function buildScene(img) {
    var colorTex = new THREE.Texture(img);
    colorTex.needsUpdate = true;
    colorTex.minFilter = THREE.LinearMipMapLinearFilter;
    colorTex.magFilter = THREE.LinearFilter;
    colorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    uniforms.uTexture.value = colorTex;

    var depthCanvas = createDepthMap(img);
    var depthTex = new THREE.Texture(depthCanvas);
    depthTex.needsUpdate = true;
    depthTex.minFilter = THREE.LinearFilter;
    depthTex.magFilter = THREE.LinearFilter;
    uniforms.uDepth.value = depthTex;

    var vFov = camera.fov * Math.PI / 180;
    var visH = 2 * Math.tan(vFov / 2) * camera.position.z;
    var visW = visH * camera.aspect;
    var ar = img.naturalWidth / img.naturalHeight;
    var maxW = visW * 0.92;
    var maxH = visH * 0.92;
    var planeW, planeH;
    if (maxW / ar <= maxH) { planeW = maxW; planeH = planeW / ar; }
    else { planeH = maxH; planeW = planeH * ar; }

    var geo = new THREE.PlaneGeometry(planeW, planeH, 160, 80);
    var mat = new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: vertexShader, fragmentShader: fragmentShader });
    mesh = new THREE.Mesh(geo, mat);
    scene3d.add(mesh);
  }

  var mesh;
  if (sourceImg.complete && sourceImg.naturalWidth > 0) buildScene(sourceImg);
  else sourceImg.onload = function () { buildScene(sourceImg); };

  /* --- Mouse interaction --- */
  var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  var MOUSE_EASE = 0.06;

  document.addEventListener("mousemove", function (e) {
    mouse.x = (e.clientX / W() - 0.5) * 2;
    mouse.y = (e.clientY / H() - 0.5) * 2;
  });

  var clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    uniforms.uTime.value = clock.getElapsedTime();

    mouse.sx += (mouse.x - mouse.sx) * MOUSE_EASE;
    mouse.sy += (mouse.y - mouse.sy) * MOUSE_EASE;

    if (mesh) {
      mesh.rotation.y += (mouse.sx * 0.25 - mesh.rotation.y) * 0.08;
      mesh.rotation.x += (-mouse.sy * 0.18 - mesh.rotation.x) * 0.08;
    }

    camera.position.x = mouse.sx * 0.3;
    camera.position.y = -mouse.sy * 0.15;
    camera.position.z = 2.2;
    camera.lookAt(0, 0, 0);

    uniforms.uMouse.value.set(mouse.sx, mouse.sy);
    renderer.render(scene3d, camera);
  }
  animate();

  window.addEventListener("resize", function () {
    camera.aspect = W() / H();
    camera.updateProjectionMatrix();
    renderer.setSize(W(), H());
  });

  /* ========== TEXT LAYER — word rearrangement ========== */

  var textData = [
    { title: '', desc: '' },
    { title: 'About Me', desc: "I'm a polymath who operates at the intersection of art & technology. Combining technical experience and cross-domain knowledge I thrive in finding creative and lasting solutions to difficult problems at an organizational level. When I'm not coding or hacking I'm playing my guitar and dabbling in creative projects" },
    { title: 'Experience', desc: "Walmart — Applied AI Developer\nDec 2025 – Present · Mississauga, ON\n\nCanada's Wonderland — Security Analyst\nApr 2025 – Jan 2026 · Vaughan, ON\n\nTexAu — Software Developer\nJan 2022 – Sept 2022 · Remote" },
    { title: 'Education', desc: "York University — Offensive Cybersecurity\nJan 2024 – Sept 2024\n\nGeorge Brown College — Mobile Application Development\nJan 2023 – Dec 2023\n\nOSCP — Offsec Certified Professional · Jan 2025\nSC-900 — Microsoft Security & Identity · Jun 2023\nCompTIA Security+ · Apr 2023" }
  ];

  var textLayer = document.querySelector('.text-layer');
  var titleEl = document.querySelector('.text-layer__title');
  var descEl = document.querySelector('.text-layer__desc');
  var inner = document.querySelector('.text-layer__inner');
  var currentSection = 0;
  var animating = false;

  function wrapWords(text) {
    if (!text) return '';
    return text.split('\n').map(function (line) {
      if (line.trim() === '') return '<br>';
      return line.split(/\s+/).filter(Boolean).map(function (w) {
        return '<span class="w">' + w + '</span>';
      }).join(' ');
    }).join('<br>');
  }

  function getRects(container) {
    var ref = inner.getBoundingClientRect();
    return Array.from(container.querySelectorAll('.w')).map(function (span) {
      var r = span.getBoundingClientRect();
      return { el: span, text: span.textContent, x: r.left - ref.left, y: r.top - ref.top };
    });
  }

  function transitionText(section) {
    if (section === currentSection || animating) return;
    animating = true;
    var data = textData[section];
    var prev = currentSection;
    currentSection = section;

    /* --- From hero: cinematic entrance --- */
    if (prev === 0) {
      gsap.to(textLayer, { opacity: 1, duration: 0.35, ease: 'power2.out' });
      titleEl.innerHTML = wrapWords(data.title);
      descEl.innerHTML = wrapWords(data.desc);

      var titleWords = titleEl.querySelectorAll('.w');
      var descWords = descEl.querySelectorAll('.w');

      // Title: words fly in from alternating sides while fading
      gsap.fromTo(titleWords,
        { opacity: 0, x: function (i) { return (i % 2 === 0 ? -40 : 40); } },
        { opacity: 1, x: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out' }
      );

      // Desc: words scatter in from left/right with fade
      gsap.fromTo(descWords,
        { opacity: 0, x: function (i) { return (i % 2 === 0 ? -25 : 25); } },
        { opacity: 1, x: 0, duration: 0.55, stagger: 0.015, ease: 'power2.out', delay: 0.25,
          onComplete: function () { animating = false; }
        }
      );
      return;
    }

    /* --- To hero: scatter out to sides --- */
    if (section === 0) {
      var allWords = inner.querySelectorAll('.w');
      gsap.to(allWords, {
        opacity: 0,
        x: function (i) { return (i % 2 === 0 ? -30 : 30); },
        stagger: 0.01, duration: 0.35, ease: 'power2.in',
        onComplete: function () {
          gsap.to(textLayer, { opacity: 0, duration: 0.2 });
          titleEl.innerHTML = ''; descEl.innerHTML = '';
          animating = false;
        }
      });
      return;
    }

    /* --- Section → section: word rearrangement --- */
    var refRect = inner.getBoundingClientRect();

    // Capture old word positions (separated by container)
    var oldTitle = getRects(titleEl);
    var oldDesc = getRects(descEl);

    // Build lookup ONLY within same container type
    var oldTitleLookup = {};
    oldTitle.forEach(function (r, i) {
      var key = r.text.toLowerCase();
      if (!oldTitleLookup[key]) oldTitleLookup[key] = [];
      oldTitleLookup[key].push({ rect: r, idx: i });
    });
    var oldDescLookup = {};
    oldDesc.forEach(function (r, i) {
      var key = r.text.toLowerCase();
      if (!oldDescLookup[key]) oldDescLookup[key] = [];
      oldDescLookup[key].push({ rect: r, idx: i });
    });

    // Clone old words into animation layer
    var titleStyles = getComputedStyle(titleEl);
    var descStyles = getComputedStyle(descEl);

    var titleClones = oldTitle.map(function (r) {
      var c = document.createElement('span');
      c.className = 'w w--clone';
      c.style.cssText = 'position:absolute;left:' + r.x + 'px;top:' + r.y + 'px;margin:0;'
        + 'color:#000000;'
        + 'font-size:' + titleStyles.fontSize + ';'
        + 'font-weight:' + titleStyles.fontWeight + ';'
        + 'letter-spacing:' + titleStyles.letterSpacing + ';'
        + 'text-transform:' + titleStyles.textTransform + ';'
        + 'line-height:' + titleStyles.lineHeight + ';';
      c.textContent = r.text;
      inner.appendChild(c);
      return c;
    });

    var descClones = oldDesc.map(function (r) {
      var c = document.createElement('span');
      c.className = 'w w--clone';
      c.style.cssText = 'position:absolute;left:' + r.x + 'px;top:' + r.y + 'px;margin:0;'
        + 'color:rgba(240,238,235,0.9);'
        + 'font-size:' + descStyles.fontSize + ';'
        + 'font-weight:' + descStyles.fontWeight + ';'
        + 'letter-spacing:' + descStyles.letterSpacing + ';'
        + 'text-transform:' + descStyles.textTransform + ';'
        + 'line-height:' + descStyles.lineHeight + ';'
        + 'text-shadow:' + descStyles.textShadow + ';';
      c.textContent = r.text;
      inner.appendChild(c);
      return c;
    });

    // Set new content
    titleEl.innerHTML = wrapWords(data.title);
    descEl.innerHTML = wrapWords(data.desc);

    // Capture new word positions
    var newTitle = getRects(titleEl);
    var newDesc = getRects(descEl);

    // Hide new words
    newTitle.forEach(function (r) { r.el.style.opacity = '0'; });
    newDesc.forEach(function (r) { r.el.style.opacity = '0'; });

    // Match title words only against old title
    var usedTitleClones = new Set();
    var matchedTitle = [];
    newTitle.forEach(function (nr) {
      var key = nr.text.toLowerCase();
      if (oldTitleLookup[key] && oldTitleLookup[key].length > 0) {
        var entry = oldTitleLookup[key].shift();
        usedTitleClones.add(entry.idx);
        matchedTitle.push({ clone: titleClones[entry.idx], newSpan: nr.el, nx: nr.x, ny: nr.y });
      }
    });

    // Match desc words only against old desc
    var usedDescClones = new Set();
    var matchedDesc = [];
    var unmatchedNewDesc = [];
    newDesc.forEach(function (nr) {
      var key = nr.text.toLowerCase();
      if (oldDescLookup[key] && oldDescLookup[key].length > 0) {
        var entry = oldDescLookup[key].shift();
        usedDescClones.add(entry.idx);
        matchedDesc.push({ clone: descClones[entry.idx], newSpan: nr.el, nx: nr.x, ny: nr.y });
      } else {
        unmatchedNewDesc.push(nr.el);
      }
    });

    // Unmatched new title words
    var unmatchedNewTitle = newTitle.filter(function (nr) {
      return nr.el.style.opacity === '0' && !matchedTitle.some(function (m) { return m.newSpan === nr.el; });
    }).map(function (nr) { return nr.el; });

    var unmatchedTitleClones = titleClones.filter(function (_, i) { return !usedTitleClones.has(i); });
    var unmatchedDescClones = descClones.filter(function (_, i) { return !usedDescClones.has(i); });

    // Animate
    var tl = gsap.timeline({
      onComplete: function () {
        inner.querySelectorAll('.w--clone').forEach(function (c) { c.remove(); });
        animating = false;
      }
    });

    // Old title words scatter out to sides
    if (unmatchedTitleClones.length) {
      tl.to(unmatchedTitleClones, {
        opacity: 0,
        x: function (i) { return (i % 2 === 0 ? -35 : 35); },
        duration: 0.35, ease: 'power2.in', stagger: 0.02
      }, 0);
    }

    // Old desc words scatter out to sides
    if (unmatchedDescClones.length) {
      tl.to(unmatchedDescClones, {
        opacity: 0,
        x: function (i) { return (i % 2 === 0 ? -20 : 20); },
        duration: 0.3, ease: 'power2.in', stagger: 0.008
      }, 0);
    }

    // FLIP matched title words
    matchedTitle.forEach(function (m, i) {
      tl.to(m.clone, {
        left: m.nx, top: m.ny,
        duration: 0.6, ease: 'power3.inOut',
        onComplete: function () { m.newSpan.style.opacity = '1'; m.clone.style.opacity = '0'; }
      }, 0.02 + i * 0.015);
    });

    // FLIP matched desc words
    matchedDesc.forEach(function (m, i) {
      tl.to(m.clone, {
        left: m.nx, top: m.ny,
        duration: 0.55, ease: 'power3.inOut',
        onComplete: function () { m.newSpan.style.opacity = '1'; m.clone.style.opacity = '0'; }
      }, 0.04 + i * 0.006);
    });

    // New title words fly in from alternating sides
    if (unmatchedNewTitle.length) {
      gsap.set(unmatchedNewTitle, { opacity: 0, x: function (i) { return (i % 2 === 0 ? -40 : 40); } });
      tl.to(unmatchedNewTitle, {
        opacity: 1, x: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05
      }, 0.2);
    }

    // New desc words fly in from alternating sides
    if (unmatchedNewDesc.length) {
      gsap.set(unmatchedNewDesc, { opacity: 0, x: function (i) { return (i % 2 === 0 ? -25 : 25); } });
      tl.to(unmatchedNewDesc, {
        opacity: 1, x: 0, duration: 0.5, ease: 'power2.out', stagger: 0.012
      }, 0.25);
    }
  }

  /* ========== SCROLL DETECTION ========== */

  var markers = document.querySelectorAll('.gallery__marker');
  var lastScrollY = window.scrollY;

  window.addEventListener('scroll', function () {
    var scrollingDown = window.scrollY >= lastScrollY;
    lastScrollY = window.scrollY;
    // Use vw-based threshold so triggers stay aligned with vw-positioned images
    var vw = window.innerWidth * 0.01;
    var threshold = scrollingDown ? 34 * vw : 17 * vw;
    var newSection = 0;
    markers.forEach(function (m) {
      if (m.getBoundingClientRect().top < threshold) {
        newSection = parseInt(m.dataset.section);
      }
    });
    if (newSection !== currentSection) transitionText(newSection);
  }, { passive: true });

  /* ========== IMAGE REVEALS ========== */

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        gsap.to(entry.target, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' });
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.gallery__img').forEach(function (img) {
    gsap.set(img, { opacity: 0, y: 30 });
    io.observe(img);
  });

  /* ========== SCROLL-DRIVEN AXIS ROTATION ========== */

  gsap.registerPlugin(ScrollTrigger);

  document.querySelectorAll('[data-flip-scroll]').forEach(function (wrapper) {
    var flipImg = wrapper.querySelector('img');
    if (flipImg) {
      gsap.fromTo(flipImg, {
        rotateY: 0
      }, {
        rotateY: 180,
        ease: 'none',
        scrollTrigger: {
          trigger: wrapper,
          start: function () { return 'top ' + (window.innerWidth * 0.48) + 'px'; },
          end: function () { return 'bottom ' + (window.innerWidth * 0.17) + 'px'; },
          scrub: 1,
          invalidateOnRefresh: true
        }
      });
    }
  });

})();
