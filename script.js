/* ==========================================================================
   Hastra Healthcare — MateRegen® Landing Page Interactions
   ========================================================================== */

(function () {
  'use strict';

  const WHATSAPP_NUMBER = '917012461442';
  const OFFICIAL_EMAIL = 'info@hastrahealth.com';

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

