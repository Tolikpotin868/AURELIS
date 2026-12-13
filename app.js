/* =========================================================
   AURELIS — interface behaviour
   ========================================================= */
import { initScene } from './scene.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGSAP = typeof window.gsap !== 'undefined';
const hasScrollTrigger = typeof window.ScrollTrigger !== 'undefined';

if (hasGSAP && hasScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
}

/* ---------------------------------------------------------
   Smooth scroll (Lenis) — skipped when reduced motion
   --------------------------------------------------------- */
let lenis = null;

if (window.Lenis && !reduceMotion) {
  lenis = new Lenis({
    autoRaf: false,
    anchors: { offset: -90 },
    stopInertiaOnNavigate: true
  });

  if (hasGSAP) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }
}

/* ---------------------------------------------------------
   Scroll progress + header state
   --------------------------------------------------------- */
const progressBar = document.querySelector('[data-progress]');
const header = document.querySelector('[data-header]');
const navLinks = document.querySelectorAll('.nav a');
const burger = document.querySelector('[data-burger]');
let lastY = window.scrollY;
let ticking = false;

function onScrollFrame() {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

  if (progressBar) {
    progressBar.style.transform = `scaleX(${progress})`;
  }

  if (header) {
    header.classList.toggle('is-scrolled', y > 40);

    const goingDown = y > lastY;
    if (goingDown && y > 480 && !document.body.classList.contains('nav-open')) {
      header.classList.add('is-hidden');
    } else if (!goingDown) {
      header.classList.remove('is-hidden');
    }
  }

  lastY = y;
  ticking = false;
}

function requestScrollUpdate() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(onScrollFrame);
  }
}

window.addEventListener('scroll', requestScrollUpdate, { passive: true });
window.addEventListener('resize', requestScrollUpdate);
onScrollFrame();

/* ---------------------------------------------------------
   Mobile navigation
   --------------------------------------------------------- */
function closeNav() {
  document.body.classList.remove('nav-open');
  if (burger) burger.setAttribute('aria-expanded', 'false');
  if (lenis) lenis.start();
}

if (burger) {
  burger.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    burger.setAttribute('aria-expanded', String(open));
    if (open) {
      header?.classList.remove('is-hidden');
      if (lenis) lenis.stop();
    } else if (lenis) {
      lenis.start();
    }
  });
}

navLinks.forEach((link) => link.addEventListener('click', closeNav));

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNav();
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 900) closeNav();
});

/* ---------------------------------------------------------
   GSAP motion
   --------------------------------------------------------- */
function countUp(element) {
  const target = Number(element.dataset.count || 0);
  if (!Number.isFinite(target)) return;
  element.textContent = '0';

  /* Anime.js drives the numbers; GSAP stays in charge of scroll motion */
  if (window.anime && typeof window.anime.animate === 'function') {
    const state = { value: 0 };
    anime.animate(state, {
      value: target,
      duration: 1600,
      ease: 'out(2)',
      onUpdate: () => {
        element.textContent = String(Math.round(state.value));
      },
      onComplete: () => {
        element.textContent = String(target);
      }
    });
    return;
  }

  const state = { value: 0 };
  gsap.to(state, {
    value: target,
    duration: 1.6,
    ease: 'power2.out',
    onUpdate: () => {
      element.textContent = String(Math.round(state.value));
    },
    onComplete: () => {
      element.textContent = String(target);
    }
  });
}

