/* ==========================================================================
   Hastra Healthcare — MateRegen® Landing Page Interactions
   ========================================================================== */

(function () {
  'use strict';

  const WHATSAPP_NUMBER = '917012461442';
  const OFFICIAL_EMAIL = 'info@hastrahealth.com';
  // Testing email — receives an independent copy during testing. Set to '' when done testing.
  const TEST_EMAIL = 'adityashvkmr@gmail.com';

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

  // Mobile Menu Drawer (triggered from Hero hamburger, Sticky header hamburger & Drawer close button)
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const heroHamburgerBtn = document.getElementById('heroHamburgerBtn');
  const drawerCloseBtn = document.getElementById('drawerCloseBtn');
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

  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', closeDrawer);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer && mobileDrawer.classList.contains('is-open')) {
      closeDrawer();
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

  // Enquiry Form Handling (Live Email Delivery to info@hastrahealth.com + Test Copy + Google Ads Conversion)
  const form = document.getElementById('enquiryForm');
  const formError = document.getElementById('formError');
  const formSuccess = document.getElementById('formSuccess');
  const successTitle = document.getElementById('successTitle');
  const successMessage = document.getElementById('successMessage');
  const submitBtn = document.getElementById('submitBtn');
  const submitBtnLabel = document.getElementById('submitBtnLabel');
  const submitBtnIcon = document.getElementById('submitBtnIcon');
  const waSubmitLink = document.getElementById('waSubmitLink');
  const mailSubmitLink = document.getElementById('mailSubmitLink');
  const resetFormBtn = document.getElementById('resetFormBtn');

  async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const opts = controller ? { ...options, signal: controller.signal } : options;
      return await fetch(url, opts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function sendViaPhpMailer(fields) {
    const res = await fetchWithTimeout(
      'send-enquiry.php',
      {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(fields),
      },
      12000
    );

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('PHP endpoint not active on this host');
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
  }

  async function sendToFormSubmit(recipientEmail, payload) {
    const res = await fetchWithTimeout(
      `https://formsubmit.co/ajax/${encodeURIComponent(recipientEmail)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      },
      6000
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formError.hidden = true;

      // Silent bot trap
      const honey = form.querySelector('input[name="_honey"]');
      if (honey && honey.value.trim() !== '') {
        return;
      }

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

      // Build structured clinical enquiry message for WhatsApp / mailto fallback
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
      const ccParam = TEST_EMAIL ? `&cc=${encodeURIComponent(TEST_EMAIL)}` : '';
      const mailUrl = `mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent(mailSubject)}${ccParam}&body=${encodeURIComponent(messageText)}`;

      // Loading UI state
      if (submitBtn) submitBtn.disabled = true;
      if (submitBtnLabel) submitBtnLabel.textContent = 'SENDING ENQUIRY...';
      if (submitBtnIcon) submitBtnIcon.style.display = 'none';

      const payload = {
        'Full Name': fullName,
        'Hospital / Clinic': hospital,
        Designation: designation || 'Not specified',
        'Phone Number': phone,
        Email: email,
        City: city,
        'Enquiry Type': enquiryType,
        'Landing Page URL': window.location.href,
        _subject: mailSubject,
        _replyto: email,
        _template: 'table',
        _captcha: 'false',
      };

      const recipients = [OFFICIAL_EMAIL];
      if (TEST_EMAIL && TEST_EMAIL.toLowerCase() !== OFFICIAL_EMAIL.toLowerCase()) {
        recipients.push(TEST_EMAIL);
      }

      let delivered = false;
      try {
        // 1. Primary: Hostinger PHP Gmail SMTP endpoint (zero activation required)
        await sendViaPhpMailer({
          fullName,
          hospital,
          designation,
          phone,
          email,
          city,
          enquiryType,
          sourceUrl: window.location.href,
          _honey: '',
        });
        delivered = true;
      } catch (_) {
        // 2. Automatic fallback for non-PHP static hosting (GitHub Pages / Netlify / Vercel)
        try {
          const results = await Promise.allSettled(
            recipients.map((addr) => sendToFormSubmit(addr, payload))
          );
          delivered = results.some(
            (r) => r.status === 'fulfilled' && r.value && String(r.value.success) !== 'false'
          );
        } catch (__) {
          delivered = false;
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (submitBtnLabel) submitBtnLabel.textContent = 'REQUEST PRODUCT INFORMATION';
        if (submitBtnIcon) submitBtnIcon.style.display = '';
      }

      waSubmitLink.href = waUrl;
      mailSubmitLink.href = mailUrl;

      const safeName = escapeHtml(fullName);
      if (delivered) {
        // Meta Pixel Lead event — fires ONLY after confirmed successful submission
        if (typeof window.fbq === 'function') {
          window.fbq('track', 'Lead');
        }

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

        if (successTitle) successTitle.textContent = 'Enquiry Sent Successfully!';
        if (successMessage) {
          successMessage.innerHTML = `Thank you, <strong>${safeName}</strong>. Your MateRegen<sup>®</sup> enquiry has been sent to our clinical team at <strong>${OFFICIAL_EMAIL}</strong>. For an instant response, you can also connect on WhatsApp:`;
        }
        mailSubmitLink.hidden = true;
      } else {
        if (successTitle) successTitle.textContent = 'Complete Your Enquiry';
        if (successMessage) {
          successMessage.innerHTML = `Thank you, <strong>${safeName}</strong>. Please tap below to send your pre-filled enquiry directly via WhatsApp or your email app:`;
        }
        mailSubmitLink.hidden = false;
      }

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

  // =========================================================================
  // Clinician Testimonials Autoplay Slider + Lite YouTube Embed
  // =========================================================================
  const sliderRoot = document.getElementById('testimonialSlider');
  const sliderViewport = document.getElementById('testimonialViewport');
  const sliderTrack = document.getElementById('testimonialTrack');
  const sliderDots = document.getElementById('sliderDots');
  const sliderCounter = document.getElementById('sliderCounter');
  const prevBtn = document.getElementById('sliderPrev');
  const nextBtn = document.getElementById('sliderNext');

  if (sliderRoot && sliderTrack) {
    const slides = Array.from(sliderTrack.querySelectorAll('.testimonial-slide'));
    const total = slides.length;
    const AUTOPLAY_MS = 6500;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let currentIndex = 0;
    let timerId = null;
    let lockedByMedia = false;

    function pad2(n) {
      return String(n).padStart(2, '0');
    }

    function syncHeight() {
      if (!sliderViewport || !slides[currentIndex]) return;
      const h = slides[currentIndex].offsetHeight;
      if (h > 0) {
        sliderViewport.style.height = `${h}px`;
      }
    }

    function buildDots() {
      if (!sliderDots) return;
      sliderDots.innerHTML = '';
      slides.forEach((_, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'slider-dot' + (idx === currentIndex ? ' is-active' : '');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-label', `Go to testimonial ${idx + 1} of ${total}`);
        btn.setAttribute('aria-selected', String(idx === currentIndex));
        btn.addEventListener('click', () => goTo(idx, true));
        sliderDots.appendChild(btn);
      });
    }

    function updateUI() {
      sliderTrack.style.transform = `translateX(-${currentIndex * 100}%)`;
      syncHeight();
      if (sliderCounter) {
        sliderCounter.textContent = `${pad2(currentIndex + 1)} / ${pad2(total)}`;
      }
      if (sliderDots) {
        const dots = sliderDots.querySelectorAll('.slider-dot');
        dots.forEach((dot, idx) => {
          dot.classList.remove('is-active');
          // Force reflow so the CSS progress bar restarts cleanly on active slide
          if (idx === currentIndex) {
            void dot.offsetWidth;
            dot.classList.add('is-active');
          }
          dot.setAttribute('aria-selected', String(idx === currentIndex));
        });
      }
    }

    function stopAutoplay() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      sliderRoot.classList.add('is-paused');
    }

    function startAutoplay() {
      if (prefersReduced || lockedByMedia || total <= 1) return;
      stopAutoplay();
      sliderRoot.classList.remove('is-paused');
      timerId = setInterval(() => {
        currentIndex = (currentIndex + 1) % total;
        updateUI();
      }, AUTOPLAY_MS);
    }

    function goTo(index, userTriggered) {
      currentIndex = (index + total) % total;
      updateUI();
      if (userTriggered) {
        startAutoplay();
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', () => goTo(currentIndex - 1, true));
    if (nextBtn) nextBtn.addEventListener('click', () => goTo(currentIndex + 1, true));

    // Pause while hovering, focused, or reading expanded details
    sliderRoot.addEventListener('mouseenter', stopAutoplay);
    sliderRoot.addEventListener('mouseleave', startAutoplay);
    sliderRoot.addEventListener('focusin', stopAutoplay);
    sliderRoot.addEventListener('focusout', () => {
      if (!sliderRoot.contains(document.activeElement)) {
        startAutoplay();
      }
    });

    sliderRoot.querySelectorAll('details').forEach((det) => {
      det.addEventListener('toggle', () => {
        syncHeight();
        if (det.open) {
          lockedByMedia = true;
          stopAutoplay();
        } else {
          lockedByMedia = false;
          startAutoplay();
        }
      });
    });

    window.addEventListener('resize', syncHeight, { passive: true });
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(syncHeight);
      slides.forEach((slide) => ro.observe(slide));
    }

    // Touch swipe support on mobile
    let touchStartX = 0;
    let touchDeltaX = 0;
    sliderTrack.addEventListener(
      'touchstart',
      (e) => {
        touchStartX = e.touches[0].clientX;
        touchDeltaX = 0;
        stopAutoplay();
      },
      { passive: true }
    );
    sliderTrack.addEventListener(
      'touchmove',
      (e) => {
        touchDeltaX = e.touches[0].clientX - touchStartX;
      },
      { passive: true }
    );
    sliderTrack.addEventListener('touchend', () => {
      if (Math.abs(touchDeltaX) > 48) {
        goTo(touchDeltaX < 0 ? currentIndex + 1 : currentIndex - 1, true);
      } else {
        startAutoplay();
      }
    });

    // Click-to-play Lite YouTube Embed (pauses autoplay while video plays)
    sliderRoot.querySelectorAll('.yt-lite').forEach((card) => {
      const activate = () => {
        const ytId = card.getAttribute('data-yt-id');
        if (!ytId || card.dataset.loaded === '1') return;
        card.dataset.loaded = '1';
        lockedByMedia = true;
        stopAutoplay();
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0`;
        iframe.title = 'Expert Clinical Video — MateRegen® Gel';
        iframe.allow =
          'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        card.innerHTML = '';
        card.appendChild(iframe);
      };
      card.addEventListener('click', activate);
    });

    buildDots();
    updateUI();
    startAutoplay();
  }
})();

