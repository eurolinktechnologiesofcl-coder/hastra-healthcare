/* ==========================================================================
   Hastra Healthcare — MateRegen® Landing Page Interactions
   ========================================================================== */

(function () {
  'use strict';

  const WHATSAPP_NUMBER = '917012461442';
  const OFFICIAL_EMAIL = 'info@hastrahealth.com';

  // =========================================================================
  // WebGL MeshGradient Shader (Paper-Design style: distortion 0.8, swirl 0.1)
  // Colors: hsl(216,90%,27%), hsl(243,68%,36%), hsl(205,91%,64%), hsl(211,61%,57%)
  // =========================================================================
  function initHeroMeshShader() {
    const canvas = document.getElementById('heroMeshCanvas');
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return; // Graceful CSS mesh gradient fallback already applied

    const vertSrc = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fragSrc = `
      precision highp float;
      varying vec2 v_uv;
      uniform float u_time;
      uniform vec2 u_res;
      uniform float u_distortion;
      uniform float u_swirl;

      // Exact RGB conversions of:
      // hsl(216, 90%, 27%), hsl(243, 68%, 36%), hsl(205, 91%, 64%), hsl(211, 61%, 57%)
      const vec3 C0 = vec3(0.027, 0.227, 0.514);
      const vec3 C1 = vec3(0.141, 0.114, 0.608);
      const vec3 C2 = vec3(0.314, 0.710, 0.969);
      const vec3 C3 = vec3(0.306, 0.569, 0.831);

      mat2 rot(float a) {
        float s = sin(a), c = cos(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        vec2 uv = v_uv;
        float aspect = u_res.x / max(u_res.y, 1.0);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

        float t = u_time * 1.15;

        // Visible fluid swirl vortex around center
        float dist = length(p);
        float swirlAngle = u_swirl * 6.5 * exp(-dist * 1.1) * sin(t * 0.75 - dist * 2.4);
        p = rot(swirlAngle) * p;

        // Strong multi-layer silk-wave domain warping (distortion = 0.8)
        vec2 q = p * 1.25;
        for (int i = 0; i < 4; i++) {
          float fi = float(i) + 1.0;
          q += (u_distortion * 0.36 / fi) * vec2(
            sin(q.y * 2.8 * fi + t * (1.05 + 0.25 * fi) + fi * 1.7),
            cos(q.x * 2.5 * fi - t * (0.95 + 0.22 * fi) + fi * 2.3)
          );
        }

        // Dynamic sweeping 4-color mesh control nodes with wider travel
        vec2 n0 = vec2(-0.55 + 0.45 * sin(t * 0.85),  0.40 + 0.35 * cos(t * 0.65));
        vec2 n1 = vec2( 0.55 + 0.42 * cos(t * 0.72),  0.42 + 0.38 * sin(t * 0.62));
        vec2 n2 = vec2(-0.45 + 0.48 * cos(t * 0.68), -0.42 + 0.38 * sin(t * 0.82));
        vec2 n3 = vec2( 0.48 + 0.44 * sin(t * 0.78), -0.38 + 0.36 * cos(t * 0.58));

        // Sharper radial falloff so bright sky-blue & deep indigo bands contrast vividly
        float w0 = exp(-3.2 * dot(q - n0, q - n0));
        float w1 = exp(-3.0 * dot(q - n1, q - n1));
        float w2 = exp(-2.6 * dot(q - n2, q - n2));
        float w3 = exp(-2.8 * dot(q - n3, q - n3));

        float wSum = w0 + w1 + w2 + w3 + 0.0001;
        vec3 col = (C0 * w0 + C1 * w1 + C2 * w2 + C3 * w3) / wSum;

        // Luminous flowing caustic ribbon highlight along the warped fold
        float ribbon = smoothstep(0.15, 0.95, 0.5 + 0.5 * sin(q.x * 3.8 - q.y * 3.2 + t * 1.1));
        col = mix(col, C2 * 1.12, ribbon * 0.38);

        // Deepen troughs slightly for unmistakable 3D fluid wave contrast
        float trough = smoothstep(0.25, 0.95, 0.5 + 0.5 * cos(q.x * 2.9 + q.y * 3.5 - t * 0.9));
        col = mix(col, C0 * 0.72, trough * 0.32);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uDistortion = gl.getUniformLocation(prog, 'u_distortion');
    const uSwirl = gl.getUniformLocation(prog, 'u_swirl');

    gl.uniform1f(uDistortion, 0.8);
    gl.uniform1f(uSwirl, 0.1);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isVisible = true;
    let rafId = null;
    const start = performance.now();

    function render(now) {
      const elapsed = (now - start) / 1000;
      gl.uniform1f(uTime, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!prefersReduced && isVisible) {
        rafId = requestAnimationFrame(render);
      }
    }

    if ('IntersectionObserver' in window) {
      const visObserver = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0].isIntersecting;
          if (isVisible && !prefersReduced && !rafId) {
            rafId = requestAnimationFrame(render);
          } else if (!isVisible && rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        },
        { threshold: 0.01 }
      );
      visObserver.observe(canvas);
    }

    rafId = requestAnimationFrame(render);
  }

  initHeroMeshShader();

  // Floating Sticky Header & Floating WhatsApp (show after scrolling past Hero)
  const header = document.getElementById('header');
  const heroStage = document.getElementById('heroStage');
  const waFloat = document.querySelector('.wa-float');
  window.addEventListener(
    'scroll',
    () => {
      const threshold = heroStage ? heroStage.offsetHeight * 0.72 : 360;
      const pastHero = window.scrollY > threshold;
      header.classList.toggle('is-scrolled', pastHero);
      if (waFloat) {
        waFloat.classList.toggle('is-visible', pastHero);
      }
    },
    { passive: true }
  );

  // Mobile Menu Drawer (triggered from both Hero hamburger & Sticky header hamburger)
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const heroHamburgerBtn = document.getElementById('heroHamburgerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function setDrawer(open) {
    mobileDrawer.classList.toggle('is-open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    if (hamburgerBtn) hamburgerBtn.setAttribute('aria-expanded', String(open));
    if (heroHamburgerBtn) heroHamburgerBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  function closeDrawer() {
    setDrawer(false);
  }

  [hamburgerBtn, heroHamburgerBtn].forEach((btn) => {
    if (btn && mobileDrawer) {
      btn.addEventListener('click', () => {
        const isOpen = !mobileDrawer.classList.contains('is-open');
        setDrawer(isOpen);
      });
    }
  });

  if (mobileDrawer) {
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeDrawer);
    });
  }

  // Scroll Reveal Observer
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Enquiry Form Handling (Google Ads Conversion + WhatsApp / Email Handoff)
  const form = document.getElementById('enquiryForm');
  const formError = document.getElementById('formError');
  const formSuccess = document.getElementById('formSuccess');
  const successName = document.getElementById('successName');
  const waSubmitLink = document.getElementById('waSubmitLink');
  const mailSubmitLink = document.getElementById('mailSubmitLink');
  const resetFormBtn = document.getElementById('resetFormBtn');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      formError.hidden = true;

      const fullName = form.fullName.value.trim();
      const hospital = form.hospital.value.trim();
      const designation = form.designation.value.trim();
      const phone = form.phone.value.trim();
      const email = form.email.value.trim();
      const city = form.city.value.trim();
      const enquiryType = form.enquiryType.value;

      if (!fullName || !hospital || !phone || !email || !city || !enquiryType) {
        formError.textContent = 'Please complete all required fields marked with *.';
        formError.hidden = false;
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        formError.textContent = 'Please enter a valid email address.';
        formError.hidden = false;
        return;
      }

      // Build structured clinical enquiry message
      const lines = [
        'Hello Hastra Healthcare,',
        'I would like to submit a MateRegen® Gel enquiry:',
        '',
        `• Name: ${fullName}`,
        `• Hospital / Clinic: ${hospital}`,
        designation ? `• Designation: ${designation}` : null,
        `• Phone: ${phone}`,
        `• Email: ${email}`,
        `• City: ${city}`,
        `• Enquiry Type: ${enquiryType}`,
      ].filter(Boolean);

      const messageText = lines.join('\n');
      const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(messageText)}`;
      const mailSubject = `MateRegen® Enquiry — ${enquiryType} (${hospital})`;
      const mailUrl = `mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(messageText)}`;

      // Push Google Ads / GTM conversion event if configured
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'materegen_enquiry_submit',
        enquiry_type: enquiryType,
        city: city,
      });

      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', {
          event_category: 'MateRegen Landing Page',
          event_label: enquiryType,
        });
      }

      // Show confirmation state with 1-click WhatsApp & Email handoff
      successName.textContent = fullName;
      waSubmitLink.href = waUrl;
      mailSubmitLink.href = mailUrl;

      form.hidden = true;
      formSuccess.hidden = false;
    });
  }

  if (resetFormBtn) {
    resetFormBtn.addEventListener('click', () => {
      form.reset();
      formSuccess.hidden = true;
      form.hidden = false;
    });
  }
})();

