// Racecourse Inn Hotel - shared behaviour for every page
(function () {
  // Header state on scroll
  const header = document.getElementById('top-bar');
  if (header) {
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Mobile menu
  const menuBtn = document.querySelector('.menu-btn');
  const navLinks = document.getElementById('nav-links');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    navLinks.addEventListener('click', e => {
      if (e.target.closest('a')) {
        navLinks.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Mark the current page in the navigation
  const here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') === here) a.classList.add('active');
  });

  // Scroll reveal
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // Quick availability bar on the home page: send the dates to the booking page
  const quick = document.getElementById('quick-booking');
  if (quick) {
    quick.addEventListener('submit', e => {
      e.preventDefault();
      const params = new URLSearchParams({
        in: document.getElementById('qb-in').value,
        out: document.getElementById('qb-out').value,
        guests: document.getElementById('qb-guests').value.charAt(0),
        room: document.getElementById('qb-room').value
      });
      window.location.href = 'booking.html?' + params.toString();
    });
  }

  // Booking page: fill the form from the query string, then show a confirmation
  const bookingForm = document.getElementById('booking-form');
  if (bookingForm) {
    const params = new URLSearchParams(location.search);
    const set = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
    set('b-in', params.get('in'));
    set('b-out', params.get('out'));
    set('b-guests', params.get('guests'));
    set('b-room', params.get('room'));

    const updateSummary = () => {
      const inVal = document.getElementById('b-in').value || 'Not set';
      const outVal = document.getElementById('b-out').value || 'Not set';
      document.getElementById('sum-in').textContent = inVal;
      document.getElementById('sum-out').textContent = outVal;
      document.getElementById('sum-room').textContent = document.getElementById('b-room').value;
      document.getElementById('sum-guests').textContent = document.getElementById('b-guests').value;
    };
    bookingForm.addEventListener('change', updateSummary);
    bookingForm.addEventListener('input', updateSummary);
    updateSummary();

    bookingForm.addEventListener('submit', e => {
      e.preventDefault();
      document.getElementById('booking-form-wrap').hidden = true;
      document.getElementById('booking-success').hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Contact form (front-end only; connect to a backend or form service)
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', e => {
      e.preventDefault();
      document.getElementById('form-note').textContent = 'Thank you. We will be in touch shortly.';
      e.target.reset();
    });
  }

  // Chat page (demo: replies locally; connect to a live chat service later)
  const chatForm = document.getElementById('chat-form');
  if (chatForm) {
    const chatBody = document.getElementById('chat-body');
    const addMsg = (text, who) => {
      const div = document.createElement('div');
      div.className = 'msg ' + who;
      div.textContent = text;
      chatBody.appendChild(div);
      chatBody.scrollTop = chatBody.scrollHeight;
    };
    const reply = text => {
      setTimeout(() => addMsg(text, 'bot'), 600);
    };
    const answers = {
      rooms: 'We have Standard Double rooms with premium bedding and a work desk, and Twin rooms for two. Would you like to book one?',
      breakfast: 'A continental breakfast is served daily from 7:00 AM to 10:00 AM, at no extra charge.',
      parking: 'Yes, we offer free self-parking on site.',
      checkin: 'Check-in starts at 2:00 PM and check-out is by 10:00 AM.',
      pets: 'Sorry, pets are not permitted at the hotel.'
    };
    const send = text => {
      addMsg(text, 'user');
      const lower = text.toLowerCase();
      let answer = 'Thank you for your message. A member of our team will reply shortly. For urgent matters, please call the front desk.';
      if (/room/.test(lower)) answer = answers.rooms;
      else if (/breakfast|food|eat/.test(lower)) answer = answers.breakfast;
      else if (/park/.test(lower)) answer = answers.parking;
      else if (/check|time/.test(lower)) answer = answers.checkin;
      else if (/pet|dog|cat/.test(lower)) answer = answers.pets;
      reply(answer);
    };
    chatForm.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      send(text);
    });
    document.querySelectorAll('.quick button').forEach(btn => {
      btn.addEventListener('click', () => send(btn.dataset.q));
    });
    // Support ?q= so other pages can open chat with a question
    const q = new URLSearchParams(location.search).get('q');
    if (q) send(q);
  }

  // Dining menu tabs (dining page only)
  const menuList = document.getElementById('menu-list');
  if (menuList) {
    const menus = {
      breakfast: [
        { name: 'Continental Breakfast', desc: 'Fresh fruit, bread, eggs and tea or coffee', tag: 'Included' },
        { name: 'Western Breakfast', desc: 'Served with a hot drink and fresh juice', tag: 'Ask at desk' }
      ],
      mains: [
        { name: 'Grilled Meat & Sides', desc: 'Seasoned and served with kachumbari and ugali', tag: 'Sample' },
        { name: 'Grilled Chicken', desc: 'Served with chips and a fresh salad', tag: 'Sample' },
        { name: 'Vegetable Stir-fry', desc: 'Seasonal vegetables with steamed rice', tag: 'Sample' }
      ],
      drinks: [
        { name: 'Fresh Juice', desc: 'Seasonal fruit, freshly pressed', tag: 'Sample' },
        { name: 'Coffee & Tea', desc: 'Freshly brewed', tag: 'Sample' }
      ]
    };
    const tabs = document.querySelectorAll('.tab');
    const render = key => {
      menuList.innerHTML = menus[key].map(item => `
        <div class="menu-item">
          <div><h4>${item.name}</h4><small>${item.desc}</small></div>
          <div class="tag">${item.tag}</div>
        </div>`).join('');
    };
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.setAttribute('aria-selected', 'false'));
      tab.setAttribute('aria-selected', 'true');
      render(tab.dataset.tab);
    }));
    render('breakfast');
  }

  // Booking modal links on pages that use them
  document.querySelectorAll('[data-go-booking]').forEach(btn => {
    btn.addEventListener('click', () => { window.location.href = 'booking.html'; });
  });

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