function initMotion() {
  if (!hasGSAP || !hasScrollTrigger) return;

  /* Reduced motion is a calmer version of the same choreography:
     elements fade in place instead of travelling, nothing slides. */
  const speed = reduceMotion ? 0.65 : 1;
  const travel = reduceMotion ? 6 : 18;

  /* Hero intro
     fromTo with explicit end values: a plain from() tween could capture the
     start values as its end state during first paint, leaving the hero hidden. */
  const intro = gsap.timeline({
    defaults: { ease: 'power3.out' },
    /* starts as the CSS loader begins to dissolve */
    delay: reduceMotion ? 0.8 : 1
  });

  intro
    .fromTo('.header .logo, .header .nav, .header .header__cta',
      { y: reduceMotion ? -4 : -16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7 * speed, stagger: 0.06 * speed })
    .fromTo('.hero__eyebrow',
      { y: travel, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7 * speed }, 0.1)
    .fromTo('.hero__title .line > span',
      { yPercent: reduceMotion ? 0 : 115, opacity: reduceMotion ? 0 : 1 },
      { yPercent: 0, opacity: 1, duration: 1.15 * speed, stagger: 0.12 * speed }, 0.15)
    .fromTo('.hero__lead',
      { y: travel, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8 * speed }, '-=0.4')
    .fromTo('.hero__actions .btn',
      { y: travel, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7 * speed, stagger: 0.08 * speed }, '-=0.45')
    .fromTo('.hero__meta div',
      { y: travel, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7 * speed, stagger: 0.08 * speed }, '-=0.4')
    .fromTo('.hero__cue',
      { opacity: 0 },
      { opacity: 1, duration: 0.6 * speed }, '-=0.3');

  /* Counter values */
  const counters = gsap.utils.toArray('[data-count]');
  const heroCounters = counters.filter((el) => el.closest('.hero'));
  const pageCounters = counters.filter((el) => !el.closest('.hero'));

  /* the hero numbers wait for the intro to finish so the count is visible */
  heroCounters.forEach((el) => {
    el.textContent = '0';
  });
  intro.eventCallback('onComplete', () => {
    heroCounters.forEach((el) => countUp(el));
  });

  pageCounters.forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => countUp(el)
    });
  });

  /* Reveal on scroll */
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: reduceMotion ? 0 : 30,
      opacity: 0,
      duration: reduceMotion ? 0.55 : 0.95,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 88%',
        once: true
      }
    });
  });

  /* Project artwork parallax — skipped when motion is reduced */
  if (!reduceMotion) {
    gsap.utils.toArray('.project__art img').forEach((img) => {
      gsap.fromTo(img, { yPercent: -3, scale: 1.06 }, {
        yPercent: 3,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: {
          trigger: img.closest('.project'),
          start: 'top bottom',
          end: 'bottom top',
          scrub: true
        }
      });
    });
  }

  /* font metrics change the layout: recalculate trigger positions once fonts land */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
}

initMotion();

/* ---------------------------------------------------------
   3D scene
   --------------------------------------------------------- */
try {
  initScene(document.getElementById('scene'));
} catch (error) {
  console.warn('3D scene unavailable:', error);
  const canvas = document.getElementById('scene');
  if (canvas) canvas.style.display = 'none';
}

/* ---------------------------------------------------------
   Contact form (no backend — opens mail client)
   --------------------------------------------------------- */
const form = document.querySelector('[data-form]');

if (form) {
  const status = form.querySelector('[data-status]');
  const fields = {
    name: form.querySelector('#name'),
    email: form.querySelector('#email'),
    message: form.querySelector('#message')
  };

  const setError = (key, message) => {
    const field = fields[key];
    const error = form.querySelector(`[data-error="${key}"]`);
    if (field) field.setAttribute('aria-invalid', 'true');
    if (error) error.textContent = message;
  };

  const clearErrors = () => {
    Object.entries(fields).forEach(([key, field]) => {
      field?.removeAttribute('aria-invalid');
      const error = form.querySelector(`[data-error="${key}"]`);
      if (error) error.textContent = '';
    });
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearErrors();

    const name = fields.name.value.trim();
    const email = fields.email.value.trim();
    const message = fields.message.value.trim();
    let firstInvalid = null;

    if (!name) {
      setError('name', 'Напишите, как к вам обращаться');
      firstInvalid = firstInvalid || fields.name;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setError('email', 'Проверьте адрес — похоже, там опечатка');
      firstInvalid = firstInvalid || fields.email;
    }

    if (message.length < 5) {
      setError('message', 'Пары слов о проекте будет достаточно');
      firstInvalid = firstInvalid || fields.message;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      if (status) {
        status.textContent = 'Проверьте выделенные поля.';
        status.className = 'form__status is-err';
      }
      return;
    }

    const subject = encodeURIComponent(`Заявка с сайта AURELIS — ${name}`);
    const body = encodeURIComponent(`Имя: ${name}\nEmail: ${email}\n\nО проекте:\n${message}`);
    const mailto = `mailto:hello@aurelis.studio?subject=${subject}&body=${body}`;

    if (status) {
      status.textContent = 'Открываем почтовый клиент — останется нажать «Отправить».';
      status.className = 'form__status is-ok';
    }

    window.location.href = mailto;
  });
}
