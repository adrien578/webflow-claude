/*! cv-site.js — animations des blocs Covalt (Webflow natif). Vanilla JS, sans dépendance.
 * Chaque bloc s'active via data-cv-anim : reveal, marquee, faq, rdv, comparateur, process, depot-projet.
 * Témoignages : chaque section .cv-tq (CV Témoignages) est initialisée seule.
 * Guides pratiques : guide (modèle /guide/…), guide-logos, guides (page liste : filtres, recherche).
 * Blog : article (modèle /blog/…), blog (page liste : filtres, recherche, charger plus) ; dates en français sur [data-cv-date] ;
 *   lead-magnet (encart « guide à recevoir » placé dans le texte de l'article, formulaire HubSpot en popup).
 * Site (refonte) : header [data-cv-hd] (menus, mobile, langue FR / EN), footer [data-cv-ft], popup rendez-vous [data-cv-rdvp].
 * Sans JS ou avec prefers-reduced-motion, la page garde l'état final statique livré par Webflow.
 */
(function () {
  'use strict';
  if (window.cvSite) return;
  window.cvSite = true;

  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BLUE = '#007AA3', TINT = '#EEF6F9', TBD = '#B8D8E6', DARK = '#005A78';
  var BONE = 'var(--_covalt-tokens---cv-bone, #F5F7F5)', POLAR = 'var(--_covalt-tokens---cv-polar, #DCE2DF)';
  var INK = 'var(--_covalt-tokens---cv-encre, #081412)', T2 = 'var(--_covalt-tokens---cv-texte-secondaire, #4A5550)';
  var T3 = 'var(--_covalt-tokens---cv-texte-tertiaire, #6E7873)';
  var CURVE = 'cubic-bezier(.2,0,0,1)';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  // Header du site : nouveau header de la refonte [data-cv-hd] en priorité, sinon l'ancien .navbar.
  function navEl() { return $('[data-cv-hd]') || $('.navbar'); }
  /* Chaque bloc n'est activé qu'une fois, même si le script est chargé deux fois (aperçu Webflow). */
  function anims(name) {
    return $$('[data-cv-anim="' + name + '"]').filter(function (el) {
      if (el.hasAttribute('data-cv-pret')) return false;
      el.setAttribute('data-cv-pret', ''); return true;
    });
  }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function css(el, o) { if (el) for (var k in o) el.style[k] = o[k]; }
  function txt(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function fr(n) { return Math.round(n).toLocaleString('fr-FR').replace(/[  ]/g, ' '); }

  // Enveloppe un élément dans une grille 0fr/1fr pour le replier sans connaître sa hauteur.
  function fold(el, dur) {
    var outer = document.createElement('div'), inner = document.createElement('div');
    css(outer, { display: 'grid', gridTemplateRows: '1fr', transition: 'grid-template-rows ' + dur + 'ms ' + CURVE });
    css(inner, { overflow: 'hidden', minHeight: '0' });
    el.parentNode.insertBefore(outer, el);
    inner.appendChild(el); outer.appendChild(inner);
    return outer;
  }

  // Lance cb(true/false) selon la visibilité du bloc.
  function watch(el, threshold, cb) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { cb(es[0].isIntersecting); }, { threshold: threshold }).observe(el);
  }

  // Horloge 100 ms : tick() n'est appelé que si running() est vrai.
  function clock(running, tick) { setInterval(function () { if (running()) tick(); }, 100); }

  /* reveal : opacité 0 → 1 et translateY(24px) → 0, 900 ms, seuil 0,12, délai data-cv-delay. */
  function reveal() {
    var els = anims('reveal');
    if (REDUCE || !els.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        css(e.target, { opacity: '1', transform: 'none' });
        io.unobserve(e.target);
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) {
      css(el, {
        opacity: '0', transform: 'translateY(24px)',
        transition: 'opacity 900ms ' + CURVE + ', transform 900ms ' + CURVE,
        transitionDelay: (el.getAttribute('data-cv-delay') || 0) + 'ms'
      });
      io.observe(el);
    });
  }

  /* marquee : liste dupliquée, translateX(-50%) en 40 s, pause au survol. */
  function marquee() {
    anims('marquee').forEach(function (root) {
      var track = root.firstElementChild, group = track && track.firstElementChild;
      if (REDUCE || !group || !track.animate) return;
      var copy = group.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      $$('img', copy).forEach(function (i) { i.alt = ''; });
      track.appendChild(copy);
      var ms = +root.getAttribute('data-cv-ms') || 40000, mm = +root.getAttribute('data-cv-ms-mobile');
      if (mm && window.innerWidth < 768) ms = mm;
      var a = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: ms, iterations: Infinity });
      root.addEventListener('mouseenter', function () { a.pause(); });
      root.addEventListener('mouseleave', function () { a.play(); });
      watch(root, 0, function (v) { v ? a.play() : a.pause(); });
    });
  }

  /* faq : accordéon, première question ouverte, une seule ouverte à la fois. */
  function faq() {
    var lists = [];
    $$('.cv-faq-item').forEach(function (it) { if (lists.indexOf(it.parentNode) < 0) lists.push(it.parentNode); });
    lists.forEach(function (list, n) {
      var items = $$('.cv-faq-item', list).filter(function (it) { return it.parentNode === list; });
      var open = 0;
      function render() {
        items.forEach(function (it, i) {
          var on = i === open, q = $('.cv-faq-question', it), r = $('.cv-faq-reponse', it), ic = $('.cv-faq-icone', it);
          if (r) r.style.gridTemplateRows = on ? '1fr' : '0fr';
          if (ic) ic.style.transform = on ? 'rotate(45deg)' : 'none';
          if (q) q.setAttribute('aria-expanded', on ? 'true' : 'false');
          if (r) r.setAttribute('aria-hidden', on ? 'false' : 'true');
        });
      }
      items.forEach(function (it, i) {
        var q = $('.cv-faq-question', it), r = $('.cv-faq-reponse', it);
        if (!q || !r) return;
        r.id = r.id || 'cv-faq-' + n + '-' + i;
        q.setAttribute('aria-controls', r.id);
        if (REDUCE) r.style.transition = 'none';
        q.addEventListener('click', function () { open = open === i ? -1 : i; render(); });
      });
      render();
    });
  }

  /* Suivi des sources : recopie les UTM / gclid de la page sur une URL de prise de rendez-vous,
     plus la page d'origine et le cookie HubSpot (comme le code d'intégration officiel HubSpot). */
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  function suivi(href) {
    try {
      var u = new URL(href, location.href), p = new URLSearchParams(location.search);
      UTM.forEach(function (k) { if (p.get(k)) u.searchParams.set(k, p.get(k)); });
      if (u.searchParams.get('embed')) {
        u.searchParams.set('parentHubspotUrl', location.href);
        var utk = document.cookie.match(/(?:^|;\s*)hubspotutk=([^;]+)/);
        if (utk) u.searchParams.set('parentHubspotUtk', decodeURIComponent(utk[1]));
      }
      return u.toString();
    } catch (e) { return href; }
  }

  /* Hauteur envoyée par le calendrier HubSpot (postMessage). */
  function hauteur(frame) {
    window.addEventListener('message', function (e) {
      if (e.source !== frame.contentWindow) return;
      var h = e.data && (e.data.height || e.data.meetingsHeight);
      if (h > 200) frame.style.height = h + 'px';
    });
  }

  /* rdv sans formulaire : calendrier HubSpot intégré directement dans [data-cv-calendrier],
     chargé à l'approche du bloc ; le lien de secours (sans JS) est alors masqué. */
  function calendrier(root, tpl) {
    var box = $('[data-cv-calendrier]', root) || $('.cv-rdv-carte', root) || root, secours = $('a', box);
    var url = suivi(tpl.replace(/([?&])email=\{email\}&?/, '$1').replace(/[?&]$/, ''));
    var frame = document.createElement('iframe');
    frame.title = root.getAttribute('data-cv-titre') || 'Choisir un créneau avec un expert Loan Connect';
    css(frame, { width: '100%', height: '680px', border: '0', display: 'block' });
    hauteur(frame);
    function charger() {
      if (frame.src || $('iframe', root)) return;
      frame.src = url;
      if (secours) secours.style.display = 'none';
      box.appendChild(frame);
    }
    if (!('IntersectionObserver' in window)) return charger();
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); charger(); }
    }, { rootMargin: '600px 0px' });
    io.observe(root);
  }

  /* rdv : formulaire e-mail, puis iframe HubSpot (data-cv-url, {email} encodé), UTM transmis.
     Sans formulaire dans le bloc : calendrier intégré directement (voir calendrier()). */
  function rdv() {
    anims('rdv').forEach(function (root) {
      var form = $('form', root), input = form && $('input[type="email"]', form), tpl = root.getAttribute('data-cv-url');
      if (!tpl) return;
      $$('a[href*="/meetings/"]', root).forEach(function (a) { a.href = suivi(a.href); });
      if (!form) return calendrier(root, tpl);
      if (!input) return;
      var cal = document.createElement('div'), bar = document.createElement('div'), mail = document.createElement('span');
      var back = document.createElement('button'), frame = document.createElement('iframe');
      css(cal, { display: 'none', flexDirection: 'column', width: '100%', maxWidth: '720px', background: '#fff', borderRadius: '4px', overflow: 'hidden' });
      css(bar, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '14px 20px', borderBottom: '1px solid ' + POLAR, color: INK });
      css(mail, { fontSize: '13px', color: T2 });
      back.type = 'button'; back.textContent = 'Modifier';
      css(back, { background: 'none', border: '0', padding: '0', font: 'inherit', fontSize: '13px', fontWeight: '500', color: DARK, cursor: 'pointer' });
      frame.title = 'Choisir un créneau avec un expert Loan Connect';
      css(frame, { width: '100%', height: '680px', border: '0', display: 'block' });
      bar.appendChild(mail); bar.appendChild(back); cal.appendChild(bar); cal.appendChild(frame); root.appendChild(cal);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (form.checkValidity && !form.checkValidity()) { form.reportValidity && form.reportValidity(); return; }
        var v = input.value.trim();
        mail.textContent = v;
        frame.src = suivi(tpl.replace('{email}', encodeURIComponent(v)));
        form.style.display = 'none'; cal.style.display = 'flex';
      });
      back.addEventListener('click', function () { cal.style.display = 'none'; form.style.display = ''; input.focus(); });
      hauteur(frame);
    });
  }

  /* comparateur : scénarios « montant|durée|secteur|mois|fiducie|garantie1 ; … », toutes les 3,6 s, fondu 250 ms. */
  function comparateur() {
    anims('comparateur').forEach(function (root) {
      var S = (root.getAttribute('data-cv-scenarios') || '').split(';').map(function (s) {
        var p = s.split('|');
        return p.length < 6 ? null : { m: p[0].trim(), d: p[1].trim(), a: p[2].trim(), n: +p[3], f: +p[4], g: +p[5] };
      }).filter(Boolean);
      if (!S.length) return;
      var fields = $$('.cv-comp-champs .cv-comp-champ-valeur', root), rows = $$('.cv-comp-ligne', root);
      var dotsBox = $('.cv-comp-points', root), dots = dotsBox ? $$('.cv-comp-point', dotsBox) : [];
      var max = Math.max.apply(null, S.map(function (x) { return x.f; }));
      var fade = fields.concat(rows.map(function (r) { return $('.cv-comp-ligne-droite', r); })).filter(Boolean);
      while (dotsBox && dots.length && dots.length < S.length) {
        var d = dots[dots.length - 1].cloneNode(true); d.classList.remove('cv-comp-point--actif'); dotsBox.appendChild(d); dots.push(d);
      }
      if (!REDUCE) fade.forEach(function (el) { el.style.transition = 'opacity 250ms ease'; });
      var i = 0;
      function show() {
        var c = S[i], costs = [c.g, c.f];
        txt(fields[0], c.m); txt(fields[1], c.d); txt(fields[2], c.a);
        rows.forEach(function (r, k) {
          var v = costs[k]; if (v == null) return;
          txt($('.cv-pp-cout', r), fr(v) + ' €/an');
          txt($('.cv-comp-ligne-droite .cv-comp-petit', r), fr(v * c.n / 12) + ' € sur ' + c.d);
          var b = $('.cv-comp-barre-plein', r); if (b) b.style.width = (v / max * 100) + '%';
        });
        dots.forEach(function (dt, k) { dt.classList.toggle('cv-comp-point--actif', k === i); });
      }
      show();
      if (REDUCE || S.length < 2) return;
      var vis = false;
      watch(root, 0.2, function (v) { vis = v; });
      setInterval(function () {
        if (!vis) return;
        fade.forEach(function (el) { el.style.opacity = '0'; });
        setTimeout(function () { i = (i + 1) % S.length; show(); fade.forEach(function (el) { el.style.opacity = '1'; }); }, 250);
      }, 3600);
    });
  }

  /* process : 4 étapes de 5,5 s, barre de 2 px, clic = étape figée, pause au survol de l'illustration. */
  var PDUR = 5500;
  function rise(el, on, y) {
    css(el, { opacity: on ? '1' : '0', transform: on ? 'none' : 'translateY(' + (y || 8) + 'px)' });
  }
  function processScreens(box) {
    var P = $$('[data-cv-panneau]', box).sort(function (a, b) { return a.getAttribute('data-cv-panneau') - b.getAttribute('data-cv-panneau'); });
    var p1 = P[0], p2 = P[1], p3 = P[2], p4 = P[3];
    var f1 = p1 ? $$('.cv-pp-champs .cv-depot-champ-valeur', p1) : [], v1 = f1.map(function (e) { return e.textContent; });
    var docs = p1 ? $$('.cv-pp-doc', p1) : [], btn1 = p1 && $('.cv-pp-bouton', p1);
    var o2 = p2 ? $$('.cv-pp-option', p2) : [];
    var scan = p3 && $('.cv-pp-barre .cv-pp-jauge-plein', p3), lab3 = p3 && $('.cv-pp-scan-tete .cv-pp-resume', p3);
    var st3 = p3 && $('.cv-pp-scan-tete .cv-depot-statut', p3), not3 = p3 && $('.cv-notif', p3);
    var m4 = p4 ? $$('.cv-pp-msg', p4) : [], end4 = p4 && $('.cv-pp-fin', p4);
    var st3txt = st3 && st3.lastElementChild;
    if (!REDUCE) {
      var tr = 'opacity 350ms ease, transform 450ms ' + CURVE;
      o2.concat(m4, [end4]).forEach(function (e) { if (e) e.style.transition = tr + ', background-color 400ms, border-color 400ms'; });
      f1.forEach(function (e) { e.style.transition = 'border-color 300ms'; });
      docs.forEach(function (d) {
        var j = $('.cv-pp-jauge-plein', d), c = $('.cv-pp-coche', d);
        if (j) j.style.transition = 'width 500ms cubic-bezier(.2,.7,.2,1)';
        if (c) c.style.transition = 'background-color 300ms';
      });
      if (btn1) btn1.style.transition = 'background-color 300ms, color 300ms';
      if (scan) scan.style.transition = 'width 120ms linear';
      if (not3) css(not3, { transformOrigin: 'left bottom', transition: 'opacity 400ms, transform 600ms cubic-bezier(.3,1.4,.5,1)' });
    }
    return function (s, t) {
      P.forEach(function (p, k) { p.classList.toggle('cv-pp--cache', k !== s); });
      function on(ms) { return t >= ms; }
      if (s === 0) {
        [300, 700, 1100].forEach(function (at, k) {
          if (!f1[k]) return;
          txt(f1[k], on(at) ? v1[k] : '');
          f1[k].style.borderColor = on(at) ? TBD : '';
        });
        [1500, 2100, 2700].forEach(function (at, k) {
          var d = docs[k]; if (!d) return;
          var j = $('.cv-pp-jauge-plein', d), c = $('.cv-pp-coche', d);
          if (j) j.style.width = (on(at) ? 100 : on(at - 500) ? 45 : 0) + '%';
          if (c) c.style.backgroundColor = on(at) ? BLUE : '#DCE2DF';
        });
        if (btn1) {
          txt(btn1, on(3600) ? 'Projet envoyé ✓' : 'Mettre en ligne');
          css(btn1, { backgroundColor: on(3300) ? BLUE : BONE, color: on(3300) ? '#fff' : T3 });
        }
      } else if (s === 1) {
        [300, 650, 1000].forEach(function (at, k) { if (o2[k]) rise(o2[k], on(at)); });
        if (o2[1]) {
          o2[1].classList.toggle('cv-pp-option--reco', on(2200));
          var r = $('.cv-pp-reco', o2[1]); if (r) r.style.opacity = on(2200) ? '1' : '0';
        }
      } else if (s === 2) {
        var k3 = clamp((t - 200) / 1600);
        if (scan) scan.style.width = (ease(k3) * 100).toFixed(1) + '%';
        txt(lab3, k3 < 1 ? 'Présentation du dossier aux prêteurs…' : 'Dossier présenté aux prêteurs');
        txt(st3txt, k3 < 1 ? 'En cours' : 'Présenté');
        if (not3) css(not3, { opacity: on(2200) ? '1' : '0', transform: on(2200) ? 'none' : 'translateY(16px) scale(.92)' });
      } else if (s === 3) {
        [300, 1500, 2700].forEach(function (at, k) { if (m4[k]) rise(m4[k], on(at)); });
        if (end4) rise(end4, on(3800));
      }
    };
  }
  function process() {
    anims('process').forEach(function (list) {
      var steps = $$('.cv-process-etape', list);
      if (!steps.length) return;
      var section = list.closest('section') || list.parentNode;
      var box = $('[data-cv-anim="process-ecrans"]', section);
      var screens = box ? processScreens(box) : function () {};
      var hover = box && (box.closest('.cv-aplat') || box);
      var s = 0, t = REDUCE ? PDUR : 0, lock = false, paused = false, vis = false;
      steps.forEach(function (st, i) {
        var body = $('.cv-process-corps', st);
        st.setAttribute('role', 'button'); st.setAttribute('tabindex', '0');
        if (body) { body.id = body.id || 'cv-process-' + i; st.setAttribute('aria-controls', body.id); }
        if (REDUCE) { st.style.transition = 'none'; if (body) body.style.transition = 'none'; }
        function pick() { s = i; t = REDUCE ? PDUR : 0; lock = true; render(); }
        st.addEventListener('click', pick);
        st.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      function render() {
        steps.forEach(function (st, i) {
          var on = i === s, body = $('.cv-process-corps', st), bar = $('.cv-process-barre', st);
          st.style.opacity = on ? '1' : '0.45';
          st.setAttribute('aria-expanded', on ? 'true' : 'false');
          if (body) body.style.gridTemplateRows = on ? '1fr' : '0fr';
          if (bar) bar.style.width = on ? (lock || REDUCE ? 100 : (t / PDUR * 100).toFixed(1)) + '%' : '0%';
        });
        screens(s, t);
      }
      if (hover) {
        hover.addEventListener('mouseenter', function () { paused = true; });
        hover.addEventListener('mouseleave', function () { paused = false; });
      }
      watch(section, 0.3, function (v) { vis = v; });
      render();
      if (REDUCE) return;
      clock(function () { return vis && !paused; }, function () {
        if (lock) { if (t < PDUR) t = Math.min(PDUR, t + 100); else return; }
        else if (t + 100 >= PDUR) { t = 0; s = (s + 1) % steps.length; }
        else t += 100;
        render();
      });
    });
  }

  /* depot-projet : boucle de 9,5 s du hero (remplissage, envoi, mise en ligne, Security Package, notification). */
  var LOOP = 9500, FROZEN = 9000;
  var WIN = [[200, 600], [700, 1000], [1100, 1400], [1500, 1800]], POS = [[22, 22], [72, 22], [22, 52], [72, 52]];
  function depot() {
    anims('depot-projet').forEach(function (root) {
      var stage = root.closest('.cv-aplat') || root.parentNode;
      var notif = $('.cv-notif', stage), status = $('.cv-depot-statut', root);
      var form = $('.cv-depot-form', root), body = form && $('.cv-depot-form-corps', form);
      var vals = $$('.cv-depot-champ-valeur', root), full = vals.map(function (e) { return e.textContent; });
      var list = vals.map(function (e) { return e.hasAttribute('data-cv-liste'); });
      var btn = $('.cv-depot-envoi', root), ok = $('.cv-depot-ok', root), resume = $('.cv-depot-resume', root);
      var sp = $('.cv-depot-sp', root), box = sp && $('.cv-depot-sp-boite', sp);
      var opts = box ? $$('.cv-depot-option', box) : [], reco = opts[0] && $('.cv-depot-reco', opts[0]);
      if (REDUCE || !form || !body) return;

      // Éléments créés par le script : curseur, caret, chevrons, barre de progression, replis.
      var caret = vals.map(function (v, k) {
        if (list[k]) {
          v.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6E7873" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="flex:none;margin-left:auto" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
          return null;
        }
        var c = document.createElement('span');
        css(c, { width: '1px', height: '16px', background: BLUE, marginLeft: '1px', opacity: '0' });
        return c;
      });
      var texts = vals.map(function (v) { var s = document.createElement('span'); v.insertBefore(s, v.firstChild); return s; });
      vals.forEach(function (v, k) {
        Array.prototype.slice.call(v.childNodes).forEach(function (n) { if (n.nodeType === 3) v.removeChild(n); });
        if (caret[k]) v.insertBefore(caret[k], texts[k].nextSibling);
        v.style.transition = 'border-color 200ms, box-shadow 200ms';
      });
      var prog = document.createElement('div'), progIn = document.createElement('div');
      css(prog, { height: '3px', marginTop: '-10px', background: BONE });
      css(progIn, { height: '100%', width: '0', background: BLUE, transition: 'width 120ms linear' });
      prog.appendChild(progIn); if (btn) btn.parentNode.insertBefore(prog, btn.nextSibling);
      var cur = document.createElement('span');
      cur.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l7 18 2.6-7.4L21 11z" fill="#081412" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      css(cur, { position: 'absolute', display: 'block', width: '20px', height: '20px', pointerEvents: 'none', transformOrigin: '3px 3px',
        transition: 'left 550ms cubic-bezier(.4,0,.2,1), top 550ms cubic-bezier(.4,0,.2,1), opacity 300ms, transform 150ms', filter: 'drop-shadow(0 2px 3px rgba(8,20,18,.25))' });
      body.appendChild(cur);
      var sumFold = resume && fold(resume, 500), spFold = sp && fold(sp, 450);
      var head = box && $('.cv-depot-sp-tete', box), optWrap;
      if (box && opts.length) {
        optWrap = document.createElement('div'); box.insertBefore(optWrap, opts[0]);
        opts.forEach(function (o) { optWrap.appendChild(o); });
        optWrap = fold(optWrap, 450);
      }
      form.style.transition = 'grid-template-rows 500ms ' + CURVE;
      if (status) status.style.transition = 'background-color 400ms, border-color 400ms, color 400ms';
      if (btn) btn.style.transition = 'background-color 300ms, color 300ms, transform 150ms';
      if (ok) ok.style.transition = 'transform 450ms cubic-bezier(.3,1.6,.5,1)';
      if (sp) sp.style.transition = 'opacity 300ms, transform 400ms ' + CURVE;
      opts.forEach(function (o) { o.style.transition = 'opacity 300ms, background-color 300ms'; });
      if (reco) reco.style.transition = 'opacity 300ms';
      if (notif) css(notif, { transformOrigin: 'left bottom', transition: 'opacity 400ms, transform 600ms cubic-bezier(.3,1.4,.5,1)' });

      function render(t) {
        var act = -1;
        WIN.forEach(function (w, k) { if (act < 0 && t >= w[0] - 250 && t < w[1] + 100) act = k; });
        var sent = t >= 2150, qual = t >= 2700, spOn = t >= 3000;
        if (status) {
          var st = qual ? ['En ligne', TINT, TBD, DARK] : sent ? ['Analyse en cours', '#fff', TBD, DARK] : ['Brouillon', BONE, POLAR, T2];
          txt(status, st[0]); css(status, { backgroundColor: st[1], borderColor: st[2], color: st[3] });
        }
        form.style.gridTemplateRows = qual ? '0fr' : '1fr';
        if (sumFold) sumFold.style.gridTemplateRows = qual ? '1fr' : '0fr';
        if (ok) ok.style.transform = 'scale(' + (t >= 2850 ? 1 : 0.4) + ')';
        vals.forEach(function (v, k) {
          var a = WIN[k] ? WIN[k][0] : 0, b = WIN[k] ? WIN[k][1] : 0, s = full[k];
          var shown = list[k] ? (t >= a + 350 ? s : '') : t < a ? '' : t >= b ? s : s.slice(0, Math.ceil(s.length * (t - a) / (b - a)));
          txt(texts[k], shown);
          css(v, { borderColor: k === act ? BLUE : '', boxShadow: k === act ? '0 0 0 3px rgba(0,122,163,.12)' : 'none' });
          if (caret[k]) caret[k].style.opacity = k === act && t % 1000 < 600 ? '1' : '0';
        });
        if (btn) {
          txt(btn, sent ? 'Analyse du dossier…' : 'Soumettre le projet');
          css(btn, { backgroundColor: t >= 1950 ? BLUE : BONE, color: t >= 1950 ? '#fff' : T3, transform: 'scale(' + (t >= 2050 && t < 2200 ? 0.97 : 1) + ')' });
        }
        prog.style.opacity = sent ? '1' : '0';
        progIn.style.width = (ease(clamp((t - 2150) / 500)) * 100).toFixed(1) + '%';
        var p = t < 1950 ? (POS[act] || (t < 200 ? POS[0] : POS[3])) : [50, 80];
        css(cur, { left: p[0] + '%', top: p[1] + '%', opacity: t >= 2400 ? '0' : '1', transform: 'scale(' + (t >= 2050 && t < 2200 ? 0.82 : 1) + ')' });
        if (spFold) spFold.style.gridTemplateRows = spOn ? '1fr' : '0fr';
        if (sp) css(sp, { opacity: spOn ? '1' : '0', transform: spOn ? 'none' : 'translateY(6px)' });
        if (optWrap) optWrap.style.gridTemplateRows = t >= 3200 ? '1fr' : '0fr';
        [3350, 3500].forEach(function (at, k) { if (opts[k]) opts[k].style.opacity = t >= at ? '1' : '0'; });
        if (opts[0]) opts[0].classList.toggle('cv-depot-option--reco', t >= 3800);
        if (reco) reco.style.opacity = t >= 3800 ? '1' : '0';
        if (notif) css(notif, { opacity: t >= 4400 ? '1' : '0', transform: t >= 4400 ? 'none' : 'translateY(16px) scale(.92)' });
      }

      var t = 0, paused = false, vis = false, started = false;
      stage.addEventListener('mouseenter', function () { paused = true; });
      stage.addEventListener('mouseleave', function () { paused = false; });
      watch(root, 0.2, function (v) { vis = v; if (v && !started) { started = true; render(0); } });
      render(FROZEN);
      clock(function () { return started && vis && !paused; }, function () { t = (t + 100) % LOOP; render(t); });
    });
  }


  /* témoignages (CV Témoignages, classes cv-tq-*) : chaque section .cv-tq est autonome.
     1 slide : carte fixe, navigation masquée. 2 slides ou plus : slides superposées (grid-area 1/1, hauteur du plus long
     verbatim), 7 s par slide en boucle, barres de progression cliquables + compteur, pause au survol (desktop) ou à
     l'appui long (mobile), balayage horizontal ≥ 40 px, défilement seulement quand la section est visible (seuil 30 %).
     prefers-reduced-motion : ni défilement automatique ni glissé, fondu au clic. Fond : variante Bone du composant. */
  var TQ = 7000, tqStyle = false;
  function tqCss() {
    if (tqStyle) return; tqStyle = true;
    var s = document.createElement('style');
    s.textContent = '.cv-tq-nav{align-items:center;justify-content:space-between;gap:16px;margin-top:12px}'
      + '.cv-tq-barres{display:flex;min-width:0}'
      + '.cv-tq-barre{all:unset;box-sizing:border-box;cursor:pointer;flex:0 1 60px;min-width:44px;height:44px;padding:0 6px;display:flex;align-items:center}'
      + '.cv-tq-barre:focus-visible{outline:2px solid ' + BLUE + ';outline-offset:-2px}'
      + '.cv-tq-barre-fond{position:relative;display:block;width:100%;height:2px;overflow:hidden;background:' + POLAR + '}'
      + '.cv-tq-barre-plein{position:absolute;top:0;bottom:0;left:0;width:0;background:' + BLUE + '}'
      + '.cv-tq-compteur{flex:none;font-family:var(--_covalt-tokens---cv-police-mono,"JetBrains Mono"),ui-monospace,monospace;font-size:12px;letter-spacing:.04em;color:' + T3 + '}';
    document.head.appendChild(s);
  }
  function temoignages() {
    $$('.cv-tq').forEach(function (sec) {
      if (sec.hasAttribute('data-cv-pret')) return;
      sec.setAttribute('data-cv-pret', '');
      tqCss();
      var slides = $$('.cv-tq-slide', sec), nav = $('.cv-tq-nav', sec), carte = $('.cv-tq-carte', sec) || sec;
      var tags = slides.map(function (s) {
        var e = $('.cv-tq-etiquette', s), l = e ? e.textContent.trim() : '';
        if (e && !l) e.style.display = 'none';
        return l;
      });
      if (slides.length < 2) { if (nav) nav.style.display = 'none'; return; }
      var n = slides.length, i = 0, t = 0, vis = false, hover = false, hold = false, holdT = 0;
      var box = slides[0].parentNode;
      css(box, { display: 'grid', gridTemplateColumns: 'minmax(0,1fr)' });
      slides.forEach(function (s) {
        css(s, { gridArea: '1 / 1', minWidth: '0', transition: REDUCE ? 'opacity 500ms ease' : 'opacity 500ms ease, transform 600ms ' + CURVE });
      });
      if (!nav) { nav = document.createElement('div'); nav.className = 'cv-tq-nav'; carte.parentNode.insertBefore(nav, carte.nextSibling); }
      nav.innerHTML = '';
      var barres = document.createElement('div'), cpt = document.createElement('span');
      barres.className = 'cv-tq-barres'; cpt.className = 'cv-tq-compteur';
      var pleins = slides.map(function (s, k) {
        var b = document.createElement('button'), f = document.createElement('span'), p = document.createElement('span');
        b.type = 'button'; b.className = 'cv-tq-barre';
        b.setAttribute('aria-label', (tags[k] ? tags[k].charAt(0) + tags[k].slice(1).toLowerCase() : 'Témoignage') + ' (' + (k + 1) + ' sur ' + n + ')');
        f.className = 'cv-tq-barre-fond'; p.className = 'cv-tq-barre-plein';
        f.appendChild(p); b.appendChild(f); barres.appendChild(b);
        b.addEventListener('click', function () { aller(k); });
        return p;
      });
      nav.appendChild(barres); nav.appendChild(cpt);
      css(nav, { display: 'flex' });
      function deux(k) { return (k < 9 ? '0' : '') + (k + 1); }
      function barresRendu() {
        pleins.forEach(function (p, k) { p.style.width = (k < i ? 100 : k > i ? 0 : Math.min(100, t / TQ * 100)) + '%'; });
      }
      function etat(s, on) {
        s.setAttribute('aria-hidden', on ? 'false' : 'true');
        s.style.pointerEvents = on ? '' : 'none';
        s.style.opacity = on ? '1' : '0';
      }
      function aller(k, dir) {
        k = (k + n) % n;
        if (dir === undefined) dir = k >= i ? 1 : -1;
        var avant = slides[i], apres = slides[k];
        t = 0;
        if (k !== i) {
          if (!REDUCE) {
            apres.style.transition = 'none';
            apres.style.transform = 'translateX(' + (dir * 24) + 'px)';
            void apres.offsetWidth;
            apres.style.transition = 'opacity 500ms ease, transform 600ms ' + CURVE;
            avant.style.transform = 'translateX(' + (-dir * 24) + 'px)';
          }
          etat(avant, false);
          i = k;
        }
        etat(apres, true);
        if (!REDUCE) apres.style.transform = 'none';
        txt(cpt, deux(i) + ' / ' + deux(n - 1));
        barresRendu();
      }
      slides.forEach(function (s, k) { etat(s, k === 0); });
      txt(cpt, deux(0) + ' / ' + deux(n - 1));
      barresRendu();
      // Pause : survol (desktop), appui long (tactile).
      carte.addEventListener('mouseenter', function () { hover = true; });
      carte.addEventListener('mouseleave', function () { hover = false; });
      // Balayage horizontal, seulement si le geste est plus horizontal que vertical.
      var x0 = 0, y0 = 0, suivi = false;
      carte.addEventListener('touchstart', function (e) {
        var p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; suivi = true;
        clearTimeout(holdT); holdT = setTimeout(function () { hold = true; }, 350);
      }, { passive: true });
      carte.addEventListener('touchmove', function (e) {
        var p = e.touches[0];
        if (Math.abs(p.clientX - x0) > 10 || Math.abs(p.clientY - y0) > 10) clearTimeout(holdT);
      }, { passive: true });
      carte.addEventListener('touchend', function (e) {
        clearTimeout(holdT); hold = false;
        if (!suivi) return; suivi = false;
        var p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) aller(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      }, { passive: true });
      carte.addEventListener('touchcancel', function () { clearTimeout(holdT); hold = false; suivi = false; }, { passive: true });
      if (REDUCE) return;
      watch(sec, 0.3, function (v) { vis = v; });
      var last = 0;
      (function boucle(now) {
        var dt = last ? Math.min(100, now - last) : 0; last = now;
        if (vis && !hover && !hold && !document.hidden) {
          t += dt;
          if (t >= TQ) aller(i + 1, 1); else barresRendu();
        }
        requestAnimationFrame(boucle);
      })(0);
    });
  }


  /* guide (modèle /guide/{slug}, section data-cv-anim="guide") :
     - --cv-hd = hauteur réelle du header fixe (.navbar) ; --cv-hd-pad = cette hauteur moins la marge haute du body
       (73 px / 64 px sur le site), pour caler la page et la barre de filtres dessous ;
     - formulaire [data-cv-hs-form] : envoi au formulaire HubSpot du guide (API Forms v3) avec le cookie hubspotutk,
       l'URL (UTM comprises) et le titre de la page, comme l'iframe HubSpot ; question « fiduciaire » si
       data-cv-fidu="Oui" (champ CMS Question fiduciaire), visible seulement pour les structures de FIDU_TYPES ; succès sur place (role=status) ;
     - lien [data-cv-extrait] : affiché seulement si l'URL de l'extrait est renseignée ; ouvre l'aperçu en popup ;
     - logos [data-cv-anim="guide-logos"] : rangée fixe, défilement 32 s sous 767 px (pause survol / toucher) ;
     - « Autres guides » [data-cv-guide-autres] : 3 cartes, jamais le guide courant ;
     - fil d'Ariane : JSON-LD BreadcrumbList. */
  var HS_API = 'https://api-eu1.hsforms.com/submissions/v3/integration/submit/139790115/';
  var FIDU = [['fiduciaire_actif', 'Oui, je suis déjà fiduciaire'], ['non_mais_interesse', 'Je réfléchis à le devenir à terme'],
    ['non_pas_interesse', 'Non, et je ne souhaite pas le devenir pour l\'instant'], ['non_connait_pas_fiducie', 'Je me renseigne sur la fiducie']];
  // Structures pour lesquelles la question est posée : même logique que les formulaires HubSpot
  // (« If typologie contains any of … then show Statut fiduciaire »). Valeurs de la liste « typologie ».
  var FIDU_TYPES = ['Avocat', 'Groupe bancaire', 'Banque indépendante', 'Fonds de dette', 'Fonds Private Equity', 'Family office'];
  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }
  /* Pièces communes aux formulaires HubSpot du site (modules guide et lead-magnet). */
  var HS_ECHEC = 'L\'envoi n\'a pas abouti. Vérifiez votre connexion et réessayez.';
  // Message d'erreur d'un champ obligatoire (t = 'email' : format vérifié), '' si la valeur est correcte.
  function hsMessage(t, v) {
    if (!v) return 'Champ obligatoire.';
    if (t === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Adresse e-mail invalide.';
    return '';
  }
  // Champs du formulaire au format de l'API Forms v3 (champs vides et boutons radio non cochés ignorés).
  function hsChamps(form) {
    var champs = [];
    $$('input,select', form).forEach(function (i) {
      if (!i.name || (i.type === 'radio' && !i.checked) || i.value.trim() === '') return;
      champs.push({ objectTypeId: '0-1', name: i.name, value: i.value.trim() });
    });
    return champs;
  }
  // Envoi au formulaire HubSpot id, avec l'URL, le titre de la page et le cookie hubspotutk ; promesse rejetée si l'envoi échoue.
  function hsEnvoi(id, champs) {
    var ctx = { pageUri: location.href, pageName: document.title }, hutk = cookie('hubspotutk');
    if (hutk) ctx.hutk = hutk;
    return fetch(HS_API + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: champs, context: ctx }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); });
  }
  // Boutons radio de la question « Êtes-vous fiduciaire ? ».
  function fiduRadios() {
    return FIDU.map(function (o) {
      return '<label><input type="radio" name="statut_fiduciaire" value="' + o[0] + '"><span>' + o[1] + '</span></label>';
    }).join('');
  }
  // La question n'est posée que pour les structures de FIDU_TYPES (sans liste « typologie » : toujours posée).
  function fiduPosee(typo) { return !typo || FIDU_TYPES.indexOf(typo.value) >= 0; }
  var hdPret = false;
  function headerOffset() {
    var nav = navEl(), root = document.documentElement;
    if (!nav || hdPret) return;
    hdPret = true;
    // --cv-hd = bas visible du header (le bandeau peut se replier ou le header glisser au défilement, notamment sur iPhone) :
    // les barres collées (filtres) se calent toujours juste dessous, sans trou ni chevauchement.
    var dernier = '', attente = false;
    function maj() {
      attente = false;
      var r = nav.getBoundingClientRect(), m = parseFloat(getComputedStyle(document.body).marginTop) || 0;
      var bas = Math.floor(Math.max(0, r.bottom)) + 'px';
      if (bas !== dernier) { root.style.setProperty('--cv-hd', bas); dernier = bas; }
      root.style.setProperty('--cv-hd-pad', Math.max(0, Math.round(r.height) - m) + 'px');
    }
    function planifie() { if (!attente) { attente = true; requestAnimationFrame(maj); } }
    maj(); addEventListener('resize', planifie); addEventListener('load', maj);
    addEventListener('scroll', planifie, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(planifie).observe(nav);
  }
  function guideForm(root) {
    var id = (root.getAttribute('data-cv-hs-form') || '').trim(), form = $('form', root), ok = $('.cv-gd-succes', root);
    if (!form || !ok || !id) return;
    var envoi = $('.cv-gd-envoyer', form), err = $('.cv-gd-erreur-envoi', form);
    if ((root.getAttribute('data-cv-fidu') || '').trim().toLowerCase() === 'oui') {
      var fs = document.createElement('fieldset');
      fs.className = 'cv-gd-champ cv-gd-radios';  // facultative, comme dans HubSpot
      fs.innerHTML = '<legend>Êtes-vous fiduciaire ?</legend>' + fiduRadios() + '<span class="cv-gd-erreur" aria-live="polite"></span>';
      envoi.parentNode.insertBefore(fs, envoi);
      // Question affichée seulement pour les structures de FIDU_TYPES (facultative, comme dans HubSpot).
      var typo = $('select[name="typologie"]', form);
      var majFidu = function () {
        var on = fiduPosee(typo);
        fs.style.display = on ? '' : 'none';
        if (!on) { $$('input', fs).forEach(function (i) { i.checked = false; }); erreur(fs, ''); }
      };
      if (typo) typo.addEventListener('change', majFidu);
      form.addEventListener('reset', function () { setTimeout(majFidu, 0); });
      majFidu();
    }
    function erreur(ch, msg) {
      var e = $('.cv-gd-erreur', ch), i = $('input,select', ch);
      if (e) e.textContent = msg || '';
      ch.classList.toggle('cv-gd-invalide', !!msg);
      if (i && i.type !== 'radio') i.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    function valide(ch) {
      var t = ch.getAttribute('data-requis'), i = $('input,select', ch), v = i && i.value.trim();
      if (t === 'radio') return $('input:checked', ch) ? '' : 'Choisissez une réponse.';
      return hsMessage(t, v);
    }
    $$('[data-requis]', form).forEach(function (ch) {
      ch.addEventListener('change', function () { if (ch.classList.contains('cv-gd-invalide')) erreur(ch, valide(ch)); });
      ch.addEventListener('input', function () { if (ch.classList.contains('cv-gd-invalide')) erreur(ch, valide(ch)); });
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var premier = null;
      $$('[data-requis]', form).forEach(function (ch) {
        if (ch.style.display === 'none') return;
        var m = valide(ch); erreur(ch, m); if (m && !premier) premier = ch;
      });
      if (premier) { var f = $('input,select', premier); if (f) f.focus(); return; }
      envoi.disabled = true; envoi.setAttribute('aria-busy', 'true'); txt(err, '');
      hsEnvoi(id, hsChamps(form))
        .then(function () {
          form.hidden = true; ok.hidden = false;
          if (!REDUCE) ok.style.animation = 'cvGdBump 500ms cubic-bezier(.3,0,0,1) both';
          var t = $('.cv-gd-succes-titre', ok); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); }
        })
        .catch(function () { txt(err, HS_ECHEC); })
        .then(function () { envoi.disabled = false; envoi.removeAttribute('aria-busy'); });
    });
    var autre = $('.cv-gd-autre', ok);
    if (autre) autre.addEventListener('click', function () {
      form.reset(); ok.hidden = true; ok.style.animation = ''; form.hidden = false;
      var f = $('input', form); if (f) f.focus();
    });
  }
  function guideLogos(root) {
    var track = root.firstElementChild, group = track && track.firstElementChild;
    if (REDUCE || !group || !track.animate || !window.matchMedia) return;
    var mq = matchMedia('(max-width: 767px)'), copy = null, a = null;
    function maj() {
      if (mq.matches && !a) {
        copy = group.cloneNode(true); copy.setAttribute('aria-hidden', 'true');
        $$('img', copy).forEach(function (i) { i.alt = ''; });
        track.appendChild(copy); root.classList.add('cv-gd-defile');
        a = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 32000, iterations: Infinity });
      } else if (!mq.matches && a) {
        a.cancel(); a = null; track.removeChild(copy); copy = null; root.classList.remove('cv-gd-defile');
      }
    }
    function pause() { if (a) a.pause(); }
    function lecture() { if (a) a.play(); }
    root.addEventListener('mouseenter', pause); root.addEventListener('mouseleave', lecture);
    root.addEventListener('touchstart', pause, { passive: true }); root.addEventListener('touchend', lecture, { passive: true });
    root.addEventListener('touchcancel', lecture, { passive: true });
    if (mq.addEventListener) mq.addEventListener('change', maj); else mq.addListener(maj);
    maj();
  }
  function guideAutres(list) {
    var cur = location.pathname.replace(/\/$/, '').split('/').pop().toLowerCase(), n = 0;
    $$('a[data-cv-slug], a[href*="/guide/"]', list).forEach(function (a) {
      var ds = (a.getAttribute('data-cv-slug') || '').trim(), h = a.getAttribute('href') || '';
      // Lien « guide courant » non réglé dans Webflow : on le reconstruit à partir du slug CMS.
      if (ds && !/\/guide\/[^#?]/.test(h)) a.setAttribute('href', '/guide/' + ds);
      var it = a.closest('.w-dyn-item') || a, slug = (ds || a.getAttribute('href').replace(/\/$/, '').split('/').pop()).toLowerCase();
      var garde = slug !== cur && n < 3;
      if (garde) n++;
      it.style.display = garde ? 'block' : 'none';
    });
  }
  function guideAriane(sec) {
    var h = $('h1', sec);
    if (!h || $('script[data-cv-ariane]')) return;
    var o = location.origin, s = document.createElement('script');
    s.type = 'application/ld+json'; s.setAttribute('data-cv-ariane', '');
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: o + '/' },
      { '@type': 'ListItem', position: 2, name: 'Guides pratiques', item: o + '/guides-pratiques' },
      { '@type': 'ListItem', position: 3, name: h.textContent.trim(), item: o + location.pathname }] });
    document.head.appendChild(s);
  }

  /* lead-magnet (modèle /blog/{slug}) : encart « guide à recevoir » dans le texte de l'article, formulaire HubSpot en popup.
     Le modèle Webflow ne contient qu'un bloc de données masqué .cv-lm-src[data-cv-anim="lead-magnet"] (absent si l'interrupteur CMS
     est coupé) ; ses enfants [data-lm="…"] donnent libelle, titre, accroche, description, arg1, arg2, form (GUID du formulaire HubSpot),
     slug, fidu (Oui / Non), position, pdf (href) et visuel (src). Sans slug ou sans form : rien. Deux blocs de données : seul le premier compte.
     Le script construit l'encart (div / span / a uniquement : aucune balise que les styles du texte riche viendraient déformer,
     aucun intertitre pour le sommaire), injecte son CSS une fois, puis le place une seule fois dans .cv-ar-texte .w-richtext :
     1. repère manuel : paragraphe dont le texte est exactement [encart] (remplacé), ou élément [data-cv-lm-slot] (son bloc de premier niveau est remplacé) ;
     2. position CMS : « Avant le 2e intertitre » (un seul h2 : avant le dernier tiers des blocs), « Après l'introduction » (avant le 1er h2),
        « Milieu de l'article » (après le bloc de premier niveau le plus proche de la moitié du texte : ni liste ni tableau coupés), « Fin de l'article » ;
     3. repli : « Avant le 2e intertitre ». Sans h2 : à la fin du texte riche ; sans texte riche : à la place du bloc de données.
     Popup (ajoutée à document.body) : ouverte par le bouton de l'encart et par tout lien de l'article vers /guide/{slug} (clic simple seulement :
     Ctrl / Cmd / Maj / clic molette gardent le lien vers la page du guide). Prénom, Nom, Email professionnel, Type de structure, question
     fiduciaire si fidu = Oui et structure de FIDU_TYPES, last_source masqué ; envoi commun avec le module guide (hsEnvoi) ; succès sur place,
     bouton « Télécharger dès maintenant » si pdf, événement dataLayer lead_magnet_submit. Échap, croix, voile ; focus piégé puis rendu au déclencheur.
     Ancien encart codé en dur dans le texte d'un article (.w-embed contenant .cv-lm[data-cv-lm], avec son propre <style> et son propre <script>) :
     s'il est présent, il garde la main et ce module ne fait rien (pas de second encart, pas de second branchement des liens). */
  // Liste « typologie » de HubSpot : [valeur interne, libellé], la même que sur les pages guides.
  var TYPOLOGIES = [['Groupe bancaire', 'Groupe bancaire'], ['Banque indépendante', 'Banque indépendante'], ['Fonds de dette', 'Fonds de dette'],
    ['Family office', 'Family office'], ['Fonds Private Equity', 'Fonds Private Equity'], ['Crowdlender', 'Crowdlender'], ['Avocat', 'Avocats'],
    ['Marchand de biens', 'Marchand de biens'], ['Foncière', 'Foncière'], ['Conseil en financement', 'Conseil en financement'], ['Notaires', 'Notaire'],
    ['Club Deal', 'Club Deal'], ['Asset Manager', 'Asset Manager'], ['Assureur', 'Assureur'], ['Arrangeur', 'Arrangeur'], ['Autre', 'Autre']];
  var lmStyle = false;
  function lmCss() {
    if (lmStyle) return; lmStyle = true;
    var s = document.createElement('style'), G = '"Gerstner Programm","Gerstner Programm FSL",Tahoma,sans-serif', M = '"JetBrains Mono",Menlo,monospace';
    s.textContent = '.cv-lm-src{display:none!important}'
      + '.cv-lm,.cv-lm-modal{--lm-ink:#081412;--lm-green:#24826B;--lm-bone:#F5F7F5;--lm-polar:#DCE2DF;--lm-t2:rgba(8,20,18,.62);--lm-t3:rgba(8,20,18,.40)}'
      // Encart : tailles et interlignes fixés partout, pour ne rien hériter du texte riche (18 px / 1,72).
      + '.cv-lm{display:grid;grid-template-columns:minmax(0,1fr) 236px;gap:28px;align-items:center;margin:32px 0;padding:28px 28px 28px 30px;background:var(--lm-bone);border:1px solid var(--lm-polar);border-left:3px solid var(--lm-green);font-family:Inter,sans-serif;font-size:15px;line-height:1.55;font-weight:400;letter-spacing:0;text-align:left;-webkit-hyphens:manual;hyphens:manual;color:var(--lm-ink)}'
      + '.cv-lm,.cv-lm *,.cv-lm-modal,.cv-lm-modal *{box-sizing:border-box}'
      + '.cv-lm-modal [hidden]{display:none!important}'
      + '.cv-lm .cv-lm-eyebrow{display:block;margin:0 0 10px;font-family:' + M + ';font-size:11px;line-height:1.5;letter-spacing:.08em;text-transform:uppercase;color:var(--lm-green)}'
      + '.cv-lm .cv-lm-titre{display:block;margin:0 0 10px;font-family:' + G + ';font-weight:400;font-size:22px;line-height:1.2;letter-spacing:-.01em;color:var(--lm-ink)}'
      + '.cv-lm .cv-lm-texte{display:block;margin:0 0 18px;font-size:15px;line-height:1.55;color:var(--lm-t2)}'
      + '.cv-lm-btn,.cv-lm .cv-lm-btn{display:inline-flex;align-items:center;gap:10px;height:46px;margin:0;padding:0 20px;border:0;border-radius:4px;background:var(--lm-green);color:#fff!important;font:500 15px/1 Inter,sans-serif;letter-spacing:0;text-decoration:none!important;cursor:pointer;transition:background-color .2s}'
      + '.cv-lm-btn:hover,.cv-lm .cv-lm-btn:hover{background:#1E6E5A;color:#fff!important;text-decoration:none!important}'
      + '.cv-lm-btn:focus-visible,.cv-lm-fermer:focus-visible{outline:2px solid var(--lm-green);outline-offset:2px}'
      + '.cv-lm-btn svg{flex:none}'
      + '.cv-lm-doc{position:relative;background:#fff;border:1px solid var(--lm-polar);box-shadow:0 12px 28px -18px rgba(8,20,18,.35);padding:16px 16px 0;overflow:hidden;transform:rotate(1.5deg)}'
      + '.cv-lm-doc-tete{display:flex;white-space:nowrap;gap:8px;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--lm-ink);font-family:' + M + ';font-size:9.5px;line-height:1.5;letter-spacing:.06em;text-transform:uppercase;color:var(--lm-green)}'
      + '.cv-lm-ligne{display:grid;grid-template-columns:12px 1fr;gap:9px;padding:8px 0;border-bottom:1px solid var(--lm-polar);font-size:11.5px;line-height:1.4;color:var(--lm-ink)}'
      + '.cv-lm-ligne.fin{border-bottom:0}'
      + '.cv-lm-case{display:block;width:12px;height:12px;margin-top:2px;border:1.2px solid var(--lm-green);background:#fff;position:relative}'
      + '.cv-lm-case.on::after{content:"";position:absolute;left:3px;top:0;width:3px;height:7px;border:solid var(--lm-green);border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}'
      + '.cv-lm-barres{display:grid;gap:5px;padding-top:2px}'
      + '.cv-lm-barres span{display:block;height:7px;background:var(--lm-polar)}'
      + '.cv-lm-flou{position:relative}'
      + '.cv-lm-flou::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,rgba(255,255,255,0) 0%,#fff 92%)}'
      + '@media (max-width:767px){.cv-lm{grid-template-columns:minmax(0,1fr);padding:22px 20px}.cv-lm-doc{max-width:300px;transform:none}.cv-lm-btn,.cv-lm .cv-lm-btn{width:100%;justify-content:center}}'
      // Popup : au-dessus du header du site (9999).
      + '.cv-lm-modal{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:24px;font-family:Inter,sans-serif;font-size:15px;line-height:1.5;text-align:left;color:#081412}'
      + '.cv-lm-modal.on{display:flex}'
      + '.cv-lm-voile{position:absolute;inset:0;background:rgba(8,20,18,.62)}'
      + '.cv-lm-panneau{position:relative;width:min(560px,100%);max-height:calc(100dvh - 48px);overflow:auto;background:#fff;border-radius:4px;box-shadow:0 32px 64px -24px rgba(8,20,18,.45)}'
      + '.cv-lm-modal.on .cv-lm-panneau{animation:cvLmIn .45s cubic-bezier(.3,0,0,1) both}'
      + '@keyframes cvLmIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}'
      + '.cv-lm-entete{display:grid;grid-template-columns:96px minmax(0,1fr) 44px;gap:18px;align-items:center;padding:20px 12px 20px 24px;background:#F5F7F5;border-bottom:1px solid #DCE2DF}'
      + '.cv-lm-entete.sans-visuel{grid-template-columns:minmax(0,1fr) 44px}'
      + '.cv-lm-entete img{display:block;width:96px;max-width:none;height:auto;box-shadow:0 8px 18px -10px rgba(8,20,18,.4)}'
      + '.cv-lm-m-titre{margin:0 0 4px;font-family:' + G + ';font-weight:400;font-size:21px;line-height:1.2;color:#081412}'
      + '.cv-lm-m-sous{margin:0;font-size:13.5px;line-height:1.5;color:rgba(8,20,18,.62)}'
      + '.cv-lm-fermer{align-self:start;display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:4px;background:transparent;color:#081412;cursor:pointer}'
      + '.cv-lm-fermer:hover{background:#fff}'
      + '.cv-lm-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin:0;padding:22px 24px 24px}'
      + '.cv-lm-champ{display:grid;gap:4px;grid-column:span 2;min-width:0;margin:0;font-weight:400}'
      + '.cv-lm-champ.demi{grid-column:span 1}'
      + '.cv-lm-champ input,.cv-lm-champ select{width:100%;min-width:0;height:46px;margin:0;padding:0 14px;border:1px solid #DCE2DF;border-radius:4px;background:#fff;font:15px Inter,sans-serif;color:#081412;appearance:none;-webkit-appearance:none}'
      + '.cv-lm-champ select{background:#fff url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' fill=\'none\' stroke=\'%23081412\' stroke-width=\'1.5\' viewBox=\'0 0 24 24\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E") no-repeat right 14px center;padding-right:40px}'
      + '.cv-lm-champ select:invalid{color:rgba(8,20,18,.45)}'
      + '.cv-lm-champ input:focus,.cv-lm-champ select:focus{outline:none;border-color:#24826B;box-shadow:0 0 0 3px rgba(36,130,107,.15)}'
      + '.cv-lm-invalide input,.cv-lm-invalide select{border-color:#C0392B}'
      + '.cv-lm-err{min-height:0;font-size:12.5px;line-height:1.4;color:#C0392B}'
      + '.cv-lm-radios{border:0;min-width:0;margin:0;padding:0;grid-column:span 2;display:grid;gap:8px;font-size:14px}'
      + '.cv-lm-radios legend{padding:0;margin:0 0 6px;font-size:14px;line-height:1.4;font-weight:500;color:#081412}'
      + '.cv-lm-radios label{display:flex;gap:10px;align-items:flex-start;margin:0;font-weight:400;cursor:pointer;line-height:1.4}'
      + '.cv-lm-radios input{flex:none;margin:3px 0 0;accent-color:#24826B}'
      + '.cv-lm-envoyer{grid-column:span 2;height:50px;justify-content:center;margin-top:4px}'
      + '.cv-lm-envoyer[disabled]{opacity:.6;cursor:progress}'
      + '.cv-lm-rgpd{grid-column:span 2;margin:0;font-size:12px;line-height:1.5;color:rgba(8,20,18,.55)}'
      + '.cv-lm-erreur-envoi{grid-column:span 2;margin:0;font-size:13px;line-height:1.5;color:#C0392B}'
      + '.cv-lm-erreur-envoi:empty{display:none}'
      + '.cv-lm-ok{padding:28px 24px}'
      + '.cv-lm-ok-titre{margin:0 0 8px;font-family:' + G + ';font-weight:400;font-size:21px;line-height:1.2;color:#081412;outline:none}'
      + '.cv-lm-ok-texte{margin:0;font-size:14.5px;line-height:1.55;color:rgba(8,20,18,.62)}'
      + '.cv-lm-ok .cv-lm-btn{margin-top:18px}'
      + '@media (max-width:767px){.cv-lm-modal{padding:0;align-items:flex-end}.cv-lm-panneau{width:100%;max-height:92dvh;border-radius:4px 4px 0 0}.cv-lm-entete{grid-template-columns:64px minmax(0,1fr) 44px;padding:16px 8px 16px 16px}.cv-lm-entete img{width:64px}.cv-lm-form{padding:18px 16px 20px}.cv-lm-champ.demi{grid-column:span 2}.cv-lm-ok{padding:24px 16px}}'
      + '@media (prefers-reduced-motion:reduce){.cv-lm-modal.on .cv-lm-panneau{animation:none}.cv-lm-btn,.cv-lm .cv-lm-btn{transition:none}}';
    document.head.appendChild(s);
  }
  // Lecture du bloc de données : élément absent, vide ou marqué w-dyn-bind-empty par Webflow = valeur vide.
  function lmLire(src) {
    function el(k) { var e = $('[data-lm="' + k + '"]', src); return e && !e.classList.contains('w-dyn-bind-empty') ? e : null; }
    function t(k) { var e = el(k); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function url(k, attr) { var e = el(k), u = e ? (e.getAttribute(attr) || '').trim() : ''; return /^(https?:)?\/\/|^\/[^\/]/i.test(u) && !/\/assets\/placeholder\./.test(u) ? u : ''; }  // image vide dans Webflow : visuel de remplacement ignoré
    var guid = t('form').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    var libelle = t('libelle') || 'Guide pratique gratuit · PDF';
    return {
      libelle: libelle, titre: t('titre'), texte: t('accroche') || t('description'), args: [t('arg1'), t('arg2')],
      form: guid ? guid[0] : '', slug: t('slug').replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop(),
      fidu: t('fidu').toLowerCase() === 'oui', position: t('position').toLowerCase(),
      pdf: url('pdf', 'href'), visuel: url('visuel', 'src'),
      bouton: /check-?list/i.test(libelle) ? 'Recevoir la check-list' : 'Recevoir le guide'
    };
  }
  function lmBloc(d) {
    var b = document.createElement('div'), barres = [[92, 58], [84, 66], [76, 40]];
    b.className = 'cv-lm'; b.setAttribute('data-cv-lm-bloc', '');
    b.setAttribute('role', 'complementary'); b.setAttribute('aria-label', 'Guide pratique à recevoir par email');
    b.innerHTML = '<div><div class="cv-lm-eyebrow">' + esc(d.libelle) + '</div>'
      + (d.titre ? '<div class="cv-lm-titre">' + esc(d.titre) + '</div>' : '')
      + (d.texte ? '<div class="cv-lm-texte">' + esc(d.texte) + '</div>' : '')
      + '<a class="cv-lm-btn" data-cv-lm-open aria-haspopup="dialog" href="/guide/' + encodeURIComponent(d.slug) + '#recevoir-le-guide">' + esc(d.bouton)
      + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg></a></div>'
      // Aperçu : les deux arguments du guide lisibles, puis trois lignes grisées sous un fondu.
      + '<div class="cv-lm-doc" aria-hidden="true"><div class="cv-lm-doc-tete"><span>Extrait</span></div>'
      + d.args.map(function (a, i) {
        return a ? '<div class="cv-lm-ligne"><span class="cv-lm-case' + (i ? '' : ' on') + '"></span><span>' + esc(a) + '</span></div>' : '';
      }).join('')
      + '<div class="cv-lm-flou">' + barres.map(function (w, i) {
        return '<div class="cv-lm-ligne' + (i === 2 ? ' fin' : '') + '"><span class="cv-lm-case"></span><span class="cv-lm-barres"><span style="width:' + w[0] + '%"></span><span style="width:' + w[1] + '%"></span></span></div>';
      }).join('') + '</div></div>';
    return b;
  }
  // Texte riche de l'article, sinon le premier texte riche de la page.
  function lmTexte() { return $('.cv-ar-texte .w-richtext') || $('main .w-richtext') || $('.w-richtext'); }
  // Place l'encart une fois pour toutes (aucune nouvelle tentative ensuite).
  function lmPlace(bloc, src, position, rt) {
    if (!rt) { src.parentNode.insertBefore(bloc, src); return; }
    function niveau1(el) { while (el && el.parentNode !== rt) el = el.parentNode; return el; }
    function repere(el) { return /^\[encart\]$/i.test(el.textContent.replace(/[\s ​-‍﻿]/g, '')); }
    function titre(el) { return !!el && /^H[1-6]$/.test(el.tagName); }
    // 1. Repère manuel : paragraphe [encart] (les éventuels suivants sont retirés), ou élément [data-cv-lm-slot].
    var reperes = $$('p', rt).filter(repere);
    if (reperes.length) {
      var p = reperes[0], haut = niveau1(p);
      if (haut === p || repere(haut)) rt.replaceChild(bloc, haut);
      else { rt.insertBefore(bloc, haut.nextSibling); p.parentNode.removeChild(p); }  // repère imbriqué (liste, citation) : jamais d'encart dedans
      reperes.slice(1).forEach(function (r) { if (r.parentNode) r.parentNode.removeChild(r); });
      return;
    }
    var slot = $('[data-cv-lm-slot]', rt) || $('[data-cv-lm-slot]');
    if (slot) { slot = (rt.contains(slot) && niveau1(slot)) || slot; slot.parentNode.replaceChild(bloc, slot); return; }
    // 2. Position CMS, 3. repli « Avant le 2e intertitre ». Sans h2 : fin du texte riche.
    var blocs = $$('*', rt).filter(function (e) { return e.parentNode === rt; });
    var h2 = $$('h2', rt).map(niveau1), avant = null, recule = false;
    if (!h2.length || /^fin/.test(position)) avant = null;
    else if (/introduction/.test(position)) avant = h2[0];
    else if (/milieu/.test(position)) {
      // Après le bloc de premier niveau le plus proche de la moitié du texte : l'encart reste entre deux blocs (liste et tableau jamais coupés).
      var total = 0, cumul = 0, ecart = Infinity, choix = 0;
      var poids = blocs.map(function (e) {
        var n = e.textContent.length;
        $$('script,style', e).forEach(function (x) { n -= x.textContent.length; });
        total += n; return n;
      });
      poids.forEach(function (n, k) { cumul += n; var e = Math.abs(cumul - total / 2); if (e < ecart) { ecart = e; choix = k; } });
      avant = blocs[choix + 1] || null; recule = true;
    }
    else if (h2.length > 1) avant = h2[1];
    else { avant = blocs[Math.ceil(blocs.length * 2 / 3)] || null; recule = true; }  // un seul h2 : avant le dernier tiers des blocs
    // Un intertitre n'est jamais séparé du texte qu'il annonce : l'encart passe alors avant lui.
    if (recule) while (titre(avant ? avant.previousElementSibling : rt.lastElementChild)) avant = avant ? avant.previousElementSibling : rt.lastElementChild;
    rt.insertBefore(bloc, avant);
  }
  function lmPopup(d) {
    var el = document.createElement('div'), retour = null, avantOverflow = '';
    el.className = 'cv-lm-modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cv-lm-m-titre');
    function champ(cl, req, html) { return '<label class="cv-lm-champ' + cl + '" data-requis="' + req + '">' + html + '<span class="cv-lm-err" aria-live="polite"></span></label>'; }
    el.innerHTML = '<div class="cv-lm-voile"></div><div class="cv-lm-panneau">'
      + '<div class="cv-lm-entete' + (d.visuel ? '' : ' sans-visuel') + '">' + (d.visuel ? '<img src="' + esc(d.visuel) + '" alt="">' : '')
      + '<div><div class="cv-lm-m-titre" id="cv-lm-m-titre">Recevez le guide par email</div><div class="cv-lm-m-sous">' + esc(d.titre) + '</div></div>'
      + '<button type="button" class="cv-lm-fermer" aria-label="Fermer"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>'
      + '<form class="cv-lm-form" novalidate>'
      + champ(' demi', 'texte', '<input name="firstname" type="text" placeholder="Prénom" autocomplete="given-name" aria-label="Prénom">')
      + champ(' demi', 'texte', '<input name="lastname" type="text" placeholder="Nom" autocomplete="family-name" aria-label="Nom">')
      + champ('', 'email', '<input name="email" type="email" placeholder="Email professionnel" autocomplete="email" aria-label="Email professionnel">')
      + champ('', 'texte', '<select name="typologie" required aria-label="Type de structure"><option value="">Type de structure</option>'
        + TYPOLOGIES.map(function (t) { return '<option value="' + esc(t[0]) + '">' + esc(t[1]) + '</option>'; }).join('') + '</select>')
      + (d.fidu ? '<fieldset class="cv-lm-radios" hidden><legend>Êtes-vous fiduciaire ?</legend>' + fiduRadios() + '</fieldset>' : '')
      + '<input type="hidden" name="last_source" value="last_source_whitepappers">'
      + '<button type="submit" class="cv-lm-btn cv-lm-envoyer">' + esc(d.bouton) + '</button>'
      + '<div class="cv-lm-erreur-envoi" role="alert"></div>'
      + '<div class="cv-lm-rgpd">Vos données sont utilisées uniquement pour vous envoyer ce guide et nos contenus. Désinscription en un clic.</div>'
      + '</form><div class="cv-lm-ok" hidden><div class="cv-lm-ok-titre" role="status" tabindex="-1">Votre guide est en route.</div>'
      + '<div class="cv-lm-ok-texte">Il arrive dans votre boîte de réception dans quelques instants. Pensez à vérifier vos courriers indésirables.</div>'
      + (d.pdf ? '<a class="cv-lm-btn" target="_blank" rel="noopener" href="' + esc(d.pdf) + '">Télécharger dès maintenant</a>' : '') + '</div></div>';
    document.body.appendChild(el);
    var form = $('form', el), ok = $('.cv-lm-ok', el), envoi = $('.cv-lm-envoyer', el), errEnvoi = $('.cv-lm-erreur-envoi', el);
    var typo = $('select', el), fs = $('.cv-lm-radios', el);
    // Question fiduciaire (facultative) : seulement pour les structures de FIDU_TYPES.
    if (fs) typo.addEventListener('change', function () {
      var on = fiduPosee(typo); fs.hidden = !on;
      if (!on) $$('input', fs).forEach(function (i) { i.checked = false; });
    });
    function focusables() { return $$('button,a[href],input:not([type=hidden]),select', el).filter(function (n) { return n.offsetParent !== null && !n.disabled; }); }
    function clavier(e) {
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); fermer(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables(), a = document.activeElement;
      if (!f.length) { e.preventDefault(); return; }
      if (!el.contains(a)) { e.preventDefault(); f[0].focus(); }
      else if (e.shiftKey && (a === f[0] || f.indexOf(a) < 0)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    function fermer() {
      if (!el.classList.contains('on')) return;
      el.classList.remove('on'); document.documentElement.style.overflow = avantOverflow;
      document.removeEventListener('keydown', clavier);
      if (retour) { try { retour.focus({ preventScroll: true }); } catch (err) { retour.focus(); } retour = null; }
    }
    function ouvrir(depuis) {
      if (el.classList.contains('on')) return;
      retour = depuis || null;
      avantOverflow = document.documentElement.style.overflow;
      el.classList.add('on'); document.documentElement.style.overflow = 'hidden';
      document.addEventListener('keydown', clavier);
      var f = form.hidden ? $('.cv-lm-fermer', el) : $('input', form);
      if (f) f.focus();
    }
    $('.cv-lm-voile', el).addEventListener('click', fermer);
    $('.cv-lm-fermer', el).addEventListener('click', fermer);
    function valide(ch) { return hsMessage(ch.getAttribute('data-requis'), $('input,select', ch).value.trim()); }
    function marquer(ch, m) {
      $('.cv-lm-err', ch).textContent = m; ch.classList.toggle('cv-lm-invalide', !!m);
      $('input,select', ch).setAttribute('aria-invalid', m ? 'true' : 'false');
    }
    $$('[data-requis]', form).forEach(function (ch) {
      ['input', 'change'].forEach(function (ev) { ch.addEventListener(ev, function () { if (ch.classList.contains('cv-lm-invalide')) marquer(ch, valide(ch)); }); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (envoi.disabled) return;
      var premier = null;
      $$('[data-requis]', form).forEach(function (ch) { var m = valide(ch); marquer(ch, m); if (m && !premier) premier = ch; });
      if (premier) { $('input,select', premier).focus(); return; }
      envoi.disabled = true; envoi.setAttribute('aria-busy', 'true'); txt(errEnvoi, '');
      hsEnvoi(d.form, hsChamps(form))
        .then(function () {
          form.hidden = true; ok.hidden = false; $('.cv-lm-ok-titre', ok).focus();
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ event: 'lead_magnet_submit', lead_magnet: d.slug });
        })
        .catch(function () { txt(errEnvoi, HS_ECHEC); })
        .then(function () { envoi.disabled = false; envoi.removeAttribute('aria-busy'); });
    });
    return ouvrir;
  }
  function leadMagnet() {
    var src = anims('lead-magnet')[0];
    if (!src) return;
    // Switch « Lead magnet - afficher » désactivé : Webflow garde le bloc dans la page avec la classe w-condition-invisible.
    if (src.classList.contains('w-condition-invisible')) return;
    // Ancien encart codé en dur dans l'article : il garde la main (son script gère déjà sa popup et les liens), pas de second encart.
    if ($('.cv-lm[data-cv-lm]')) return;
    var d = lmLire(src);
    if (!d.slug || !d.form) return;
    lmCss();
    var rt = lmTexte(), bloc = lmBloc(d), ouvrir = null;
    lmPlace(bloc, src, d.position, rt);
    // Bouton de l'encart et liens de l'article vers la page du guide : popup au clic simple, lien natif sinon.
    var cible = '/guide/' + d.slug.toLowerCase(), liens = [$('[data-cv-lm-open]', bloc)];
    if (rt) $$('a[href]', rt).forEach(function (a) {
      var chemin = '';
      try { chemin = decodeURIComponent(a.pathname || '').replace(/\/+$/, '').toLowerCase(); } catch (err) { /* lien mal encodé : ignoré */ }
      if (liens.indexOf(a) < 0 && chemin.slice(-cible.length) === cible) liens.push(a);
    });
    liens.forEach(function (a) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
        e.preventDefault();
        if (!ouvrir) ouvrir = lmPopup(d);
        ouvrir(a);
      });
    });
  }

  /* Aperçu de l'extrait (modèle de guide) : un clic sur [data-cv-extrait] ouvre une popup qui affiche l'extrait sur la page.
     PDF (même mal nommé, ex. .png) : pdf.js (cdnjs, chargé au premier clic), lecture par morceaux (le PDF n'est pas téléchargé en entier), pages dessinées
     à l'approche, chaque page entière dans la hauteur de la zone de lecture. Image (.png, .jpg…) : affichée telle quelle. Fermeture : croix, voile, Échap ;
     « Recevoir le guide complet » ferme la popup et descend au formulaire. Sans JS : l'extrait s'ouvre dans un nouvel onglet. */
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', mdStyle = false;
  function chargerPdfjs() {
    if (chargerPdfjs.p) return chargerPdfjs.p;
    chargerPdfjs.p = new Promise(function (ok, ko) {
      function pret() {
        var lib = window.pdfjsLib;
        if (!lib) return ko(new Error('pdfjs'));
        if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
        ok(lib);
      }
      if (window.pdfjsLib) { pret(); return; }
      var s = document.createElement('script');
      s.src = PDFJS + 'pdf.min.js'; s.async = true; s.onload = pret; s.onerror = function () { ko(new Error('pdfjs')); };
      document.head.appendChild(s);
    });
    chargerPdfjs.p.catch(function () { chargerPdfjs.p = null; });
    return chargerPdfjs.p;
  }
  function mdCss() {
    if (mdStyle) return; mdStyle = true;
    var s = document.createElement('style');
    s.textContent = '.cv-gd-modal{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:24px}'
      + '.cv-gd-modal.cv-gd-modal-on{display:flex}'
      + '.cv-gd-modal-voile{position:absolute;inset:0;background:rgba(8,20,18,.62)}'
      + '.cv-gd-modal-panneau{position:relative;display:flex;flex-direction:column;width:min(920px,100%);height:min(calc(100dvh - 48px),1100px);background:#fff;border-radius:4px;overflow:hidden;box-shadow:0 32px 64px -24px rgba(8,20,18,.45);font-family:Inter,sans-serif;color:#081412}'
      + '.cv-gd-modal-on .cv-gd-modal-panneau{animation:cvGdBump 500ms cubic-bezier(.3,0,0,1) both}'
      + '.cv-gd-modal-tete{display:flex;align-items:center;gap:16px;padding:12px 12px 12px 20px;border-bottom:1px solid #DCE2DF}'
      + '.cv-gd-modal-titre{flex:1;min-width:0;margin:0;font-family:"Gerstner Programm",Tahoma,sans-serif;font-size:18px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.cv-gd-modal-compteur{flex:none;font-family:"JetBrains Mono",monospace;font-size:12px;letter-spacing:.04em;color:rgba(8,20,18,.40)}'
      + '.cv-gd-modal-fermer{flex:none;display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:4px;background:transparent;color:#081412;cursor:pointer}'
      + '.cv-gd-modal-fermer:hover{background:#F5F7F5}'
      + '.cv-gd-modal-fermer:focus-visible,.cv-gd-modal-pied a:focus-visible{outline:2px solid #24826B;outline-offset:2px}'
      + '.cv-gd-modal-corps{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#F5F7F5;padding:24px;outline:none;scroll-snap-type:y proximity;scroll-padding:24px}'
      + '.cv-gd-modal-liste{display:flex;flex-direction:column;align-items:center;gap:16px}'
      + '.cv-gd-modal-page{position:relative;flex:none;width:min(100%,calc(var(--cv-md-h,70vh) * var(--r,.7071)));scroll-snap-align:start;background:#fff;box-shadow:0 0 0 1px rgba(8,20,18,.06),0 8px 24px -12px rgba(8,20,18,.25)}'
      + '.cv-gd-modal-page canvas,.cv-gd-modal-page img{display:block;width:100%;height:auto}'
      + '.cv-gd-modal-etat{margin:48px auto;max-width:44ch;text-align:center;font-size:14px;line-height:1.55;color:rgba(8,20,18,.62)}'
      + '.cv-gd-modal-etat a{color:#24826B;font-weight:500;text-decoration:underline;text-underline-offset:3px}'
      + '.cv-gd-modal-pied{display:flex;justify-content:flex-end;align-items:center;gap:16px;padding:12px 20px;border-top:1px solid #DCE2DF;background:#fff}'
      + '.cv-gd-modal-pied a{display:inline-flex;align-items:center;justify-content:center;gap:10px;height:48px;padding:0 22px;border-radius:4px;background:#24826B;color:#fff;font-size:15px;font-weight:500;text-decoration:none;transition:background-color 200ms}'
      + '.cv-gd-modal-pied a:hover{background:#1E6E5A;color:#fff}'
      + '@media (max-width:767px){.cv-gd-modal{padding:0}.cv-gd-modal-panneau{width:100%;height:100%;border-radius:0}.cv-gd-modal-corps{padding:12px;scroll-padding:12px}.cv-gd-modal-pied a{flex:1}}'
      + '@media (prefers-reduced-motion:reduce){.cv-gd-modal-on .cv-gd-modal-panneau{animation:none}}';
    document.head.appendChild(s);
  }
  var md = null;
  function modale() {
    if (md) return md;
    mdCss();
    var el = document.createElement('div');
    el.className = 'cv-gd-modal';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cv-gd-modal-titre');
    el.innerHTML = '<div class="cv-gd-modal-voile"></div><div class="cv-gd-modal-panneau">'
      + '<div class="cv-gd-modal-tete"><p class="cv-gd-modal-titre" id="cv-gd-modal-titre"></p><span class="cv-gd-modal-compteur" aria-hidden="true"></span>'
      + '<button type="button" class="cv-gd-modal-fermer" aria-label="Fermer l\'aperçu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div>'
      + '<div class="cv-gd-modal-corps" tabindex="0" aria-label="Extrait du guide"><div class="cv-gd-modal-liste"></div></div>'
      + '<div class="cv-gd-modal-pied"><a href="#recevoir-le-guide">Recevoir le guide complet<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg></a></div></div>';
    document.body.appendChild(el);
    md = { el: el, corps: $('.cv-gd-modal-corps', el), liste: $('.cv-gd-modal-liste', el), titre: $('.cv-gd-modal-titre', el),
      cpt: $('.cv-gd-modal-compteur', el), url: '', retour: null, io: null, overflow: '' };
    function fermer() {
      if (!el.classList.contains('cv-gd-modal-on')) return;
      el.classList.remove('cv-gd-modal-on');
      document.documentElement.style.overflow = md.overflow;
      if (md.retour) md.retour.focus();
    }
    md.fermer = fermer;
    $('.cv-gd-modal-voile', el).addEventListener('click', fermer);
    $('.cv-gd-modal-fermer', el).addEventListener('click', fermer);
    $('.cv-gd-modal-pied a', el).addEventListener('click', function () { md.retour = null; fermer(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
      if (e.key !== 'Tab') return;
      var f = $$('button, a[href], [tabindex="0"]', el).filter(function (x) { return x.getClientRects().length; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    md.corps.addEventListener('scroll', function () { compteur(); }, { passive: true });
    md.hauteur = function () {
      var c = md.corps, cs = getComputedStyle(c);
      c.style.setProperty('--cv-md-h', Math.max(200, c.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) + 'px');
    };
    addEventListener('resize', function () { if (el.classList.contains('cv-gd-modal-on')) md.hauteur(); });
    return md;
  }
  function compteur() {
    var pages = $$('.cv-gd-modal-page', md.liste);
    if (pages.length < 2) { txt(md.cpt, ''); return; }
    var haut = md.corps.getBoundingClientRect().top + md.corps.clientHeight * 0.4, k = 0;
    pages.forEach(function (p, i) { if (p.getBoundingClientRect().top <= haut) k = i; });
    txt(md.cpt, (k + 1) + ' / ' + pages.length);
  }
  function etat(html) { md.liste.innerHTML = '<p class="cv-gd-modal-etat">' + html + '</p>'; }
  function ouvrirExtrait(url, nom, lien) {
    var m = modale();
    m.retour = lien;
    txt(m.titre, 'Extrait · ' + nom);
    m.overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    m.el.classList.add('cv-gd-modal-on');
    m.hauteur();
    $('.cv-gd-modal-fermer', m.el).focus();
    if (m.url === url) return;
    m.url = url; txt(m.cpt, ''); m.corps.scrollTop = 0;
    if (m.io) { m.io.disconnect(); m.io = null; }
    var secours = 'L\'aperçu n\'a pas pu s\'afficher. <a href="' + url.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener">Ouvrir l\'extrait dans un nouvel onglet</a>';
    // Image : si l'extrait n'est pas un PDF lisible (certains PDF sont nommés .png, d'où l'essai PDF d'abord).
    function image() {
      var img = new Image();
      img.alt = 'Extrait du guide ' + nom; img.decoding = 'async';
      img.onload = function () { if (m.url !== url) return; m.liste.innerHTML = ''; var d = document.createElement('div'); d.className = 'cv-gd-modal-page'; if (img.naturalHeight) d.style.setProperty('--r', img.naturalWidth / img.naturalHeight); d.appendChild(img); m.liste.appendChild(d); };
      img.onerror = function () { if (m.url === url) { m.url = ''; etat(secours); } };
      img.src = url;
    }
    etat('Chargement de l\'extrait…');
    if (/\.(jpe?g|webp|gif|avif)(\?|#|$)/i.test(url)) { image(); return; }
    chargerPdfjs().then(function (lib) {
      var tache = lib.getDocument({ url: url, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144 });
      tache.onProgress = function (pr) {
        if (m.url !== url || !pr.total) return;
        var e = $('.cv-gd-modal-etat', m.liste);
        if (e) txt(e, 'Chargement de l\'extrait… ' + Math.min(99, Math.round(pr.loaded / pr.total * 100)) + ' %');
      };
      return tache.promise;
    }).then(function (doc) {
      if (m.url !== url) return;
      return doc.getPage(1).then(function (p1) {
        var v = p1.getViewport({ scale: 1 }), ratio = v.width + ' / ' + v.height;
        m.liste.innerHTML = '';
        var pages = [];
        for (var k = 1; k <= doc.numPages; k++) {
          var d = document.createElement('div');
          d.className = 'cv-gd-modal-page'; d.style.aspectRatio = ratio; d.style.setProperty('--r', v.width / v.height);
          d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Page ' + k + ' sur ' + doc.numPages);
          d.setAttribute('data-page', k);
          m.liste.appendChild(d); pages.push(d);
        }
        compteur();
        function dessiner(d) {
          if (d.hasAttribute('data-ok')) return;
          d.setAttribute('data-ok', '');
          doc.getPage(+d.getAttribute('data-page')).then(function (p) {
            var base = p.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2);
            var vp = p.getViewport({ scale: Math.max(d.clientWidth, 320) * dpr / base.width });
            var c = document.createElement('canvas');
            c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
            d.style.aspectRatio = base.width + ' / ' + base.height; d.style.setProperty('--r', base.width / base.height);
            return p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () { d.appendChild(c); });
          }).catch(function () { d.removeAttribute('data-ok'); });
        }
        if ('IntersectionObserver' in window) {
          m.io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { if (e.isIntersecting) { dessiner(e.target); m.io.unobserve(e.target); } });
          }, { root: m.corps, rootMargin: '600px 0px' });
          pages.forEach(function (d) { m.io.observe(d); });
        } else pages.forEach(dessiner);
      });
    }).catch(function () { if (m.url === url) image(); });
  }

  /* Liens d'ancre (#recevoir-le-guide…) sur les pages guides : le défilement de Webflow ignore la hauteur du header fixe
     (.navbar) ; on le reprend en capture pour arrêter le haut de la cible 16 px sous le header, puis on place le curseur
     dans le premier champ (ordinateur seulement). Un lien cliqué dans la popup d'extrait la ferme d'abord. */
  var ancresPretes = false;
  function ancres() {
    if (ancresPretes) return; ancresPretes = true;
    window.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // Webflow réécrit href="#x" en adresse complète (page + #x) : on compare la page et on lit le hash.
      var a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || a.host !== location.host || a.pathname !== location.pathname || !a.hash) return;
      var id = decodeURIComponent(a.hash.slice(1)), cible = id && document.getElementById(id);
      if (!cible) return;
      e.preventDefault(); e.stopPropagation();
      if (md && md.el.classList.contains('cv-gd-modal-on')) { md.retour = null; md.fermer(); }
      var nav = navEl(), haut = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
      var y = cible.getBoundingClientRect().top + window.pageYOffset - haut - 16;
      window.scrollTo({ top: Math.max(0, y), behavior: REDUCE ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', '#' + id);
      var champ = $('input:not([type=hidden]), select, textarea', cible);
      // Curseur dans le 1er champ sur ordinateur seulement (sur mobile, le clavier s'ouvrirait sans demande).
      if (champ && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(function () { try { champ.focus({ preventScroll: true }); } catch (err) { champ.focus(); } }, REDUCE ? 0 : 700);
    }, true);
  }
  /* Liens « guide courant » des listes CMS : Webflow les publie en href="#". Tout lien qui porte data-cv-slug (champ Slug)
     et ne pointe pas déjà vers /guide/… reçoit /guide/{slug}. */
  function liensGuides() {
    $$('a[data-cv-slug]').forEach(function (a) {
      var ds = (a.getAttribute('data-cv-slug') || '').trim();
      if (ds && !/\/guide\/[^#?]/.test(a.getAttribute('href') || '')) a.setAttribute('href', '/guide/' + ds);
    });
  }
  function guide() {
    var secs = anims('guide');
    if (secs.length || $('[data-cv-anim="guides"]')) { headerOffset(); ancres(); liensGuides(); }
    secs.forEach(function (sec) {
      guideAriane(sec);
      $$('[data-cv-hs-form]').forEach(guideForm);
      $$('[data-cv-extrait]').forEach(function (a) {
        var u = (a.getAttribute('data-cv-extrait') || '').trim();
        if (!/^https?:\/\//.test(u)) return;
        a.href = u; a.classList.add('cv-gd-extrait-on'); a.setAttribute('aria-haspopup', 'dialog');
        a.addEventListener('click', function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
          e.preventDefault();
          var h = $('h1', sec);
          ouvrirExtrait(u, h ? h.textContent.trim() : 'Guide pratique', a);
        });
      });
    });
    anims('guide-logos').forEach(guideLogos);
    $$('[data-cv-guide-autres]').forEach(guideAutres);
  }


  /* guides (page liste, section data-cv-anim="guides") : filtre par thème ([data-cv-guides-theme], correspondance exacte,
     vide = Tous), recherche ([data-cv-guides-search]) sur le nom et la description, sans casse ni accents, à chaque frappe ;
     compteurs calculés sur tous les guides, à la une compris ; titre [data-cv-guides-titre] (« Tous nos guides », « 1 guide »,
     « N guides ») ; état vide [data-cv-guides-vide] ; [data-cv-guides-reset] remet Tous et vide la recherche.
     Cartes : [data-cv-guide] avec data-cv-theme et data-cv-slug (CMS). Le guide à la une (liste [data-cv-guides-une]) est
     masqué en CSS (aucun doublon sans JS) et ne réapparaît dans la grille que si un filtre ou une recherche est actif. */
  function norm(s) {
    s = String(s || '');
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.toLowerCase().replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* Filtres communs (guides, blog) : puces [o.puce] (correspondance exacte, vide = Tous) avec compteur .cv-gl-puce-n calculé
     sur tous les éléments, à la une compris ; recherche [o.champ] sans casse ni accents à chaque frappe, combinée à la puce ;
     titre [o.titre] (o.tous, « 0 » ou « 1 » + o.un, « N » + o.plusieurs) ; état vide [o.vide] (classe cv-gl-vide-on) ; [o.reset] remet tout à zéro.
     Les éléments « une » ne sont montrés que si un filtre ou une recherche est actif. o.montrer(visibles, actif) remplace l'affichage
     par défaut (display block) ; o.sansVides masque les puces à 0. Renvoie { choisir(cle), rendu() }. */
  function filtres(sec, o) {
    var puces = $$('[' + o.puce + ']', sec), champ = $('[' + o.champ + ']', sec), titre = $('[' + o.titre + ']', sec);
    var vide = $('[' + o.vide + ']', sec), items = o.items, cle = '', q = '';
    function rendu() {
      var actif = !!(cle || q), vis = [];
      items.forEach(function (c) {
        var ok = (!cle || c.cle === cle) && (!q || c.txt.indexOf(q) >= 0) && (actif || !c.une);
        if (ok) vis.push(c); else c.el.style.display = 'none';
      });
      if (o.montrer) o.montrer(vis, actif); else vis.forEach(function (c) { c.el.style.display = 'block'; });
      puces.forEach(function (p) { p.setAttribute('aria-pressed', (p.getAttribute(o.puce) || '') === cle ? 'true' : 'false'); });
      txt(titre, !actif ? o.tous : vis.length < 2 ? vis.length + ' ' + o.un : vis.length + ' ' + o.plusieurs);
      if (vide) vide.classList.toggle('cv-gl-vide-on', vis.length === 0);
    }
    puces.forEach(function (p) {
      var t = p.getAttribute(o.puce) || '', n = t ? items.filter(function (c) { return c.cle === t; }).length : items.length;
      txt($('.cv-gl-puce-n', p), String(n));
      if (o.sansVides && t && !n) p.style.display = 'none';
      p.addEventListener('click', function () { cle = t; rendu(); });
    });
    if (champ) champ.addEventListener('input', function () { q = norm(champ.value); rendu(); });
    $$('[' + o.reset + ']', sec).forEach(function (b) {
      b.addEventListener('click', function () { cle = ''; q = ''; if (champ) champ.value = ''; rendu(); });
    });
    rendu();
    return {
      choisir: function (t) {
        if (!puces.some(function (p) { return (p.getAttribute(o.puce) || '') === t && p.style.display !== 'none'; })) return false;
        cle = t; rendu(); return true;
      }, rendu: rendu
    };
  }
  function guides() {
    anims('guides').forEach(function (sec) {
      filtres(sec, {
        puce: 'data-cv-guides-theme', champ: 'data-cv-guides-search', titre: 'data-cv-guides-titre', vide: 'data-cv-guides-vide',
        reset: 'data-cv-guides-reset', tous: 'Tous nos guides', un: 'guide', plusieurs: 'guides',
        items: $$('[data-cv-guide]', sec).map(function (c) {
          var nom = $('.cv-gl-carte-nom', c), desc = $('.cv-gl-carte-desc', c), ds = (c.getAttribute('data-cv-slug') || '').trim();
          if (ds && !/\/guide\/[^#?]/.test(c.getAttribute('href') || '')) c.setAttribute('href', '/guide/' + ds);
          return {
            el: c.closest('.w-dyn-item') || c, cle: (c.getAttribute('data-cv-theme') || '').trim(),
            txt: norm((nom ? nom.textContent : '') + ' ' + (desc ? desc.textContent : '')), une: !!c.closest('[data-cv-guides-une]')
          };
        })
      });
    });
  }

  /* blog (page liste, section data-cv-anim="blog") : filtres communs (puces [data-cv-blog-categorie] = slug de catégorie,
     recherche [data-cv-blog-recherche] sur titre, résumé et auteur, titre [data-cv-blog-titre], vide [data-cv-blog-vide],
     [data-cv-blog-reset]) ; lignes [data-cv-article] (data-cv-categorie, data-cv-slug). Les listes principales n'ont pas les
     articles à la une ; ceux-ci sont dans une liste masquée [data-cv-blog-une-src] : le script les replace à leur date dans la
     liste et ne les montre que si un filtre ou une recherche est actif (sans JS : aucun doublon). Puces à 0 masquées.
     « Charger plus » [data-cv-blog-plus] : 12 lignes, puis 12 de plus ; masqué quand tout est affiché ou si un filtre est actif
     (sans JS : tout est visible, bouton masqué). ?categorie={slug} présélectionne la puce et descend à #articles.
     Liens « article courant » des listes CMS (href « /blog ») : /blog/{data-cv-slug}. */
  var BLOG_PAS = 12;
  /* Puces en ligne défilante (mobile) : bouton flèche à droite tant qu'il reste des puces à voir ; un clic avance de 70 %. */
  function blogFleche(puces) {
    if (!puces || puces.parentNode.classList.contains('cv-bl-puces-cadre')) return;
    var cadre = document.createElement('div'), f = document.createElement('button');
    cadre.className = 'cv-bl-puces-cadre';
    puces.parentNode.insertBefore(cadre, puces); cadre.appendChild(puces);
    f.type = 'button'; f.className = 'cv-bl-fleche'; f.setAttribute('aria-label', 'Voir les autres catégories'); f.tabIndex = -1;
    f.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
    cadre.appendChild(f);
    function maj() { cadre.classList.toggle('cv-bl-suite', puces.scrollWidth - puces.clientWidth - puces.scrollLeft > 8); }
    f.addEventListener('click', function () { puces.scrollBy({ left: puces.clientWidth * 0.7, behavior: REDUCE ? 'auto' : 'smooth' }); });
    puces.addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); addEventListener('load', maj); maj();
    if (window.ResizeObserver) new ResizeObserver(maj).observe(puces);
  }
  function lienArticle(a) {
    var ds = (a.getAttribute('data-cv-slug') || '').trim();
    if (ds && !/\/blog\/[^#?]/.test(a.getAttribute('href') || '')) a.setAttribute('href', '/blog/' + ds);
  }
  function blog() {
    anims('blog').forEach(function (sec) {
      headerOffset();
      $$('a[data-cv-slug]').forEach(lienArticle);
      var listes = $$('.w-dyn-items', sec).filter(function (l) { return !l.closest('[data-cv-blog-une-src]'); });
      var lignes = function () { return $$('[data-cv-article]', sec).filter(function (a) { return !a.closest('[data-cv-blog-une-src]'); }); };
      var iso = function (a) { var d = $('[data-cv-date]', a); return d ? d.getAttribute('data-cv-iso') || '' : ''; };
      // Articles à la une : replacés à leur date (liste triée du plus récent au plus ancien).
      // Si une liste principale contient déjà l'article (filtre « À la une » absent), la ligne existante est marquée « une ».
      var slug = function (a) { return (a.getAttribute('data-cv-slug') || '').trim(); };
      $$('[data-cv-blog-une-src] [data-cv-article]', sec).forEach(function (a) {
        var it = a.closest('.w-dyn-item') || a, d = iso(a), apres = null;
        var deja = lignes().filter(function (l) { return slug(l) && slug(l) === slug(a); })[0];
        if (deja) { (deja.closest('.w-dyn-item') || deja).setAttribute('data-cv-une', ''); it.parentNode.removeChild(it); return; }
        it.setAttribute('data-cv-une', '');
        lignes().some(function (l) { if (iso(l) < d) { apres = l.closest('.w-dyn-item') || l; return true; } return false; });
        if (apres) apres.parentNode.insertBefore(it, apres); else if (listes.length) listes[listes.length - 1].appendChild(it);
      });
      blogFleche($('.cv-gl-puces', sec));
      var plus = $('[data-cv-blog-plus]', sec), n = BLOG_PAS;
      var items = lignes().map(function (a) {
        var it = a.closest('.w-dyn-item') || a, t = $('.cv-bl-titre', a), r = $('.cv-bl-resume', a), au = $('.cv-bl-auteur', a);
        return {
          el: it, cle: (a.getAttribute('data-cv-categorie') || '').trim(), une: it.hasAttribute('data-cv-une'),
          txt: norm([t, r, au].map(function (x) { return x ? x.textContent : ''; }).join(' '))
        };
      });
      var f = filtres(sec, {
        puce: 'data-cv-blog-categorie', champ: 'data-cv-blog-recherche', titre: 'data-cv-blog-titre', vide: 'data-cv-blog-vide',
        reset: 'data-cv-blog-reset', tous: 'Tous nos articles', un: 'article', plusieurs: 'articles', items: items, sansVides: true,
        montrer: function (vis, actif) {
          vis.forEach(function (c, i) { c.el.style.display = actif || i < n ? 'block' : 'none'; });
          if (plus) plus.style.display = !actif && vis.length > n ? 'inline-flex' : 'none';
        }
      });
      if (plus) plus.addEventListener('click', function () {
        var avant = n; n += BLOG_PAS; f.rendu();
        var cible = items.filter(function (c) { return !c.une; })[avant];
        var l = cible && $('a', cible.el); if (l) l.focus({ preventScroll: true });
      });
      var m = location.search.match(/[?&]categorie=([^&#]+)/);
      if (m && f.choisir(decodeURIComponent(m[1]).toLowerCase())) {
        setTimeout(function () {
          var nav = navEl(), h = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
          window.scrollTo({ top: Math.max(0, sec.getBoundingClientRect().top + window.pageYOffset - h), behavior: 'auto' });
        }, 0);
      }
    });
  }

  /* Dates en français : tout élément [data-cv-date] (date CMS au format Webflow, ex. « January 8, 2026 » ou ISO)
     devient « 8 janvier 2026 » (« 1er » pour le premier du mois). Sans JS : format de Webflow. */
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MOIS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function dateParts(s) {
    s = String(s || '').trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/), j, mo, a;
    if (m) { a = +m[1]; mo = +m[2] - 1; j = +m[3]; }
    else {
      m = s.match(/([A-Za-zéû]+)\.?\s+(\d{1,2}),?\s+(\d{4})/) || s.match(/(\d{1,2})\s+([A-Za-zéû]+)\.?\s+(\d{4})/);
      if (!m) return null;
      var nom = isNaN(+m[1]) ? m[1] : m[2]; j = +(isNaN(+m[1]) ? m[2] : m[1]); a = +m[3];
      mo = MOIS_EN.indexOf(nom.slice(0, 3).toLowerCase());
      if (mo < 0) mo = MOIS.map(function (x) { return norm(x).slice(0, 3); }).indexOf(norm(nom).slice(0, 3));
      if (mo < 0) return null;
    }
    return { j: j, mo: mo, a: a };
  }
  function dateFr(s) { var d = dateParts(s); return d ? (d.j === 1 ? '1er' : d.j) + ' ' + MOIS[d.mo] + ' ' + d.a : ''; }
  function dates() {
    $$('[data-cv-date]').forEach(function (el) {
      if (el.getAttribute('data-cv-date-ok')) return;
      var p = dateParts(el.getAttribute('datetime') || el.textContent);
      if (!p) return;
      el.setAttribute('data-cv-iso', p.a + '-' + (p.mo < 9 ? '0' : '') + (p.mo + 1) + '-' + (p.j < 10 ? '0' : '') + p.j);
      txt(el, (p.j === 1 ? '1er' : p.j) + ' ' + MOIS[p.mo] + ' ' + p.a); el.setAttribute('data-cv-date-ok', '');
    });
  }

  /* article (modèle /blog/{slug}, section data-cv-anim="article") :
     - texte [data-cv-ar-texte] (Rich Text) : paragraphes vides retirés, H1 du texte ramenés en H2 (une seule H1 par page),
       liens externes dans un nouvel onglet (rel noopener), images en chargement différé ;
     - sommaire [data-cv-ar-sommaire] : H2 (numérotés 01, 02…, numéro de tête « 1. » retiré) et leurs H3, ancres s1, s1-1… ;
       masqué si moins de 2 H2 ; intertitre actif = dernier dont le haut est à moins de 140 px du haut de l'écran ;
       progression 0–100 % dans [data-cv-ar-pct] et [data-cv-ar-barre] ; clic : défilement doux, 88 px sous le header ;
       ≤ 991 px : replié, bouton [data-cv-ar-bascule] (« Afficher » / « Masquer », aria-expanded), un clic sur un intertitre le replie ;
     - temps de lecture [data-cv-ar-lecture] : mots / 230, 1 min minimum (masqué sans JS) ;
     - initiales [data-cv-ar-initiales] depuis [data-cv-ar-auteur] ;
     - partage : [data-cv-ar-linkedin] (share-offsite), [data-cv-ar-copier] (URL canonique, « Lien copié » 2 s, role=status) ;
     - articles similaires [data-cv-ar-similaires] : 3 cartes, jamais l'article courant ;
     - JSON-LD BlogPosting + BreadcrumbList. Rien ne casse sans intertitre, sans image ou sans auteur. */
  var arStyle = false;
  function arCss() {
    if (arStyle) return; arStyle = true;
    var s = document.createElement('style'), e = 'cubic-bezier(.2,.8,.2,1)';
    s.textContent = '.cv-ar-toc-liste,.cv-ar-toc-sous,.cv-ar-toc-liste li{margin:0;padding:0;list-style:none}.cv-ar-toc-liste li::marker{content:none}'
      + '.cv-ar-toc-liste{display:flex;flex-direction:column;gap:2px}'
      + '.cv-ar-toc-liste>li{display:flex;flex-direction:column;gap:2px}'
      + '.cv-ar-toc-h2{display:flex;gap:10px;padding:8px 10px;margin:0 -10px;border-radius:4px;border-left:2px solid transparent;font-size:14px;line-height:1.4;color:' + T2 + ';text-decoration:none;transition:background 350ms ease,color 350ms ease,border-color 350ms ease}'
      + '.cv-ar-toc-h2:hover{color:#081412}'
      + '.cv-ar-toc-num{flex:none;font-family:"JetBrains Mono",monospace;font-size:12px;line-height:1.65;color:' + T3 + '}'
      + '.cv-ar-toc-on>.cv-ar-toc-h2{background:#fff;border-left-color:#24826B;font-weight:600;color:#081412}'
      + '.cv-ar-toc-on>.cv-ar-toc-h2 .cv-ar-toc-num{color:#24826B}'
      + '.cv-ar-toc-pli{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows 450ms ' + e + ',opacity 300ms ease}'
      + '.cv-ar-toc-on>.cv-ar-toc-pli{grid-template-rows:1fr;opacity:1}'
      + '.cv-ar-toc-sous{min-height:0;overflow:hidden;display:flex;flex-direction:column;margin-left:2px;padding-left:14px;border-left:1px solid ' + POLAR + '}'
      + '.cv-ar-toc-sous li{transform:translateY(-6px);transition:transform 400ms ' + e + ' var(--d,0ms)}'
      + '.cv-ar-toc-on .cv-ar-toc-sous li{transform:none}'
      + '.cv-ar-toc-h3{display:block;padding:5px 0 5px 4px;font-size:13px;line-height:1.4;color:' + T3 + ';text-decoration:none;transition:color 250ms,padding 250ms}'
      + '.cv-ar-toc-h3:hover{color:#081412;padding-left:8px}'
      + '.cv-ar-toc-h3.cv-ar-toc-on{color:#24826B;font-weight:500}'
      + '.cv-ar-toc-h2:focus-visible,.cv-ar-toc-h3:focus-visible{outline:2px solid #24826B;outline-offset:2px}'
      + '[data-cv-ar-barre]{transition:width 150ms linear}'
      + '@media (max-width:991px){[data-cv-ar-sommaire].cv-ar-ferme .cv-ar-toc-liste{display:none}'
      // Mobile et tablette : le sommaire replié reste collé sous le header pendant la lecture.
      + '.cv-ar-corps-in{display:block}.cv-ar-aside{position:sticky;top:var(--cv-hd,0px);z-index:20;margin:0 -24px 32px}'
      + '.cv-ar-toc{gap:8px;padding:10px 24px;border-radius:0;border-left:0;border-right:0;box-shadow:0 6px 16px -12px rgba(8,20,18,.35)}'
      + '.cv-ar-toc:not(.cv-ar-ferme) .cv-ar-toc-liste{max-height:calc(100vh - var(--cv-hd,0px) - 120px);max-height:calc(100dvh - var(--cv-hd,0px) - 120px);overflow:auto;overscroll-behavior:contain}}'
      // Mobile : texte justifié (titres exclus).
      + '@media (max-width:767px){.cv-ar-texte p,.cv-ar-texte li,.cv-ar-encart p{text-align:justify;-webkit-hyphens:auto;hyphens:auto}}'
      + '@media (prefers-reduced-motion:reduce){.cv-ar-toc-pli,.cv-ar-toc-sous li{transition:none}}';
    document.head.appendChild(s);
  }
  function arNettoie(t) {
    $$('p', t).forEach(function (p) {
      if (!p.querySelector('img,iframe,video,embed,object,br+*') && !p.textContent.replace(/[\s​-‍ ﻿]/g, '')) p.remove();
    });
    $$('h1', t).forEach(function (h) {
      var n = document.createElement('h2');
      for (var i = 0; i < h.attributes.length; i++) n.setAttribute(h.attributes[i].name, h.attributes[i].value);
      while (h.firstChild) n.appendChild(h.firstChild);
      h.parentNode.replaceChild(n, h);
    });
    $$('a[href]', t).forEach(function (a) {
      if (/^https?:/i.test(a.getAttribute('href')) && a.host && a.host !== location.host && !/(^|\.)covalt\.eu$/i.test(a.hostname)) {
        a.target = '_blank'; a.rel = 'noopener';
      } else if (a.target === '_blank' && a.host === location.host) a.removeAttribute('target');
    });
    $$('img', t).forEach(function (i) { if (!i.getAttribute('loading')) i.setAttribute('loading', 'lazy'); });
  }
  function arSommaire(sec, t) {
    var box = $('[data-cv-ar-sommaire]', sec), liste = box && $('[data-cv-ar-liste]', box);
    if (!box || !liste) return;
    var h2s = $$('h2', t);
    if (h2s.length < 2) { box.style.display = 'none'; return; }
    arCss();
    var items = [], ol = document.createElement('ol'), i2 = 0, cur = null;
    ol.className = 'cv-ar-toc-liste';
    function libelle(h) { return h.textContent.replace(/\s+/g, ' ').trim().replace(/^(?:\d{1,2}(?:\.\d{1,2})+\.?|(?:\d{1,2}|[IVX]{1,4})\s*[.)\-–—:])\s+/, ''); }
    $$('h2, h3', t).forEach(function (h) {
      var lab = libelle(h);
      if (!lab) return;
      if (h.tagName === 'H2') {
        i2++; h.id = 's' + i2;
        var li = document.createElement('li'), a = document.createElement('a');
        a.className = 'cv-ar-toc-h2'; a.href = '#' + h.id;
        a.innerHTML = '<span class="cv-ar-toc-num">' + (i2 < 10 ? '0' : '') + i2 + '</span><span></span>';
        a.lastChild.textContent = lab;
        li.appendChild(a); ol.appendChild(li);
        cur = { h: h, li: li, a: a, subs: [] }; items.push(cur);
      } else if (cur) {
        h.id = cur.h.id + '-' + (cur.subs.length + 1);
        if (!cur.ul) {
          var pli = document.createElement('div'); pli.className = 'cv-ar-toc-pli'; pli.setAttribute('aria-hidden', 'true');
          cur.ul = document.createElement('ol'); cur.ul.className = 'cv-ar-toc-sous';
          pli.appendChild(cur.ul); cur.li.appendChild(pli); cur.pli = pli;
        }
        var sl = document.createElement('li'), sa = document.createElement('a');
        sa.className = 'cv-ar-toc-h3'; sa.href = '#' + h.id; sa.textContent = lab; sa.tabIndex = -1;
        sl.style.setProperty('--d', (120 + 50 * cur.subs.length) + 'ms');
        sl.appendChild(sa); cur.ul.appendChild(sl); cur.subs.push({ h: h, a: sa });
      }
    });
    liste.innerHTML = ''; liste.appendChild(ol);
    var pct = $('[data-cv-ar-pct]', box), barre = $('[data-cv-ar-barre]', box), bascule = $('[data-cv-ar-bascule]', box);
    var mq = window.matchMedia ? matchMedia('(max-width: 991px)') : { matches: false }, actif = -1, actif3 = null;
    function ouvrir(on) {
      box.classList.toggle('cv-ar-ferme', !on);
      if (bascule) {
        bascule.setAttribute('aria-expanded', on ? 'true' : 'false');
        txt($('[data-cv-ar-bascule-txt]', bascule), on ? 'Masquer' : 'Afficher');
        var ch = $('svg', bascule); if (ch) ch.style.transform = on ? 'rotate(180deg)' : '';
      }
    }
    if (bascule) {
      bascule.setAttribute('aria-controls', liste.id || (liste.id = 'cv-ar-sommaire-liste'));
      bascule.addEventListener('click', function (e) { e.preventDefault(); if (mq.matches) ouvrir(box.classList.contains('cv-ar-ferme')); });
    }
    function majMq() { ouvrir(!mq.matches); }
    if (mq.addEventListener) mq.addEventListener('change', majMq); else if (mq.addListener) mq.addListener(majMq);
    majMq();
    function haut() { var nav = navEl(), b = nav ? nav.getBoundingClientRect().bottom : 0; return Math.max(0, b) + (mq.matches ? box.offsetHeight : 0); }
    function maj() {
      var a = -1, a3 = null, r = t.getBoundingClientRect(), vh = window.innerHeight, seuil = Math.max(140, haut() + 40);
      items.forEach(function (it, k) { if (it.h.getBoundingClientRect().top < seuil) a = k; });
      if (a >= 0) items[a].subs.forEach(function (s) { if (s.h.getBoundingClientRect().top < seuil) a3 = s; });
      if (a !== actif) {
        items.forEach(function (it, k) {
          var on = k === a;
          it.li.classList.toggle('cv-ar-toc-on', on);
          if (on) it.a.setAttribute('aria-current', 'location'); else it.a.removeAttribute('aria-current');
          if (it.pli) it.pli.setAttribute('aria-hidden', on ? 'false' : 'true');
          it.subs.forEach(function (s) { s.a.tabIndex = on ? 0 : -1; });
        });
        actif = a;
      }
      if (a3 !== actif3) { if (actif3) actif3.a.classList.remove('cv-ar-toc-on'); if (a3) a3.a.classList.add('cv-ar-toc-on'); actif3 = a3; }
      var total = r.height - vh + seuil, p = total > 0 ? clamp((seuil - r.top) / total) : (r.top < seuil ? 1 : 0);
      txt(pct, Math.round(p * 100) + ' %');
      if (barre) barre.style.width = (p * 100).toFixed(1) + '%';
    }
    var tick = false;
    function planifie() { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; maj(); }); } }
    addEventListener('scroll', planifie, { passive: true }); addEventListener('resize', planifie);
    maj();
    ol.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return;
      var h = document.getElementById(a.hash.slice(1)); if (!h) return;
      e.preventDefault(); e.stopPropagation();
      if (mq.matches) ouvrir(false);
      window.scrollTo({ top: Math.max(0, h.getBoundingClientRect().top + window.pageYOffset - Math.max(88, haut() + 16)), behavior: REDUCE ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', '#' + h.id);
    });
  }
  function arPartage(sec) {
    var c = $('link[rel="canonical"]'), url = (c && c.href) || location.origin + location.pathname;
    $$('[data-cv-ar-linkedin]', sec).forEach(function (a) {
      a.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url);
      a.target = '_blank'; a.rel = 'noopener';
    });
    $$('[data-cv-ar-copier]', sec).forEach(function (b) {
      var lab = $('[data-cv-ar-copier-txt]', b) || b, base = lab.textContent, minuterie;
      lab.setAttribute('role', 'status');
      b.addEventListener('click', function (e) {
        e.preventDefault();
        function fait() { txt(lab, 'Lien copié'); clearTimeout(minuterie); minuterie = setTimeout(function () { txt(lab, base); }, 2000); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(fait, function () { prompt('Copiez le lien :', url); });
        else { var z = document.createElement('textarea'); z.value = url; document.body.appendChild(z); z.select(); try { document.execCommand('copy'); fait(); } catch (er) { prompt('Copiez le lien :', url); } z.remove(); }
      });
    });
  }
  function arSimilaires(list) {
    var cur = location.pathname.replace(/\/$/, '').split('/').pop().toLowerCase(), n = 0;
    $$('a[href*="/blog/"], a[data-cv-slug]', list).forEach(function (a) {
      var ds = (a.getAttribute('data-cv-slug') || '').trim();
      if (ds && !/\/blog\/[^#?]/.test(a.getAttribute('href') || '')) a.setAttribute('href', '/blog/' + ds);
      var it = a.closest('.w-dyn-item') || a, slug = (ds || a.getAttribute('href').replace(/\/$/, '').split('/').pop()).toLowerCase();
      var garde = slug !== cur && n < 3;
      if (garde) n++;
      it.style.display = garde ? 'block' : 'none';
    });
  }
  function arJsonLd(sec, t) {
    if ($('script[data-cv-article]')) return;
    var h = $('h1', sec), o = location.origin, u = o + location.pathname, img = $('[data-cv-ar-image]', sec);
    var aut = $('[data-cv-ar-auteur]', sec), d = $('[data-cv-ar-datepub]', sec), nom = h ? h.textContent.trim() : document.title;
    var post = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: nom, mainEntityOfPage: u,
      publisher: { '@type': 'Organization', name: 'Covalt', url: o + '/' } };
    var iso = d && (d.getAttribute('datetime') || ''), dt = iso ? new Date(iso) : d ? new Date(d.textContent) : null;
    if (dt && !isNaN(dt)) post.datePublished = dt.toISOString();
    if (img && img.currentSrc || img && img.src) post.image = img.currentSrc || img.src;
    if (aut && aut.textContent.trim()) post.author = { '@type': 'Person', name: aut.textContent.trim() };
    var s = document.createElement('script');
    s.type = 'application/ld+json'; s.setAttribute('data-cv-article', '');
    s.textContent = JSON.stringify([post, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: o + '/' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: o + '/blog' },
      { '@type': 'ListItem', position: 3, name: nom, item: u }] }]);
    document.head.appendChild(s);
  }
  function article() {
    anims('article').forEach(function (sec) {
      headerOffset();
      var t = $('[data-cv-ar-texte]', sec);
      if (t) {
        arNettoie(t);
        var mots = (t.textContent.match(/[A-Za-zÀ-ÿ0-9’'-]+/g) || []).length;
        $$('[data-cv-ar-lecture]', sec).forEach(function (el) {
          txt($('[data-cv-ar-lecture-txt]', el) || el, Math.max(1, Math.round(mots / 230)) + ' min de lecture');
          el.style.display = 'flex';
        });
        arSommaire(sec, t);
      }
      var aut = $('[data-cv-ar-auteur]', sec), ini = $('[data-cv-ar-initiales]', sec), nom = aut ? aut.textContent.trim() : '';
      if (ini) {
        if (nom) txt(ini, nom.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(''));
        else ini.style.display = 'none';
      }
      arPartage(sec);
      arJsonLd(sec, t);
      // Fil d'Ariane : la catégorie renvoie à la liste filtrée (/blog?categorie={slug}).
      $$('[data-cv-ar-cat]', sec).forEach(function (a) {
        var c = (a.getAttribute('data-cv-ar-cat') || '').trim();
        if (c) a.setAttribute('href', '/blog?categorie=' + encodeURIComponent(c));
      });
    });
    $$('[data-cv-ar-similaires]').forEach(arSimilaires);
  }

  /* ---------- Header et footer du site (refonte) ----------
     [data-cv-hd] : menus déroulants [data-cv-hd-dd] (bouton [data-cv-hd-btn], panneau [data-cv-hd-pan]) ouverts au survol,
     au clic et au clavier ; menu mobile [data-cv-hd-burger] → [data-cv-hd-mob] ; sélecteur de langue [data-cv-lang].
     Liens internes en « /… » : préfixés « /en » sur la version anglaise (Webflow Localization, sous-dossier /en/). */
  function enCours() { return /^en\b/i.test(document.documentElement.lang || '') || /^\/en(\/|$)/.test(location.pathname); }
  function sansEn(p) { return p.replace(/^\/en(?=\/|$)/, '') || '/'; }
  function avecEn(p) { p = sansEn(p); return p === '/' ? '/en' : '/en' + p; }
  function hdLiens(root) {
    if (!enCours()) return;
    $$('a[href^="/"]', root).forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.indexOf('//') === 0 || /^\/en(\/|$|#|\?)/.test(h)) return;
      var i = h.search(/[?#]/), p = i < 0 ? h : h.slice(0, i), q = i < 0 ? '' : h.slice(i);
      a.setAttribute('href', avecEn(p) + q);
    });
  }
  function hdLangue(root) {
    $$('[data-cv-lang]', root).forEach(function (g) {
      var en = enCours(), fr = $('[data-cv-lang-fr]', g), eng = $('[data-cv-lang-en]', g), pill = $('[data-cv-lang-pill]', g);
      // Tant que la page n'a pas de version anglaise publiée (pas de lien hreflang="en"), le sélecteur est masqué pour éviter un lien vers une 404.
      if (!en && !$('link[rel="alternate"][hreflang^="en"]')) { (g.closest('.cv-hd-mob-langue') || g).style.display = 'none'; return; }
      function alt(l) {
        var link = $('link[rel="alternate"][hreflang="' + l + '"]') || $('link[rel="alternate"][hreflang^="' + l + '-"]');
        if (link) { try { var u = new URL(link.href); return u.pathname + location.search + location.hash; } catch (e) {} }
        return (l === 'en' ? avecEn(location.pathname) : sansEn(location.pathname)) + location.search + location.hash;
      }
      if (fr) { fr.setAttribute('href', alt('fr')); fr.setAttribute('hreflang', 'fr'); fr.setAttribute('aria-current', en ? 'false' : 'true'); fr.classList.toggle('cv-lang-on', !en); }
      if (eng) { eng.setAttribute('href', alt('en')); eng.setAttribute('hreflang', 'en'); eng.setAttribute('aria-current', en ? 'true' : 'false'); eng.classList.toggle('cv-lang-on', en); }
      if (pill) pill.style.transform = en ? 'translateX(34px)' : 'none';
      [fr, eng].forEach(function (a) {
        if (!a) return;
        a.addEventListener('click', function (e) {
          var cible = a === eng;
          if (cible === en) { e.preventDefault(); return; }
          if (!pill || REDUCE) return;
          e.preventDefault();
          pill.style.transform = cible ? 'translateX(34px)' : 'none';
          fr && fr.classList.toggle('cv-lang-on', !cible); eng && eng.classList.toggle('cv-lang-on', cible);
          setTimeout(function () { location.href = a.href; }, 260);
        });
      });
    });
  }
  function hdMenus(root) {
    var dds = $$('[data-cv-hd-dd]', root), fine = window.matchMedia && matchMedia('(hover: hover)').matches;
    function fermer(sauf) { dds.forEach(function (d) { if (d !== sauf) etat(d, false); }); }
    function etat(d, on) {
      d.classList.toggle('cv-hd-dd-on', on);
      var b = $('[data-cv-hd-btn]', d); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    dds.forEach(function (d, i) {
      var b = $('[data-cv-hd-btn]', d), pan = $('[data-cv-hd-pan]', d), t;
      if (!b || !pan) return;
      pan.id = pan.id || 'cv-hd-pan-' + i;
      b.setAttribute('role', 'button'); b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-controls', pan.id); b.setAttribute('aria-expanded', 'false');
      if (b.tagName === 'A') b.setAttribute('href', '#');
      if (fine) {
        d.addEventListener('mouseenter', function () { clearTimeout(t); fermer(d); etat(d, true); });
        d.addEventListener('mouseleave', function () { t = setTimeout(function () { etat(d, false); }, 120); });
      }
      b.addEventListener('click', function (e) { e.preventDefault(); var on = !d.classList.contains('cv-hd-dd-on'); fermer(d); etat(d, on); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); fermer(d); etat(d, true); var a = $('a', pan); a && a.focus(); }
      });
      d.addEventListener('focusout', function () { setTimeout(function () { if (!d.contains(document.activeElement)) etat(d, false); }, 0); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      dds.forEach(function (d) { if (d.classList.contains('cv-hd-dd-on')) { etat(d, false); var b = $('[data-cv-hd-btn]', d); b && b.focus(); } });
    });
    document.addEventListener('click', function (e) { if (!root.contains(e.target)) fermer(); });
  }
  function hdMobile(root) {
    var btn = $('[data-cv-hd-burger]', root), mob = $('[data-cv-hd-mob]', root);
    if (!btn || !mob) return;
    mob.id = mob.id || 'cv-hd-mob';
    btn.setAttribute('role', 'button'); btn.setAttribute('aria-controls', mob.id); btn.setAttribute('aria-expanded', 'false');
    if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', enCours() ? 'Menu' : 'Menu');
    if (btn.tagName === 'A') btn.setAttribute('href', '#');
    function ouvrir(on) {
      root.classList.toggle('cv-hd-mob-on', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      document.documentElement.classList.toggle('cv-noscroll', on);
    }
    btn.addEventListener('click', function (e) { e.preventDefault(); ouvrir(!root.classList.contains('cv-hd-mob-on')); });
    $$('a', mob).forEach(function (a) { a.addEventListener('click', function () { ouvrir(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('cv-hd-mob-on')) { ouvrir(false); btn.focus(); } });
    var mq = window.matchMedia && matchMedia('(min-width: 992px)');
    if (mq) (mq.addEventListener ? mq.addEventListener('change', function (q) { if (q.matches) ouvrir(false); }) : mq.addListener(function (q) { if (q.matches) ouvrir(false); }));
  }
  function siteHeader() {
    $$('[data-cv-hd]').forEach(function (root) {
      headerOffset(); hdLiens(root); hdLangue(root); hdMenus(root); hdMobile(root);
    });
    $$('[data-cv-ft]').forEach(hdLiens);
  }

  /* Popup de prise de rendez-vous [data-cv-rdvp] : ouvert par les liens [data-meet], « #contact » et [data-cv-rdv-ouvrir].
     Calendrier HubSpot (data-cv-url ; surcharge possible par [data-cv-rdv-url] sur la page) chargé à la première ouverture,
     UTM transmis. Fermeture : croix [data-cv-rdvp-fermer], voile, Échap ; page bloquée derrière ; focus rendu au bouton. */
  function rdvPopup() {
    var pop = $('[data-cv-rdvp]');
    if (!pop) return;
    if (pop.parentNode !== document.body) document.body.appendChild(pop);
    var box = $('[data-cv-rdvp-box]', pop) || pop, zone = $('[data-cv-rdvp-cal]', pop) || box, frame, retour;
    var surcharge = $('[data-cv-rdv-url]'), url = (surcharge && surcharge.getAttribute('data-cv-rdv-url')) || pop.getAttribute('data-cv-url');
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-hidden', 'true');
    function ouvrir(src) {
      retour = src || document.activeElement;
      if (!frame && url) {
        frame = document.createElement('iframe');
        frame.title = enCours() ? 'Choose a slot with a Covalt expert' : 'Choisir un créneau avec un expert Covalt';
        css(frame, { width: '100%', height: '680px', border: '0', display: 'block' });
        frame.src = suivi(url);
        zone.appendChild(frame);
        hauteur(frame);
      }
      pop.classList.add('cv-rdvp-on'); pop.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('cv-noscroll');
      var x = $('[data-cv-rdvp-fermer]', pop); x && setTimeout(function () { x.focus(); }, 30);
    }
    function fermer() {
      if (!pop.classList.contains('cv-rdvp-on')) return;
      pop.classList.remove('cv-rdvp-on'); pop.setAttribute('aria-hidden', 'true');
      if (!$('[data-cv-hd].cv-hd-mob-on')) document.documentElement.classList.remove('cv-noscroll');
      retour && retour.focus && retour.focus();
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-meet], a[href="#contact"], [data-cv-rdv-ouvrir]');
      if (a && !pop.contains(a)) {
        // Capture + arrêt de la propagation : sinon le défilement doux de Webflow emmène aussi la page vers la section #contact.
        e.preventDefault(); e.stopPropagation();
        var hd = $('[data-cv-hd].cv-hd-mob-on'); if (hd) { hd.classList.remove('cv-hd-mob-on'); var b = $('[data-cv-hd-burger]', hd); b && b.setAttribute('aria-expanded', 'false'); }
        ouvrir(a); return;
      }
      if (e.target.closest && e.target.closest('[data-cv-rdvp-fermer]')) { e.preventDefault(); fermer(); return; }
      if (pop.classList.contains('cv-rdvp-on') && !box.contains(e.target)) fermer();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (!pop.classList.contains('cv-rdvp-on')) return;
      if (e.key === 'Escape') { fermer(); return; }
      if (e.key !== 'Tab') return;
      var f = $$('a[href], button, iframe, [tabindex]:not([tabindex="-1"])', box);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }

  /* Mot rotatif du hero [data-cv-rot] : mots [data-cv-rot-w] superposés ; toutes les data-cv-rot ms (1000 par défaut),
     le mot courant sort vers le haut (translateY -105 %) et le suivant monte (520 ms, cubic-bezier(.3,0,0,1)).
     Pause hors écran ; prefers-reduced-motion : premier mot fixe. */
  function rotator() {
    $$('[data-cv-rot]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      var mots = $$('[data-cv-rot-w]', root), n = mots.length, i = 0, vu = true;
      if (n < 2) return;
      function poser() {
        var prec = (i + n - 1) % n;
        mots.forEach(function (m, k) {
          m.style.transform = k === i ? 'translateY(0)' : k === prec ? 'translateY(-105%)' : 'translateY(105%)';
          m.style.opacity = k === i ? '1' : '0';
        });
      }
      poser();
      if (REDUCE) return;
      watch(root, 0, function (v) { vu = v; });
      setInterval(function () { if (vu && !document.hidden) { i = (i + 1) % n; poser(); } }, +root.getAttribute('data-cv-rot') || 1000);
    });
  }

  /* ---------- Home : section Offres [data-cv-of] ----------
     Onglets [data-cv-of-tab] (0 Connect, 1 Protection, 2 Servicing), panneaux [data-cv-of-pan] ; onglet initial = Protection.
     Défilement automatique toutes les 9 s quand la section est à l'écran, pause au survol du panneau, verrouillage au clic.
     Barre de progression [data-cv-of-fill] ; barre d'onglets collée sous le header (compacte une fois collée).
     Illustrations dessinées ici dans [data-cv-illu="connect|protection|servicing"], textes FR / EN. */
  var OF_MS = 9000;
  var OF_EN = {
    'Dossiers pré-qualifiés': 'Pre-qualified deals', 'Sélection pour votre profil de risque': 'Selected for your risk profile', '210 opérations': '210 deals',
    'Opération': 'Deal', 'Montant': 'Amount', 'Security Package': 'Security Package', 'NOUVEAU': 'NEW', 'Durée': 'Term',
    'Demander une mise en relation': 'Request an introduction', "Demande transmise à l'équipe Covalt.": 'Request sent to the Covalt team.', 'Fermer': 'Close',
    'Financement immobilier': 'Real estate financing', 'Restructuration': 'Restructuring', "Financement d'acquisition": 'Acquisition financing',
    'Fiducie-sûreté': 'Security trust', 'Agent des sûretés': 'Security agent', 'Nantissement': 'Pledge', '48 mois': '48 months', '60 mois': '60 months', '72 mois': '72 months',
    'Compte courant · FR76 •••• •••• 4821': 'Current account · FR76 •••• •••• 4821', 'Connecté': 'Connected', 'Solde en temps réel': 'Real-time balance',
    'Synchro. il y a 2 min': 'Synced 2 min ago', 'Sous le seuil': 'Below threshold', 'Covenant : trésorerie minimale': 'Covenant: minimum cash', 'Covenant : trésorerie min.': 'Covenant: min. cash', 'Montant · Sûreté': 'Amount · Security', 'Bris de covenant détecté': 'Covenant breach detected',
    'Virement non autorisé de 60 000 € : la trésorerie passe sous le seuil de 150 000 €. Que souhaitez-vous faire ?': 'Unauthorised €60,000 transfer: cash falls below the €150,000 threshold. What would you like to do?',
    'Appel de fonds acquéreur — Lot B12': 'Buyer capital call — Lot B12', 'Encaissement': 'Receipt', 'Facture entreprise gros œuvre': 'Structural works invoice',
    'Fournisseur': 'Supplier', 'Virement sortant — SAS Holding Martin': 'Outgoing transfer — SAS Holding Martin', 'Non autorisé': 'Unauthorised',
    'Bris de covenant détecté · virement non autorisé': 'Covenant breach detected · unauthorised transfer', "Réduire l'alerte": 'Minimise the alert',
    "Ouvrir l'alerte : bris de covenant détecté": 'Open the alert: covenant breach detected', 'Équipe Covalt': 'Covalt team',
    'Un virement non autorisé de 60 000 € vers une société liée vient de faire passer la trésorerie sous le seuil contractuel de 150 000 €. Que souhaitez-vous faire ?':
      'An unauthorised €60,000 transfer to a related company has just taken cash below the €150,000 contractual threshold. What would you like to do?',
    "Demander l'activation de la sûreté": 'Request enforcement of the security', "Échanger avec l'emprunteur": 'Talk to the borrower',
    'Administration déléguée': 'Delegated administration', 'Octobre 2026 · 4 opérations': 'October 2026 · 4 deals', 'traités': 'processed',
    'Représentation de la masse (RMO)': 'Bondholder representation', 'Émission obligataire · Élan Finance': 'Bond issue · Élan Finance',
    'Collecte du reporting T3': 'Q3 reporting collection', 'Pivot Performance · échéance 30/10': 'Pivot Performance · due 30/10',
    'Gestion extinctive (GEX)': 'Run-off management', 'Portefeuille Lab · 12 lignes': 'Lab portfolio · 12 lines',
    'À INSTRUIRE': 'TO REVIEW', 'EN COURS': 'IN PROGRESS', 'TRAITÉ': 'DONE'
  };
  function ofT(s) { return enCours() && OF_EN[s] ? OF_EN[s] : s; }
  function ofEur(n) {
    var v = Math.round(Math.abs(n));
    return enCours() ? '€' + v.toLocaleString('en-GB') : v.toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' €';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var OF_MONO = "font-family:'JetBrains Mono','SF Mono',monospace;", OF_DISP = "font-family:'Gerstner Programm',sans-serif;", OF_T3 = 'color:rgba(8,20,18,.4);', OF_T2 = 'color:rgba(8,20,18,.62);';
  var OF_SH = 'box-shadow:0 24px 48px rgba(8,20,18,.12),0 0 0 1px rgba(8,20,18,.06);';
  var OF_X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var ofStyle = false;
  function ofCss() {
    if (ofStyle) return; ofStyle = true;
    var s = document.createElement('style');
    s.textContent = '@keyframes cvFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes lpIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}'
      + '@keyframes lpBump{0%{opacity:0;transform:scale(.9)}55%{opacity:1;transform:scale(1.035)}78%{transform:scale(.99)}100%{opacity:1;transform:scale(1)}}'
      + '@keyframes lpLive{0%{box-shadow:0 0 0 0 rgba(36,130,107,.5)}100%{box-shadow:0 0 0 8px rgba(36,130,107,0)}}'
      + '@keyframes lpPulse{0%{box-shadow:0 0 0 0 rgba(178,58,46,.5)}100%{box-shadow:0 0 0 10px rgba(178,58,46,0)}}'
      + '@keyframes lpHalo{0%{transform:scale(1);opacity:.5}100%{transform:scale(2.6);opacity:0}}'
      + '.cv-cx-row{transition:background 300ms,box-shadow 300ms}.cv-cx-row[data-reel]{cursor:pointer}.cv-cx-row[data-reel]:hover{background:#E8F3F7!important}'
      + '.cv-cx-btn:hover{background:#005A78!important}.cv-lp-a1:hover{background:#fff!important}.cv-lp-a2:hover{border-color:#fff!important}.cv-lp-x:hover{background:rgba(255,255,255,.08)!important;color:#fff!important}'
      + '[data-cv-of-pan]:not(.cv-of-pan-on){display:none}'
      + '.cv-of-t0.cv-of-on{background:#007AA3}.cv-of-t1.cv-of-on{background:#24826B}.cv-of-t2.cv-of-on{background:#6B6B4F}'
      + '.cv-of-on .cv-of-tab-k,.cv-of-on .cv-of-tab-cn,.cv-of-on .cv-of-tab-cl{color:#fff}.cv-of-on .cv-of-tab-s{color:rgba(255,255,255,.88)}'
      + '.cv-of-on .cv-of-tab-logo,.cv-of-on .cv-of-bar{filter:brightness(0) invert(1)}'
      + '.cv-of-colle .cv-of-tabs{padding-bottom:12px}.cv-of-colle .cv-of-tab{padding:14px 16px 12px}.cv-of-colle .cv-of-tab-s{display:none}.cv-of-colle .cv-of-bar{top:0}'
      + '@media (max-width:767px){.cv-of-colle .cv-of-tabs{padding-bottom:0}.cv-of-colle .cv-of-tab{padding:10px}}'
      + '@media (prefers-reduced-motion:reduce){[data-cv-illu] *{animation:none!important;transition:none!important}}';
    document.head.appendChild(s);
  }

  /* Loan Connect : tableau d'opérations, ligne « NOUVEAU » tournante, popup de mise en relation (auto toutes les 7,5 s tant qu'on ne touche pas). */
  var CX_DEALS = [
    { name: 'Horizon Croissance', obj: 'Financement immobilier', amount: '3 700 000 €', en: '€3,700,000', sec: 'Fiducie-sûreté', dur: '48 mois' },
    { name: 'Opération Centurion', obj: 'Restructuration', amount: '15 250 999 €', en: '€15,250,999', sec: 'Agent des sûretés', dur: '60 mois' },
    { name: 'Initiative Rubis', obj: "Financement d'acquisition", amount: '11 700 999 €', en: '€11,700,999', sec: 'Nantissement', dur: '72 mois' }
  ];
  function illuConnect(box, ctx) {
    var sel = null, auto = false, last = -1, demande = false, touche = false, t;
    // En mobile (maquette 393 px) : deux colonnes, montant et sûreté empilés.
    var cp = MOBILE(), COLS = cp ? 'grid-template-columns:1.3fr 1fr;gap:4px 10px;padding:12px 14px;' : 'grid-template-columns:1.4fr 1fr auto;gap:12px;padding:13px 20px;';
    var pill = 'padding:2px 8px;border-radius:999px;background:#EEF6F9;border:1px solid #B8D8E6;font-size:11px;color:#005A78;white-space:nowrap';
    function amt(d) { return enCours() ? d.en : d.amount; }
    function sk(w1, w2) { return '<div class="cv-cx-row" style="display:grid;' + COLS + 'align-items:center;border-top:1px solid #DCE2DF;background:#fff"><span style="display:flex;flex-direction:column;justify-content:center;gap:8px;min-height:34px"><span style="display:block;height:8px;width:' + w1 + ';background:#E6EAE8;border-radius:2px"></span><span style="display:block;height:6px;width:' + w2 + ';background:#EEF1EF;border-radius:2px"></span></span>' + (cp ? '<span style="display:flex;flex-direction:column;gap:8px"><span style="display:block;height:8px;width:60%;background:#E6EAE8;border-radius:2px"></span><span style="display:block;height:6px;width:40%;background:#EEF1EF;border-radius:2px"></span></span>' : '<span style="display:block;height:8px;width:70%;background:#E6EAE8;border-radius:2px"></span><span style="display:block;height:8px;width:56px;background:#EEF1EF;border-radius:2px"></span>') + '</div>'; }
    box.innerHTML = '<div style="position:relative;overflow:hidden">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #DCE2DF"><div style="display:flex;flex-direction:column;gap:2px"><span style="' + OF_DISP + 'font-size:17px">' + ofT('Dossiers pré-qualifiés') + '</span><span style="' + OF_MONO + 'font-size:11px;' + OF_T3 + '">' + ofT('Sélection pour votre profil de risque') + '</span></div><span style="' + OF_MONO + 'font-size:12px;' + OF_T2 + 'white-space:nowrap">' + ofT('210 opérations') + '</span></div>'
      + '<div style="display:grid;' + (cp ? 'grid-template-columns:1.3fr 1fr;gap:10px;padding:10px 14px;' : 'grid-template-columns:1.4fr 1fr auto;gap:12px;padding:10px 20px;') + 'font-size:10px;letter-spacing:.08em;text-transform:uppercase;' + OF_T3 + 'background:#F5F7F5"><span>' + ofT('Opération') + '</span>' + (cp ? '<span>' + ofT('Montant · Sûreté') + '</span>' : '<span>' + ofT('Montant') + '</span><span>Security Package</span>') + '</div>'
      + CX_DEALS.map(function (d, i) {
        return '<div class="cv-cx-row" data-reel="' + i + '" role="button" tabindex="0" style="display:grid;' + COLS + 'font-size:13px;align-items:center;border-top:1px solid #DCE2DF;background:#fff">'
          + '<span style="display:flex;flex-direction:column;min-width:0"><span style="font-weight:500;display:flex;gap:8px;align-items:center">' + esc(d.name) + '<span data-cx-new style="' + OF_MONO + 'font-size:9px;letter-spacing:.08em;color:#007AA3;opacity:0;transition:opacity 500ms">' + ofT('NOUVEAU') + '</span></span><span style="font-size:11px;' + OF_T3 + '">' + ofT(d.obj) + '</span></span>'
          + (cp ? '<span style="display:flex;flex-direction:column;gap:4px;align-items:flex-start;min-width:0">' : '') + '<span style="' + OF_MONO + 'font-size:12px">' + amt(d) + '</span><span style="' + pill + '">' + ofT(d.sec) + '</span>' + (cp ? '</span>' : '') + '</div>';
      }).join('') + sk('58%', '36%') + sk('46%', '30%')
      + '<div data-cx-pop style="position:absolute;inset:0;background:rgba(8,20,18,.32);display:flex;align-items:center;justify-content:center;padding:' + (cp ? 14 : 24) + 'px;opacity:0;pointer-events:none;transition:opacity 350ms cubic-bezier(.2,0,0,1)">'
      + '<div data-cx-pbox style="width:100%;max-width:360px;background:#fff;' + OF_SH + 'transform:translateY(16px) scale(.98);transition:transform 450ms cubic-bezier(.3,0,0,1)"></div></div></div>';
    var rows = $$('[data-reel]', box), pop = $('[data-cx-pop]', box), pbox = $('[data-cx-pbox]', box);
    function dessinerPop() {
      var d = CX_DEALS[sel !== null ? sel : Math.max(0, last)];
      pbox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:18px 20px;border-bottom:1px solid #DCE2DF"><div style="display:flex;flex-direction:column;gap:2px"><span style="' + OF_DISP + 'font-size:19px">' + esc(d.name) + '</span><span style="font-size:12px;' + OF_T3 + '">' + ofT(d.obj) + '</span></div><a href="#" data-cx-fermer aria-label="' + ofT('Fermer') + '" style="width:28px;height:28px;display:grid;place-items:center;' + OF_T2 + '">' + OF_X + '</a></div>'
        + '<div style="display:flex;flex-direction:column;gap:10px;padding:16px 20px;font-size:13px"><div style="display:flex;justify-content:space-between"><span style="' + OF_T2 + '">' + ofT('Montant') + '</span><span style="' + OF_MONO + '">' + amt(d) + '</span></div><div style="display:flex;justify-content:space-between"><span style="' + OF_T2 + '">' + ofT('Durée') + '</span><span style="' + OF_MONO + '">' + ofT(d.dur) + '</span></div><div style="display:flex;justify-content:space-between;align-items:center"><span style="' + OF_T2 + '">Security Package</span><span style="' + pill + '">' + ofT(d.sec) + '</span></div></div>'
        + '<div style="padding:0 20px 20px">' + (demande
          ? '<div style="display:flex;gap:10px;align-items:center;padding:12px 14px;background:#EEF6F9;border:1px solid #B8D8E6;font-size:13px;color:#005A78"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="flex:none" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' + ofT("Demande transmise à l'équipe Covalt.") + '</div>'
          : '<a href="#" data-cx-demander class="cv-cx-btn" style="display:flex;align-items:center;justify-content:center;width:100%;height:44px;background:#007AA3;color:#fff;border-radius:4px;font-size:14px;font-weight:500;text-decoration:none">' + ofT('Demander une mise en relation') + '</a>') + '</div>';
    }
    function rendu() {
      var hi = ctx.tick % 3;
      rows.forEach(function (r, i) {
        var on = i === sel;
        r.style.background = on ? '#E8F3F7' : i === hi ? '#F3F9FB' : '#fff';
        r.style.boxShadow = on ? 'inset 3px 0 0 #007AA3' : 'none';
        $('[data-cx-new]', r).style.opacity = i === hi ? '1' : '0';
      });
      pop.style.opacity = sel !== null ? '1' : '0'; pop.style.pointerEvents = sel !== null ? 'auto' : 'none';
      pbox.style.transform = sel !== null ? 'none' : 'translateY(16px) scale(.98)';
    }
    function ouvrir(i, a) {
      if (!a) { touche = true; clearTimeout(t); }
      sel = i; auto = a; demande = false; last = i; dessinerPop(); rendu();
    }
    function planifier() {
      clearTimeout(t);
      if (REDUCE || touche || ctx.tab !== 0) return;
      t = setTimeout(function () {
        ouvrir((last + 1) % 3, true);
        t = setTimeout(function () { sel = null; rendu(); planifier(); }, 4500);
      }, 3000);
    }
    rows.forEach(function (r, i) {
      r.addEventListener('click', function () { ouvrir(i, false); });
      r.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(i, false); } });
    });
    box.addEventListener('mouseenter', function () { if (touche) return; touche = true; clearTimeout(t); auto = false; });
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-cx-fermer]')) { e.preventDefault(); touche = true; clearTimeout(t); sel = null; rendu(); }
      else if (e.target.closest('[data-cx-demander]')) { e.preventDefault(); touche = true; clearTimeout(t); demande = true; auto = false; dessinerPop(); }
    });
    dessinerPop(); rendu();
    return {
      tick: rendu,
      montre: function () { touche = false; sel = null; rendu(); planifier(); },
      cache: function () { clearTimeout(t); sel = null; rendu(); },
      bloque: function () { return sel !== null && !auto; }
    };
  }

  /* Loan Protection : compte séquestre, solde en temps réel, 3 opérations, alerte « bris de covenant » d'Arthur Bertin (à 2,7 s),
     réductible en pastille rouge à côté du solde. Chronologie 0 → 8,9 s, à l'écran et hors survol uniquement. */
  var LP_START = 247300, LP_SEUIL = 150000, LP_MAXB = 350000;
  var LP_TX = [
    { at: 500, label: 'Appel de fonds acquéreur — Lot B12', cat: 'Encaissement', date: '12/10 · 09:14', amt: 48000 },
    { at: 1300, label: 'Facture entreprise gros œuvre', cat: 'Fournisseur', date: '12/10 · 11:40', amt: -96500 },
    { at: 2100, label: 'Virement sortant — SAS Holding Martin', cat: 'Non autorisé', date: '12/10 · 14:02', amt: -60000, flag: true }
  ];
  function illuProtection(box, ctx, photo, opt) {
    opt = opt || {};
    var t = 0, mini = false, vu = 0, pause = false, wrap = box.parentNode;
    // opt.compact : carte du hero Loan Protection en mobile (maquette 393 px) : en-tête réduit, 2 opérations, alerte pleine largeur.
    var cp = !!opt.compact, ELL = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    var connecte = '<span style="display:inline-flex;align-items:center;gap:6px;flex:none;padding:3px 9px;border-radius:4px;background:#E8F4F0;border:1px solid #C2E0D6;font-size:11px;color:#18594A"><span style="width:6px;height:6px;border-radius:50%;background:#24826B;animation:lpLive 1.6s infinite"></span>' + ofT('Connecté') + '</span>';
    var point = opt.fixe ? '' : '<a href="#" data-lp-dot aria-label="' + ofT("Ouvrir l'alerte : bris de covenant détecté") + '" style="position:relative;margin:-10px -11px -10px auto;align-self:center;flex:none;width:44px;height:44px;display:grid;place-items:center;opacity:0;transform:scale(.3);pointer-events:none;transition:opacity 300ms,transform 450ms cubic-bezier(.34,1.56,.64,1)"><span style="position:absolute;width:22px;height:22px;border-radius:50%;background:#E86A5B;opacity:.45;animation:lpHalo 1.8s cubic-bezier(.2,0,0,1) infinite"></span><span style="position:relative;width:22px;height:22px;border-radius:50%;background:#E5483A;box-shadow:0 0 0 3px rgba(255,255,255,.9),0 6px 16px rgba(229,72,58,.55),inset 0 -3px 6px rgba(120,20,10,.35),inset 0 3px 5px rgba(255,255,255,.45);display:grid;place-items:center;color:#fff;' + OF_MONO + 'font-size:12px;font-weight:600;line-height:1">!</span></a>';
    box.innerHTML = '<div data-lp-card style="transition:filter 500ms">'
      + (cp
        ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #DCE2DF"><div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1"><span style="font-size:14px;font-weight:500;' + ELL + '">SCCV Les Terrasses du Parc</span><span style="' + OF_MONO + 'font-size:10px;' + OF_T3 + ELL + '">' + ofT('Compte courant · FR76 •••• •••• 4821') + '</span></div>' + connecte + '</div>'
        : '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:18px 20px;border-bottom:1px solid #DCE2DF"><div style="display:flex;gap:12px;align-items:center;min-width:0"><div style="width:36px;height:36px;flex:none;background:#F5F7F5;border:1px solid #DCE2DF;display:grid;place-items:center;' + OF_MONO + 'font-size:10px;' + OF_T2 + '">BQ</div><div style="display:flex;flex-direction:column;gap:2px;min-width:0"><span style="font-size:15px;font-weight:500">SCCV Les Terrasses du Parc</span><span style="' + OF_MONO + 'font-size:11px;' + OF_T3 + '">' + ofT('Compte courant · FR76 •••• •••• 4821') + '</span></div></div>' + connecte + '</div>')
      + '<div style="padding:' + (cp ? '14px 16px' : '18px 20px') + ';display:flex;flex-direction:column;gap:' + (cp ? 10 : 12) + 'px;border-bottom:1px solid #DCE2DF">'
      + (cp ? '<span style="font-size:12px;' + OF_T2 + '">' + ofT('Solde en temps réel') + '</span>'
        : '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><span style="font-size:12px;' + OF_T2 + '">' + ofT('Solde en temps réel') + '</span><span style="font-size:11px;' + OF_MONO + OF_T3 + '">' + ofT('Synchro. il y a 2 min') + '</span></div>')
      + '<div style="display:flex;align-items:baseline;gap:10px"><span data-lp-bal style="' + OF_DISP + 'font-size:' + (cp ? '28px;line-height:1.05' : '34px') + ';letter-spacing:-.02em;font-feature-settings:\'tnum\' 1;transition:color 400ms"></span><span data-lp-sous style="font-size:12px;color:#B23A2E;opacity:0;transition:opacity 400ms">' + ofT('Sous le seuil') + '</span>' + point + '</div>'
      + '<div style="position:relative;height:6px;background:#F5F7F5"><div data-lp-bar style="position:absolute;left:0;top:0;bottom:0;transition:width 300ms linear,background 400ms"></div><div style="position:absolute;left:42.8%;top:-5px;bottom:-5px;width:0;border-left:1.5px dashed #B23A2E"></div></div>'
      + '<div style="display:flex;justify-content:space-between;font-size:11px;' + OF_T3 + '"><span>' + ofT(cp ? 'Covenant : trésorerie min.' : 'Covenant : trésorerie minimale') + '</span><span style="color:#B23A2E">' + ofEur(LP_SEUIL) + '</span></div></div>'
      + '<div data-lp-txs style="min-height:' + (cp ? 120 : 156) + 'px"></div></div>';
    var voile = document.createElement('div'), zone = document.createElement('div');
    css(voile, { position: 'absolute', background: 'rgba(8,20,18,.28)', opacity: '0', transition: 'opacity 500ms', pointerEvents: 'none' });
    voile.className = 'cv-lp-voile'; zone.className = 'cv-lp-zone';
    css(zone, { position: 'absolute', display: 'none', placeItems: 'center', padding: cp ? '0 10px' : '0 24px', pointerEvents: 'none' });
    var A1 = 'height:' + (cp ? 36 : 34) + 'px;padding:0 ' + (cp ? 10 : 12) + 'px;border-radius:4px;font-size:12px;font-weight:500;align-items:center;' + (cp ? 'display:flex;justify-content:center;' : 'display:inline-flex;');
    zone.innerHTML = '<div style="position:relative;width:100%;' + (cp ? '' : 'max-width:440px') + '"><div data-lp-alerte style="transition:transform 560ms cubic-bezier(.34,1.45,.64,1),opacity 200ms">'
      + '<div style="position:relative;width:100%;background:#081412;color:#fff;border-radius:4px;box-shadow:0 24px 64px rgba(8,20,18,.45);animation:lpBump 650ms cubic-bezier(.3,0,0,1) both">'
      + '<div style="display:flex;align-items:center;gap:' + (cp ? 8 : 10) + 'px;padding:' + (cp ? '10px 14px' : '12px 18px') + ';border-bottom:1px solid rgba(255,255,255,.1)"><span style="width:' + (cp ? 7 : 8) + 'px;height:' + (cp ? 7 : 8) + 'px;border-radius:50%;background:#E86A5B;animation:lpPulse 1.6s infinite;flex:none"></span><span style="font-size:12px;color:rgba(255,255,255,.8);flex:1;min-width:0">' + ofT(cp ? 'Bris de covenant détecté' : 'Bris de covenant détecté · virement non autorisé') + '</span>' + (opt.fixe ? '<span style="' + OF_MONO + 'font-size:11px;color:rgba(255,255,255,.5)">14:02</span>' : '<a href="#" data-lp-fermer class="cv-lp-x" aria-label="' + ofT("Réduire l'alerte") + '" style="flex:none;width:28px;height:28px;margin:-4px -8px -4px 0;display:grid;place-items:center;border-radius:4px;color:rgba(255,255,255,.6)">' + OF_X + '</a>') + '</div>'
      + '<div style="display:flex;gap:' + (cp ? 10 : 14) + 'px;padding:' + (cp ? '12px 14px' : '16px 18px') + ';align-items:flex-start">' + (photo ? '<img src="' + esc(photo) + '" alt="Arthur Bertin, ' + ofT('Équipe Covalt') + '" width="' + (cp ? 32 : 44) + '" height="' + (cp ? 32 : 44) + '" style="width:' + (cp ? 32 : 44) + 'px;height:' + (cp ? 32 : 44) + 'px;flex:none;border-radius:50%;object-fit:cover;display:block">' : '')
      + '<div style="display:flex;flex-direction:column;gap:8px;min-width:0;flex:1">'
      + (cp ? '<span style="font-size:13px;font-weight:500">Arthur Bertin <span style="font-weight:400;color:rgba(255,255,255,.55)">· ' + ofT('Équipe Covalt') + '</span></span>'
        : '<div style="display:flex;justify-content:space-between;gap:8px"><span style="font-size:14px;font-weight:500">Arthur Bertin <span style="font-weight:400;color:rgba(255,255,255,.55)">· ' + ofT('Équipe Covalt') + '</span></span><span style="' + OF_MONO + 'font-size:11px;color:rgba(255,255,255,.5)">14:09</span></div>')
      + '<span style="font-size:' + (cp ? 12 : 13) + 'px;line-height:1.5;color:rgba(255,255,255,.86);animation:lpIn 500ms both">' + ofT(cp ? 'Virement non autorisé de 60 000 € : la trésorerie passe sous le seuil de 150 000 €. Que souhaitez-vous faire ?' : 'Un virement non autorisé de 60 000 € vers une société liée vient de faire passer la trésorerie sous le seuil contractuel de 150 000 €. Que souhaitez-vous faire ?') + '</span>'
      + '<div style="display:flex;' + (cp ? 'flex-direction:column;gap:6px' : 'flex-wrap:wrap;gap:8px') + ';animation:lpIn 500ms 150ms both"><span class="cv-lp-a1" style="' + A1 + 'background:#E0FEB3;color:#081412">' + ofT("Demander l'activation de la sûreté") + '</span><span class="cv-lp-a2" style="' + A1 + 'border:1px solid rgba(255,255,255,.3);color:#fff">' + ofT("Échanger avec l'emprunteur") + '</span></div>'
      + '</div></div></div></div></div>';
    wrap.appendChild(voile); wrap.appendChild(zone);
    var card = $('[data-lp-card]', box), bal = $('[data-lp-bal]', box), sous = $('[data-lp-sous]', box), bar = $('[data-lp-bar]', box), txs = $('[data-lp-txs]', box), dot = $('[data-lp-dot]', box), al = $('[data-lp-alerte]', zone);
    var montre = -1, alerteVue = false;
    // Voile et alerte posés exactement sur la carte (marges différentes en desktop et en mobile).
    function placer() {
      [voile, zone].forEach(function (el) { css(el, { top: box.offsetTop + 'px', left: box.offsetLeft + 'px', width: box.offsetWidth + 'px', height: box.offsetHeight + 'px' }); });
    }
    addEventListener('resize', placer);
    function rendu() {
      var b = LP_START;
      LP_TX.forEach(function (x) { var k = clamp((t - x.at) / 700); b += x.amt * (1 - Math.pow(1 - k, 3)); });
      var dessous = b < LP_SEUIL, alerte = t >= 2700;
      txt(bal, ofEur(b)); bal.style.color = dessous ? '#B23A2E' : '#081412'; sous.style.opacity = dessous ? '1' : '0';
      bar.style.width = (clamp(b / LP_MAXB) * 100).toFixed(1) + '%'; bar.style.background = dessous ? '#B23A2E' : '#24826B';
      var n = LP_TX.filter(function (x) { return t >= x.at; }).length;
      if (n !== montre) {
        montre = n;
        txs.innerHTML = LP_TX.slice(0, n).reverse().slice(0, cp ? 2 : 9).map(function (x) {
          if (cp) return '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:10px 16px;border-bottom:1px solid #DCE2DF;background:' + (x.flag ? 'rgba(178,58,46,.05)' : '#fff') + ';animation:lpIn 500ms cubic-bezier(.2,0,0,1) both">'
            + '<span style="font-size:12px;font-weight:500;' + ELL + '">' + ofT(x.label) + '</span><span style="' + OF_MONO + 'font-size:12px;text-align:right;color:' + (x.amt > 0 ? '#1E6E5A' : x.flag ? '#B23A2E' : '#081412') + '">' + (x.amt > 0 ? '+ ' : '− ') + ofEur(x.amt) + '</span>'
            + '<span style="font-size:11px;' + OF_T3 + '">' + x.date.split(' · ')[0] + '</span><span style="font-size:11px;text-align:right;color:' + (x.flag ? '#B23A2E' : 'rgba(8,20,18,.4)') + '">' + ofT(x.cat) + '</span></div>';
          return '<div style="display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:11px 20px;border-bottom:1px solid #DCE2DF;background:' + (x.flag ? 'rgba(178,58,46,.05)' : '#fff') + ';animation:lpIn 500ms cubic-bezier(.2,0,0,1) both">'
            + '<span style="font-size:13px;font-weight:500">' + ofT(x.label) + '</span><span style="' + OF_MONO + 'font-size:13px;text-align:right;color:' + (x.amt > 0 ? '#1E6E5A' : x.flag ? '#B23A2E' : '#081412') + '">' + (x.amt > 0 ? '+ ' : '− ') + ofEur(x.amt) + '</span>'
            + '<span style="font-size:11px;' + OF_T3 + '">' + x.date + '</span><span style="font-size:11px;text-align:right;color:' + (x.flag ? '#B23A2E' : 'rgba(8,20,18,.4)') + '">' + ofT(x.cat) + '</span></div>';
        }).join('');
      }
      var ouvert = alerte && !mini;
      if (alerte) placer();
      voile.style.opacity = ouvert ? '1' : '0';
      card.style.filter = ouvert ? 'blur(2.5px) grayscale(.6)' : 'none';
      if (alerte && !alerteVue) { alerteVue = true; zone.style.display = 'grid'; }
      if (!alerte && alerteVue) { alerteVue = false; zone.style.display = 'none'; }
      al.style.transform = mini ? 'scale(.04)' : 'none'; al.style.opacity = mini ? '0' : '1'; al.style.pointerEvents = mini ? 'none' : 'auto';
      al.style.transition = mini ? 'transform 480ms cubic-bezier(.6,0,.4,1),opacity 320ms 160ms' : 'transform 560ms cubic-bezier(.34,1.45,.64,1),opacity 200ms';
      if (dot) {
        dot.style.opacity = alerte && mini ? '1' : '0'; dot.style.transform = alerte && mini ? 'none' : 'scale(.3)'; dot.style.pointerEvents = alerte && mini ? 'auto' : 'none';
        dot.style.transitionDelay = mini ? '380ms' : '0ms';
      }
    }
    zone.addEventListener('click', function (e) {
      if (!dot || !e.target.closest('[data-lp-fermer]')) return;
      e.preventDefault();
      var cr = al.getBoundingClientRect(), dr = dot.getBoundingClientRect();
      al.style.transformOrigin = Math.round(dr.left + dr.width / 2 - cr.left) + 'px ' + Math.round(dr.top + dr.height / 2 - cr.top) + 'px';
      mini = true; rendu();
    });
    if (dot) dot.addEventListener('click', function (e) { e.preventDefault(); mini = false; rendu(); });
    wrap.addEventListener('mouseenter', function () { pause = true; });
    wrap.addEventListener('mouseleave', function () { pause = false; });
    rendu();
    // opt.loop (hero Loan Protection) : la séquence de 9 s recommence en boucle, sans dépendre d'un onglet.
    clock(function () { return (opt.loop || ctx.tab === 1) && ctx.vu && !pause && (opt.loop || t < 8900); }, function () {
      t += 100; if (opt.loop && t >= 9000) { t = 0; mini = false; montre = -1; } rendu();
    });
    return { montre: function () { t = REDUCE ? 8900 : 0; mini = false; montre = -1; rendu(); }, cache: function () {}, tick: function () {}, bloque: function () { return false; } };
  }

  /* Loan Servicing : 3 tâches qui passent « À instruire » → « En cours » → « Traité », compteur x/3. */
  var SV_TASKS = [
    { title: 'Représentation de la masse (RMO)', sub: 'Émission obligataire · Élan Finance' },
    { title: 'Collecte du reporting T3', sub: 'Pivot Performance · échéance 30/10' },
    { title: 'Gestion extinctive (GEX)', sub: 'Portefeuille Lab · 12 lignes' }
  ];
  var SV_ST = [
    { status: 'À INSTRUIRE', color: '#C58A2E', ring: '#C58A2E', dot: '#FFF6E5' },
    { status: 'EN COURS', color: '#1E6E5A', ring: '#24826B', dot: '#E8F4F0' },
    { status: 'TRAITÉ', color: 'rgba(8,20,18,.62)', ring: '#24826B', dot: '#24826B' }
  ];
  function illuServicing(box, ctx) {
    function sk(w1, w2) { return '<div style="display:grid;' + (MOBILE() ? 'grid-template-columns:16px 1fr auto;gap:10px;padding:12px 14px' : 'grid-template-columns:20px 1fr auto;gap:14px;padding:14px 20px') + ';align-items:center;border-top:1px solid #DCE2DF;background:#fff"><span style="width:14px;height:14px;border:1px solid #DCE2DF;background:#F5F7F5;border-radius:50%"></span><span style="display:flex;flex-direction:column;justify-content:center;gap:8px;min-height:34px"><span style="display:block;height:8px;width:' + w1 + ';background:#E6EAE8;border-radius:2px"></span><span style="display:block;height:6px;width:' + w2 + ';background:#EEF1EF;border-radius:2px"></span></span><span style="display:block;height:8px;width:56px;background:#EEF1EF;border-radius:2px"></span></div>'; }
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #DCE2DF"><div style="display:flex;flex-direction:column;gap:2px"><span style="' + OF_DISP + 'font-size:17px">' + ofT('Administration déléguée') + '</span><span style="' + OF_MONO + 'font-size:11px;' + OF_T3 + '">' + ofT('Octobre 2026 · 4 opérations') + '</span></div><span data-sv-n style="' + OF_MONO + 'font-size:12px;' + OF_T2 + 'white-space:nowrap"></span></div>'
      + SV_TASKS.map(function (k) {
        return '<div data-sv-row style="display:grid;' + (MOBILE() ? 'grid-template-columns:16px 1fr auto;gap:10px;padding:12px 14px' : 'grid-template-columns:20px 1fr auto;gap:14px;padding:14px 20px') + ';align-items:center;font-size:13px;border-top:1px solid #DCE2DF;transition:background 700ms"><span data-sv-dot style="width:14px;height:14px;border:1px solid;border-radius:50%;transition:background 500ms,border-color 500ms"></span><span style="display:flex;flex-direction:column"><span style="font-weight:500">' + ofT(k.title) + '</span><span style="font-size:11px;' + OF_T3 + '">' + ofT(k.sub) + '</span></span><span data-sv-st style="' + OF_MONO + 'font-size:11px"></span></div>';
      }).join('') + sk('62%', '38%') + sk('48%', '30%');
    var rows = $$('[data-sv-row]', box), n = $('[data-sv-n]', box);
    function rendu() {
      var faits = 0;
      rows.forEach(function (r, i) {
        var f = Math.floor((ctx.tick + i * 2) / 2) % 4, st = SV_ST[f === 3 ? 2 : f % 3];
        if (st.status === 'TRAITÉ') faits++;
        var d = $('[data-sv-dot]', r), s = $('[data-sv-st]', r);
        d.style.borderColor = st.ring; d.style.background = st.dot; txt(s, ofT(st.status)); s.style.color = st.color;
        r.style.background = st.status === 'EN COURS' && i === ctx.tick % 3 ? '#EFFFD8' : '#fff';
      });
      txt(n, faits + '/' + rows.length + ' ' + ofT('traités'));
    }
    rendu();
    return { tick: rendu, montre: rendu, cache: function () {}, bloque: function () { return false; } };
  }

  function offres() {
    $$('[data-cv-of]').forEach(function (sec) {
      if (sec.hasAttribute('data-cv-pret')) return; sec.setAttribute('data-cv-pret', '');
      ofCss();
      var tabs = $$('[data-cv-of-tab]', sec), pans = $$('[data-cv-of-pan]', sec), barre = $('[data-cv-of-tabs]', sec);
      if (tabs.length !== 3 || pans.length !== 3) return;
      var ctx = { tab: 1, tick: 0, vu: false }, ecoule = 0, pause = false, verrou = false, colle = false;
      var zone = $('[data-cv-of-pans]', sec) || sec;
      var photo = sec.getAttribute('data-cv-photo') || '';
      var illus = pans.map(function (p, i) {
        var b = $('[data-cv-illu]', p);
        if (!b) return null;
        return [illuConnect, illuProtection, illuServicing][i](b, ctx, photo, { compact: MOBILE() });
      });
      function remplir(i) {
        tabs.forEach(function (tb, k) {
          var f = $('[data-cv-of-fill]', tb); if (!f) return;
          f.style.animation = 'none'; f.style.transform = k === i && verrou ? 'none' : 'scaleX(0)';
          if (k === i && !verrou && !REDUCE) { void f.offsetWidth; f.style.animation = 'cvFill ' + OF_MS + 'ms linear forwards'; }
        });
        lecture();
      }
      function lecture() {
        var f = $('[data-cv-of-fill]', tabs[ctx.tab]); if (!f) return;
        var bloque = illus[ctx.tab] && illus[ctx.tab].bloque();
        f.style.animationPlayState = ctx.vu && !pause && !bloque ? 'running' : 'paused';
      }
      function choisir(i, anim) {
        var avant = ctx.tab; ctx.tab = i; ecoule = 0;
        tabs.forEach(function (tb, k) {
          var on = k === i;
          tb.classList.toggle('cv-of-on', on); tb.setAttribute('aria-selected', on ? 'true' : 'false'); tb.setAttribute('tabindex', on ? '0' : '-1');
        });
        pans.forEach(function (p, k) { p.classList.toggle('cv-of-pan-on', k === i); p.hidden = k !== i; });
        if (avant !== i && illus[avant]) illus[avant].cache();
        if (illus[i]) illus[i].montre();
        if (anim && !REDUCE && avant !== i) $$('[data-panel-anim]', pans[i]).forEach(function (el, k) {
          el.animate && el.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: k * 90, easing: 'cubic-bezier(0.2,0,0,1)', fill: 'both' });
        });
        remplir(i);
      }
      tabs.forEach(function (tb, i) {
        tb.setAttribute('role', 'tab'); tb.setAttribute('aria-controls', pans[i].id || (pans[i].id = 'cv-of-pan-' + i));
        pans[i].setAttribute('role', 'tabpanel');
        if (tb.tagName === 'A') tb.setAttribute('href', '#' + pans[i].id);
        tb.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation(); verrou = true; choisir(i, true); // stopPropagation : évite le défilement d'ancre de Webflow
          // Défilement : le haut des panneaux juste sous la barre d'onglets collée (hauteur mesurée en version compacte).
          var hd = navEl(), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 72, bh = barre.offsetHeight;
          if (!colle) { sec.classList.add('cv-of-colle'); bh = barre.offsetHeight; sec.classList.remove('cv-of-colle'); }
          var cible = window.pageYOffset + zone.getBoundingClientRect().top - h - bh - 24;
          if (Math.abs(cible - window.pageYOffset) > 8) window.scrollTo({ top: cible, behavior: REDUCE ? 'auto' : 'smooth' });
        });
        tb.addEventListener('keydown', function (e) {
          var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
          e.preventDefault(); var j = (i + d + 3) % 3; verrou = true; choisir(j, true); tabs[j].focus();
        });
      });
      if (barre) barre.setAttribute('role', 'tablist');
      zone.addEventListener('mouseenter', function () { pause = true; lecture(); });
      zone.addEventListener('mouseleave', function () { pause = false; lecture(); });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { ctx.vu = es[0].isIntersecting; lecture(); }, { rootMargin: '-25% 0px -25% 0px' }).observe(sec);
      else ctx.vu = true;
      choisir(1, false);
      if (!REDUCE) {
        clock(function () { return ctx.vu && !pause && !verrou && !(illus[ctx.tab] && illus[ctx.tab].bloque()); }, function () {
          ecoule += 100; if (ecoule >= OF_MS) choisir((ctx.tab + 1) % 3, true);
        });
        setInterval(function () { ctx.tick++; illus.forEach(function (x) { x && x.tick(); }); }, 3200);
      }
      // Barre d'onglets collée : version compacte une fois collée sous le header.
      if (barre) {
        var maj = function () {
          var hd = navEl(), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 72;
          var c = barre.getBoundingClientRect().top <= h + 0.5 && window.pageYOffset > 200 && sec.getBoundingClientRect().bottom > h + barre.offsetHeight;
          if (c !== colle) {
            var avant = barre.offsetHeight; colle = c; sec.classList.toggle('cv-of-colle', c);
            barre.style.marginBottom = c ? Math.max(0, avant - barre.offsetHeight) + 'px' : '';
          }
        };
        addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); maj();
      }
    });
  }

  /* ---------- Home : chiffres, technologie, témoignages ----------
     [data-cv-cnt="600"] : compteur de 0 à la valeur (1,6 s) quand le chiffre arrive à l'écran ; la valeur finale est dans le HTML.
     [data-cv-tk] : boutons [data-cv-tk-b] et groupes de fonctionnalités [data-cv-tk-g] qui alternent toutes les 4,2 s
       (pause au survol ou après un clic) ; impulsions lumineuses .cv-tk-pv / .cv-tk-ph ; en mobile, pastilles en défilement continu.
     [data-cv-ht] : témoignages [data-cv-ht-s], flèches [data-cv-ht-prev] / [data-cv-ht-next], compteur [data-cv-ht-n],
       barres [data-cv-ht-dot] > [data-cv-ht-fill] ; 8 s par témoignage, pause au survol et hors écran. */
  var hmStyle = false;
  function hmCss() {
    if (hmStyle) return; hmStyle = true;
    ofCss();
    var s = document.createElement('style');
    s.textContent = '@keyframes cvPulseV{0%{top:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{top:100%;opacity:0}}'
      + '@keyframes cvPulseH{0%{left:0;opacity:0}10%{opacity:1}90%{opacity:1}100%{left:100%;opacity:0}}'
      + '@keyframes cvTkMq{from{transform:translateX(0)}to{transform:translateX(-50%)}}'
      + '.cv-tk-pv{position:absolute;left:-2px;width:5px;height:14px;background:#E0FEB3;animation:cvPulseV 2.4s cubic-bezier(.2,0,0,1) infinite}'
      + '.cv-tk-l2 .cv-tk-pv{animation-delay:.8s}.cv-tk-l3 .cv-tk-pv{animation-delay:1.6s}'
      + '.cv-tk-ph{position:absolute;top:0;width:40px;height:1px;background:linear-gradient(90deg,transparent,#E0FEB3,transparent);animation:cvPulseH 4s cubic-bezier(.2,0,0,1) infinite}'
      + '.cv-tk-b{transition:opacity 400ms,border-color 400ms,background-color 400ms}.cv-tk-b.cv-tk-on{opacity:1;border-color:rgba(224,254,179,.6);background-color:rgba(255,255,255,.05)}'
      + '.cv-tk-g{grid-area:1/1;transition:transform 650ms cubic-bezier(.2,0,0,1),opacity 450ms}'
      + '.cv-tk-clone{display:none}'
      + '@media (max-width:767px){.cv-tk-g{-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent);mask-image:linear-gradient(90deg,#000 82%,transparent)}.cv-tk-clone{display:inline-flex}.cv-tk-chips{flex-wrap:nowrap;width:max-content;justify-content:flex-start;animation:cvTkMq 16s linear infinite}}'
      + '[data-cv-ht-s]{transition:opacity 600ms cubic-bezier(.2,0,0,1),transform 700ms cubic-bezier(.3,0,0,1),visibility 600ms}'
      + '[data-cv-ht-fill]{display:block;height:100%;background:#24826B;transform-origin:0 50%;transform:scaleX(0)}'
      + '@media (prefers-reduced-motion:reduce){.cv-tk-pv,.cv-tk-ph,.cv-tk-chips{animation:none!important}.cv-tk-clone{display:none!important}}';
    document.head.appendChild(s);
  }
  function hmFmt(n) { return enCours() ? n.toLocaleString('en-GB') : n.toLocaleString('fr-FR').replace(/[  ]/g, ' '); }
  function chiffres() {
    var els = $$('[data-cv-cnt]');
    if (!els.length) return;
    els.forEach(function (el) {
      var v = +el.getAttribute('data-cv-cnt');
      if (!v || REDUCE || !('IntersectionObserver' in window)) return;
      txt(el, hmFmt(0));
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        var t0 = performance.now();
        (function pas(now) {
          var k = Math.min(1, (now - t0) / 1600), e = 1 - Math.pow(1 - k, 3);
          txt(el, hmFmt(Math.round(v * e)));
          if (k < 1) requestAnimationFrame(pas);
        })(t0);
      }, { threshold: 0.4 });
      io.observe(el);
    });
  }
  function technologie() {
    $$('[data-cv-tk]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      hmCss();
      var bs = $$('[data-cv-tk-b]', root), gs = $$('[data-cv-tk-g]', root), k = 0, pause = false, vu = false;
      if (!bs.length || bs.length !== gs.length) return;
      var n = gs.length;
      // Pastilles dupliquées pour le défilement continu en mobile (copies masquées des lecteurs d'écran).
      gs.forEach(function (g) {
        var c = $('.cv-tk-chips', g); if (!c) return;
        $$('.cv-tk-chip', c).forEach(function (p) { var q = p.cloneNode(true); q.classList.add('cv-tk-clone'); q.setAttribute('aria-hidden', 'true'); c.appendChild(q); });
      });
      function rendu() {
        bs.forEach(function (b, i) { b.classList.toggle('cv-tk-on', i === k); b.setAttribute('aria-pressed', i === k ? 'true' : 'false'); });
        gs.forEach(function (g, i) {
          var on = i === k, y = on ? 0 : (i - k + n) % n === 1 ? 110 : -110;
          css(g, { opacity: on ? '1' : '0', transform: 'translateY(' + y + '%)', pointerEvents: on ? 'auto' : 'none', visibility: on ? 'visible' : 'hidden' });
          g.setAttribute('aria-hidden', on ? 'false' : 'true');
        });
      }
      bs.forEach(function (b, i) {
        if (b.tagName === 'A') b.setAttribute('href', '#');
        b.setAttribute('role', 'button');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); k = i; pause = true; rendu(); });
      });
      root.addEventListener('mouseenter', function () { pause = true; });
      root.addEventListener('mouseleave', function () { pause = false; });
      watch(root, 0, function (v) { vu = v; });
      rendu();
      if (!REDUCE) setInterval(function () { if (vu && !pause && !document.hidden) { k = (k + 1) % n; rendu(); } }, 4200);
    });
  }
  function temoinsHome() {
    $$('[data-cv-ht]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      hmCss();
      var ss = $$('[data-cv-ht-s]', root), dots = $$('[data-cv-ht-dot]', root), cpt = $('[data-cv-ht-n]', root);
      var n = ss.length, i = 0, pause = false, vu = false, ecoule = 0;
      if (n < 2) return;
      var box = ss[0].parentNode;
      css(box, { display: 'grid', gridTemplateColumns: 'minmax(0,1fr)' });
      ss.forEach(function (s) { css(s, { gridArea: '1 / 1', minWidth: '0' }); });
      function deux(x) { return (x < 9 ? '0' : '') + (x + 1); }
      function remplir() {
        dots.forEach(function (d, k) {
          var f = $('[data-cv-ht-fill]', d); if (!f) return;
          f.style.animation = 'none'; f.style.transform = 'scaleX(0)';
          if (k === i && !REDUCE) { void f.offsetWidth; f.style.animation = 'cvFill 8000ms linear forwards'; f.style.animationPlayState = vu && !pause ? 'running' : 'paused'; }
        });
      }
      function aller(x) {
        i = (x + n) % n; ecoule = 0;
        ss.forEach(function (s, k) {
          var on = k === i;
          css(s, { opacity: on ? '1' : '0', visibility: on ? 'visible' : 'hidden', pointerEvents: on ? 'auto' : 'none', transform: on || REDUCE ? 'none' : 'translateY(24px)' });
          s.setAttribute('aria-hidden', on ? 'false' : 'true');
        });
        dots.forEach(function (d, k) { d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
        if (cpt) txt(cpt, deux(i) + ' / ' + deux(n - 1));
        remplir();
      }
      function lecture() { var d = dots[i], f = d && $('[data-cv-ht-fill]', d); if (f) f.style.animationPlayState = vu && !pause ? 'running' : 'paused'; }
      var prev = $('[data-cv-ht-prev]', root), next = $('[data-cv-ht-next]', root);
      [[prev, -1], [next, 1]].forEach(function (p) {
        if (!p[0]) return;
        if (p[0].tagName === 'A') p[0].setAttribute('href', '#');
        p[0].setAttribute('role', 'button');
        p[0].addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); aller(i + p[1]); });
      });
      dots.forEach(function (d, k) {
        if (d.tagName === 'A') d.setAttribute('href', '#');
        d.setAttribute('role', 'button');
        d.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); aller(k); });
      });
      var zone = $('[data-cv-ht-zone]', root) || root;
      zone.addEventListener('mouseenter', function () { pause = true; lecture(); });
      zone.addEventListener('mouseleave', function () { pause = false; lecture(); });
      watch(root, 0, function (v) { vu = v; lecture(); });
      aller(0);
      if (!REDUCE) clock(function () { return vu && !pause && !document.hidden; }, function () { ecoule += 100; if (ecoule >= 8000) aller(i + 1); });
    });
  }

  /* ---------- Page Loan Protection ----------
     [data-cv-illu="compte"] : compte en temps réel du hero (séquence de 9 s en boucle, pause au survol).
     [data-cv-race] : course « procédure classique / Loan Protection » (3,6 s, une fois à l'écran ; bouton Rejouer).
     [data-cv-steps] : frise des 4 étapes qui se remplit au défilement.
     [data-cv-tf] : schéma du transfert de propriété (Agency / Fiducie, 4 phases toutes les 2,6 s).
     [data-cv-px] : tableau des offres (montant, tarifs indicatifs, filtre « Différences clés », lignes dépliables).
     [data-cv-cmp] : illustration du coût annuel comparé (2 exemples, toutes les 3,4 s).
     [data-cv-lfq] : FAQ (première question ouverte). */
  var LP_EN = {
    'SIGNATURE': 'SIGNING', 'PROCÉDURE COLLECTIVE': 'INSOLVENCY PROCEEDINGS', 'DÉLAI DEPUIS LA PROCÉDURE COLLECTIVE': 'TIME SINCE INSOLVENCY PROCEEDINGS',
    'mois*': 'months*', '95 % de recouvrement': '95% recovery', '40 à 60 % de recouvrement': '40 to 60% recovery', 'Sûreté réelle classique': 'Standard security interest',
    'Activation & transfert de propriété': 'Enforcement & transfer of ownership', 'Bris de covenant': 'Covenant breach', 'Bris': 'Breach',
    "Vente de l'actif": 'Asset sale', 'Vente': 'Sale', 'Recouvrement': 'Recovery', '12 à 36': '12 to 36',
    'Gel des droits des créanciers': "Creditors' rights frozen", 'Gel des droits': 'Rights frozen', "Période d'observation": 'Observation period', 'Observation': 'Observation',
    'Liquidation': 'Liquidation', 'Vente judiciaire': 'Court-ordered sale',
    'Délais comptés à partir de la procédure collective. Moyennes constatées.': 'Timeframes counted from the opening of insolvency proceedings. Observed averages.',
    '↻ Rejouer': '↻ Replay',
    'Attribué ou vendu de gré à gré': 'Allocated or sold privately', 'Échappe aux procédures collectives': 'Shielded from insolvency proceedings',
    'En attente de votre décision': 'Awaiting your decision', "Dans le patrimoine de l'emprunteur": "In the borrower's estate",
    'Montant': 'Amount', 'Durée': 'Term', 'Actif': 'Asset', 'Immeuble': 'Building', 'Parts de société': 'Company shares', '24 mois': '24 months', '18 mois': '18 months',
    'Fiducie': 'Security trust', 'Coût annuel HT': 'Annual cost excl. VAT', '€/an': '€/yr', 'sur': 'over',
    'En amont': 'Beforehand', 'Bris de covenant détecté, alerte du prêteur': 'Covenant breach detected, lender alerted', 'Activation de la sûreté': 'Enforcement of the security',
    'Transfert de propriété': 'Transfer of ownership', "Vente de l'actif, recouvrement": 'Asset sale, recovery', 'Vente judiciaire, recouvrement': 'Court-ordered sale, recovery',
    'M+1,5': 'M+1.5', '36 mois': '36 months', 'SÛRETÉ RÉELLE CLASSIQUE': 'STANDARD SECURITY INTEREST',
    'Voir le détail des étapes': 'See the steps in detail', 'Masquer le détail des étapes': 'Hide the steps',
    'Procédure collective · * moyennes constatées': 'Insolvency proceedings · * observed averages',
    'Étape précédente': 'Previous step', 'Covalt (agent de contrôle)': 'Covalt (control agent)', 'Étape suivante': 'Next step',
    'Touchez une ligne pour afficher le détail.': 'Tap a row to see the details.', 'Estimation pour': 'Estimate for', 'Sur devis': 'On request', 'FIDUCIE-SÛRETÉ': 'SECURITY TRUST'
  };
  function MOBILE() { return !!(window.matchMedia && matchMedia('(max-width:767px)').matches); }
  function lpT(s) { return enCours() && LP_EN[s] ? LP_EN[s] : s; }
  function lpEur(n) { return ofEur(n); }
  function lpNum(n) { var v = Math.round(n); return enCours() ? v.toLocaleString('en-GB') : v.toLocaleString('fr-FR').replace(/[  ]/g, ' '); }
  var lpStyle = false;
  function lpCss() {
    if (lpStyle) return; lpStyle = true;
    ofCss();
    var s = document.createElement('style');
    s.textContent = '[data-cv-steps-fill]{width:calc(var(--cv-p,0) * 100%);height:100%;transition:width 120ms linear}'
      + '@media (max-width:767px){[data-cv-steps-fill]{width:100%;height:calc(var(--cv-p,0) * 100%);transition:height 150ms linear}}'
      + '[data-cv-step]{opacity:.35;transition:opacity 500ms}[data-cv-step].cv-st-on{opacity:1}.cv-st-on .cv-pt-st-dot{background-color:#24826B;box-shadow:0 0 0 1px #24826B}'
      + '[data-cv-tf-mid]{transition:background-color 500ms,border-color 500ms}[data-cv-tf-mid].cv-tf-mid-on{background-color:rgba(224,254,179,.08);border-color:rgba(224,254,179,.5)}'
      + '[data-cv-tf-mode].cv-tf-m-on{background-color:#E0FEB3;color:#081412}[data-cv-tf-ph]{opacity:.55}[data-cv-tf-ph].cv-tf-cur{opacity:1}[data-cv-tf-ph].cv-tf-past{border-top-color:#E0FEB3}'
      + '[data-cv-px-p].cv-px-p-on{background-color:#24826B;border-color:#24826B;color:#fff}[data-cv-px-flt].cv-px-f-on{background-color:#fff;color:#081412;box-shadow:0 1px 2px rgba(8,20,18,.08)}'
      + '[data-cv-px-champ]:focus-within{border-color:#24826B}[data-cv-px-champ].cv-px-vide{border-color:#C77700}'
      + '[data-cv-px-in]{width:100%;height:100%;padding:0 12px;border:0;outline:0;background:transparent;font-family:"Gerstner Programm",sans-serif;font-size:20px;color:#081412}'
      + '@media (max-width:767px){[data-cv-px-row] .cv-px-c:last-child{border-left:1px solid #DCE2DF}[data-cv-px-in]{font-size:17px}}'
      + '[data-cv-tf]:not(.cv-tf-fid) .cv-pt-tfk{display:none}.cv-tf-f{display:none}.cv-tf-fid .cv-tf-a{display:none}.cv-tf-fid .cv-tf-f{display:inline}'
      + '[data-cv-tf-asset]{transition:left 900ms cubic-bezier(.3,0,0,1),top 900ms cubic-bezier(.3,0,0,1)}'
      + '[data-cv-tf-ph]{transition:opacity 300ms,border-color 300ms}'
      + '.cv-px-diff .cv-px-nd{display:none}'
      + '[data-cv-px-row] .cv-px-ex{max-height:0;overflow:hidden;transition:max-height 300ms}[data-cv-px-row].cv-px-on .cv-px-ex{max-height:320px}'
      + '[data-cv-px-row]{transition:background-color 200ms}[data-cv-px-row].cv-px-on{background-color:#E8F4F0}'
      + '[data-cv-lfq-r]{display:grid;grid-template-rows:0fr;transition:grid-template-rows 350ms cubic-bezier(.2,0,0,1)}[data-cv-lfq-r]>*{overflow:hidden;min-height:0}'
      + '.cv-lfq-on [data-cv-lfq-r]{grid-template-rows:1fr}.cv-lfq-on [data-cv-lfq-x]{transform:rotate(45deg)}[data-cv-lfq-x]{transition:transform 300ms cubic-bezier(.3,0,0,1)}'
      + '.cv-tf-nav,.cv-px-plus,.cv-px-m,.cv-px-hint,.cv-px-est-m{display:none}'
      + '.cv-pt-sin .cv-ch-tt,.cv-pt-bone .cv-ch-tt{row-gap:20px}'
      + '.cv-pt-bone .cv-ch-in{row-gap:56px}.cv-pt-bone .cv-ch-grid{gap:40px 32px}.cv-pt-bone .cv-ch-it{padding-left:20px;row-gap:10px}'
      + '.cv-pt-bone .cv-ch-v{font-size:52px}.cv-pt-bone .cv-ch-u{font-size:24px;margin-left:4px}.cv-pt-bone .cv-ch-d{line-height:1.45;max-width:none}'
      + '@media (max-width:767px){.cv-pt-bone .cv-ch-in{padding:64px 20px}.cv-pt-bone .cv-ch-grid{gap:32px 20px}.cv-pt-bone .cv-ch-v{font-size:40px}}'
      + '[data-cv-lfq-r]>*{padding-top:0!important;padding-bottom:0!important}[data-cv-lfq-r]>*>:last-child{padding-bottom:24px}'
      + '@media (max-width:767px){'
      + '.cv-pt-phs{display:none!important}.cv-tf-nav{display:flex;flex-direction:column;gap:10px;order:-1}'
      + '.cv-pt-tfboxes{row-gap:6px!important}[data-cv-tf-box]{height:auto!important;padding:10px 14px!important;row-gap:2px!important}[data-cv-tf-box] .cv-pt-tfbt{font-size:17px!important;line-height:1.3!important}[data-cv-tf-box] .cv-pt-tfk{font-size:10px!important;line-height:1.4!important}[data-cv-tf-asset]{padding:7px 12px!important}'
      + '.cv-pt-pcol>div>.cv-btn-vert,.cv-pt-hd2>div>.cv-btn-vert{display:inline-flex}'
      + '.cv-pt-st{row-gap:8px}.cv-pt-st-t{font-size:24px}.cv-pt-st-b{font-size:15px}'
      + '.cv-px-bar{margin:-28px -20px 0!important;padding:10px 20px!important;background:rgba(255,255,255,.94)!important;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:1px solid #DCE2DF}'
      + '.cv-px-hint{display:flex;align-items:center;gap:8px;margin:12px 0;font-size:13px;color:rgba(8,20,18,.62)}'
      + '.cv-px-head{box-shadow:0 6px 12px -8px rgba(8,20,18,.18)}'
      + '.cv-px-hc1{flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;column-gap:8px;border-left:0!important}.cv-px-hc1 .cv-px-lbl{display:none}'
      + '.cv-px-hc1 .cv-px-champ{flex:0 0 46%;height:40px}.cv-px-eur{padding:0 10px!important;font-size:14px!important}'
      + '.cv-px-ps{flex:1;min-width:0;flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none}.cv-px-ps::-webkit-scrollbar{display:none}.cv-px-p{flex:none;height:32px!important}'
      + '.cv-px-hc1+.cv-px-hc{border-left:0}.cv-px-hc{row-gap:4px!important}.cv-px-from{font-size:11px!important}'
      + '.cv-px-pr{display:flex;flex-direction:column;gap:4px}.cv-px-ht{font-size:11px!important;line-height:1.3;letter-spacing:0}'
      + '.cv-px-est{flex-wrap:nowrap!important}.cv-px-est-t{display:none}.cv-px-est-m{display:block;font-size:12px;line-height:1.4}.cv-px-est .cv-offres-cta{flex:none;height:36px;padding:0 12px;font-size:13px}'
      + '[data-cv-px-row]{cursor:pointer}[data-cv-px-row] .cv-px-ex{display:none!important}[data-cv-px-row] .cv-px-l+.cv-px-c{border-left:0}'
      + '.cv-px-l{flex-direction:row!important;justify-content:space-between;align-items:center;column-gap:12px}'
      + '.cv-px-plus{display:grid;place-items:center;flex:none;width:24px;height:24px;border:1px solid #DCE2DF;border-radius:4px;background:#fff;font-size:15px;font-weight:400;line-height:1;transition:transform 300ms cubic-bezier(.3,0,0,1)}'
      + '.cv-px-on .cv-px-plus{transform:rotate(45deg)}'
      + '.cv-px-sc{column-gap:3px!important}.cv-px-sq{width:11px!important;height:11px!important;border-radius:2px!important}'
      + '.cv-px-m{display:grid;grid-column:1 / -1;grid-template-rows:0fr;transition:grid-template-rows 350ms cubic-bezier(.2,0,0,1)}.cv-px-m>div{overflow:hidden;min-height:0}.cv-px-on .cv-px-m{grid-template-rows:1fr}'
      + '.cv-px-mi{padding:0 16px 16px;display:flex;flex-direction:column;gap:10px}.cv-px-md{font-size:13px;line-height:1.5;color:rgba(8,20,18,.62)}'
      + '.cv-px-mb{display:flex;flex-direction:column;gap:6px;padding:12px;background:#fff;border:1px solid #DCE2DF;border-radius:4px}'
      + '.cv-px-mk{font-family:"JetBrains Mono","SF Mono",monospace;font-size:10px;letter-spacing:.1em;color:#24826B}'
      + '.cv-px-mt{display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:1.55;color:rgba(8,20,18,.62)}'
      + '}'
      + '@media (prefers-reduced-motion:reduce){[data-cv-race] *,[data-cv-tf] *,[data-cv-cmp] *{transition:none!important}}';
    document.head.appendChild(s);
  }

  function lpCompte() {
    $$('[data-cv-illu="compte"]').forEach(function (box) {
      if (box.hasAttribute('data-cv-pret')) return; box.setAttribute('data-cv-pret', '');
      lpCss();
      var ctx = { tab: 1, vu: false, tick: 0 };
      var api = illuProtection(box, ctx, box.getAttribute('data-cv-photo') || '', { loop: true, fixe: true, compact: MOBILE() });
      watch(box.parentNode, 0, function (v) { ctx.vu = v; });
      api.montre();
    });
  }

  /* Course « Le constat » : reprise fidèle du calcul de la maquette (Constat Course). */
  var RC_STG = [{ m: 0, l: 'Gel des droits des créanciers', s: 'Gel des droits', r: 0 }, { m: 8, l: "Période d'observation", s: 'Observation', r: 1 },
    { m: 18, l: 'Liquidation', s: 'Liquidation', r: 0 }, { m: 30, l: 'Vente judiciaire', s: 'Vente judiciaire', r: 1 }];
  var RC_DUR = 3600, RC_RUN = 3000, RC_T0 = 150;
  var RC_FLAG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>';
  function course() {
    $$('[data-cv-race]').forEach(function (el) {
      if (el.hasAttribute('data-cv-pret')) return; el.setAttribute('data-cv-pret', '');
      lpCss();
      var logo = el.getAttribute('data-cv-logo') || '', t = 0, raf, mode = null;
      var A = 'position:absolute;', MONO = OF_MONO;
      function div(css, html) { var d = document.createElement('div'); d.style.cssText = css; if (html) d.innerHTML = html; return d; }
      function construire(compact) {
        mode = compact;
        var pad = compact ? 20 : 40;
        el.innerHTML = '';
        el.style.cssText = 'width:100%;box-sizing:border-box;padding:' + pad + 'px;background:#F5F7F5;border:1px solid #DCE2DF;display:grid;'
          + 'grid-template-columns:' + (compact ? 'minmax(0,1fr) auto' : '180px minmax(0,1fr) 210px') + ';grid-template-rows:' + (compact ? 'auto auto 124px auto 104px auto' : '28px 132px 104px auto')
          + ';column-gap:' + (compact ? 12 : 28) + 'px;color:#081412;font-family:Inter,sans-serif';
        var G = compact ? { axis: ['1 / 3', 1], lpL: [1, 2], lpF: [2, 2], lpT: ['1 / 3', 3], clL: [1, 4], clF: [2, 4], clT: ['1 / 3', 5], foot: ['1 / -1', 6] }
          : { axis: [2, 1], lpL: [1, 2], lpF: [3, 2], lpT: [2, 2], clL: [1, 3], clF: [3, 3], clT: [2, 3], foot: ['1 / -1', 4] };
        var hp = compact ? 16 : 0, bt = 'border-top:1px solid #DCE2DF;', figAl = compact ? 'flex-end' : 'flex-start', figS = compact ? 26 : 34;
        function cell(k, css) { var d = div('grid-column:' + G[k][0] + ';grid-row:' + G[k][1] + ';' + css); el.appendChild(d); return d; }
        var o = {};
        o.axis = cell('axis', 'position:relative;height:28px;' + MONO + 'font-size:10px;letter-spacing:.06em');
        o.sig = div(A + 'left:0;top:0;color:rgba(8,20,18,.4)'); o.sig.textContent = lpT('SIGNATURE'); o.axis.appendChild(o.sig);
        o.axLine = div(A + 'top:0;bottom:0;border-left:1.5px dashed #C24A4D;transition:opacity 300ms'); o.axis.appendChild(o.axLine);
        o.axLbl = div(A + 'top:0;transform:translateX(8px);white-space:nowrap;color:#C24A4D;transition:opacity 300ms'); o.axLbl.textContent = lpT('PROCÉDURE COLLECTIVE'); o.axis.appendChild(o.axLbl);
        if (!compact) { var h = div('grid-column:3;grid-row:1;' + MONO + 'font-size:10px;letter-spacing:.04em;line-height:1.3;color:rgba(8,20,18,.4)'); h.textContent = lpT('DÉLAI DEPUIS LA PROCÉDURE COLLECTIVE'); el.appendChild(h); }
        cell('lpL', 'display:flex;align-items:center;' + bt + 'padding-top:' + hp + 'px').innerHTML = logo ? '<img src="' + esc(logo) + '" alt="Loan Protection" style="height:' + (compact ? 22 : 28) + 'px;width:auto;display:block">' : '<span style="font-size:15px;font-weight:500">Loan Protection</span>';
        var lpF = cell('lpF', 'display:flex;flex-direction:column;justify-content:center;align-items:' + figAl + ';gap:4px;' + bt + 'padding-top:' + hp + 'px');
        lpF.innerHTML = '<span style="' + OF_DISP + 'font-size:' + figS + 'px;line-height:1;letter-spacing:-.02em;color:#24826B;white-space:nowrap"><span data-rc-lm>0</span> <span style="font-size:15px">' + lpT('mois*') + '</span></span><span data-rc-lout style="font-size:13px;font-weight:500;color:#24826B;transition:opacity 400ms;white-space:nowrap">' + lpT('95 % de recouvrement') + '</span>';
        var k = compact ? { ly: 44, hy: 37, sty: 52, lpill: 0, cpill: 6 } : { ly: 52, hy: 45, sty: 60, lpill: 2, cpill: 14 };
        o.k = k;
        var lpT_ = cell('lpT', 'position:relative;border-top:' + (compact ? 'none' : '1px solid #DCE2DF'));
        lpT_.innerHTML = '<div style="' + A + 'left:0;right:0;top:' + (k.ly - 2) + 'px;height:6px;background:#DFDCD6"></div>'
          + '<div data-rc-lsw style="' + A + 'left:0;top:' + (k.ly - 2) + 'px;height:6px;background:#24826B"></div>'
          + '<div data-rc-line style="' + A + 'top:0;bottom:0;border-left:1.5px dashed #C24A4D;transition:opacity 300ms;z-index:2"></div>'
          + '<div data-rc-blk style="' + A + 'background:#24826B;color:#fff;border-radius:2px;overflow:hidden;display:flex;align-items:center;justify-content:center;z-index:3"><span data-rc-blbl style="font-size:10px;line-height:1.2;text-align:center;padding:0 6px;transition:opacity 300ms">' + esc(lpT('Activation & transfert de propriété')) + '</span></div>'
          + '<div data-rc-bris style="' + A + 'display:flex;flex-direction:column;align-items:flex-end;transform:translateX(-100%) translateX(1px);transition:opacity 300ms;z-index:3"><span style="width:1px;height:14px;background:#24826B"></span><span style="font-size:' + (compact ? 11 : 13) + 'px;white-space:nowrap;padding-top:4px;color:#18594A">' + lpT(compact ? 'Bris' : 'Bris de covenant') + '</span></div>'
          + '<div data-rc-end style="' + A + 'display:flex;flex-direction:column;align-items:flex-start;transition:opacity 300ms;z-index:3"><span style="width:1px;height:14px;background:#24826B"></span><span style="font-size:' + (compact ? 11 : 13) + 'px;white-space:nowrap;padding-top:4px;color:#18594A">' + lpT(compact ? 'Vente' : "Vente de l'actif") + '</span></div>'
          + '<span data-rc-lpill style="' + A + 'top:' + k.lpill + 'px;transition:opacity 300ms,transform 300ms;display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:12px;padding:4px 10px;border-radius:999px;background:#24826B;color:#fff;z-index:5">' + RC_FLAG + lpT('Recouvrement') + '</span>';
        cell('clL', 'display:flex;align-items:center;' + bt + 'padding-top:' + hp + 'px').innerHTML = '<span style="font-size:15px;font-weight:500">' + lpT('Sûreté réelle classique') + '</span>';
        var clF = cell('clF', 'display:flex;flex-direction:column;justify-content:center;align-items:' + figAl + ';gap:4px;' + bt + 'padding-top:' + hp + 'px');
        clF.innerHTML = '<span style="' + OF_DISP + 'font-size:' + figS + 'px;line-height:1;letter-spacing:-.02em;color:#6E7873;white-space:nowrap"><span data-rc-cm>0</span> <span style="font-size:15px">' + lpT('mois*') + '</span></span><span data-rc-cout style="font-size:13px;font-weight:500;color:#C24A4D;transition:opacity 400ms;white-space:nowrap">' + lpT('40 à 60 % de recouvrement') + '</span>';
        var clT = cell('clT', 'position:relative;border-top:' + (compact ? 'none' : '1px solid #DCE2DF'));
        clT.innerHTML = '<div style="' + A + 'left:0;right:0;top:' + k.ly + 'px;height:2px;background:#DCE2DF"></div>'
          + '<div data-rc-csw style="' + A + 'left:0;top:' + (k.ly - 2) + 'px;height:6px;background:#97A099"></div>'
          + '<div data-rc-chw style="' + A + 'top:' + (k.ly - 3) + 'px;height:8px;background:repeating-linear-gradient(135deg,#97A099 0 3px,#DCE2DF 3px 7px)"></div>'
          + '<div data-rc-line style="' + A + 'top:0;bottom:0;border-left:1.5px dashed #C24A4D;transition:opacity 300ms;z-index:2"></div>'
          + RC_STG.map(function (st, i) {
            var last = compact && i === 3;
            return '<div data-rc-st style="' + A + 'top:' + k.sty + 'px;display:flex;flex-direction:column;align-items:' + (last ? 'flex-end' : 'flex-start') + ';transform:' + (last ? 'translateX(-100%)' : 'none') + ';transition:opacity 300ms"><span style="width:1px;height:' + (st.r ? (compact ? 22 : 24) : 8) + 'px;background:#B9C2BE"></span><span style="font-size:' + (compact ? 10 : 11) + 'px;white-space:nowrap;padding-top:3px;color:rgba(8,20,18,.62)">' + lpT(compact ? st.s : st.l) + '</span></div>';
          }).join('')
          + '<span data-rc-dot style="' + A + 'top:' + k.hy + 'px;width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #6E7873;box-sizing:border-box;transform:translateX(-50%);z-index:3"></span>'
          + '<span data-rc-cpill style="' + A + 'left:100%;top:' + k.cpill + 'px;transition:opacity 300ms,transform 300ms;display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:12px;padding:4px 10px;border-radius:999px;background:#fff;border:1px solid #97A099;color:#081412;z-index:4">' + RC_FLAG + lpT('Recouvrement') + '</span>';
        var foot = cell('foot', 'display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:16px;border-top:1px solid #DCE2DF');
        foot.innerHTML = '<span style="font-size:11px;color:rgba(8,20,18,.4)">' + lpT('Délais comptés à partir de la procédure collective. Moyennes constatées.') + '</span><button type="button" data-rc-replay style="flex:none;font:inherit;font-size:12px;padding:6px 10px;border:1px solid #DCE2DF;border-radius:4px;background:#fff;cursor:pointer;color:#081412">' + lpT('↻ Rejouer') + '</button>';
        $('[data-rc-replay]', el).addEventListener('click', jouer);
        o.lpT = lpT_; o.clT = clT;
        el._rc = o;
      }
      /* Version mobile (maquette « Constat Course Mobile ») : deux barres, axe en mois, détail des étapes dépliable. */
      var RM_LP = [['En amont', 'Bris de covenant détecté, alerte du prêteur'], ['En amont', 'Activation de la sûreté'], ['M+1,5', 'Transfert de propriété'], ['M+5', "Vente de l'actif, recouvrement"]];
      var RM_CL = [['M0', 'Gel des droits des créanciers'], ['M+8', "Période d'observation"], ['M+18', 'Liquidation'], ['M+30', 'Vente judiciaire, recouvrement']];
      function mp(m) { return (m + 3) / 39 * 100; }
      function construireM() {
        mode = 'm';
        var P = mp(0).toFixed(2), FIG = OF_DISP + 'font-size:34px;line-height:1;letter-spacing:-.02em;font-feature-settings:\'tnum\' 1;white-space:nowrap;';
        var TRAIT = '<span style="' + A + 'left:' + P + '%;top:-6px;bottom:-6px;border-left:1.5px dashed #C24A4D"></span>';
        var BAR = 'position:relative;height:22px;background:#E6E3DD;border-radius:2px', TETE = 'display:flex;justify-content:space-between;align-items:flex-end;gap:12px', COL = 'display:flex;flex-direction:column;';
        function liste(l, lp) {
          return '<div style="position:relative;' + COL + 'gap:12px;padding-left:20px"><span style="' + A + 'left:4px;top:6px;bottom:6px;width:1px;background:' + (lp ? 'rgba(36,130,107,.35)' : '#C5CCC8') + '"></span>'
            + l.map(function (s, i) {
              return '<div style="position:relative;' + COL + 'gap:2px"><span style="' + A + 'left:-20px;top:4px;width:9px;height:9px;border-radius:50%;box-sizing:border-box;background:' + (lp ? (i < 2 ? 'rgba(36,130,107,.35)' : '#24826B') : '#fff') + ';border:1.5px solid ' + (lp ? '#24826B' : '#97A099') + '"></span>'
                + '<span style="' + MONO + 'font-size:11px;color:' + (lp ? '#18594A' : 'rgba(8,20,18,.4)') + '">' + lpT(s[0]) + '</span><span style="font-size:13px;line-height:1.4' + (lp ? '' : ';color:rgba(8,20,18,.62)') + '">' + esc(lpT(s[1])) + '</span></div>';
            }).join('') + '</div>';
        }
        el.style.cssText = 'width:100%;box-sizing:border-box;padding:20px;background:#F5F7F5;border:1px solid #DCE2DF;display:flex;flex-direction:column;gap:22px;color:#081412;font-family:Inter,sans-serif';
        el.innerHTML = '<div style="' + COL + 'gap:12px"><div style="' + TETE + '">' + (logo ? '<img src="' + esc(logo) + '" alt="Loan Protection" style="height:16px;margin-bottom:3px;width:auto;display:block">' : '<span style="font-size:15px;font-weight:500">Loan Protection</span>')
          + '<span style="' + FIG + 'color:#24826B"><span data-rm-lm>0</span> <span style="font-size:14px">' + lpT('mois*') + '</span></span></div>'
          + '<div style="' + BAR + '"><div data-rm-pre style="' + A + 'left:' + mp(-2).toFixed(2) + '%;top:0;bottom:0;width:0;background:rgba(36,130,107,.35);border-radius:2px 0 0 2px"></div><div data-rm-lw style="' + A + 'left:' + P + '%;top:0;bottom:0;width:0;background:#24826B;border-radius:0 2px 2px 0"></div>' + TRAIT + '</div>'
          + '<span data-rm-lout style="font-size:13px;font-weight:500;color:#24826B;opacity:0;transition:opacity 400ms">' + lpT('95 % de recouvrement') + '</span></div>'
          + '<div style="' + COL + 'gap:12px"><div style="' + TETE + '"><span style="font-size:15px;font-weight:500;line-height:1.25">' + (enCours() ? lpT('Sûreté réelle classique') : 'Sûreté réelle<br>classique') + '</span>'
          + '<span style="' + FIG + 'color:#6E7873"><span data-rm-cm>0</span> <span style="font-size:14px">' + lpT('mois*') + '</span></span></div>'
          + '<div style="' + BAR + '"><div data-rm-cw style="' + A + 'left:' + P + '%;top:0;bottom:0;width:0;background:repeating-linear-gradient(135deg,#97A099 0 3px,#C5CCC8 3px 7px);border-radius:0 2px 2px 0"></div>' + TRAIT + '</div>'
          + '<div style="position:relative;height:14px;' + MONO + 'font-size:10px;color:rgba(8,20,18,.4)">' + [[0, 'M0'], [12, '12'], [24, '24'], [36, lpT('36 mois')]].map(function (a, i) { return '<span style="' + A + 'left:' + mp(a[0]).toFixed(2) + '%;top:0;transform:translateX(' + (i === 3 ? '-100%' : '-50%') + ');white-space:nowrap' + (i ? '' : ';color:#C24A4D') + '">' + a[1] + '</span>'; }).join('') + '</div>'
          + '<span data-rm-cout style="font-size:13px;font-weight:500;color:#C24A4D;opacity:0;transition:opacity 400ms">' + lpT('40 à 60 % de recouvrement') + '</span></div>'
          + '<div style="' + COL + 'border-top:1px solid #DCE2DF"><button type="button" data-rm-tog aria-expanded="false" style="display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;height:48px;padding:0;background:none;border:0;font:inherit;font-size:14px;font-weight:500;color:#081412;cursor:pointer;text-align:left"><span data-rm-togl>' + lpT('Voir le détail des étapes') + '</span>'
          + '<span data-rm-x style="flex:none;width:28px;height:28px;display:grid;place-items:center;border:1px solid #DCE2DF;border-radius:4px;background:#fff;font-size:16px;line-height:1;transition:transform 300ms cubic-bezier(.3,0,0,1)">+</span></button>'
          + '<div data-rm-det style="display:grid;grid-template-rows:0fr;transition:grid-template-rows 400ms cubic-bezier(.2,0,0,1)"><div style="overflow:hidden;min-height:0"><div style="' + COL + 'gap:20px;padding:4px 0 8px">'
          + '<div style="' + COL + 'gap:10px"><span style="' + MONO + 'font-size:10px;letter-spacing:.1em;color:#24826B">LOAN PROTECTION</span>' + liste(RM_LP, 1) + '</div>'
          + '<div style="' + COL + 'gap:10px"><span style="' + MONO + 'font-size:10px;letter-spacing:.1em;color:rgba(8,20,18,.4)">' + lpT('SÛRETÉ RÉELLE CLASSIQUE') + '</span>' + liste(RM_CL, 0) + '</div>'
          + '</div></div></div></div>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:14px;border-top:1px solid #DCE2DF"><span style="display:flex;align-items:center;gap:8px;font-size:11px;line-height:1.4;color:rgba(8,20,18,.4)"><span style="flex:none;width:0;height:12px;border-left:1.5px dashed #C24A4D"></span>' + lpT('Procédure collective · * moyennes constatées') + '</span>'
          + '<button type="button" data-rc-replay style="flex:none;font:inherit;font-size:12px;height:36px;padding:0 12px;border:1px solid #DCE2DF;border-radius:4px;background:#fff;cursor:pointer;color:#081412">' + lpT('↻ Rejouer') + '</button></div>';
        $('[data-rc-replay]', el).addEventListener('click', jouer);
        var tog = $('[data-rm-tog]', el), ouvert = false;
        tog.addEventListener('click', function () {
          ouvert = !ouvert; tog.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
          txt($('[data-rm-togl]', el), lpT(ouvert ? 'Masquer le détail des étapes' : 'Voir le détail des étapes'));
          $('[data-rm-x]', el).style.transform = ouvert ? 'rotate(45deg)' : 'none';
          $('[data-rm-det]', el).style.gridTemplateRows = ouvert ? '1fr' : '0fr';
        });
      }
      function renduM() {
        var pre = clamp(t / 300), m = 36 * clamp((t - 300) / 3000), ml = Math.min(m, 5);
        $('[data-rm-pre]', el).style.width = (pre * (mp(0) - mp(-2))).toFixed(2) + '%';
        txt($('[data-rm-lm]', el), String(Math.round(ml)));
        $('[data-rm-lw]', el).style.width = (ml / 39 * 100).toFixed(2) + '%';
        $('[data-rm-lout]', el).style.opacity = m >= 5 ? '1' : '0';
        txt($('[data-rm-cm]', el), m >= 36 ? lpT('12 à 36') : String(Math.round(m)));
        $('[data-rm-cw]', el).style.width = (m / 39 * 100).toFixed(2) + '%';
        $('[data-rm-cout]', el).style.opacity = m >= 36 ? '1' : '0';
      }
      function pct(v) { return v.toFixed(2) + '%'; }
      function rendu() {
        var w = el.clientWidth, compact = w - 80 < 640;
        if (compact) { if (mode !== 'm') construireM(); renduM(); return; }
        if (mode !== false) construire(false);
        var o = el._rc, k = o.k, pad = 40, inner = w - 2 * pad;
        var trackW = compact ? inner : Math.max(200, inner - 180 - 210 - 56);
        var P = compact ? 20 : 24, span = 100 - P, end = P + 5 / 36 * span;
        var x = 100 * clamp((t - RC_T0) / RC_RUN), xL = Math.min(x, end), hit = x >= P;
        var m = hit ? (x - P) / span * 36 : 0, lDone = x >= end, cDone = x >= 100;
        o.sig.style.opacity = trackW * P / 100 > 80 ? '1' : '0';
        o.axLine.style.left = pct(P); o.axLine.style.opacity = hit ? '1' : '.35'; o.axLbl.style.left = pct(P); o.axLbl.style.opacity = hit ? '1' : '.35';
        $$('[data-rc-line]', el).forEach(function (l) { l.style.left = pct(P); l.style.opacity = hit ? '1' : '.35'; });
        txt($('[data-rc-lm]', el), String(Math.round(Math.min(m, 5))));
        $('[data-rc-lout]', el).style.opacity = lDone ? '1' : '0';
        var bx = Math.max(0, 2 * P - end), bw = Math.max(0, xL - bx), px = (end - bx) / 100 * trackW, bh = px < 100 ? 58 : px < 130 ? 46 : 36;
        $('[data-rc-lsw]', el).style.width = pct(Math.min(xL, bx));
        css($('[data-rc-blk]', el), { left: pct(bx), top: (k.ly + 1 - bh / 2) + 'px', height: bh + 'px', width: pct(bw), opacity: xL > bx ? '1' : '0' });
        $('[data-rc-blbl]', el).style.opacity = xL >= end - 0.5 ? '1' : '0';
        css($('[data-rc-bris]', el), { left: pct(bx), top: (k.ly + 1 + bh / 2) + 'px', opacity: xL >= bx ? '1' : '0' });
        css($('[data-rc-end]', el), { left: pct(end), top: (k.ly + 1 + bh / 2) + 'px', opacity: lDone ? '1' : '0' });
        css($('[data-rc-lpill]', el), { left: pct(xL), transform: 'translateX(-50%) translateY(' + (lDone ? 0 : 4) + 'px)', opacity: lDone ? '1' : '0' });
        txt($('[data-rc-cm]', el), cDone ? lpT('12 à 36') : String(Math.round(m)));
        $('[data-rc-cout]', el).style.opacity = cDone ? '1' : '0';
        $('[data-rc-csw]', el).style.width = pct(Math.min(x, P));
        css($('[data-rc-chw]', el), { left: pct(P), width: pct(Math.max(0, x - P)) });
        $$('[data-rc-st]', el).forEach(function (d, i) { d.style.left = pct(P + RC_STG[i].m / 36 * span); d.style.opacity = hit && m >= RC_STG[i].m ? '1' : '0'; });
        $('[data-rc-dot]', el).style.left = pct(x);
        css($('[data-rc-cpill]', el), { transform: 'translateX(-100%) translateY(' + (cDone ? 0 : 4) + 'px)', opacity: cDone ? '1' : '0' });
      }
      function jouer() {
        cancelAnimationFrame(raf);
        if (REDUCE) { t = RC_DUR; rendu(); return; }
        var t0 = performance.now();
        (function pas(n) { t = Math.min(RC_DUR, n - t0); rendu(); if (t < RC_DUR) raf = requestAnimationFrame(pas); })(t0);
      }
      rendu();
      if ('ResizeObserver' in window) new ResizeObserver(function () { rendu(); }).observe(el); else addEventListener('resize', rendu);
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); jouer(); } }, { threshold: 0.4 });
        io.observe(el);
      } else jouer();
    });
  }

  function etapes() {
    $$('[data-cv-steps]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      lpCss();
      var trk = $('[data-cv-steps-track]', root), items = $$('[data-cv-step]', root);
      function maj() {
        var vh = innerHeight, top = (trk || root).getBoundingClientRect().top;
        var p = REDUCE ? 1 : clamp((vh * 0.85 - top) / Math.max(1, vh * 0.55));
        root.style.setProperty('--cv-p', p.toFixed(3));
        items.forEach(function (it, i) { it.classList.toggle('cv-st-on', p >= i * 0.25 + 0.01); });
      }
      addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); maj();
    });
  }

  function transfert() {
    $$('[data-cv-tf]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      lpCss();
      var modes = $$('[data-cv-tf-mode]', root), mid = $('[data-cv-tf-mid]', root), asset = $('[data-cv-tf-asset]', root), st = $('[data-cv-tf-st]', root);
      var boxes = $$('[data-cv-tf-box]', root), phs = $$('[data-cv-tf-ph]', root), mode = 'agency', phase = 0, pause = false, vu = false, tt = 0, cle = '';
      // Navigation mobile (maquette 393 px) : 4 barres de progression, compteur, flèches, texte de la phase ; les textes viennent des phases de la page.
      var nav = null, CH = 'width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
      var BT = 'width:44px;height:44px;display:grid;place-items:center;padding:0;background:none;border:1px solid rgba(255,255,255,.24);border-radius:4px;color:#fff;cursor:pointer';
      if (boxes[0] && phs.length) {
        nav = document.createElement('div'); nav.className = 'cv-tf-nav';
        nav.innerHTML = '<div style="display:grid;grid-template-columns:repeat(' + phs.length + ',minmax(0,1fr));gap:6px">' + phs.map(function (p) {
          var tl = $('.cv-pt-ph-t', p);
          return '<button type="button" data-tfn-b aria-label="' + esc(tl ? tl.textContent : '') + '" style="height:24px;padding:0;background:none;border:0;cursor:pointer;display:flex;align-items:center"><span style="position:relative;display:block;width:100%;height:3px;background:rgba(255,255,255,.18);overflow:hidden"><span data-tfn-f style="position:absolute;left:0;top:0;bottom:0;width:0;background:#E0FEB3;transition:width 100ms linear"></span></span></button>';
        }).join('') + '</div>'
          + '<div data-tfn-z style="min-height:152px"><div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span data-tfn-n style="' + OF_MONO + 'font-size:11px;letter-spacing:.06em;color:#E0FEB3"></span>'
          + '<div style="display:flex;gap:8px"><button type="button" data-tfn-prev aria-label="' + lpT('Étape précédente') + '" style="' + BT + '"><svg ' + CH + '><path d="m15 18-6-6 6-6"/></svg></button><button type="button" data-tfn-next aria-label="' + lpT('Étape suivante') + '" style="' + BT + '"><svg ' + CH + '><path d="m9 18 6-6-6-6"/></svg></button></div></div>'
          + '<div data-tfn-c style="display:flex;flex-direction:column;gap:8px"><span data-tfn-t style="' + OF_DISP + 'font-size:22px;line-height:1.2;letter-spacing:-.01em"></span><span data-tfn-p style="font-size:14px;line-height:1.55;color:rgba(255,255,255,.72)"></span></div></div></div>';
        boxes[0].parentNode.parentNode.appendChild(nav);
      }
      function mob() { return innerWidth < 768; }
      var sonde = null;
      var midT = mid && $('.cv-pt-tfbt', mid), midT0 = midT ? midT.textContent : '';
      var sw = modes[0] && modes[0].parentNode, swHome = sw && sw.parentNode, swNext = sw && sw.nextSibling, fond = '';
      function fixe() {
        if (!nav || !sw) return;
        if (mob()) {
          if (sw.parentNode !== nav) { nav.insertBefore(sw, nav.firstChild); sw.style.alignSelf = 'flex-start'; }
          if (!fond) { for (var a = nav.parentNode; a && a !== document.documentElement; a = a.parentNode) { var cs = getComputedStyle(a); if (cs.overflowX === 'hidden' || cs.overflowY === 'hidden') a.style.overflow = 'clip'; if (!fond && cs.backgroundColor && !/rgba\(.*, 0\)|transparent/.test(cs.backgroundColor)) fond = cs.backgroundColor; } fond = fond || '#0B1513'; }
          var hd = $('.cv-hd');
          css(nav, { position: 'sticky', top: (hd ? Math.round(hd.getBoundingClientRect().bottom) : 60) + 'px', zIndex: '5', background: fond, padding: '10px 0 10px', boxShadow: '0 1px 0 rgba(255,255,255,.12)' });
        } else {
          if (sw.parentNode === nav && swHome) { swHome.insertBefore(sw, swNext); sw.style.alignSelf = ''; }
          css(nav, { position: '', top: '', zIndex: '', background: '', padding: '', boxShadow: '' });
        }
      }
      function aller(i) { phase = (i + phs.length) % phs.length; tt = 0; rendu(); }
      // Mobile : après une action de l'utilisateur, l'écran se recale pour montrer le sélecteur, l'étape et les trois blocs.
      function cadrer() {
        if (!mob() || !nav || !boxes[0]) return;
        var y = Math.round(boxes[0].getBoundingClientRect().top + pageYOffset - (parseFloat(nav.style.top) || 60) - nav.offsetHeight - 3);
        if (Math.abs(y - pageYOffset) > 2) scrollTo({ top: y, behavior: REDUCE ? 'auto' : 'smooth' });
      }
      function placer(i) {
        var b = boxes[i]; if (!b || !asset) return;
        if (!mob()) { boxes.forEach(function (x) { x.style.minHeight = ''; }); css(asset, { left: (b.offsetLeft + (b.offsetWidth - asset.offsetWidth) / 2) + 'px', top: (b.offsetTop + 96) + 'px' }); }
        else {
          // Mobile : du sélecteur au bas du dernier bloc, l'ensemble occupe un écran (hauteur « petite » de l'écran, stable quand les barres du navigateur bougent).
          var hb = function (k) { return 38 + (k === 1 && mode === 'fiducie' ? 18 : 0); }, ah = asset.offsetHeight, isF = mode === 'fiducie';
          if (!sonde) { sonde = document.createElement('div'); sonde.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none'; document.body.appendChild(sonde); }
          var libre = (sonde.offsetHeight || innerHeight) - (parseFloat(nav && nav.style.top) || 60) - (nav ? nav.offsetHeight : 0) - 3 - 12 - 12 - (isF ? 18 : 0);
          var hc = Math.max(38 + ah + 10, Math.min(160, Math.floor(libre / 3)));
          boxes.forEach(function (x, k) { x.style.minHeight = (hc + hb(k) - 38) + 'px'; });
          css(asset, { left: (b.offsetLeft + 14) + 'px', top: (b.offsetTop + hb(i) + Math.round((hc - 38 - ah - 10) / 2)) + 'px' });
        }
      }
      function barres() { if (nav) $$('[data-tfn-f]', nav).forEach(function (f, i) { f.style.width = (i < phase ? 100 : i === phase ? Math.min(100, tt / duree() * 100) : 0) + '%'; }); }
      function duree() { return mob() ? 4500 : 2600; }
      function rendu() {
        var isF = mode === 'fiducie', midOn = isF || phase === 1 || phase === 2;
        fixe();
        root.classList.toggle('cv-tf-fid', isF);
        if (midT) txt(midT, isF ? midT0 : lpT('Covalt (agent de contrôle)'));
        modes.forEach(function (b) { var on = b.getAttribute('data-cv-tf-mode') === mode; b.classList.toggle('cv-tf-m-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        if (mid) mid.classList.toggle('cv-tf-mid-on', midOn);
        if (st) {
          txt(st, lpT(phase === 3 ? 'Attribué ou vendu de gré à gré' : isF ? 'Échappe aux procédures collectives' : phase === 2 ? 'En attente de votre décision' : "Dans le patrimoine de l'emprunteur"));
          st.style.color = phase === 3 || isF || phase === 2 ? '#1E6E5A' : '#97A099';
        }
        placer(phase === 3 ? 2 : isF ? 1 : 0);
        phs.forEach(function (p, i) { p.classList.toggle('cv-tf-cur', i === phase); p.classList.toggle('cv-tf-past', i <= phase); });
        if (nav && phs[phase]) {
          var p = phs[phase], w = $('.cv-pt-ph-w', p), tl = $('.cv-pt-ph-t', p), bd = $(isF ? '.cv-pt-ph-b .cv-tf-f' : '.cv-pt-ph-b .cv-tf-a', p) || $('.cv-pt-ph-b', p);
          txt($('[data-tfn-n]', nav), '0' + (phase + 1) + ' / 0' + phs.length + ' · ' + (w ? w.textContent : ''));
          txt($('[data-tfn-t]', nav), tl ? tl.textContent : ''); txt($('[data-tfn-p]', nav), bd ? bd.textContent : '');
          if (cle !== mode + phase) { cle = mode + phase; var c = $('[data-tfn-c]', nav); c.style.animation = 'none'; void c.offsetWidth; if (!REDUCE) c.style.animation = 'lpIn 400ms cubic-bezier(.2,0,0,1) both'; }
          barres();
        }
      }
      modes.forEach(function (b) {
        if (b.tagName === 'A') b.setAttribute('href', '#');
        b.setAttribute('role', 'button');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); mode = b.getAttribute('data-cv-tf-mode'); aller(0); cadrer(); });
      });
      phs.forEach(function (p, i) {
        if (p.tagName === 'A') p.setAttribute('href', '#');
        p.setAttribute('role', 'button');
        p.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); pause = true; aller(i); });
      });
      if (nav) {
        $$('[data-tfn-b]', nav).forEach(function (b, i) { b.addEventListener('click', function () { aller(i); cadrer(); }); });
        $('[data-tfn-prev]', nav).addEventListener('click', function () { aller(phase - 1); cadrer(); });
        $('[data-tfn-next]', nav).addEventListener('click', function () { aller(phase + 1); cadrer(); });
        var z = $('[data-tfn-z]', nav), x0 = 0;
        z.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
        z.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { aller(phase + (dx < 0 ? 1 : -1)); cadrer(); } }, { passive: true });
      }
      root.addEventListener('mouseenter', function () { pause = true; });
      root.addEventListener('mouseleave', function () { pause = false; });
      watch(root, 0.2, function (v) { vu = v; });
      addEventListener('resize', rendu);
      if (asset) asset.style.position = 'absolute';
      rendu();
      // En mobile le défilement automatique continue (pas de survol) ; en desktop il s'arrête au survol.
      if (!REDUCE) setInterval(function () {
        if (!vu || document.hidden || (pause && !mob())) return;
        tt += 100;
        if (tt >= duree()) aller(phase + 1); else barres();
      }, 100);
    });
  }

  // Grille tarifaire (offre de base, tarif annuel le plus bas). Agency : sur devis à partir de 20 M€ (null).
  var AG_TIERS = [[750e3, 2500], [2e6, 3000], [5e6, 4000], [10e6, 5000]];
  var FI_TIERS = [[600e3, 8000], [800e3, 9000], [1e6, 10000], [2e6, 12000], [5e6, 14000], [10e6, 16000]];
  function prixAgency(m) { for (var i = 0; i < AG_TIERS.length; i++) if (m < AG_TIERS[i][0]) return AG_TIERS[i][1]; return m < 20e6 ? Math.max(m * 0.0005, 6000) : null; }
  function prixFiducie(m) { for (var i = 0; i < FI_TIERS.length; i++) if (m < FI_TIERS[i][0]) return FI_TIERS[i][1]; return m < 20e6 ? Math.max(m * 0.001, 17000) : m * 0.001; }
  function montantLbl(m) {
    if (enCours()) return m >= 1e6 ? '€' + (Math.round(m / 1e5) / 10).toLocaleString('en-GB') + 'M' : '€' + Math.round(m / 1e3) + 'k';
    return m >= 1e6 ? (Math.round(m / 1e5) / 10).toLocaleString('fr-FR') + ' M€' : Math.round(m / 1e3) + ' k€';
  }
  function tarif() {
    $$('[data-cv-px]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      lpCss();
      var inw = $('[data-cv-px-inw]', root);
      if (!$('[data-cv-px-in]', root) && inw) {
        var ni = document.createElement('input'); ni.type = 'text'; ni.id = 'cv-px-montant'; ni.setAttribute('data-cv-px-in', '');
        ni.setAttribute('aria-label', enCours() ? 'Financing amount in euros' : 'Montant du financement en euros'); inw.appendChild(ni);
      }
      var inp = $('[data-cv-px-in]', root), wrap = inp && inp.closest('[data-cv-px-champ]'), presets = $$('[data-cv-px-p]', root);
      if (inp) inp.setAttribute('placeholder', lpT('Montant'));
      // Compléments mobiles (maquette 393 px) : indication, estimation courte, « + » et détail dépliable par ligne.
      var tab = $('.cv-px-tab', root), estT = $('.cv-px-est-t', root);
      if (tab && !$('.cv-px-hint', root)) {
        var hint = document.createElement('div'); hint.className = 'cv-px-hint';
        hint.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#24826B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/></svg><span>' + lpT('Touchez une ligne pour afficher le détail.') + '</span>';
        tab.parentNode.insertBefore(hint, tab);
      }
      if (estT && !$('.cv-px-est-m', root)) {
        var em = document.createElement('span'); em.className = 'cv-px-est-m';
        em.innerHTML = lpT('Estimation pour') + ' <strong data-cv-px-amt style="font-weight:600"></strong>';
        estT.parentNode.insertBefore(em, estT);
      }
      $$('[data-cv-px-row]', root).forEach(function (r) {
        var l = $('.cv-px-l', r), def = $('.cv-px-def', r), cs = $$('.cv-px-c', r);
        if (!l || $('.cv-px-m', r)) return;
        var plus = document.createElement('span'); plus.className = 'cv-px-plus'; plus.setAttribute('aria-hidden', 'true'); plus.textContent = '+'; l.appendChild(plus);
        var h = def ? '<span class="cv-px-md">' + def.innerHTML + '</span>' : '';
        cs.forEach(function (c, k) { var sb = $('.cv-px-sub', c); if (sb) h += '<div class="cv-px-mb"><span class="cv-px-mk">' + (k ? lpT('FIDUCIE-SÛRETÉ') : 'AGENCY') + '</span><span class="cv-px-mt">' + sb.innerHTML + '</span></div>'; });
        var m = document.createElement('div'); m.className = 'cv-px-m'; m.innerHTML = '<div><div class="cv-px-mi">' + h + '</div></div>'; r.appendChild(m);
      });
      var outA = $$('[data-cv-px-a]', root), outF = $$('[data-cv-px-f]', root), outM = $$('[data-cv-px-amt]', root);
      var amt = +(root.getAttribute('data-cv-px') || 1500000) || 1500000, edit = false;
      function rendu() {
        if (inp && !edit) inp.value = amt ? lpNum(amt) : '';
        if (wrap) wrap.classList.toggle('cv-px-vide', !amt);
        presets.forEach(function (b) { b.classList.toggle('cv-px-p-on', +b.getAttribute('data-cv-px-p') === amt); });
        var pa = amt ? prixAgency(amt) : 0, devis = !!amt && pa === null;
        outA.forEach(function (o) {
          txt(o, !amt ? '—' : devis ? lpT('Sur devis') : lpEur(pa));
          var c = o.closest('.cv-px-hc') || o.parentNode.parentNode;
          $$('.cv-px-from,.cv-px-ht', c).forEach(function (x) { x.style.visibility = devis ? 'hidden' : ''; });
        });
        outF.forEach(function (o) { txt(o, amt ? lpEur(prixFiducie(amt)) : '—'); });
        outM.forEach(function (o) { txt(o, amt ? montantLbl(amt) : '—'); });
      }
      if (inp) {
        inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('autocomplete', 'off');
        inp.addEventListener('focus', function () { edit = true; inp.value = amt ? String(amt) : ''; });
        inp.addEventListener('blur', function () { edit = false; rendu(); });
        inp.addEventListener('input', function () { var raw = inp.value.replace(/[^\d]/g, ''); if (inp.value !== raw) inp.value = raw; amt = Math.min(+raw || 0, 999e6); rendu(); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
      }
      presets.forEach(function (b) {
        if (b.tagName === 'A') b.setAttribute('href', '#');
        b.setAttribute('role', 'button');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); amt = +b.getAttribute('data-cv-px-p'); edit = false; rendu(); });
      });
      // Filtre « Différences clés » / « Tout voir » ; les groupes sans ligne « différence » sont masqués avec leurs lignes.
      var rows = $$('[data-cv-px-row]', root), groups = $$('[data-cv-px-g]', root), flts = $$('[data-cv-px-flt]', root);
      rows.forEach(function (r) { if (!r.hasAttribute('data-cv-diff')) r.classList.add('cv-px-nd'); });
      groups.forEach(function (g) {
        var n = g.nextElementSibling, diff = false;
        while (n && !n.hasAttribute('data-cv-px-g')) { if (n.hasAttribute('data-cv-diff')) diff = true; n = n.nextElementSibling; }
        if (!diff) g.classList.add('cv-px-nd');
      });
      function filtre(k) {
        root.classList.toggle('cv-px-diff', k === 'diff');
        flts.forEach(function (b) { var on = b.getAttribute('data-cv-px-flt') === k; b.classList.toggle('cv-px-f-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      }
      flts.forEach(function (b) {
        if (b.tagName === 'A') b.setAttribute('href', '#');
        b.setAttribute('role', 'button');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); filtre(b.getAttribute('data-cv-px-flt')); });
      });
      function ouvrir(r, bascule) { var on = bascule ? !r.classList.contains('cv-px-on') : true; rows.forEach(function (x) { x.classList.toggle('cv-px-on', x === r && on); }); }
      var fine = window.matchMedia && matchMedia('(hover: hover)').matches;
      rows.forEach(function (r) {
        if (fine) r.addEventListener('mouseenter', function () { ouvrir(r, false); });
        r.addEventListener('click', function () { ouvrir(r, !fine); });
      });
      filtre('diff'); rendu();
    });
  }

  var CMP = [{ m: 2400000, d: '24 mois', a: 'Immeuble', n: 24, f: 15000, g: 4000 }, { m: 850000, d: '18 mois', a: 'Parts de société', n: 18, f: 10000, g: 3000 }];
  function coutCompare() {
    $$('[data-cv-cmp]').forEach(function (box) {
      if (box.hasAttribute('data-cv-pret')) return; box.setAttribute('data-cv-pret', '');
      lpCss();
      var i = 0, mx = Math.max.apply(null, CMP.map(function (c) { return c.f; }));
      function sq(n) { var h = ''; for (var k = 0; k < 5; k++) h += '<span style="width:10px;height:10px;border-radius:2px;background:' + (k < n ? '#24826B' : '#DCE2DF') + '"></span>'; return h; }
      box.innerHTML = '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid #DCE2DF">'
        + ['Montant', 'Durée', 'Actif'].map(function (k, j) { return '<div style="display:flex;flex-direction:column;gap:4px;padding:14px 16px;min-width:0;border-left:' + (j ? '1px solid #DCE2DF' : 'none') + '"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:rgba(8,20,18,.4)">' + lpT(k) + '</span><span data-cmp-v style="font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity 250ms"></span></div>'; }).join('')
        + '</div><div style="display:flex;flex-direction:column;gap:18px;padding:20px 16px">'
        + [['Agency', 4, 'rgba(36,130,107,.55)'], ['Fiducie', 5, '#24826B']].map(function (r) {
          return '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><span style="display:flex;align-items:center;gap:10px"><span style="font-size:14px;font-weight:500">' + lpT(r[0]) + '</span><span style="display:flex;gap:3px">' + sq(r[1]) + '</span></span><span data-cmp-c style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;transition:opacity 250ms"><span style="' + OF_MONO + 'font-size:13px"></span><span style="font-size:11px;color:rgba(8,20,18,.4)"></span></span></div><div style="height:8px;background:#F5F7F5;border-radius:2px;overflow:hidden"><div data-cmp-b style="height:100%;background:' + r[2] + ';border-radius:2px;transition:width 700ms cubic-bezier(.2,.7,.2,1)"></div></div></div>';
        }).join('')
        + '</div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid #DCE2DF;font-size:12px;color:rgba(8,20,18,.62)"><span>' + lpT('Coût annuel HT') + '</span><span style="display:flex;gap:4px">' + CMP.map(function () { return '<span data-cmp-d style="width:6px;height:6px;border-radius:50%;transition:background 300ms"></span>'; }).join('') + '</span></div>';
      var vs = $$('[data-cmp-v]', box), cs = $$('[data-cmp-c]', box), bs = $$('[data-cmp-b]', box), ds = $$('[data-cmp-d]', box);
      function rendu() {
        var c = CMP[i], en = enCours(), an = function (n) { return en ? '€' + lpNum(n) + '/yr' : lpNum(n) + ' €/an'; }, tot = function (n) { return en ? '€' + lpNum(n * c.n / 12) + ' over ' + lpT(c.d) : lpNum(n * c.n / 12) + ' € sur ' + c.d; };
        [montantLbl(c.m), lpT(c.d), lpT(c.a)].forEach(function (v, k) { txt(vs[k], v); });
        [c.g, c.f].forEach(function (v, k) { var s = cs[k].children; txt(s[0], an(v)); txt(s[1], tot(v)); bs[k].style.width = (v / mx * 100) + '%'; });
        ds.forEach(function (d, k) { d.style.background = k === i ? '#24826B' : '#DCE2DF'; });
      }
      rendu();
      var vu = false; watch(box, 0, function (v) { vu = v; });
      if (!REDUCE) setInterval(function () {
        if (!vu || document.hidden) return;
        vs.concat(cs).forEach(function (e) { e.style.opacity = '0'; });
        setTimeout(function () { i = (i + 1) % CMP.length; rendu(); vs.concat(cs).forEach(function (e) { e.style.opacity = '1'; }); }, 250);
      }, 3400);
    });
  }

  function faqLp() {
    $$('[data-cv-lfq]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      lpCss();
      var its = $$('[data-cv-lfq-i]', root), open = 0;
      function rendu() {
        its.forEach(function (it, i) {
          var on = i === open, q = $('[data-cv-lfq-q]', it), r = $('[data-cv-lfq-r]', it);
          it.classList.toggle('cv-lfq-on', on);
          if (q) q.setAttribute('aria-expanded', on ? 'true' : 'false');
          if (r) { r.setAttribute('aria-hidden', on ? 'false' : 'true'); $$('a,button', r).forEach(function (l) { if (on) l.removeAttribute('tabindex'); else l.setAttribute('tabindex', '-1'); }); }
        });
      }
      its.forEach(function (it, i) {
        var q = $('[data-cv-lfq-q]', it), r = $('[data-cv-lfq-r]', it);
        if (!q) return;
        if (r) { r.id = r.id || 'cv-lfq-' + i; q.setAttribute('aria-controls', r.id); }
        if (q.tagName === 'A') q.setAttribute('href', '#');
        q.setAttribute('role', 'button');
        q.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open = open === i ? -1 : i; rendu(); });
      });
      rendu();
    });
  }

  /* ---------- Page Loan Servicing ----------
     [data-cv-sv-rot] : phrase du hero à texte tournant ([data-cv-sv-arg], 4,5 s chacun, pause au survol), barres [data-cv-sv-bar],
       et schéma des flux [data-cv-illu="flux"] synchronisé (RMO / GEX / SPV).
     [data-cv-sv-nav] : sous-menu collant ; le lien [data-cv-sv-nav-a="id"] de la section à l'écran est mis en avant. */
  var SV_EN = {
    'FLUX ADMINISTRÉS': 'FLOWS ADMINISTERED', 'TIERS': 'THIRD PARTY',
    'Émetteur': 'Issuer', 'Porteurs d’obligations': 'Bondholders', 'Reporting de l’émetteur reçu': 'Issuer reporting received', 'Engagements contrôlés': 'Covenants checked', 'Porteurs informés': 'Bondholders informed',
    'Emprunteurs': 'Borrowers', 'Investisseurs': 'Investors', 'Échéance encaissée': 'Instalment collected', 'Paiement rapproché': 'Payment reconciled', 'Reversement effectué': 'Payout made',
    'Opération financée': 'Financed deal', 'Émission obligataire · Élan Finance 2025-A': 'Bond issue · Élan Finance 2025-A', 'ENCOURS': 'OUTSTANDING', 'PORTEURS': 'HOLDERS', 'ÉCHÉANCE': 'MATURITY',
    'ASSEMBLÉES ET DÉCISIONS': 'MEETINGS AND DECISIONS', 'AG · demande de waiver': 'GM · waiver request', 'Convocation envoyée le 28/10': 'Notice sent on 28/10', 'CONVOQUÉE': 'CONVENED', 'Vote en ligne': 'Online vote', 'Quorum requis 25 %': 'Quorum required 25%', '68 %': '68%', 'QUORUM ATTEINT': 'QUORUM REACHED', 'AG annuelle': 'Annual GM', 'Procès-verbal diffusé': 'Minutes circulated', 'APPROUVÉE': 'APPROVED',
    'ENGAGEMENTS DE L’ÉMETTEUR · T3 2026': 'ISSUER COVENANTS · Q3 2026', 'Levier net': 'Net leverage', 'Seuil ≤ 3,5x': 'Threshold ≤ 3.5x', '3,1x': '3.1x', 'CONFORME': 'COMPLIANT', 'Seuil ≥ 1,20x': 'Threshold ≥ 1.20x', '1,15x': '1.15x', 'ALERTE': 'ALERT', 'Seuil ≤ 65 %': 'Threshold ≤ 65%', '58 %': '58%',
    'JOURNAL DE L’INCIDENT': 'INCIDENT LOG', 'Retard de paiement du coupon': 'Late coupon payment', 'Échéance du 01/09': 'Due on 01/09', 'DÉTECTÉ': 'DETECTED', 'Mise en demeure de l’émetteur': 'Formal notice to the issuer', 'Lettre recommandée': 'Registered letter', 'ENVOYÉE': 'SENT', 'Ouverture d’un mandat ad hoc': 'Ad hoc mandate opened', 'Négociation en cours': 'Negotiation under way', 'EN COURS': 'IN PROGRESS',
    'Espace investisseur': 'Investor portal', 'CAPITAL REMBOURSÉ': 'CAPITAL REPAID', 'Immobilier · Lyon': 'Real estate · Lyon', 'Entreprise · Nantes': 'Corporate · Nantes', 'Immobilier · Bordeaux': 'Real estate · Bordeaux', 'REMBOURSÉ': 'REPAID', 'Associés du véhicule': 'Vehicle partners', 'Flux de l’opération reçus': 'Deal cash flows received', 'Vie sociale tenue': 'Corporate housekeeping done', 'Associés informés': 'Partners informed',
    // Questionnaire de devis
    'sur 24 000 € investis': 'of €24,000 invested', 'Fonds de dette': 'Debt fund', 'Vous êtes': 'You are', 'Une seule réponse': 'One answer', 'Plateforme de financement participatif': 'Crowdfunding platform', 'Banque ou établissement de crédit': 'Bank or credit institution', 'Autre': 'Other', 'Quel est votre besoin ?': 'What do you need?', 'Plusieurs réponses possibles': 'Several answers possible', 'Représentation de la masse (RMO)': 'Bondholder representation (RMO)', 'Gestion extinctive (GEX)': 'Run-off management (GEX)', 'Création et administration de SPV': 'SPV set-up and administration', 'Combien d’opérations sont concernées ?': 'How many deals are involved?', 'Estimation suffisante': 'An estimate is enough', 'Plus de 50': 'More than 50', 'Quel est le montant total des créances ?': 'What is the total amount of receivables?', 'Encours restant dû, toutes opérations confondues': 'Outstanding balance, all deals combined', 'Moins de 5 M€': 'Less than €5M', 'Plus de 100 M€': 'More than €100M', 'Quelle part du portefeuille est en contentieux ?': 'What share of the portfolio is in litigation?', 'Pour la gestion extinctive': 'For run-off management', 'Aucune': 'None', 'Moins de 10 %': 'Less than 10%', '10 à 30 %': '10 to 30%', 'Plus de 30 %': 'More than 30%', 'Vos coordonnées': 'Your contact details', 'Pour recevoir votre proposition': 'To receive your proposal', 'Nom': 'Last name', 'Société': 'Company', 'Nom de la société': 'Company name', 'E-mail professionnel': 'Work email', 'nom@societe.fr': 'name@company.com', 'DEMANDE ENVOYÉE': 'REQUEST SENT', 'Merci, notre équipe revient vers vous sous 48 heures.': 'Thank you, our team will get back to you within 48 hours.', 'Un expert Covalt étudie votre portefeuille et vous contacte pour affiner la proposition.': 'A Covalt expert reviews your portfolio and contacts you to refine the proposal.', 'Nouvelle demande': 'New request', 'ÉTAPE': 'STEP', '← Retour': '← Back', 'Envoyer la demande': 'Send request', 'Continuer': 'Continue', 'Demande de devis': 'Quote request', 'Décrivez votre besoin en une minute.': 'Describe your needs in one minute.', 'Fermer': 'Close', 'Vous pouvez aussi réserver un échange dès maintenant :': 'You can also book a call right now:', 'Choisir un créneau avec un expert Covalt': 'Choose a slot with a Covalt expert', 'Politique de confidentialité': 'Privacy policy', 'Votre accord est nécessaire pour envoyer la demande.': 'Your consent is required to send the request.', 'L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez.': 'The request could not be sent. Check your connection and try again.', 'Demande de devis Loan Servicing': 'Loan Servicing quote request', 'J’accepte que Covalt utilise ces informations pour traiter ma demande de devis et me recontacter.': 'I agree that Covalt may use this information to process my quote request and contact me.', 'Prénom': 'First name', 'Indiquez une adresse e-mail valide.': 'Enter a valid email address.', 'Ce champ est requis.': 'This field is required.', 'Envoi en cours…': 'Sending…', 'Réessayer': 'Try again', '1 à 5': '1 to 5', '6 à 20': '6 to 20', '21 à 50': '21 to 50', '5 à 20 M€': '€5M to €20M', '20 à 100 M€': '€20M to €100M'
  };
  function svT(s) { return enCours() && SV_EN[s] ? SV_EN[s] : s; }
  var SV_FLUX = {
    RMO: { from: 'Émetteur', to: 'Porteurs d’obligations', steps: ['Reporting de l’émetteur reçu', 'Engagements contrôlés', 'Porteurs informés'] },
    GEX: { from: 'Emprunteurs', to: 'Investisseurs', steps: ['Échéance encaissée', 'Paiement rapproché', 'Reversement effectué'] },
    SPV: { from: 'Opération financée', to: 'Associés du véhicule', steps: ['Flux de l’opération reçus', 'Vie sociale tenue', 'Associés informés'] }
  };
  var svStyle = false;
  function svCss() {
    if (svStyle) return; svStyle = true;
    ofCss();
    var s = document.createElement('style');
    s.textContent = '.cv-sv-nav-a.cv-sv-nav-on{background-color:#6B6B4F;color:#fff;border-top-color:#6B6B4F}.cv-sv-nav-a:hover{color:#6B6B4F}.cv-sv-nav-a.cv-sv-nav-on:hover{color:#fff}.cv-sv-nav-d:hover{color:#24826B}'
      + '.cv-sv-btn{transition:background-color 200ms}.cv-sv-btn:hover{background-color:#55553E;color:#fff}.cv-sv-btns .cv-btn-contour:hover{border-color:#6B6B4F;color:#6B6B4F}'
      + '.cv-sv-bar{transition:background-color 300ms}.cv-sv-bar.cv-sv-bar-on{background-color:#8A8A6A}'
      + '.cv-sv-btn:focus-visible,.cv-sv-nav a:focus-visible,.cv-sv-bar:focus-visible,.cv-sv-tab:focus-visible,.cv-sv-lk:focus-visible{outline:2px solid #6B6B4F;outline-offset:2px}'
      + '@keyframes lsIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}'
      + '.cv-sv-lk:hover,.cv-sv-a:hover{color:#24826B;border-color:#24826B}'
      + '.cv-sv-tab-li{background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2324826B%27 stroke-width=%271.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M20 6 9 17l-5-5%27/%3E%3C/svg%3E") no-repeat 0 2px}'
      + '.cv-sv-js .cv-sv-tab-n,.cv-sv-js .cv-sv-tab-t{transition:color 300ms}.cv-sv-js .cv-sv-tab-t{color:rgba(8,20,18,.62)}'
      + '.cv-sv-js .cv-sv-tab-on .cv-sv-tab-n{color:#6B6B4F}.cv-sv-js .cv-sv-tab-on .cv-sv-tab-t{color:#081412}.cv-sv-js .cv-sv-tab-on .cv-sv-tab-trk{background-color:#DCE2DF}'
      + '.cv-sv-js .cv-sv-tab:not(.cv-sv-tab-on) .cv-sv-tab-b{display:none}.cv-sv-js .cv-sv-tab-on .cv-sv-tab-b{animation:lsIn 350ms both}'
      + '.cv-sv-tab-x{transition:transform 300ms cubic-bezier(.3,0,0,1),color 300ms,border-color 300ms}.cv-sv-tab-on .cv-sv-tab-x{color:#6B6B4F;border-color:#6B6B4F}'
      + '.cv-sv-dvp{position:fixed;inset:0;z-index:2147483000;background:rgba(8,20,18,.55);display:none;place-items:center;padding:12px}'
      + '.cv-sv-dvp-box{width:100%;max-width:640px;max-height:100%;background:#fff;border-radius:4px;box-shadow:0 24px 64px rgba(8,20,18,.3);display:flex;flex-direction:column;overflow:hidden;animation:cvBump 500ms cubic-bezier(.3,0,0,1) both}'
      + '.cv-sv-dvp-x{flex:none;width:44px;height:44px;display:grid;place-items:center;background:none;border:1px solid #DCE2DF;border-radius:4px;color:rgba(8,20,18,.62);cursor:pointer;padding:0}.cv-sv-dvp-x:hover{border-color:#081412;color:#081412}'
      + '[data-cv-sv-devis] button:focus-visible,[data-cv-sv-devis] input:focus-visible,[data-cv-sv-devis] a:focus-visible,.cv-sv-dvp button:focus-visible,.cv-sv-dvp input:focus-visible,.cv-sv-dvp a:focus-visible{outline:2px solid #24826B;outline-offset:2px}'
      + '@media (max-width:767px){.cv-sv-dvp{place-items:end stretch;padding:0}.cv-sv-dvp-box{max-width:none;max-height:92%;border-radius:4px 4px 0 0}}'
      + '@media (prefers-reduced-motion:reduce){.cv-sv-dvp-box{animation:none}}'
      + '.cv-sv-ts-b{transition:background-color 200ms,color 200ms,border-color 200ms}.cv-sv-ts-b:hover{background-color:#081412;color:#fff;border-color:#081412}.cv-sv-ts-fill[data-cv-ht-fill]{background:#6B6B4F}'
      + '.cv-sv-ct-b1,.cv-sv-ct-b2{transition:background-color 200ms,color 200ms,border-color 200ms}.cv-sv-ct-b1:hover{background-color:#E0FEB3;color:#18594A}.cv-sv-ct-b2:hover{border-color:#fff;color:#fff}'
      + '.cv-sv-ts a:focus-visible{outline:2px solid #6B6B4F;outline-offset:2px}.cv-sv-ct a:focus-visible{outline:2px solid #fff;outline-offset:2px}'
      + '.cv-sv-steps-w{scrollbar-width:none}.cv-sv-steps-w::-webkit-scrollbar{display:none}'
      + '@media (max-width:767px){.cv-sv-sk{display:none!important}.cv-sv-nav-d{display:none!important}'
      + '.cv-sv-sin,.cv-sv-spv,.cv-sv-gex-top,.cv-sv-gex-mid,.cv-sv-gex-bot{padding-left:20px!important;padding-right:20px!important}'
      + '.cv-sv-sin,.cv-sv-spv,.cv-sv-gex-top{padding-top:72px!important}.cv-sv-sin,.cv-sv-spv,.cv-sv-gex-bot{padding-bottom:72px!important}'
      + '.cv-sv-h2a,.cv-sv-h2b,.cv-sv-h2c{font-size:36px!important;line-height:1.06!important}.cv-sv-p16,.cv-sv-p46,.cv-sv-tt p,.cv-sv-col p{font-size:15px!important;line-height:1.55!important}}'
      + '@media (prefers-reduced-motion:reduce){.cv-sv-js .cv-sv-tab-on .cv-sv-tab-b{animation:none}}';
    document.head.appendChild(s);
  }
  function svHero() {
    $$('[data-cv-sv-rot]').forEach(function (ph) {
      if (ph.hasAttribute('data-cv-pret')) return; ph.setAttribute('data-cv-pret', '');
      svCss();
      var root = ph.closest('section') || document, args = $$('[data-cv-sv-arg]', ph), bars = $$('[data-cv-sv-bar]', root), box = $('[data-cv-illu="flux"]', root);
      var n = args.length, idx = 0, prev = -1, tick = 0, pause = false, vert = null, f = null;
      if (!n) return;
      args.forEach(function (a) { a.classList.remove('cv-sv-arg-h'); css(a, { gridArea: '1 / 1', transition: 'transform 520ms cubic-bezier(.3,0,0,1),opacity 400ms cubic-bezier(.3,0,0,1)' }); });
      var CASE = 'position:relative;z-index:1;background:#fff;border:1px solid #DCE2DF;border-radius:4px;text-align:center;color:rgba(8,20,18,.62);display:grid;place-items:center;';
      var MID = 'position:relative;z-index:1;background:#F5F7F5;border:1.5px solid #6B6B4F;border-radius:4px;display:flex;justify-content:center;align-items:center;text-align:center;';
      var PT = 'position:absolute;z-index:0;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#24826B;box-shadow:0 0 0 4px rgba(36,130,107,.15);';
      function construire(v) {
        vert = v;
        box.style.minHeight = '0';
        box.innerHTML = '<div style="background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border:1px solid #DCE2DF;border-radius:4px;padding:' + (v ? 20 : 28) + 'px;display:flex;flex-direction:column;gap:' + (v ? 24 : 32) + 'px;box-shadow:0 24px 48px -28px rgba(8,20,18,.2);font-family:Inter,sans-serif;color:#081412">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3 + '">' + svT('FLUX ADMINISTRÉS') + '</span><span data-fx-code style="' + OF_MONO + 'font-size:11px;letter-spacing:.08em;color:#6B6B4F"></span></div>'
          + (v
            ? '<div style="position:relative;display:grid;grid-template-rows:repeat(3,56px);gap:20px"><span style="position:absolute;top:28px;bottom:28px;left:50%;width:1px;background:#B8C2BD"></span>'
              + '<div data-fx-from style="' + CASE + 'padding:0 12px;font-size:14px"></div><div style="' + MID + 'padding:0 12px;gap:10px"><span style="' + OF_DISP + 'font-size:18px;line-height:1.15">Covalt</span><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.08em;color:#6B6B4F">' + svT('TIERS') + '</span></div><div data-fx-to style="' + CASE + 'padding:0 12px;font-size:14px"></div>'
              + '<span data-fx-pt style="' + PT + 'left:50%"></span></div>'
            : '<div style="position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:center"><span style="position:absolute;left:16.6%;right:16.6%;top:50%;height:1px;background:#B8C2BD"></span>'
              + '<div data-fx-from style="' + CASE + 'padding:14px 8px;min-height:72px;font-size:13px;line-height:1.35"></div><div style="' + MID + 'flex-direction:column;padding:14px 8px;min-height:88px;gap:4px"><span style="' + OF_DISP + 'font-size:18px;line-height:1.15">Covalt</span><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.08em;color:#6B6B4F">' + svT('TIERS') + '</span></div><div data-fx-to style="' + CASE + 'padding:14px 8px;min-height:72px;font-size:13px;line-height:1.35"></div>'
              + '<span data-fx-pt style="' + PT + 'top:50%"></span></div>')
          + '<div style="display:flex;flex-direction:column;border-top:1px solid #DCE2DF">' + [0, 1, 2].map(function () {
            return '<div data-fx-st style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #DCE2DF;font-size:14px;transition:color 300ms"><span data-fx-ck style="flex:none;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;border:1.5px solid #B8C2BD;transition:background 300ms,border-color 300ms"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></span><span data-fx-t></span></div>';
          }).join('') + '</div></div>';
        f = { code: $('[data-fx-code]', box), from: $('[data-fx-from]', box), to: $('[data-fx-to]', box), pt: $('[data-fx-pt]', box), st: $$('[data-fx-st]', box) };
      }
      function rendu() {
        args.forEach(function (a, i) {
          css(a, { maxHeight: i === idx ? 'none' : '0px', transform: i === idx ? 'translateY(0)' : i === prev ? 'translateY(-3.6em)' : 'translateY(3.6em)', opacity: i === idx ? '1' : '0' });
          a.setAttribute('aria-hidden', i === idx ? 'false' : 'true');
        });
        bars.forEach(function (b, i) { b.classList.toggle('cv-sv-bar-on', i === idx); });
        if (!box) return;
        var v = MOBILE(); if (v !== vert) construire(v);
        var code = args[idx].getAttribute('data-cv-sv-arg'), F = SV_FLUX[code] || SV_FLUX.RMO, ph = REDUCE ? 2 : tick;
        txt(f.code, code); txt(f.from, svT(F.from)); txt(f.to, svT(F.to));
        var pos = [['33.33%', '31.75%'], ['66.66%', '68.25%'], ['83.33%', '86.5%']][Math.min(ph, 2)];
        f.pt.style.transition = (ph === 0 ? '0ms' : (vert ? 'top' : 'left') + ' 850ms cubic-bezier(.6,0,.2,1)') + ',opacity 300ms';
        if (vert) f.pt.style.top = pos[1]; else f.pt.style.left = pos[0];
        f.pt.style.opacity = ph <= 2 ? '1' : '0';
        f.st.forEach(function (s, j) {
          var on = ph >= j, ck = $('[data-fx-ck]', s);
          s.style.color = on ? '#081412' : 'rgba(8,20,18,.4)'; ck.style.borderColor = on ? '#24826B' : '#B8C2BD'; ck.style.background = on ? '#24826B' : 'transparent';
          txt($('[data-fx-t]', s), svT(F.steps[j]));
        });
      }
      bars.forEach(function (b, i) {
        b.setAttribute('role', 'button');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (i !== idx) { prev = idx; idx = i; } tick = 0; rendu(); });
      });
      ph.addEventListener('mouseenter', function () { pause = true; });
      ph.addEventListener('mouseleave', function () { pause = false; });
      addEventListener('resize', rendu);
      rendu();
      if (!REDUCE) setInterval(function () {
        if (pause || document.hidden) return;
        if (tick >= 4) { tick = 0; prev = idx; idx = (idx + 1) % n; } else tick++;
        rendu();
      }, 900);
    });
  }
  function svNav() {
    $$('[data-cv-sv-nav]').forEach(function (nav) {
      if (nav.hasAttribute('data-cv-pret')) return; nav.setAttribute('data-cv-pret', '');
      svCss();
      var ls = $$('[data-cv-sv-nav-a]', nav), fin = document.getElementById('devis') || document.getElementById('references'), cur = null;
      function maj() {
        var c = '', seuil = Math.max(260, innerHeight * .4);
        ls.forEach(function (a) { var el = document.getElementById(a.getAttribute('data-cv-sv-nav-a')); if (el && el.getBoundingClientRect().top < seuil) c = a.getAttribute('data-cv-sv-nav-a'); });
        if (fin && fin.getBoundingClientRect().top < seuil) c = '';
        if (c === cur) return; cur = c;
        ls.forEach(function (a) { var on = a.getAttribute('data-cv-sv-nav-a') === c; a.classList.toggle('cv-sv-nav-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      }
      addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); maj();
      // Ancres de la page. Avec le sous-menu (ordinateur, tablette) : RMO arrive surtitre juste sous le sous-menu (tout le bloc tient à l'écran),
      // GEX garde 72 px d'air au-dessus de la section. Sans sous-menu (mobile) : la section arrive sous le header.
      var MARGES = { rmo: -94, gex: 72 }, MARGES_M = { rmo: -54 };
      // La page bouge pendant le défilement (accordéon RMO, images) : la position est recalée une fois arrivé, sauf si le visiteur reprend la main.
      var recale = [];
      function stop() { recale.forEach(clearTimeout); recale = []; }
      addEventListener('wheel', stop, { passive: true }); addEventListener('touchstart', stop, { passive: true }); addEventListener('keydown', stop);
      function aller(el, doux, fin) {
        if (!fin) { stop(); if (doux) recale = [setTimeout(function () { aller(el, false, true); }, 900), setTimeout(function () { aller(el, false, true); }, 1500)]; }
        var visible = nav.offsetHeight > 0, hd = $('.cv-hd');
        var haut = visible ? (parseFloat(getComputedStyle(nav).top) || 0) + nav.offsetHeight : (hd ? hd.offsetHeight : 0);
        var marge = visible ? ((MOBILE() ? MARGES_M : MARGES)[el.id] || 0) : 0;
        var y = Math.max(0, el.getBoundingClientRect().top + scrollY - haut - marge);
        if (fin && Math.abs(y - scrollY) < 3) return;
        scrollTo({ top: y, behavior: doux && !REDUCE ? 'smooth' : 'auto' });
      }
      function cible(h) { var id = (h || '').replace(/^#/, ''), el = id && id !== 'devis' && document.getElementById(id); return el && /^cv-sv-sec/.test(el.className) ? el : null; }
      // Le défilement d'ancre natif de Webflow ignore le sous-menu collant : ces liens reçoivent une cible neutre et sont gérés ici.
      $$('a[href^="#"]').forEach(function (a) {
        if (a.hasAttribute('data-meet')) return;
        var el = cible(a.getAttribute('href')); if (!el) return;
        a.setAttribute('data-cv-go', el.id); a.setAttribute('href', '#vers-' + el.id);
      });
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[data-cv-go]'); if (!a) return;
        var el = document.getElementById(a.getAttribute('data-cv-go')); if (!el) return;
        e.preventDefault(); e.stopPropagation(); aller(el, true);
        if (history.replaceState) history.replaceState(null, '', '#' + el.id);
      }, true);
      if (cible(location.hash)) setTimeout(function () { aller(cible(location.hash), false); }, 400);
    });
  }

  /* [data-cv-sv-rmo] : 3 blocs [data-cv-sv-tab] qui défilent toutes les 7 s avec une barre de progression (arrêt au clic),
       et écran [data-cv-illu="rmo"] dont les lignes suivent le bloc actif.
     [data-cv-sv-gex] : frise des 5 étapes [data-cv-sv-gs] qui se remplit au défilement (horizontale, verticale en mobile).
     [data-cv-illu="portal"] : aperçu de l'espace investisseur. */
  var SV_OK = '#1E6E5A', SV_WARN = '#C77700', SV_BAD = '#B23A2E', SV_NEU = 'rgba(8,20,18,.4)';
  var SV_RMO = [
    { head: 'ASSEMBLÉES ET DÉCISIONS', rows: [['AG · demande de waiver', 'Convocation envoyée le 28/10', '14/11', 'CONVOQUÉE', SV_WARN], ['Vote en ligne', 'Quorum requis 25 %', '68 %', 'QUORUM ATTEINT', SV_OK], ['AG annuelle', 'Procès-verbal diffusé', '12/06', 'APPROUVÉE', SV_OK]] },
    { head: 'ENGAGEMENTS DE L’ÉMETTEUR · T3 2026', rows: [['Levier net', 'Seuil ≤ 3,5x', '3,1x', 'CONFORME', SV_OK], ['DSCR', 'Seuil ≥ 1,20x', '1,15x', 'ALERTE', SV_WARN], ['LTV', 'Seuil ≤ 65 %', '58 %', 'CONFORME', SV_OK]] },
    { head: 'JOURNAL DE L’INCIDENT', rows: [['Retard de paiement du coupon', 'Échéance du 01/09', '03/09', 'DÉTECTÉ', SV_BAD], ['Mise en demeure de l’émetteur', 'Lettre recommandée', '10/09', 'ENVOYÉE', SV_OK], ['Ouverture d’un mandat ad hoc', 'Négociation en cours', '24/09', 'EN COURS', SV_WARN]] }
  ];
  var SV_PORTAL = [['Les Terrasses du Parc', 'Immobilier · Lyon', '6 000 €', 'REMBOURSÉ', '#18594A', '#E8F4F0'], ['Horizon Croissance', 'Entreprise · Nantes', '4 500 €', 'EN COURS', 'rgba(8,20,18,.62)', '#F5F7F5'], ['Résidence Saint-Jean', 'Immobilier · Bordeaux', '8 000 €', 'REMBOURSÉ', '#18594A', '#E8F4F0']];
  function svRmo() {
    $$('[data-cv-sv-rmo]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      svCss();
      var tabs = $$('[data-cv-sv-tab]', root), box = $('[data-cv-illu="rmo"]', root), sec = root.closest('section') || root;
      var n = tabs.length, cur = 0, p = 0, hold = false, vu = -1, mob = null, lignes = null;
      if (!n) return;
      root.classList.add('cv-sv-js');
      var ROW = 'display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) auto;gap:12px;align-items:center;padding:11px 16px;background:#fff;border:1px solid #DCE2DF;border-radius:4px;';
      function construire(m) {
        mob = m; vu = -1;
        var logo = box.getAttribute('data-cv-logo');
        box.style.minHeight = '0';
        box.innerHTML = '<div style="background:#F5F7F5;border:1px solid #DCE2DF;border-radius:4px;overflow:hidden;box-shadow:0 24px 48px -24px rgba(8,20,18,.18);font-family:Inter,sans-serif;color:#081412">'
          + '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;background:#fff;border-bottom:1px solid #DCE2DF"><span style="display:flex;align-items:center;gap:10px;min-width:0">' + (logo ? '<img src="' + esc(logo) + '" alt="" style="height:14px;width:auto;display:block;flex:none"><span style="flex:none;width:1px;height:14px;background:#DCE2DF"></span>' : '') + '<span style="font-size:13px;' + OF_T2 + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + svT('Émission obligataire · Élan Finance 2025-A') + '</span></span><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.08em;color:#6B6B4F;white-space:nowrap">RMO</span></div>'
          + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid #DCE2DF;background:#fff">' + [['ENCOURS', enCours() ? '€12.0M' : '12,0 M€'], ['PORTEURS', '412'], ['ÉCHÉANCE', '2029']].map(function (k) { return '<div style="padding:' + (m ? '12px' : '16px 20px') + ';display:flex;flex-direction:column;gap:4px;border-right:1px solid #DCE2DF;min-width:0"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.08em;' + OF_T3 + '">' + svT(k[0]) + '</span><span style="' + OF_DISP + 'font-size:' + (m ? 17 : 22) + 'px;letter-spacing:-.01em;white-space:nowrap">' + k[1] + '</span></div>'; }).join('') + '</div>'
          + '<div style="padding:20px;display:flex;flex-direction:column;gap:12px"><span data-rm-head style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3 + '"></span><div style="display:flex;flex-direction:column;gap:6px"><div data-rm-rows style="display:flex;flex-direction:column;gap:6px"></div>'
          + '</div></div></div>';
        lignes = $('[data-rm-rows]', box);
      }
      function rendu() {
        tabs.forEach(function (t, i) {
          var on = i === cur, f = $('.cv-sv-tab-fill', t);
          t.classList.toggle('cv-sv-tab-on', on); t.setAttribute('aria-expanded', on ? 'true' : 'false');
          var x = $('.cv-sv-tab-x', t); if (x) { x.setAttribute('aria-hidden', 'true'); txt(x, on ? '×' : '+'); }
          if (f) { f.style.transition = 'height ' + (p === 0 ? '0ms' : '120ms linear'); f.style.height = on ? (hold ? 100 : Math.min(100, p * 100)) + '%' : '0%'; }
        });
        if (!box) return;
        var m = MOBILE(); if (m !== mob) construire(m);
        if (vu === cur) return; vu = cur;
        var R = SV_RMO[cur % SV_RMO.length];
        txt($('[data-rm-head]', box), svT(R.head));
        lignes.innerHTML = R.rows.map(function (r, i) {
          return '<div style="' + ROW + (REDUCE ? '' : 'animation:lsIn 380ms both;animation-delay:' + i * 60 + 'ms') + '"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span style="font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(svT(r[0])) + '</span><span style="font-size:12px;' + OF_T3 + '">' + esc(svT(r[1])) + '</span></span>'
            + '<span style="' + OF_MONO + 'font-size:13px;' + OF_T2 + '">' + svT(r[2]) + '</span><span style="display:inline-flex;align-items:center;gap:6px;' + OF_MONO + 'font-size:10px;letter-spacing:.06em;color:' + r[4] + '"><span style="width:6px;height:6px;border-radius:50%;background:' + r[4] + '"></span>' + svT(r[3]) + '</span></div>';
        }).join('');
      }
      tabs.forEach(function (t, i) {
        t.setAttribute('role', 'button');
        t.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); cur = i; hold = true; p = 0; rendu(); });
      });
      addEventListener('resize', rendu);
      rendu();
      if (!REDUCE) setInterval(function () {
        if (hold || document.hidden) return;
        var r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
        p += 120 / 7000; if (p >= 1) { p = 0; cur = (cur + 1) % n; }
        rendu();
      }, 120);
    });
  }
  function svGex() {
    $$('[data-cv-sv-gex]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      svCss();
      var st = $$('[data-cv-sv-gs]', root), vf = $('[data-cv-sv-gvf]', root), n = st.length;
      if (!n) return;
      st.forEach(function (s) {
        ['.cv-sv-gs-n', '.cv-sv-gs-t'].forEach(function (q) { var e = $(q, s); if (e) e.style.transition = 'color 300ms'; });
        var b = $('.cv-sv-gs-b', s), d = $('.cv-sv-gs-dot', s), f = $('.cv-sv-gs-fill', s);
        if (b) b.style.transition = 'opacity 300ms'; if (d) d.style.transition = 'background-color 300ms,border-color 300ms'; if (f) f.style.transition = 'width 120ms linear';
        s.style.transition = 'opacity 500ms';
      });
      if (vf) vf.style.transition = 'height 150ms linear';
      function maj() {
        var vh = innerHeight, r = root.getBoundingClientRect(), m = MOBILE();
        var p = REDUCE ? 1 : m ? clamp((vh * 0.7 - r.top) / Math.max(1, r.height)) : clamp((vh * 0.85 - r.top) / (vh * 0.55));
        if (vf) vf.style.height = (p * 100).toFixed(1) + '%';
        st.forEach(function (s, i) {
          var t = p * n - i, f = clamp(t), on = t > 0, vOn = p >= i / n + 0.02;
          var nu = $('.cv-sv-gs-n', s), ti = $('.cv-sv-gs-t', s), b = $('.cv-sv-gs-b', s), d = $('.cv-sv-gs-dot', s), fl = $('.cv-sv-gs-fill', s);
          if (fl) fl.style.width = (f * 100).toFixed(1) + '%';
          if (m) {
            s.style.opacity = vOn ? '1' : '.35';
            if (nu) nu.style.color = '#6B6B4F'; if (ti) ti.style.color = '#081412'; if (b) b.style.opacity = '1';
            if (d) css(d, { backgroundColor: vOn ? '#6B6B4F' : '#fff', borderColor: '#F5F7F5', boxShadow: '0 0 0 1px ' + (vOn ? '#6B6B4F' : '#DCE2DF') });
          } else {
            s.style.opacity = '1';
            if (nu) nu.style.color = on ? '#6B6B4F' : 'rgba(8,20,18,.4)'; if (ti) ti.style.color = on ? '#081412' : 'rgba(8,20,18,.4)'; if (b) b.style.opacity = on ? '1' : '.4';
            if (d) css(d, { backgroundColor: f >= 1 ? '#6B6B4F' : '#fff', borderColor: on ? '#6B6B4F' : '#B8C2BD', boxShadow: 'none' });
          }
        });
      }
      addEventListener('scroll', maj, { passive: true }); addEventListener('resize', maj); maj();
    });
  }
  function svPortal() {
    $$('[data-cv-illu="portal"]').forEach(function (box) {
      if (box.hasAttribute('data-cv-pret')) return; box.setAttribute('data-cv-pret', '');
      svCss();
      var en = enCours(), SK = 'display:block;border-radius:2px;background:#DCE2DF;', G = 'display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) auto;gap:12px;align-items:center;border-top:1px solid #DCE2DF;';
      function eur(s) { return en ? '€' + s.replace(' €', '').replace(' ', ',') : s; }
      box.style.minHeight = '0';
      box.innerHTML = '<div style="background:#fff;border:1px solid #DCE2DF;border-radius:4px;overflow:hidden;box-shadow:0 24px 48px -24px rgba(8,20,18,.18);font-family:Inter,sans-serif;color:#081412">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-bottom:1px solid #DCE2DF"><span style="font-size:13px;' + OF_T2 + '">' + svT('Espace investisseur') + '</span><span style="font-size:13px;font-weight:500">Claire M.</span></div>'
        + '<div style="padding:24px 20px 20px;display:flex;flex-direction:column;gap:20px"><div style="display:flex;flex-direction:column;gap:6px"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3 + '">' + svT('CAPITAL REMBOURSÉ') + '</span>'
        + '<span style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px"><span style="' + OF_DISP + 'font-size:34px;letter-spacing:-.02em">' + eur('18 420 €') + '</span><span style="font-size:13px;' + OF_T3 + '">' + (en ? 'of €24,000 invested' : 'sur 24 000 € investis') + '</span></span>'
        + '<span style="display:block;height:4px;background:#DCE2DF;border-radius:2px;overflow:hidden;margin-top:6px"><span style="display:block;width:77%;height:100%;background:#24826B"></span></span></div>'
        + '<div style="display:flex;flex-direction:column">' + SV_PORTAL.map(function (r) {
          return '<div style="' + G + 'padding:12px 0"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span style="font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(r[0]) + '</span><span style="font-size:12px;' + OF_T3 + '">' + esc(svT(r[1])) + '</span></span>'
            + '<span style="' + OF_MONO + 'font-size:13px;' + OF_T2 + '">' + eur(r[2]) + '</span><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.06em;padding:4px 8px;border-radius:2px;color:' + r[4] + ';background:' + r[5] + '">' + svT(r[3]) + '</span></div>';
        }).join('')
        + '<div class="cv-sv-sk" aria-hidden="true" style="' + G + 'padding:14px 0;opacity:.7"><span style="display:flex;flex-direction:column;gap:6px"><span style="' + SK + 'width:65%;height:10px"></span><span style="' + SK + 'width:40%;height:8px"></span></span><span style="' + SK + 'width:48px;height:8px"></span><span style="' + SK + 'width:64px;height:16px"></span></div>'
        + '</div></div></div>';
    });
  }

  /* ---------- Loan Servicing : questionnaire de devis ----------
     [data-cv-sv-devis] (section #devis) : questionnaire en étapes rendu ici, le même dans le popup ouvert par tous les liens #devis.
     data-cv-form = identifiant (formGuid) du formulaire HubSpot ; envoi par l'API Forms (hutk, page, consentement RGPD).
     Les réponses partent avec les noms et valeurs internes des propriétés HubSpot (typologie_ia sur l'entreprise, les autres sur le contact).
     Étape « contentieux » seulement si la gestion extinctive est cochée. Champ caché anti-robots. Après l'envoi :
     confirmation puis calendrier HubSpot (data-cv-cal) avec les coordonnées pré-remplies. Les valeurs envoyées restent en français. */
  var SV_Q = [
    { id: 'acteur', prop: 'typologie_ia', obj: '0-2', vals: ['Plateforme d’investissement', 'Fonds de dette', 'Groupe bancaire', 'Family Office', ''], title: 'Vous êtes', hint: 'Une seule réponse', opts: ['Plateforme de financement participatif', 'Fonds de dette', 'Banque ou établissement de crédit', 'Family office', 'Autre'] },
    { id: 'besoin', prop: 'dernier_devis_loan_servicing_demande', vals: ['rmo', 'gex', 'creation_administration_spv'], title: 'Quel est votre besoin ?', hint: 'Plusieurs réponses possibles', multi: true, opts: ['Représentation de la masse (RMO)', 'Gestion extinctive (GEX)', 'Création et administration de SPV'] },
    { id: 'ops', prop: 'nombre_operations_concernees_devis_loan_servicing', vals: ['1_5', '6_20', '21_50', 'Plus_50'], title: 'Combien d’opérations sont concernées ?', hint: 'Estimation suffisante', opts: ['1 à 5', '6 à 20', '21 à 50', 'Plus de 50'] },
    { id: 'montant', prop: 'encours_creances_dernier_devis_loan_servicing', vals: ['Moins_5M€', '5_20M€', '20_100M€', 'Plus_100M€'], title: 'Quel est le montant total des créances ?', hint: 'Encours restant dû, toutes opérations confondues', opts: ['Moins de 5 M€', '5 à 20 M€', '20 à 100 M€', 'Plus de 100 M€'] },
    { id: 'contentieux', prop: 'part_du_portefeuille_en_contentieux_dernier_devis_loan_servicing', vals: ['aucune', 'moins_10%', '10_30%', 'plus_30%'], title: 'Quelle part du portefeuille est en contentieux ?', hint: 'Pour la gestion extinctive', opts: ['Aucune', 'Moins de 10 %', '10 à 30 %', 'Plus de 30 %'], gex: true },
    { id: 'contact', title: 'Vos coordonnées', hint: 'Pour recevoir votre proposition', contact: true }
  ];
  var SV_CHAMPS = [['firstname', 'Prénom', 'Prénom', 'given-name', 'text'], ['lastname', 'Nom', 'Nom', 'family-name', 'text'], ['company', 'Société', 'Nom de la société', 'organization', 'text'], ['email', 'E-mail professionnel', 'nom@societe.fr', 'email', 'email']];
  var SV_CONSENT = 'J’accepte que Covalt utilise ces informations pour traiter ma demande de devis et me recontacter.';
  function svEvt(nom, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', nom, params || {});
      else { window.dataLayer = window.dataLayer || []; var d = { event: nom }; for (var k in (params || {})) d[k] = params[k]; window.dataLayer.push(d); }
    } catch (e) {}
  }
  function svQuestionnaire(host, guid, cal, lieu) {
    var step = 0, ans = {}, etat = 'form', vu = false, envoiEnCours = false, erreurEnvoi = false, montrer = false;
    var M = lieu === 'popup' && MOBILE();
    function flow() { return SV_Q.filter(function (q) { return !q.gex || (ans.besoin || []).indexOf('Gestion extinctive (GEX)') >= 0; }); }
    function mail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v || ''); }
    function manque(q) {
      if (!q.contact) return q.multi ? !(ans[q.id] || []).length : !ans[q.id];
      return !(ans.firstname || '').trim() || !(ans.lastname || '').trim() || !(ans.company || '').trim() || !mail((ans.email || '').trim()) || !ans.consent;
    }
    function ouvert() { if (vu) return; vu = true; svEvt('servicing_devis_ouverture', { emplacement: lieu }); }
    function rendu(focus) {
      var f = flow(); if (step > f.length - 1) step = f.length - 1;
      var q = f[step], pad = MOBILE() ? '20px 20px 24px' : '24px 24px 28px', h = '';
      h += '<div style="display:flex;gap:4px;padding:' + (MOBILE() ? '16px 20px 0' : '20px 24px 0') + '">' + f.map(function (_, i) { return '<span style="flex:1;height:2px;background:' + (etat === 'ok' || i <= step ? '#24826B' : '#DCE2DF') + ';transition:background 300ms"></span>'; }).join('') + '</div>';
      if (etat === 'ok') {
        h += '<div style="display:flex;flex-direction:column;gap:12px;padding:' + (MOBILE() ? '24px 20px 28px' : '32px 24px 36px') + ';animation:lsIn 450ms both">'
          + '<span style="' + OF_MONO + 'font-size:11px;letter-spacing:.1em;color:#24826B">' + esc(svT('DEMANDE ENVOYÉE')) + '</span>'
          + '<span data-dv-titre tabindex="-1" style="' + OF_DISP + 'font-size:26px;line-height:1.2;color:#081412;outline:0">' + esc(svT('Merci, notre équipe revient vers vous sous 48 heures.')) + '</span>'
          + '<span style="font-size:14px;line-height:1.55;' + OF_T2 + '">' + esc(svT('Un expert Covalt étudie votre portefeuille et vous contacte pour affiner la proposition.')) + '</span>'
          + (cal ? '<span style="margin-top:12px;padding-top:20px;border-top:1px solid #DCE2DF;font-size:14px;font-weight:500;color:#081412">' + esc(svT('Vous pouvez aussi réserver un échange dès maintenant :')) + '</span><div data-dv-cal style="margin:0 -8px"></div>' : '')
          + '<button type="button" data-dv-reset style="align-self:flex-start;background:none;border:0;padding:0;margin-top:8px;font:inherit;font-size:14px;font-weight:500;color:#18594A;text-decoration:underline;text-underline-offset:3px;cursor:pointer">' + esc(svT('Nouvelle demande')) + '</button></div>';
        host.innerHTML = h;
        var z = $('[data-dv-cal]', host);
        if (z) {
          var fr = document.createElement('iframe'), u = suivi(cal);
          u += (u.indexOf('?') < 0 ? '?' : '&') + 'email=' + encodeURIComponent(ans.email.trim()) + '&firstname=' + encodeURIComponent(ans.firstname.trim()) + '&lastname=' + encodeURIComponent(ans.lastname.trim()) + '&company=' + encodeURIComponent(ans.company.trim());
          fr.title = svT('Choisir un créneau avec un expert Covalt'); css(fr, { width: '100%', height: '680px', border: '0', display: 'block' }); fr.src = u; z.appendChild(fr); hauteur(fr);
        }
        var t = $('[data-dv-titre]', host); if (t && focus) t.focus();
        return;
      }
      var ok = !manque(q), dernier = step >= f.length - 1;
      h += '<form novalidate data-dv-form style="display:flex;flex-direction:column;gap:20px;padding:' + pad + ';margin:0">'
        + '<div style="display:flex;flex-direction:column;gap:6px"><span style="' + OF_MONO + 'font-size:11px;letter-spacing:.08em;' + OF_T3 + '">' + esc(svT('ÉTAPE')) + ' ' + (step + 1) + ' / ' + f.length + '</span>'
        + '<span data-dv-titre tabindex="-1" role="heading" aria-level="3" style="' + OF_DISP + 'font-size:' + (MOBILE() ? '20px' : '24px') + ';line-height:1.2;letter-spacing:-.01em;color:#081412;text-wrap:balance;outline:0">' + esc(svT(q.title)) + '</span>'
        + '<span style="font-size:13px;' + OF_T2 + '">' + esc(svT(q.hint)) + '</span></div>';
      if (!q.contact) {
        h += '<div role="' + (q.multi ? 'group' : 'radiogroup') + '" aria-label="' + esc(svT(q.title)) + '" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px">' + q.opts.map(function (o, i) {
          var on = q.multi ? (ans[q.id] || []).indexOf(o) >= 0 : ans[q.id] === o;
          return '<button type="button" data-dv-opt="' + i + '" role="' + (q.multi ? 'checkbox' : 'radio') + '" aria-checked="' + on + '" style="display:flex;align-items:center;gap:10px;text-align:left;min-height:48px;padding:12px 14px;border-radius:4px;cursor:pointer;font:inherit;font-size:14px;line-height:1.35;background:' + (on ? '#E6F6EE' : '#fff') + ';border:1px solid ' + (on ? '#24826B' : '#DCE2DF') + ';color:#081412;transition:background 200ms,border-color 200ms">'
            + '<span style="flex:none;width:14px;height:14px;border-radius:' + (q.multi ? '3px' : '50%') + ';border:1.5px solid ' + (on ? '#24826B' : '#B8C2BD') + ';background:' + (on ? '#24826B' : 'transparent') + '"></span>' + esc(svT(o)) + '</button>';
        }).join('') + '</div>';
      } else {
        h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px">' + SV_CHAMPS.map(function (c) {
          var v = (ans[c[0]] || '').trim(), ko = montrer && (c[0] === 'email' ? !mail(v) : !v);
          return '<label style="display:flex;flex-direction:column;gap:6px;margin:0;font-weight:400;font-size:12px;' + OF_T2 + (c[0] === 'email' ? 'grid-column:1/-1' : '') + '">' + esc(svT(c[1]))
            + '<input name="' + c[0] + '" type="' + c[4] + '" autocomplete="' + c[3] + '" required aria-invalid="' + ko + '" placeholder="' + esc(svT(c[2])) + '" value="' + esc(ans[c[0]] || '') + '" style="height:44px;padding:0 12px;border:1px solid ' + (ko ? '#B3261E' : '#DCE2DF') + ';border-radius:4px;margin:0;font:inherit;font-weight:400;font-size:16px;color:#081412;background:#fff;width:100%;box-sizing:border-box">'
            + (ko ? '<span style="color:#B3261E">' + esc(svT(c[0] === 'email' ? 'Indiquez une adresse e-mail valide.' : 'Ce champ est requis.')) + '</span>' : '') + '</label>';
        }).join('')
          + '<label aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">Site web<input name="site_web" type="text" tabindex="-1" autocomplete="off" value=""></label>'
          + '<label style="grid-column:1/-1;display:flex;align-items:flex-start;gap:10px;margin:0;font-weight:400;font-size:13px;line-height:1.5;' + OF_T2 + ';cursor:pointer"><input name="consent" type="checkbox"' + (ans.consent ? ' checked' : '') + ' required style="flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:#24826B">'
          + '<span>' + esc(svT(SV_CONSENT)) + ' <a href="/legal-and-gdpr-information" target="_blank" rel="noopener" style="color:#18594A;text-decoration:underline;text-underline-offset:3px">' + esc(svT('Politique de confidentialité')) + '</a>'
          + (montrer && !ans.consent ? '<span style="display:block;color:#B3261E">' + esc(svT('Votre accord est nécessaire pour envoyer la demande.')) + '</span>' : '') + '</span></label></div>';
      }
      if (erreurEnvoi) h += '<p role="alert" style="margin:0;font-size:13px;line-height:1.5;color:#B3261E">' + esc(svT('L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez.')) + '</p>';
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:4px">'
        + '<button type="button" data-dv-retour style="background:none;border:0;padding:0;font:inherit;font-size:14px;' + OF_T2 + ';cursor:pointer;visibility:' + (step > 0 ? 'visible' : 'hidden') + '">' + esc(svT('← Retour')) + '</button>'
        + '<button type="submit" data-dv-suite aria-disabled="' + !ok + '"' + (envoiEnCours ? ' disabled aria-busy="true"' : '') + ' style="display:inline-flex;align-items:center;height:44px;padding:0 20px;border:0;border-radius:4px;font:inherit;font-size:14px;font-weight:500;cursor:pointer;background:' + (ok ? '#24826B' : '#A9B5B0') + ';color:#fff;transition:background 200ms">'
        + esc(svT(envoiEnCours ? 'Envoi en cours…' : erreurEnvoi ? 'Réessayer' : dernier ? 'Envoyer la demande' : 'Continuer')) + '</button></div></form>';
      host.innerHTML = h;
      if (focus) { var cible = focus === 'titre' ? $('[data-dv-titre]', host) : $(focus, host); if (cible) cible.focus({ preventScroll: lieu !== 'popup' && focus === 'titre' }); }
    }
    function majSuite() {
      var b = $('[data-dv-suite]', host), ok = !manque(flow()[step]);
      if (b) { b.style.background = ok ? '#24826B' : '#A9B5B0'; b.setAttribute('aria-disabled', String(!ok)); }
    }
    function envoyer() {
      var hp = $('input[name="site_web"]', host);
      if (hp && hp.value) { etat = 'ok'; rendu('titre'); return; }
      var champs = [];
      // Valeurs internes HubSpot (table de correspondance fournie par Covalt) ; une réponse sans correspondance (« Autre ») n'est pas envoyée.
      flow().forEach(function (q) {
        if (!q.prop) return;
        var v = (q.multi ? ans[q.id] || [] : [ans[q.id]]).map(function (o) { return q.vals[q.opts.indexOf(o)]; }).filter(Boolean).join(';');
        if (v) champs.push({ objectTypeId: q.obj || '0-1', name: q.prop, value: v });
      });
      SV_CHAMPS.forEach(function (c) { champs.push({ objectTypeId: '0-1', name: c[0], value: ans[c[0]].trim() }); });
      var ctx = { pageUri: location.href, pageName: document.title }, hutk = cookie('hubspotutk');
      if (hutk) ctx.hutk = hutk;
      envoiEnCours = true; erreurEnvoi = false; rendu();
      (guid ? fetch(HS_API + guid, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: champs, context: ctx, legalConsentOptions: { consent: { consentToProcess: true, text: SV_CONSENT } } }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); }) : Promise.reject(new Error('formGuid')))
        .then(function () { envoiEnCours = false; etat = 'ok'; svEvt('servicing_devis_envoi', { emplacement: lieu, besoin: (ans.besoin || []).join(' | ') }); rendu('titre'); })
        .catch(function () { envoiEnCours = false; erreurEnvoi = true; rendu('[data-dv-suite]'); });
    }
    host.addEventListener('click', function (e) {
      var o = e.target.closest('[data-dv-opt]'), q = flow()[step];
      if (o && q) {
        ouvert();
        var v = q.opts[+o.getAttribute('data-dv-opt')];
        if (q.multi) { var l = (ans[q.id] || []).slice(), k = l.indexOf(v); if (k >= 0) l.splice(k, 1); else l.push(v); ans[q.id] = l; } else ans[q.id] = v;
        rendu('[data-dv-opt="' + o.getAttribute('data-dv-opt') + '"]'); return;
      }
      if (e.target.closest('[data-dv-retour]')) { step = Math.max(0, step - 1); montrer = false; erreurEnvoi = false; rendu('titre'); return; }
      if (e.target.closest('[data-dv-reset]')) { step = 0; ans = {}; etat = 'form'; montrer = false; erreurEnvoi = false; rendu('titre'); }
    });
    host.addEventListener('input', function (e) {
      var i = e.target; if (!i.name || i.name === 'site_web') return;
      ouvert(); ans[i.name] = i.type === 'checkbox' ? i.checked : i.value; majSuite();
    });
    host.addEventListener('change', function (e) { if (e.target.name === 'consent') { ans.consent = e.target.checked; if (montrer) rendu('input[name="consent"]'); else majSuite(); } });
    host.addEventListener('submit', function (e) {
      e.preventDefault(); if (envoiEnCours) return;
      var f = flow(), q = f[step];
      if (manque(q)) { if (q.contact) { montrer = true; rendu('[aria-invalid="true"]'); if (!$('[aria-invalid="true"]', host)) { var c = $('input[name="consent"]', host); if (c) c.focus(); } } return; }
      if (step >= f.length - 1) { envoyer(); return; }
      svEvt('servicing_devis_etape', { emplacement: lieu, etape: q.id, numero: step + 1 });
      step++; montrer = false; rendu('titre');
    });
    rendu();
    return { ouvert: ouvert, focus: function () { var t = $('[data-dv-titre]', host); if (t) t.focus(); } };
  }
  function svDevis() {
    $$('[data-cv-sv-devis]').forEach(function (host) {
      if (host.hasAttribute('data-cv-pret')) return; host.setAttribute('data-cv-pret', '');
      svCss();
      var guid = (host.getAttribute('data-cv-form') || '').trim(), cal = host.getAttribute('data-cv-cal') || '';
      svQuestionnaire(host, guid, cal, 'section');
      // Popup : même questionnaire, ancré en bas de l'écran sur mobile.
      var pop = null, q = null, retour = null;
      function fermer() { if (!pop || pop.style.display === 'none') return; pop.style.display = 'none'; document.documentElement.classList.remove('cv-noscroll'); if (retour && retour.focus) retour.focus(); }
      function ouvrir(src) {
        retour = src || document.activeElement;
        if (!pop) {
          pop = document.createElement('div'); pop.className = 'cv-sv-dvp';
          pop.innerHTML = '<div role="dialog" aria-modal="true" aria-label="' + esc(svT('Demande de devis Loan Servicing')) + '" class="cv-sv-dvp-box">'
            + '<div style="flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 20px;border-bottom:1px solid #DCE2DF">'
            + '<span style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="' + OF_MONO + 'font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6B6B4F">' + esc(svT('Demande de devis')) + '</span><span style="' + OF_DISP + 'font-size:20px;line-height:1.15;letter-spacing:-.01em;color:#081412">' + esc(svT('Décrivez votre besoin en une minute.')) + '</span></span>'
            + '<button type="button" data-dv-x aria-label="' + esc(svT('Fermer')) + '" class="cv-sv-dvp-x"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div>'
            + '<div data-dv-corps style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;position:relative"></div></div>';
          document.body.appendChild(pop);
          q = svQuestionnaire($('[data-dv-corps]', pop), guid, cal, 'popup');
          pop.addEventListener('click', function (e) { if (e.target === pop || e.target.closest('[data-dv-x]')) fermer(); });
          // Le focus reste dans la fenêtre tant qu'elle est ouverte.
          pop.addEventListener('keydown', function (e) {
            if (e.key !== 'Tab') return;
            var fs = $$('button,input,a[href],iframe,[tabindex="0"]', pop).filter(function (x) { return x.offsetParent !== null && !x.disabled && x.tabIndex >= 0; });
            if (!fs.length) return;
            if (e.shiftKey && document.activeElement === fs[0]) { e.preventDefault(); fs[fs.length - 1].focus(); }
            else if (!e.shiftKey && document.activeElement === fs[fs.length - 1]) { e.preventDefault(); fs[0].focus(); }
          });
        }
        pop.style.display = 'grid'; document.documentElement.classList.add('cv-noscroll');
        var b = $('.cv-sv-dvp-box', pop); if (!REDUCE) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
        q.ouvert(); setTimeout(function () { var x = $('[data-dv-x]', pop); if (x) x.focus(); }, 30);
      }
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
      // Les liens #devis ouvrent le popup (cible neutre pour que le défilement d'ancre natif ne se déclenche pas).
      $$('a[href="#devis"],a[href$="#devis"]').forEach(function (a) {
        var h = a.getAttribute('href'); if (h !== '#devis' && a.pathname !== location.pathname) return;
        a.setAttribute('data-cv-devis', ''); a.setAttribute('href', '#demande-de-devis'); a.setAttribute('aria-haspopup', 'dialog');
      });
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[data-cv-devis]'); if (!a) return;
        e.preventDefault(); e.stopPropagation(); ouvrir(a);
      }, true);
    });
  }
  /* ---------- Page Loan Connect ----------
     [data-cv-illu="lc-deals"] : illustration du hero (critères du prêteur, dossiers qualifiés qui arrivent une fois, 3,2 s ;
     le premier dossier déplie son « Security Package proposé », chaque dossier se déplie au clic). */
  var CN_EN = {
    'Immobilier': 'Real estate', '24 – 48 mois': '24 – 48 months', 'In fine': 'Bullet', 'Promotion résidentielle · Lyon': 'Residential development · Lyon', 'Montant': 'Amount', 'Durée': 'Term', 'Remboursement': 'Repayment', 'Fiducie-sûreté': 'Security trust', '≈ 12 000 €/an': '≈ €12,000/yr', 'Hypothèque + Agency': 'Mortgage + Agency', '≈ 6 500 €/an': '≈ €6,500/yr', 'Réhabilitation de bureaux · Lille': 'Office refurbishment · Lille', '≈ 9 500 €/an': '≈ €9,500/yr', '≈ 5 000 €/an': '≈ €5,000/yr', 'VOS CRITÈRES': 'YOUR CRITERIA', 'Security Package proposé': 'Proposed Security Package', 'INDICATIF': 'INDICATIVE', 'nouveaux dossiers': 'new deals', 'nouveau dossier': 'new deal', 'Recherche en cours': 'Searching', 'Industrie': 'Industry', 'Santé': 'Healthcare', 'Distribution': 'Retail', 'Technologies': 'Technology', 'Union européenne': 'European Union', '1,8 M€ · 36 mois · Immobilier': '€1.8M · 36 months · Real estate', '650 k€ · 24 mois · Croissance': '€650k · 24 months · Growth', '3,2 M€ · 48 mois · Refinancement': '€3.2M · 48 months · Refinancing', 'Bilans financiers': 'Financial statements', 'Dossier de garanties': 'Guarantee file', 'Vous': 'You', 'Équipe Loan Connect': 'Loan Connect team', 'Emprunteur': 'Borrower', 'Votre interlocuteur Loan Connect revient vers vous pour organiser l’échange.': 'Your Loan Connect contact gets back to you to arrange the call.', 'Votre profil investisseur': 'Your investor profile', 'ÉTAPE 1/3': 'STEP 1/3', 'TICKET CIBLE': 'TARGET TICKET', 'SECTEURS': 'SECTORS', 'ZONE GÉOGRAPHIQUE': 'REGION', 'Dossiers pour votre profil': 'Deals for your profile', 'Mémorandum · Prévisionnel · Juridique': 'Memorandum · Forecasts · Legal', 'Dossier vérifié': 'Verified deal', 'ACCÈS AU DOSSIER COMPLET': 'FULL DEAL ACCESS', 'MISE EN RELATION': 'INTRODUCTION', 'Garanties recommandées': 'Recommended guarantees', '✓ Profil actif': '✓ Profile active', 'Enregistrer mon profil': 'Save my profile', '✓ Intérêt signalé': '✓ Interest sent', 'Signaler mon intérêt': 'Express my interest', 'Immeuble': 'Building', 'Parts de société': 'Company shares', 'Nantissement + Agency': 'Pledge + Agency', 'EXEMPLE': 'EXAMPLE', 'Actif': 'Asset', 'Coût annuel estimé HT': 'Estimated annual cost excl. VAT', '€/an': '€/yr', 'sur': 'over', 'nouveaux': 'new', 'nouveau': 'new', '1 – 5 M€': '€1M – €5M', '3 M€': '€3M', '1,8 M€': '€1.8M', '36 mois': '36 months', '24 mois': '24 months', '18 mois': '18 months', '2,4 M€': '€2.4M', '850 k€': '€850k'
  };
  function cnT(s) { return enCours() && CN_EN[s] ? CN_EN[s] : s; }
  var cnStyle = false;
  function cnCss() {
    if (cnStyle) return; cnStyle = true;
    ofCss();
    var s = document.createElement('style');
    s.textContent = '@keyframes cvLcLive{0%,100%{opacity:1}50%{opacity:.3}}@keyframes cvLcIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}'
      + '.cv-lc-sp-ul{list-style:none;padding-left:0}'
      + '.cv-lc-sp-li{background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2718%27 height=%2718%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%238FD0E8%27 stroke-width=%271.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M20 6 9 17l-5-5%27/%3E%3C/svg%3E") no-repeat 0 2px}'
      + '.cv-lc-sp-btn,.cv-lc-ct-btn{transition:background-color 200ms}.cv-lc-sp-btn:hover{background-color:#008FBF;color:#fff}.cv-lc-ct-btn:hover{background-color:#EEF6F9;color:#005A78}'
      + '.cv-lc-sp-lk{text-underline-offset:4px;text-decoration-color:rgba(255,255,255,.4);transition:text-decoration-color 200ms}.cv-lc-sp-lk:hover{color:#fff;text-decoration-color:#fff}.cv-lc-fq-l{text-underline-offset:3px}.cv-lc-fq-l:hover{color:#18594A}'
      + '.cv-lc-sp-sec a:focus-visible,.cv-lc-ct-sec a:focus-visible{outline:2px solid #fff;outline-offset:2px}'
      + '.cv-lc-fi{transition:background-color 200ms,border-color 200ms}.cv-lc-fi:hover{border-color:#B8D8E6;background-color:#EEF6F9}.cv-lc-fi-ch{margin-left:auto;display:none;color:#007AA3;transition:transform 300ms cubic-bezier(.2,0,0,1)}'
      + '@media (max-width:767px){.cv-lc-fi-ch{display:flex}.cv-lc-fi-b{padding-top:10px}}.cv-lc-sin a:focus-visible,.cv-lc-et a:focus-visible,.cv-lc-fi-hd:focus-visible{outline:2px solid #007AA3;outline-offset:2px}'
      + '.cv-lc-btn{transition:background-color 200ms}.cv-lc-btn:hover{background-color:#005A78;color:#fff}.cv-lc-btn2{transition:border-color 200ms}.cv-lc-btn2:hover{border-color:#081412;color:#081412}'
      + '.cv-lc-in a:focus-visible,.cv-lc-ill button:focus-visible{outline:2px solid #007AA3;outline-offset:2px}'
      + '@media (prefers-reduced-motion:reduce){.cv-lc-ill *,.cv-lc-et *,.cv-lc-fn *{animation:none!important;transition:none!important}}';
    document.head.appendChild(s);
  }
  var CN_CHIPS = ['Immobilier', '1 – 5 M€', '24 – 48 mois', 'In fine'];
  var CN_DEALS = [
    { name: 'Promotion résidentielle · Lyon', f: [['Montant', '3 M€'], ['Type', 'Immobilier'], ['Durée', '36 mois'], ['Remboursement', 'In fine']], g: [['Fiducie-sûreté', '≈ 12 000 €/an'], ['Hypothèque + Agency', '≈ 6 500 €/an']] },
    { name: 'Réhabilitation de bureaux · Lille', f: [['Montant', '1,8 M€'], ['Type', 'Immobilier'], ['Durée', '24 mois'], ['Remboursement', 'In fine']], g: [['Fiducie-sûreté', '≈ 9 500 €/an'], ['Hypothèque + Agency', '≈ 5 000 €/an']] }
  ];
  function cnHero() {
    $$('[data-cv-illu="lc-deals"]').forEach(function (box) {
      if (box.hasAttribute('data-cv-pret')) return; box.setAttribute('data-cv-pret', '');
      cnCss();
      var M = MOBILE(), FIN = 3200, ARR = [200, 550], SK = 900, OUV = 1500, t = REDUCE ? FIN : 0, force = {}, horloge = null;
      var deals = CN_DEALS.slice(0, M ? 1 : 2);
      var carte = 'background:#fff;border:1px solid #DCE2DF;border-radius:4px;box-shadow:0 1px 2px rgba(23,33,28,.06),0 10px 28px -6px rgba(23,33,28,.16);';
      var h = '<div style="position:absolute;inset:0;background:#007AA3"></div>'
        + (M ? '' : '<div style="position:absolute;top:22px;left:88px;right:16px;height:40px;background:rgba(255,255,255,.3)"></div>')
        + '<div style="position:relative;margin-right:' + (M ? '-8px' : '-24px') + ';display:flex;flex-direction:column;gap:14px;font-family:Inter,sans-serif;color:#081412">'
        + '<div style="' + carte + 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px 16px;padding:16px 20px">'
        + '<div style="display:flex;flex-direction:column;gap:10px;min-width:0"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3 + '">' + esc(cnT('VOS CRITÈRES')) + '</span>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px">' + CN_CHIPS.map(function (c) { return '<span style="padding:4px 9px;border-radius:4px;background:#EEF6F9;border:1px solid #B8D8E6;font-size:12px;line-height:1.3;color:#005A78">' + esc(cnT(c)) + '</span>'; }).join('') + '</div></div>'
        + '<span style="display:inline-flex;align-items:center;gap:7px;flex:none;font-size:12px;' + OF_T2 + '"><span style="width:6px;height:6px;border-radius:50%;background:#007AA3;animation:cvLcLive 1.6s infinite"></span><span data-n aria-live="polite"></span></span></div>';
      deals.forEach(function (d, i) {
        var champs = M ? d.f.slice(0, 3) : d.f;
        h += '<div data-d="' + i + '" style="' + carte + 'transition:opacity 400ms,transform 500ms cubic-bezier(.2,0,0,1)">'
          + '<div style="padding:14px 20px 12px;display:flex;flex-direction:column;gap:10px"><span style="font-size:14px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(cnT(d.name)) + '</span>'
          + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:8px 12px">' + champs.map(function (f) { return '<div style="display:flex;flex-direction:column;gap:3px;min-width:0"><span style="font-size:11px;' + OF_T3 + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cnT(f[0])) + '</span><span style="' + OF_DISP + 'font-size:16px;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cnT(f[1])) + '</span></div>'; }).join('') + '</div></div>'
          + '<div data-sp style="margin:0 20px 14px;border:1px solid #DCE2DF;background:#fff;border-radius:4px;transition:background 300ms,border-color 300ms">'
          + '<button type="button" data-tg="' + i + '" aria-expanded="false" style="all:unset;box-sizing:border-box;width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 12px;cursor:pointer">'
          + '<span style="display:flex;gap:8px;align-items:center;min-width:0"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#007AA3" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="flex:none" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg><span style="font-size:13px;font-weight:500;color:#005A78">' + esc(cnT('Security Package proposé')) + '</span></span>'
          + '<span style="display:flex;gap:10px;align-items:center;flex:none"><span style="' + OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3 + '">' + esc(cnT('INDICATIF')) + '</span><svg data-ch width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#005A78" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="transition:transform 300ms" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></span></button>'
          + '<div data-rw style="display:grid;grid-template-rows:0fr;transition:grid-template-rows 450ms cubic-bezier(.2,0,0,1)"><div style="overflow:hidden;min-height:0"><div style="padding:0 12px 6px;display:flex;flex-direction:column">'
          + d.g.map(function (g) { return '<div data-g style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-top:1px solid #B8D8E6;transition:opacity 300ms"><span style="font-size:13px">' + esc(cnT(g[0])) + '</span><span style="' + OF_MONO + 'font-size:12px;color:#005A78;white-space:nowrap">' + esc(cnT(g[1])) + '</span></div>'; }).join('')
          + '</div></div></div></div></div>';
      });
      if (!M) h += '<div data-sk style="background:#fff;border:1px solid #DCE2DF;border-radius:4px;box-shadow:0 1px 2px rgba(23,33,28,.05),0 6px 18px -6px rgba(23,33,28,.12);padding:16px 20px 18px;display:flex;flex-direction:column;gap:12px;transition:opacity 400ms,transform 500ms cubic-bezier(.2,0,0,1)" aria-hidden="true">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="display:block;width:46%;height:9px;background:#DCE2DF;border-radius:2px"></span><span style="display:block;width:64px;height:7px;background:#E6EAE8;border-radius:2px"></span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px">' + ['70%', '80%', '60%', '75%'].map(function (w) { return '<span style="display:block;height:7px;width:' + w + ';background:#E6EAE8;border-radius:2px"></span>'; }).join('') + '</div></div>';
      h += '</div>';
      box.innerHTML = h;
      var nEl = $('[data-n]', box), cartes = $$('[data-d]', box), sk = $('[data-sk]', box);
      function maj() {
        var n = ARR.filter(function (a, i) { return i < deals.length && t >= a; }).length + (sk && t >= SK ? 1 : 0);
        txt(nEl, n ? n + ' ' + cnT(n > 1 ? 'nouveaux dossiers' : 'nouveau dossier') : cnT('Recherche en cours'));
        cartes.forEach(function (c, i) {
          var on = t >= ARR[i], ouvert = force[i] !== undefined ? force[i] : (i === 0 && t >= OUV);
          css(c, { opacity: on ? '1' : '0', transform: on ? 'none' : 'translateY(10px)' });
          css($('[data-sp]', c), { background: ouvert ? '#EEF6F9' : '#fff', borderColor: ouvert ? '#B8D8E6' : '#DCE2DF' });
          $('[data-rw]', c).style.gridTemplateRows = ouvert ? '1fr' : '0fr';
          $('[data-ch]', c).style.transform = 'rotate(' + (ouvert ? 180 : 0) + 'deg)';
          $('[data-tg]', c).setAttribute('aria-expanded', String(ouvert));
          $$('[data-g]', c).forEach(function (g, k) { css(g, { opacity: ouvert ? '1' : '0', transitionDelay: ouvert ? (150 + k * 120) + 'ms' : '0ms' }); });
        });
        if (sk) css(sk, { opacity: t >= SK ? '1' : '0', transform: t >= SK ? 'none' : 'translateY(10px)' });
      }
      box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tg]'); if (!b) return;
        var i = +b.getAttribute('data-tg'), cur = force[i] !== undefined ? force[i] : (i === 0 && t >= OUV);
        force[i] = !cur; maj();
      });
      maj();
      if (!REDUCE) watch(box, 0.3, function (v) {
        if (!v || horloge || t >= FIN) return;
        horloge = setInterval(function () { t += 50; maj(); if (t >= FIN) clearInterval(horloge); }, 50);
      });
    });
  }
  /* [data-cv-lc-funnel] : entonnoir du constat (4 lignes, 20 carrés ; les étapes s'allument toutes les 420 ms une fois à l'écran, clic = revenir à une étape). */
  var CN_LEG = [[20, '#C9D3CF'], [13, '#A9C4CE'], [7, '#5FA3BD'], [3, '#007AA3']];
  function cnFunnel() {
    $$('[data-cv-lc-funnel]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      cnCss();
      var rows = $$('[data-fn]', root), cs = REDUCE ? 3 : 0, vu = false, end = $('[data-end]', root);
      rows.forEach(function (r, i) {
        var sq = $('[data-sq]', r), h = '';
        for (var k = 0; k < 20; k++) h += '<span style="aspect-ratio:1;border-radius:2px;transition:background 350ms,opacity 300ms,transform 350ms cubic-bezier(.2,0,0,1)"></span>';
        if (sq) { sq.innerHTML = h; sq.setAttribute('aria-hidden', 'true'); }
        css(r, { cursor: 'pointer', transition: 'background 500ms,box-shadow 500ms,padding 500ms,margin 500ms' });
        var tx = $('[data-tx]', r); if (tx) tx.style.transition = 'opacity 400ms';
        r.addEventListener('click', function () { cs = i; maj(); });
      });
      if (end) end.style.transition = 'opacity 500ms 200ms,transform 600ms 200ms cubic-bezier(.2,0,0,1)';
      function maj() {
        rows.forEach(function (r, i) {
          var on = i <= cs, last = i === rows.length - 1, foc = last && on, n = CN_LEG[on ? i : Math.max(0, i - 1)][0];
          var mg = MOBILE() ? 12 : 20; css(r, { padding: foc ? mg + 'px' : '16px 0', margin: foc ? '8px -' + mg + 'px 0' : '0', background: foc ? '#F4F9FB' : 'transparent', boxShadow: foc ? 'inset 0 0 0 1px #B8D8E6' : 'none', borderRadius: foc ? '4px' : '0' });
          var tx = $('[data-tx]', r), t = $('.cv-lc-fn-t', r), nu = $('.cv-lc-fn-n', r);
          if (tx) tx.style.opacity = on ? '1' : '.4';
          if (t) t.style.color = foc ? '#005A78' : ''; if (nu) nu.style.color = foc ? '#007AA3' : '';
          $$('[data-sq] span', r).forEach(function (q, k) { var vis = k < n; css(q, { background: on ? CN_LEG[i][1] : '#E6EAE8', opacity: vis ? '1' : '0', transform: 'scale(' + (vis ? 1 : .6) + ')', transitionDelay: (on ? k * 10 : 0) + 'ms' }); });
        });
        if (end) css(end, { opacity: cs >= 3 ? '1' : '0', transform: cs >= 3 ? 'none' : 'translateY(10px)' });
      }
      maj(); watch(root, 0.25, function (v) { vu = v; });
      if (!REDUCE) setInterval(function () { if (vu && cs < 3) { cs++; maj(); } }, 420);
    });
  }
  /* [data-cv-lc-fin] : cartes des types de financement, toutes ouvertes sur ordinateur, en accordéon sur mobile (la première ouverte). */
  function cnFin() {
    $$('[data-cv-lc-fin]').forEach(function (root) {
      if (root.hasAttribute('data-cv-pret')) return; root.setAttribute('data-cv-pret', '');
      cnCss();
      var its = $$('[data-fi]', root), open = 0;
      its.forEach(function (it, i) {
        var hd = it.firstElementChild, bw = $('[data-bw]', it), ch = document.createElement('span');
        ch.className = 'cv-lc-fi-ch'; ch.setAttribute('aria-hidden', 'true');
        ch.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"></path></svg>';
        hd.appendChild(ch); if (bw) bw.style.transition = 'grid-template-rows 300ms cubic-bezier(.2,0,0,1)';
        function bascule() { if (!MOBILE()) return; open = open === i ? -1 : i; maj(); }
        hd.addEventListener('click', bascule);
        hd.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bascule(); } });
      });
      function maj() {
        var m = MOBILE();
        its.forEach(function (it, i) {
          var o = !m || open === i, hd = it.firstElementChild, bw = $('[data-bw]', it), ch = $('.cv-lc-fi-ch', it);
          if (bw) bw.style.gridTemplateRows = o ? '1fr' : '0fr';
          if (ch) ch.style.transform = 'rotate(' + (o ? 180 : 0) + 'deg)';
          hd.style.cursor = m ? 'pointer' : '';
          if (m) { hd.setAttribute('role', 'button'); hd.setAttribute('tabindex', '0'); hd.setAttribute('aria-expanded', String(o)); }
          else { hd.removeAttribute('role'); hd.removeAttribute('tabindex'); hd.removeAttribute('aria-expanded'); }
        });
      }
      maj(); addEventListener('resize', maj);
    });
  }
  /* [data-cv-lc-steps] : les 3 étapes du process. Sur ordinateur (fenêtre ≥ 900 × 640), la section est épinglée et l'étape suit le défilement ;
     sinon les étapes défilent seules (6,5 s) et se choisissent au clic. À droite, l'écran animé de l'étape ; sur mobile, une version réduite sous le texte. */
  var CN_SECT = ['Immobilier', 'Industrie', 'Services', 'Santé', 'Distribution', 'Technologies'], CN_SECT_ON = { 0: 1400, 2: 1800, 3: 2200 };
  var CN_ZONES = [['France', 2700], ['Union européenne', 3100]];
  var CN_SDEALS = [[300, '64%', '1,8 M€ · 36 mois · Immobilier'], [1500, '48%', '650 k€ · 24 mois · Croissance'], [2700, '56%', '3,2 M€ · 48 mois · Refinancement']];
  var CN_DOCS = ['Business plan', 'Bilans financiers', 'Dossier de garanties', 'Security Package'];
  function cnSteps() {
    $$('[data-cv-lc-steps]').forEach(function (sec) {
      if (sec.hasAttribute('data-cv-pret')) return; sec.setAttribute('data-cv-pret', '');
      cnCss();
      var pinEl = $('[data-pin]', sec), inEl = $('[data-in]', sec), list = $('[data-list]', sec), ill = $('[data-ill]', sec), cta = $('[data-cta]', sec), its = $$('[data-step]', sec);
      if (!pinEl || !list || !ill || its.length < 3) return;
      var st = REDUCE ? 5000 : 0, auto = 0, P = 0, vu = false, actif = -1, epingle = false, M = MOBILE(), dernier = -1;
      var mono = OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3, CHK = '<path d="M20 6 9 17l-5-5"></path>';
      function ic(d, s, w) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.5) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
      function puce(n, l, h, f) { return '<span data-' + n + ' style="display:inline-flex;align-items:center;height:' + h + 'px;padding:0 ' + (h > 28 ? 11 : 9) + 'px;border-radius:4px;font-size:' + f + 'px;border:1px solid #DCE2DF;transition:background 300ms,border-color 300ms,color 300ms">' + esc(cnT(l)) + '</span>'; }
      function chip(el, on) { if (el) css(el, { background: on ? '#EEF6F9' : '#fff', borderColor: on ? '#B8D8E6' : '#DCE2DF', color: on ? '#005A78' : 'rgba(8,20,18,.62)' }); }
      function relais(f, g) { return '<div style="display:grid;grid-template-columns:auto minmax(10px,1fr) auto minmax(10px,1fr) auto;align-items:center;gap:' + g + 'px;font-size:' + f + 'px"><span style="font-weight:500">' + esc(cnT('Vous')) + '</span>'
        + '<span style="height:2px;background:#DCE2DF;position:relative;overflow:hidden"><span data-l1 style="position:absolute;inset:0;background:#007AA3;transform-origin:left;transform:scaleX(0);transition:transform 350ms"></span></span>'
        + '<span style="padding:3px 8px;border-radius:4px;background:#fff;border:1px solid #B8D8E6;color:#005A78;white-space:nowrap">' + esc(cnT('Équipe Loan Connect')) + '</span>'
        + '<span style="height:2px;background:#DCE2DF;position:relative;overflow:hidden"><span data-l2 style="position:absolute;inset:0;background:#007AA3;transform-origin:left;transform:scaleX(0);transition:transform 350ms"></span></span>'
        + '<span style="font-weight:500">' + esc(cnT('Emprunteur')) + '</span></div>'; }
      var REL = 'Votre interlocuteur Loan Connect revient vers vous pour organiser l’échange.';
      // Écrans de droite (ordinateur et tablette)
      function ecran(i) {
        var tete = 'display:flex;justify-content:space-between;align-items:center;padding:18px 20px;border-bottom:1px solid #DCE2DF';
        if (i === 0) return '<div style="' + tete + '"><span style="' + OF_DISP + 'font-size:18px">' + esc(cnT('Votre profil investisseur')) + '</span><span style="' + mono + '">' + esc(cnT('ÉTAPE 1/3')) + '</span></div>'
          + '<div style="display:flex;flex-direction:column;gap:22px;padding:22px 20px;flex:1">'
          + '<div style="display:flex;flex-direction:column;gap:12px"><span style="' + mono + '">' + esc(cnT('TICKET CIBLE')) + '</span><div style="position:relative;height:6px;background:#F5F7F5;margin:4px 7px"><div data-tkf style="position:absolute;top:0;bottom:0;left:12%;width:0;background:#007AA3"></div>'
          + '<span style="position:absolute;top:-5px;left:12%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#fff;border:2px solid #007AA3;box-sizing:border-box"></span><span data-tkr style="position:absolute;top:-5px;left:12%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#fff;border:2px solid #007AA3;box-sizing:border-box;box-shadow:0 2px 6px rgba(0,122,163,.35)"></span></div>'
          + '<div style="display:flex;justify-content:space-between;' + OF_MONO + 'font-size:12px;' + OF_T2 + '"><span>' + (enCours() ? '€500k' : '500 k€') + '</span><span data-tkm style="color:#005A78"></span></div></div>'
          + '<div style="display:flex;flex-direction:column;gap:12px"><span style="' + mono + '">' + esc(cnT('SECTEURS')) + '</span><div style="display:flex;flex-wrap:wrap;gap:8px">' + CN_SECT.map(function (l) { return puce('sc', l, 30, 12); }).join('') + '</div></div>'
          + '<div style="display:flex;flex-direction:column;gap:12px"><span style="' + mono + '">' + esc(cnT('ZONE GÉOGRAPHIQUE')) + '</span><div style="display:flex;flex-wrap:wrap;gap:8px">' + CN_ZONES.map(function (z) { return puce('zn', z[0], 30, 12); }).join('') + '</div></div>'
          + '<div data-b1 style="margin-top:auto;height:44px;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:500;border:1px solid #007AA3;transition:background 300ms,color 300ms"></div></div>';
        if (i === 1) return '<div style="' + tete + '"><span style="' + OF_DISP + 'font-size:18px">' + esc(cnT('Dossiers pour votre profil')) + '</span><span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:4px;background:#EEF6F9;border:1px solid #B8D8E6;font-size:11px;color:#005A78"><span style="width:6px;height:6px;border-radius:50%;background:#007AA3;animation:cvLcLive 1.6s infinite"></span><span data-ct></span></span></div>'
          + '<div data-dl style="display:flex;flex-direction:column;padding:6px 0"></div>'
          + '<div style="margin-top:auto;display:flex;gap:16px;padding:14px 20px;font-size:11px;' + OF_T3 + 'border-top:1px solid #DCE2DF"><span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:2px;background:#007AA3"></span>' + esc(cnT('Mémorandum · Prévisionnel · Juridique')) + '</span></div>';
        return '<div style="padding:16px 20px;display:flex;flex-direction:column;gap:12px;border-bottom:1px solid #DCE2DF"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="font-size:14px;font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(cnT('Promotion résidentielle · Lyon')) + '</span>'
          + '<span style="flex:none;font-size:11px;color:#005A78;display:inline-flex;align-items:center;gap:5px"><span style="display:flex;color:#007AA3">' + ic(CHK, 12) + '</span>' + esc(cnT('Dossier vérifié')) + '</span></div>'
          + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:8px 12px">' + CN_DEALS[0].f.map(function (f) { return '<div style="display:flex;flex-direction:column;gap:3px;min-width:0"><span style="font-size:11px;' + OF_T3 + '">' + esc(cnT(f[0])) + '</span><span style="' + OF_DISP + 'font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cnT(f[1])) + '</span></div>'; }).join('') + '</div>'
          + '<span data-b3 style="align-self:flex-start;display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:4px;font-size:13px;font-weight:500;border:1px solid #007AA3;transition:background 250ms,color 250ms,transform 150ms"></span></div>'
          + '<div style="padding:14px 20px;display:flex;flex-direction:column;border-bottom:1px solid #DCE2DF"><span style="' + mono + 'padding-bottom:6px">' + esc(cnT('ACCÈS AU DOSSIER COMPLET')) + '</span>'
          + CN_DOCS.map(function (n) { return '<div data-doc style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 0;border-top:1px solid #DCE2DF;transition:color 250ms"><span style="font-size:13px">' + esc(cnT(n)) + '</span><span data-di style="display:grid;place-items:center;width:20px;height:20px;transition:color 250ms"></span></div>'; }).join('') + '</div>'
          + '<div data-relbg style="padding:14px 20px 18px;display:flex;flex-direction:column;gap:12px;flex:1;transition:background 300ms"><span style="' + mono + '">' + esc(cnT('MISE EN RELATION')) + '</span>' + relais(12, 8)
          + '<div data-rel style="display:flex;align-items:center;gap:10px;transition:opacity 300ms,transform 350ms"><span style="width:28px;height:28px;flex:none;border-radius:50%;background:#EEF6F9;border:1px solid #B8D8E6;display:grid;place-items:center;color:#005A78">' + ic('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>', 15) + '</span><span style="font-size:12px;line-height:1.4;' + OF_T2 + '">' + esc(cnT(REL)) + '</span></div></div>';
      }
      // Version réduite sous le texte de l'étape (mobile)
      function mini(i) {
        var b = '<div style="margin:14px 0 2px;background:#F5F7F5;border:1px solid #DCE2DF;border-radius:4px;padding:12px 14px;display:flex;flex-direction:column;gap:10px">';
        if (i === 0) b += '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="' + mono + '">' + esc(cnT('TICKET CIBLE')) + '</span><span style="' + OF_MONO + 'font-size:12px;color:#005A78">' + (enCours() ? '€500k' : '500 k€') + ' – <span data-tkm></span></span></div>'
          + '<div style="position:relative;height:4px;background:#fff"><div data-tkf style="position:absolute;top:0;bottom:0;left:12%;width:0;background:#007AA3"></div></div>'
          + '<div style="display:flex;flex-wrap:wrap;gap:6px">' + CN_SECT.map(function (l) { return puce('sc', l, 26, 11); }).join('') + '</div>';
        else if (i === 1) b += '<div data-dl style="display:flex;flex-direction:column;gap:10px"></div>';
        else b += '<span data-b3 style="align-self:flex-start;display:inline-flex;align-items:center;height:32px;padding:0 12px;border-radius:4px;font-size:12px;font-weight:500;border:1px solid #007AA3;transition:background 250ms,color 250ms"></span>' + relais(11, 6)
          + '<span data-rel style="font-size:12px;line-height:1.4;' + OF_T2 + 'transition:opacity 300ms">' + esc(cnT(REL)) + '</span>';
        return b + '</div>';
      }
      function dossier(d, petit) {
        var e = document.createElement('div'), docs = [0, 1, 2].map(function () { return '<span data-dc style="width:' + (petit ? 14 : 18) + 'px;height:' + (petit ? 14 : 18) + 'px;border-radius:2px;display:grid;place-items:center;background:#DCE2DF;color:#fff;transition:background 300ms"><span style="display:flex;opacity:0;transition:opacity 300ms">' + ic(CHK, petit ? 9 : 10, 3) + '</span></span>'; }).join('');
        e.setAttribute('data-at', d[0]);
        if (petit) { e.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;background:#fff;border:1px solid #DCE2DF;border-radius:4px;animation:cvLcIn 500ms cubic-bezier(.2,0,0,1) both';
          e.innerHTML = '<span style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="' + OF_MONO + 'font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cnT(d[2])) + '</span><span data-sec style="font-size:11px;color:#005A78;opacity:0;transition:opacity 400ms">' + esc(cnT('Garanties recommandées')) + '</span></span><span style="display:flex;gap:3px;flex:none">' + docs + '</span>'; }
        else { e.style.cssText = 'display:grid;grid-template-columns:36px 1fr auto;gap:14px;align-items:center;padding:16px 20px;border-bottom:1px solid #DCE2DF;animation:cvLcIn 500ms cubic-bezier(.2,0,0,1) both';
          e.innerHTML = '<div style="width:36px;height:36px;background:#F5F7F5;border:1px solid #DCE2DF;display:grid;place-items:center;color:#007AA3">' + ic('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path>', 18) + '</div>'
            + '<div style="display:flex;flex-direction:column;gap:7px;min-width:0"><span style="display:block;width:' + d[1] + ';height:8px;background:#DCE2DF;border-radius:2px"></span><span style="' + OF_MONO + 'font-size:12px;' + OF_T2 + '">' + esc(cnT(d[2])) + '</span></div>'
            + '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px"><span style="display:flex;gap:4px">' + docs + '</span><span data-sec style="font-size:11px;color:#005A78;opacity:0;transition:opacity 400ms;white-space:nowrap">' + esc(cnT('Garanties recommandées')) + '</span></div>'; }
        return e;
      }
      // Mise à jour d'un écran (grand ou réduit) selon le temps écoulé dans l'étape
      function anim(root, i, petit) {
        if (!root) return;
        if (i === 0) {
          var p = 1 - Math.pow(1 - clamp((st - 300) / 1300, 0, 1), 3), f = $('[data-tkf]', root), r = $('[data-tkr]', root), m = $('[data-tkm]', root), b = $('[data-b1]', root), ok = st >= 3900;
          if (f) f.style.width = (p * 54).toFixed(1) + '%'; if (r) r.style.left = (12 + p * 54).toFixed(1) + '%';
          if (m) { var tk = (1 + p * 4).toLocaleString(enCours() ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 }); txt(m, enCours() ? '€' + tk + 'M' : tk + ' M€'); }
          $$('[data-sc]', root).forEach(function (c, k) { chip(c, CN_SECT_ON[k] !== undefined && st >= CN_SECT_ON[k]); });
          $$('[data-zn]', root).forEach(function (c, k) { chip(c, st >= CN_ZONES[k][1]); });
          if (b) { txt(b, cnT(ok ? '✓ Profil actif' : 'Enregistrer mon profil')); css(b, { background: ok ? '#EEF6F9' : '#007AA3', color: ok ? '#005A78' : '#fff', borderColor: ok ? '#B8D8E6' : '#007AA3' }); }
        } else if (i === 1) {
          var dl = $('[data-dl]', root), n = 0; if (!dl) return;
          CN_SDEALS.slice(0, petit ? 2 : 3).forEach(function (d) {
            if (st < d[0]) return; n++;
            var e = $('[data-at="' + d[0] + '"]', dl); if (!e) { e = dossier(d, petit); dl.appendChild(e); }
            $$('[data-dc]', e).forEach(function (c, k) { var on = st >= d[0] + 400 + k * 200; c.style.background = on ? '#007AA3' : '#DCE2DF'; c.firstElementChild.style.opacity = on ? '1' : '0'; });
            var s = $('[data-sec]', e); if (s) s.style.opacity = st >= d[0] + 1100 ? '1' : '0';
          });
          var ct = $('[data-ct]', root); if (ct) txt(ct, n + ' ' + cnT(n > 1 ? 'nouveaux' : 'nouveau'));
        } else {
          var b3 = $('[data-b3]', root), env = st >= 650, l1 = $('[data-l1]', root), l2 = $('[data-l2]', root), rel = $('[data-rel]', root), bg = $('[data-relbg]', root);
          if (b3) { txt(b3, cnT(env ? '✓ Intérêt signalé' : 'Signaler mon intérêt')); css(b3, { background: env ? '#EEF6F9' : '#007AA3', color: env ? '#005A78' : '#fff', borderColor: env ? '#B8D8E6' : '#007AA3', transform: st >= 500 && st < 650 ? 'scale(.94)' : 'none' }); }
          $$('[data-doc]', root).forEach(function (d, k) { var on = st >= 900 + k * 220, di = $('[data-di]', d); d.style.color = on ? '#081412' : 'rgba(8,20,18,.4)'; if (di && di.getAttribute('data-on') !== String(on)) { di.setAttribute('data-on', String(on)); di.style.color = on ? '#007AA3' : '#B5BDB8'; di.innerHTML = ic(on ? CHK : '<rect width="18" height="11" x="3" y="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>', 15); } });
          if (l1) l1.style.transform = 'scaleX(' + (st >= 1900 ? 1 : 0) + ')'; if (l2) l2.style.transform = 'scaleX(' + (st >= 2250 ? 1 : 0) + ')';
          if (rel) css(rel, { opacity: st >= 2600 ? '1' : '0', transform: st >= 2600 || petit ? 'none' : 'translateY(6px)' });
          if (bg) bg.style.background = st >= 1900 ? '#F4F9FB' : '#fff';
        }
      }
      // Mise en place
      var trk = document.createElement('div'); trk.style.cssText = 'position:absolute;left:6px;top:8px;bottom:8px;width:2px;background:#DCE2DF';
      trk.innerHTML = '<div style="width:100%;height:0;background:#007AA3;transition:height 150ms linear"></div>'; list.insertBefore(trk, list.firstChild);
      its.forEach(function (it, i) {
        var dot = document.createElement('span'); dot.setAttribute('data-dot', ''); dot.style.cssText = 'position:absolute;left:-28px;top:18px;width:14px;height:14px;border-radius:50%;box-sizing:border-box;border:2px solid #F5F7F5;transition:background 400ms';
        it.insertBefore(dot, it.firstChild); css(it, { cursor: 'pointer', transition: 'opacity 400ms' });
        var bw = $('[data-bw]', it); if (bw) bw.style.transition = 'grid-template-rows 450ms cubic-bezier(.2,0,0,1)';
        var bi = bw && bw.firstElementChild, mn = document.createElement('div'); mn.setAttribute('data-mini', ''); if (bi) bi.appendChild(mn);
        it.addEventListener('click', function () {
          if (!epingle) { auto = i; st = 0; rendu(); return; }
          var rr = sec.getBoundingClientRect(); scrollTo({ top: rr.top + scrollY - T + course(rr) * (i / 3 + 0.12), behavior: REDUCE ? 'auto' : 'smooth' });
        });
      });
      ill.innerHTML = '<div style="position:absolute;inset:0;background:#007AA3"></div><div data-pan style="position:relative;background:#fff;box-shadow:0 1px 2px rgba(23,33,28,.06),0 16px 40px -8px rgba(23,33,28,.2);margin-right:-24px;min-height:380px;display:flex;flex-direction:column;font-family:Inter,sans-serif;color:#081412"></div>';
      var pan = $('[data-pan]', ill);
      // Sur mobile aussi les étapes restent à l'écran pendant le défilement : le bloc garde sa hauteur naturelle et se cale sous l'en-tête
      // (ou par le bas s'il est plus haut que l'écran, pour que les étapes et le bouton restent visibles).
      var T = 72, largeur = -1;
      function haut() { var hd = $('.cv-hd'); return hd ? Math.round(hd.getBoundingClientRect().bottom) : 60; }
      function colle() {
        if (!epingle || !M) return;
        T = Math.min(haut(), innerHeight - pinEl.offsetHeight - 8); pinEl.style.top = T + 'px';
      }
      function mode() {
        var m = MOBILE();
        if (m && M && epingle && innerWidth === largeur) return; // barre d'adresse du téléphone qui se replie : on ne recalcule pas
        M = m; largeur = innerWidth;
        epingle = M ? !REDUCE && innerHeight >= 600 : !(innerWidth < 900 || innerHeight < 640);
        if (M && epingle) {
          css(pinEl, { position: 'sticky', top: haut() + 'px', height: '', minHeight: '' });
          if (inEl) inEl.style.padding = '28px 20px 24px';
          sec.style.height = '';
          css(ill, { display: 'none', padding: '' });
          actif = -1; P = 0; rendu();
          sec.style.height = Math.round(pinEl.offsetHeight + innerHeight * 1.5) + 'px';
          colle(); return;
        }
        T = 72;
        sec.style.height = epingle ? '300vh' : '';
        css(pinEl, { position: epingle ? 'sticky' : '', top: epingle ? '72px' : '', height: epingle ? 'calc(100vh - 72px)' : '', minHeight: epingle ? '600px' : '' });
        if (inEl) inEl.style.padding = epingle ? '40px 32px' : '';
        css(ill, { display: M ? 'none' : '', padding: M ? '' : '40px 0 40px 40px' });
        actif = -1; rendu();
      }
      function course(r) { return Math.max(1, r.height - (M ? pinEl.offsetHeight : innerHeight - 72)); }
      function defile() {
        if (!epingle) return;
        colle();
        var r = sec.getBoundingClientRect();
        P = clamp((T - r.top) / course(r), 0, 1); rendu();
      }
      function rendu() {
        var a = epingle ? (P < 0.34 ? 0 : P < 0.67 ? 1 : 2) : auto;
        if (a !== actif || st < dernier) {
          if (a !== actif && actif !== -1 && epingle) st = REDUCE ? 5000 : 0;
          actif = a;
          its.forEach(function (it, i) {
            var on = i === a, bw = $('[data-bw]', it), dot = $('[data-dot]', it), mn = $('[data-mini]', it);
            it.style.opacity = on ? '1' : '.45'; if (bw) bw.style.gridTemplateRows = on ? '1fr' : '0fr';
            if (dot) css(dot, { background: i <= a ? '#007AA3' : '#fff', boxShadow: '0 0 0 1px ' + (i <= a ? '#007AA3' : '#DCE2DF') });
            it.setAttribute('aria-current', on ? 'step' : 'false');
            if (mn) mn.innerHTML = M && on ? mini(i) : '';
          });
          pan.innerHTML = '<div style="display:flex;flex-direction:column;flex:1;animation:cvLcIn 500ms cubic-bezier(.2,0,0,1) both">' + ecran(a) + '</div>';
        }
        dernier = st;
        trk.firstChild.style.height = (epingle ? P * 100 : (auto + Math.min(st, 6500) / 6500) / 3 * 100).toFixed(1) + '%';
        if (!M) anim(pan, a, false); else anim($('[data-mini]', its[a]), a, true);
        colle();
      }
      mode(); defile();
      addEventListener('resize', function () { mode(); defile(); }); addEventListener('scroll', defile, { passive: true });
      watch(sec, 0.25, function (v) { vu = v; });
      if (!REDUCE) clock(function () { return vu && !document.hidden; }, function () {
        st += 100;
        if (st >= 6500) { st = 0; if (!epingle) auto = (auto + 1) % 3; }
        rendu();
      });
    });
  }
  /* [data-cv-illu="lc-secu"] : exemple de garanties recommandées du Security Package (2 exemples en alternance toutes les 3,6 s, fondu de 250 ms).
     Carte d'illustration seulement : aucun bouton pour tester, simuler ou comparer. */
  var CN_CMP = [
    { m: '2,4 M€', d: '24 mois', a: 'Immeuble', n: 24, f: 11000, g: 6000, gl: 'Hypothèque + Agency' },
    { m: '850 k€', d: '18 mois', a: 'Parts de société', n: 18, f: 9000, g: 4500, gl: 'Nantissement + Agency' }
  ];
  function cnSecu() {
    $$('[data-cv-illu="lc-secu"]').forEach(function (box) {
      if (box.hasAttribute('data-cv-pret')) return; box.setAttribute('data-cv-pret', '');
      cnCss();
      var i = 0, vu = false, mx = Math.max.apply(null, CN_CMP.map(function (x) { return x.f; })), mono = OF_MONO + 'font-size:10px;letter-spacing:.1em;' + OF_T3;
      function num(n) { return Math.round(n).toLocaleString(enCours() ? 'en-GB' : 'fr-FR').replace(/[  ]/g, ' '); }
      function ligne(k, n) { return '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px">'
        + '<span style="display:flex;flex-direction:column;gap:6px"><span data-f data-nom="' + k + '" style="font-size:14px;font-weight:500;transition:opacity 250ms"></span><span style="display:flex;align-items:center;gap:8px"><span style="display:flex;gap:3px">'
        + [0, 1, 2, 3, 4].map(function (q) { return '<span style="width:10px;height:10px;border-radius:2px;background:' + (q < n ? '#007AA3' : '#DCE2DF') + '"></span>'; }).join('') + '</span><span style="font-size:11px;' + OF_T3 + '">' + esc(cnT('Protection')) + '</span></span></span>'
        + '<span data-f style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;transition:opacity 250ms"><span data-cout="' + k + '" style="' + OF_MONO + 'font-size:13px"></span><span data-total="' + k + '" style="font-size:11px;' + OF_T3 + '"></span></span></div>'
        + '<div style="height:8px;background:#F5F7F5;border-radius:2px;overflow:hidden"><div data-bar="' + k + '" style="height:100%;width:0;background:' + (k ? '#007AA3' : 'rgba(0,122,163,.5)') + ';border-radius:2px;transition:width 700ms cubic-bezier(.2,.7,.2,1)"></div></div></div>'; }
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px;border-bottom:1px solid #DCE2DF;font-family:Inter,sans-serif"><span style="display:flex;align-items:center;gap:10px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#007AA3" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg><span style="font-size:14px;font-weight:500">' + esc(cnT('Garanties recommandées')) + '</span></span><span style="' + mono + '">' + esc(cnT('EXEMPLE')) + '</span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-bottom:1px solid #DCE2DF">' + ['Montant', 'Durée', 'Actif'].map(function (k, j) { return '<div style="display:flex;flex-direction:column;gap:4px;padding:12px 16px;' + (j ? 'border-left:1px solid #DCE2DF' : '') + '"><span style="' + mono + 'text-transform:uppercase">' + esc(cnT(k)) + '</span><span data-f data-champ="' + j + '" style="font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity 250ms"></span></div>'; }).join('') + '</div>'
        + '<div style="display:flex;flex-direction:column;gap:18px;padding:18px 16px">' + ligne(0, 4) + ligne(1, 5) + '</div>'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid #DCE2DF;font-size:12px;' + OF_T2 + '"><span>' + esc(cnT('Coût annuel estimé HT')) + '</span><span style="display:flex;gap:4px">' + CN_CMP.map(function () { return '<span data-pt style="width:6px;height:6px;border-radius:50%;transition:background 300ms"></span>'; }).join('') + '</span></div>';
      function rendu() {
        var c = CN_CMP[i], rows = [[c.gl, c.g], ['Fiducie-sûreté', c.f]];
        [c.m, c.d, c.a].forEach(function (v, j) { txt($('[data-champ="' + j + '"]', box), cnT(v)); });
        rows.forEach(function (r, k) {
          txt($('[data-nom="' + k + '"]', box), cnT(r[0])); txt($('[data-cout="' + k + '"]', box), enCours() ? '€' + num(r[1]) + '/yr' : num(r[1]) + ' €/an');
          txt($('[data-total="' + k + '"]', box), enCours() ? '€' + num(r[1] * c.n / 12) + ' over ' + cnT(c.d) : num(r[1] * c.n / 12) + ' € sur ' + c.d);
          $('[data-bar="' + k + '"]', box).style.width = (r[1] / mx * 100) + '%';
        });
        $$('[data-pt]', box).forEach(function (p, k) { p.style.background = k === i ? '#007AA3' : '#DCE2DF'; });
      }
      rendu(); watch(box, 0.2, function (v) { vu = v; });
      if (!REDUCE) setInterval(function () {
        if (!vu || document.hidden) return;
        $$('[data-f]', box).forEach(function (f) { f.style.opacity = '0'; });
        setTimeout(function () { i = (i + 1) % CN_CMP.length; rendu(); $$('[data-f]', box).forEach(function (f) { f.style.opacity = '1'; }); }, 250);
      }, 3600);
    });
  }
  /* Textes fixes que Webflow ne sait pas traduire (spans voisins d'une image ou d'un champ) : traduits ici sur les pages anglaises. */
  var FX_EN = {
    '01 — Sourcer': '01 — Source', '02 — Sécuriser': '02 — Secure', '03 — Administrer': '03 — Manage',
    'Sourcer': 'Source', 'Sécuriser': 'Secure', 'Administrer': 'Manage',
    'Origination de financements qualifiés': 'Origination of qualified loans', 'Sécurisation des financements': 'Loan security', 'Services tiers associés au financement': 'Third-party loan services',
    'MONTANT DE VOTRE FINANCEMENT': 'YOUR LOAN AMOUNT', 'Montant de votre financement': 'Your loan amount',
    '* Estimation brute indicative du tarif annuel le plus bas, hors frais de mise en place. Le tarif définitif dépend de l\'actif et de la structure de l\'opération.': '* Indicative gross estimate of the lowest annual fee, excluding set-up costs. The final fee depends on the asset and the structure of the deal.',
    'Coût comparé': 'Cost comparison', 'Fiducie-sûreté ou Agency : quelle protection pour votre opération ?': 'Security trust or Agency: which protection for your deal?'
  };
  function enFixe() {
    if (!enCours()) return;
    $$('.cv-of-tab-k,.cv-of-tab-cl,.cv-of-tab-s,.cv-px-lbl,.cv-px-note,.cv-comparateur .cv-hm-k,.cv-cmp-t').forEach(function (e) {
      if (e.children.length) return;
      var t = (e.textContent || '').replace(/’/g, '\'').replace(/\s+/g, ' ').trim();
      if (FX_EN[t]) e.textContent = FX_EN[t];
    });
    // Boutons des offres de la home : la version anglaise garde d'anciennes cibles que Webflow ne laisse pas corriger par l'API.
    var CIBLES = { '/loan-connect/preteur': '/loan-connect', '/covalt-rmo': '/loan-servicing' };
    $$('a.cv-of-cta[href^="/"]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (CIBLES[h] || !/^\/en(\/|$)/.test(h)) a.setAttribute('href', avecEn(CIBLES[h] || h));
    });
  }
  /* Page Loan Connect : les liens vers la plateforme s'ouvrent dans un nouvel onglet. */
  function cnLiens() {
    if (!$('.cv-lc-in')) return;
    $$('a[href*="connect.covalt.eu"]').forEach(function (a) { if (a.closest('.cv-hd,.cv-ft')) return; a.target = '_blank'; a.rel = 'noopener'; });
  }
  /* Petits logos (menu, haut de page) : Safari sur iPhone ne charge pas toujours les images en chargement différé
     dont la largeur est automatique ou qui sont dans le menu replié ; on les charge tout de suite. */
  function logosDirects() {
    $$('img[loading="lazy"]').forEach(function (i) {
      if (i.matches('.cv-hd-offre-img,.cv-hd-mob-img,.cv-lc-logo,.cv-sv-logo,.cv-pt-logo,.cv-lc-fn-lg,.cv-of-tab-logo')) i.loading = 'eager';
    });
  }
  function init() { enFixe(); cnLiens(); logosDirects(); siteHeader(); rdvPopup(); rotator(); offres(); chiffres(); technologie(); temoinsHome(); lpCompte(); course(); etapes(); transfert(); tarif(); coutCompare(); faqLp(); svHero(); svNav(); svRmo(); svGex(); svPortal(); svDevis(); cnHero(); cnFunnel(); cnSteps(); cnFin(); cnSecu(); dates(); article(); leadMagnet(); guide(); guides(); blog(); reveal(); marquee(); faq(); rdv(); comparateur(); process(); depot(); temoignages(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
