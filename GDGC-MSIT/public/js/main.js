/* GDGC MSIT — shared frontend logic: theme, nav, reveal, counters, FAQ, toast, auth state,
   plus: scroll progress bar, card tilt, mouse blobs, back-to-top (added later) */
(function () {
  // ---------- Theme (working light/dark toggle, persisted) ----------
  const saved = localStorage.getItem('gdgc-theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);

  function themeIcon() {
    return theme === 'dark' ? '☀️' : '🌙';
  }
  function syncToggleLabels() {
    document.querySelectorAll('.theme-toggle').forEach(btn => {
      btn.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', 'Toggle light / dark mode');
      btn.title = 'Toggle light / dark mode';
    });
  }
  syncToggleLabels();

  document.addEventListener('click', function (e) {
    const btn = e.target.closest('.theme-toggle');
    if (!btn) return;
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('gdgc-theme', next);
    syncToggleLabels();
    showToast(next === 'dark' ? '🌙 Dark mode on' : '☀️ Light mode on');
  });

  // ---------- Scroll progress bar (NEW) ----------
  (function scrollProgress() {
    try {
      const bar = document.createElement('div');
      bar.id = 'scroll-progress';
      document.body.prepend(bar);
      const update = () => {
        const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrolled = height > 0 ? (window.scrollY / height) * 100 : 0;
        bar.style.width = Math.min(Math.max(scrolled, 0), 100) + '%';
      };
      window.addEventListener('scroll', update, { passive: true });
      update();
    } catch (e) {}
  })();

  // ---------- Mobile menu ----------
  const burger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  if (burger && mobileMenu) {
    burger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => mobileMenu.classList.remove('open')));
  }

  // ---------- Reveal on scroll ----------
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('visible'));
  }

  // ---------- Animated counters ----------
  const counters = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window && counters.length) {
    const io2 = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        io2.unobserve(en.target);
        const target = parseInt(en.target.getAttribute('data-count'), 10);
        const suffix = en.target.getAttribute('data-suffix') || '';
        const start = performance.now(), dur = 1500;
        (function tick(now) {
          const p = Math.min((now - start) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          en.target.textContent = Math.round(target * eased) + suffix;
          if (p < 1) requestAnimationFrame(tick);
        })(start);
      });
    }, { threshold: 0.4 });
    counters.forEach(c => io2.observe(c));
  }

  // ---------- Progress bars in hero ----------
  setTimeout(() => {
    document.querySelectorAll('.progress i[data-w]').forEach(el => { el.style.width = el.getAttribute('data-w') + '%'; });
  }, 500);

  // ---------- FAQ accordion ----------
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-q');
    const a = item.querySelector('.faq-a');
    if (!q || !a) return;
    q.addEventListener('click', () => {
      const open = item.classList.toggle('open');
      a.style.maxHeight = open ? a.scrollHeight + 'px' : '0px';
      q.closest('.faq-list') && document.querySelectorAll('.faq-item.open').forEach(other => {
        if (other !== item) { other.classList.remove('open'); other.querySelector('.faq-a').style.maxHeight = '0px'; }
      });
    });
  });

  // ---------- Toast ----------
  window.showToast = function (msg, isError) {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast'; t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 3400);
  };

  // ---------- Card tilt on hover (NEW) ----------
  (function cardTilt() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -4;
        const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 4;
        card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
        card.style.transition = 'transform 0.1s ease-out';
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
        card.style.transition = 'transform 0.35s ease';
      });
    });
  })();

  // ---------- Hero blobs follow mouse (NEW) ----------
  (function parallaxBlobs() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const hero = document.querySelector('.hero');
    if (!hero) return;
    const blobs = hero.querySelectorAll('.blob');
    if (!blobs.length) return;
    hero.addEventListener('mousemove', (e) => {
      const rect = hero.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      blobs.forEach((blob, i) => {
        const speed = (i + 1) * 14;
        blob.style.translate = `${x * speed}px ${y * speed}px`;
      });
    });
  })();

  // ---------- Back to top button (NEW) ----------
  (function backToTop() {
    const btn = document.createElement('button');
    btn.id = 'back-to-top';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Back to top');
    btn.textContent = '⬆';
    document.body.appendChild(btn);
    window.addEventListener('scroll', () => {
      btn.style.display = window.scrollY > 500 ? 'flex' : 'none';
    }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  })();

  // ---------- Auth helpers used by auth pages ----------
  window.GDGC = {
    getToken: () => localStorage.getItem('gdgc_token'),
    getUser: () => { try { return JSON.parse(localStorage.getItem('gdgc_user') || 'null'); } catch (_) { return null; } },
    setSession(token, user) {
      localStorage.setItem('gdgc_token', token);
      localStorage.setItem('gdgc_user', JSON.stringify(user));
    },
    clearSession() {
      localStorage.removeItem('gdgc_token');
      localStorage.removeItem('gdgc_user');
    },
    async api(path, options = {}) {
      const token = this.getToken();
      const res = await fetch(path, {
        headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, options.headers || {}),
        ...options
      });
      let data = {};
      try { data = await res.json(); } catch (_) {}
      if (!res.ok) throw new Error(data.error || 'Request failed. Please try again.');
      return data;
    }
  };

  // ---------- Nav auth button state (landing page) ----------
  const authSlot = document.getElementById('navAuthSlot');
  const user = window.GDGC.getUser();
  if (authSlot) {
    if (user) {
      const dash = user.role === 'admin' ? '/admin' : '/member-dashboard';
      const dashLabel = user.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard';
      authSlot.innerHTML = `<a class="btn btn-grad btn-sm" href="${dash}">${dashLabel}</a>
        <button class="btn btn-outline btn-sm" id="navLogout" type="button">Logout</button>`;
      const lo = document.getElementById('navLogout');
      if (lo) lo.addEventListener('click', () => {
        window.GDGC.clearSession();
        showToast('👋 Logged out. See you soon!');
        setTimeout(() => location.reload(), 500);
      });
    } else {
      authSlot.innerHTML = `<a class="btn btn-outline btn-sm" href="/login">Login</a>
        <a class="btn btn-primary btn-sm" href="/register">Join GDGC</a>`;
    }
  }
  const mobileAuth = document.getElementById('mobileAuthSlot');
  if (mobileAuth && user) {
    const dash = user.role === 'admin' ? '/admin' : '/member-dashboard';
    mobileAuth.innerHTML = `<a href="${dash}">${user.role === 'admin' ? 'Admin Dashboard' : 'My Dashboard'}</a>
      <a href="#" id="mobileLogout">Logout</a>`;
    const ml = document.getElementById('mobileLogout');
    if (ml) ml.addEventListener('click', e => { e.preventDefault(); window.GDGC.clearSession(); location.reload(); });
  }

  // ---------- Live member count on landing page ----------
  const liveCountEls = document.querySelectorAll('[data-live-members]');
  if (liveCountEls.length) {
    fetch('/api/stats').then(r => r.json()).then(d => {
      liveCountEls.forEach(el => { el.textContent = (d.totalMembers || 0) + '+'; });
    }).catch(() => {});
  }
})();
