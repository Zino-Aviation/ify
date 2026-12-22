'use strict';
const asset = name => window.embeddedAsset ? window.embeddedAsset(name) : 'assets/' + name;
const byId = id => document.getElementById(id);
const drawer = byId('primary-nav');
const menu = byId('menu');
function setMenu(open) {
  drawer.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.querySelectorAll('.mast a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false); });
const clientLogo = document.querySelector('.cc img');
function updateClubLogo() { clientLogo.parentElement.classList.toggle('no-logo', !clientLogo.naturalWidth); }
clientLogo.addEventListener('load', updateClubLogo);
clientLogo.addEventListener('error', updateClubLogo);
if (clientLogo.complete) updateClubLogo();

const hero = byId('hero-video');
const art = hero.parentElement;
const narrowHero = matchMedia('(max-width: 760px)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let heroVisible = true;
const viewer = byId('viewer');
const portrait = byId('portrait-video');
const portraitPlay = byId('portrait-play');
portraitPlay.hidden = false;
portraitPlay.addEventListener('click', async () => {
  portraitPlay.hidden = true;
  try {
    await portrait.play();
    portrait.focus({preventScroll:true});
  } catch {
    portrait.focus({preventScroll:true});
  }
});
portrait.addEventListener('play', () => {
  portraitPlay.hidden = true;
  applyMotion();
});
portrait.addEventListener('ended', () => {
  portraitPlay.hidden = false;
  applyMotion();
});
portrait.addEventListener('pause', applyMotion);
// Background loops. Phones only autoplay muted inline video, and may still block or interrupt a
// play() call, so every attempt records why it failed and is retried when the file can play and
// on the visitor's first tap, scroll or key press. Data Saver is respected; Reduce Motion is not,
// because these are slow ambient loops.
const saveData = () => Boolean(navigator.connection?.saveData);
const retryOnInteraction = new Set();
function startLoop(video, onBlocked) {
  video.muted = true;
  video.defaultMuted = true;
  const attempt = video.play();
  if (!attempt) return;
  attempt.then(() => {
    delete video.dataset.playError;
    retryOnInteraction.delete(video);
  }).catch(error => {
    video.dataset.playError = error.name + ': ' + error.message;
    if (error.name !== 'AbortError') console.warn('Background video blocked', video.currentSrc || video.dataset.src, error.name);
    retryOnInteraction.add(video);
    onBlocked?.(error);
  });
}
function retryBlockedLoops() {
  for (const video of [...retryOnInteraction]) video.dispatchEvent(new Event('ify:retry'));
}
for (const type of ['touchend', 'click', 'keydown', 'scroll']) {
  addEventListener(type, retryBlockedLoops, {passive: true, capture: true});
}

function applyMotion() {
  const modalFilm = viewer.open ? viewer.querySelector('video') : null;
  const filmPlaying = !portrait.paused || (modalFilm && !modalFilm.paused);
  if (document.hidden || saveData() || (!filmPlaying && (!heroVisible || viewer.open))) {
    hero.pause();
    return;
  }
  const source = narrowHero.matches ? hero.dataset.mobileSrc : hero.dataset.src;
  if (hero.getAttribute('src') !== source) hero.setAttribute('src', source);
  if (hero.paused) startLoop(hero, error => { if (error.name !== 'AbortError') art.classList.remove('is-playing'); });
}
narrowHero.addEventListener('change', applyMotion);
hero.addEventListener('playing', () => art.classList.add('is-playing'));
// The inline starter in index.html can begin playback before this script runs, so the
// 'playing' event may already have fired: reveal the video as soon as frames advance.
hero.addEventListener('timeupdate', () => { if (hero.currentTime > 0) art.classList.add('is-playing'); });
if (!hero.paused && hero.currentTime > 0) art.classList.add('is-playing');
hero.addEventListener('error', () => art.classList.remove('is-playing'));
hero.addEventListener('canplay', applyMotion);
hero.addEventListener('ify:retry', applyMotion);
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; applyMotion(); }).observe(hero);
document.addEventListener('visibilitychange', applyMotion);

for (const film of document.querySelectorAll('.rooms-footage, .booking-reel')) {
  let near = false;
  let visible = false;
  function updatePlayback() {
    if (!near || document.hidden || saveData()) {
      film.pause();
      return;
    }
    // Start loading just before the loop scrolls into view so it is ready on arrival.
    if (!film.hasAttribute('src')) {
      film.preload = 'auto';
      film.src = film.dataset.src;
    }
    if (visible && film.paused) startLoop(film);
  }
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; updatePlayback(); },
    {rootMargin: '600px 0px'}).observe(film);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; updatePlayback(); }).observe(film);
  film.addEventListener('canplay', updatePlayback);
  film.addEventListener('ify:retry', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
}

const disciplineStrip = document.querySelector('.discipline-strip');
const disciplines = [...disciplineStrip.querySelectorAll('.discipline')];
disciplineStrip.setAttribute('role', 'tablist');
function selectDiscipline(selected) {
  for (const tab of disciplines) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    byId(tab.hash.slice(1)).hidden = !active;
  }
}
disciplines.forEach((tab, index) => {
  const panel = byId(tab.hash.slice(1));
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  tab.addEventListener('click', event => {
    event.preventDefault();
    selectDiscipline(tab);
  });
  tab.addEventListener('keydown', event => {
    const count = disciplines.length;
    const next = {ArrowRight:(index+1)%count, ArrowLeft:(index+count-1)%count, Home:0, End:count-1}[event.key];
    if (event.key === ' ') {
      event.preventDefault();
      selectDiscipline(tab);
    } else if (next !== undefined) {
      event.preventDefault();
      selectDiscipline(disciplines[next]);
      disciplines[next].focus({preventScroll:true});
    }
  });
});
selectDiscipline(disciplines.find(tab => tab.hash === location.hash) || disciplines[0]);

const sectorOrbit = document.querySelector('.sector-orbit');
const sectorDialog = byId('sector-dialog');
let sectorLauncher;
let orbitHovered = false;
let orbitInView = false;
let orbitFrame = 0;
let orbitAngle = 0;
let orbitTimestamp = null;
function rotateSectors(time) {
  if (orbitTimestamp !== null) orbitAngle = (orbitAngle + (time - orbitTimestamp) * .003) % 360;
  orbitTimestamp = time;
  sectorOrbit.style.setProperty('--turn', orbitAngle + 'deg');
  orbitFrame = requestAnimationFrame(rotateSectors);
}
function updateSectorMotion() {
  cancelAnimationFrame(orbitFrame);
  orbitTimestamp = null;
  if (orbitInView && !orbitHovered && !sectorDialog.open && !reduceMotion.matches && !document.hidden)
    orbitFrame = requestAnimationFrame(rotateSectors);
}
new IntersectionObserver(([entry]) => {
  orbitInView = entry.isIntersecting;
  updateSectorMotion();
}).observe(sectorOrbit);
reduceMotion.addEventListener('change', updateSectorMotion);
document.addEventListener('visibilitychange', updateSectorMotion);

for (const button of sectorOrbit.querySelectorAll('.sector-trigger')) {
  button.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    orbitHovered = true;
    updateSectorMotion();
  });
  button.addEventListener('pointerleave', () => {
    orbitHovered = false;
    updateSectorMotion();
  });
  button.addEventListener('click', () => {
    sectorLauncher = button;
    byId('sector-title').textContent = button.textContent.trim();
    byId('sector-description').textContent = button.dataset.description;
    sectorDialog.querySelector('.sector-scene').src = button.querySelector('img').src;
    const portrait = sectorDialog.querySelector('.sector-cover-portrait');
    portrait.src = button.dataset.portrait;
    portrait.style.setProperty('--portrait-y', button.dataset.portraitY);
    sectorDialog.showModal();
    document.body.classList.add('lock');
    sectorOrbit.classList.add('reading');
    updateSectorMotion();
  });
}
sectorDialog.addEventListener('click', event => {
  if (event.target !== sectorDialog) return;
  const box = sectorDialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) sectorDialog.close();
});
sectorDialog.addEventListener('close', () => {
  document.body.classList.remove('lock');
  sectorOrbit.classList.remove('reading');
  orbitHovered = false;
  sectorLauncher?.focus({preventScroll:true});
  updateSectorMotion();
});

document.querySelectorAll('[data-service]').forEach(link => link.addEventListener('click', () => {
  byId('service').value = link.dataset.service;
  updateEnquiryType();
}));

const films = {
  brand: {title:'Meet the Woman Behind the Voice', type:'Portrait film', file:'brand-hd.mp4'},
  club: {title:'Members’ Night at Capital Club Lagos', type:'Event film', file:'capital-club.mp4'},
  mastercard: {title:'Mastercard Foundation', type:'Speaking reel', file:'mastercard-foundation-speaking.mp4'},
  reel: {title:'The Voice for Rooms That Matter', type:'Showreel', file:'Ifunanya-Igwe-Showreel-v5.mp4', portrait:true}
};
const content = byId('viewer-content');
const foot = byId('viewer-foot');
let activeProject = null;
let photoIndex = 0;
let lastFocus = null;
function openViewer(title, type) {
  viewer.classList.toggle('cinema', !activeProject);
  viewer.classList.toggle('gallery', Boolean(activeProject));
  lastFocus = document.activeElement;
  byId('viewer-title').textContent = title;
  byId('viewer-type').textContent = type;
  document.body.classList.add('lock');
  viewer.showModal();
  portrait.pause();
  applyMotion();
  viewer.querySelector('.x').focus();
}
function openFilm(key) {
  const film = films[key];
  activeProject = null;
  foot.replaceChildren();
  foot.hidden = true;
  const player = document.createElement('video');
  player.controls = true;
  if (film.portrait) player.classList.add('portrait-showreel');
  for (const event of ['play', 'pause', 'ended']) player.addEventListener(event, applyMotion);
  player.playsInline = true;
  player.preload = 'metadata';
  player.setAttribute('aria-label', film.title);
  const poster = document.querySelector('[data-film="' + key + '"] img');
  if (poster) player.poster = poster.currentSrc || poster.src;
  player.src = asset(film.file);
  content.replaceChildren(player);
  openViewer(film.title, film.type);
  player.play().catch(() => {});
}
document.querySelectorAll('[data-film]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  openFilm(link.dataset.film);
}));
function galleryArrow(label, arrow, step) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = arrow;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', () => showPhoto(step));
  return button;
}
function showPhoto(step = 0) {
  if (!activeProject) return;
  const photos = activeProject.photos;
  photoIndex = (photoIndex + step + photos.length) % photos.length;
  const [file, caption] = photos[photoIndex];
  const picture = document.createElement('img');
  picture.src = asset(file);
  picture.alt = caption;
  if (activeProject.logos) picture.className = 'mission-emblem';
  content.querySelector('.gallery-frame img').replaceWith(picture);
  foot.querySelector('p').textContent = caption;
  const counter = foot.querySelector('.gallery-counter');
  if (counter) counter.textContent = (photoIndex + 1) + ' / ' + photos.length;
}
function openGallery(project) {
  activeProject = project;
  photoIndex = 0;
  foot.hidden = false;
  const caption = document.createElement('p');
  caption.setAttribute('aria-live', 'polite');
  foot.replaceChildren(caption);
  const frame = document.createElement('div');
  frame.className = 'gallery-frame';
  frame.append(document.createElement('img'));
  content.replaceChildren(frame);
  if (project.photos.length > 1) {
    frame.append(galleryArrow('Previous photograph', '←', -1), galleryArrow('Next photograph', '→', 1));
    const bar = document.createElement('div');
    bar.className = 'gallery-controls';
    const counter = document.createElement('span');
    counter.className = 'gallery-counter';
    bar.append(galleryArrow('Previous photograph', '←', -1), counter, galleryArrow('Next photograph', '→', 1));
    foot.append(bar);
  }
  showPhoto();
  openViewer(project.title, project.category);
}
function makeProject(project) {
  const hasGallery = Boolean(project.photos?.length);
  const entry = document.createElement(hasGallery ? 'button' : 'div');
  entry.className = 'engagement-link';
  const sector = document.createElement('span');
  sector.className = 'engagement-sector';
  sector.textContent = project.category.split(' · ')[0];
  const title = document.createElement('span');
  title.className = 'engagement-name';
  title.textContent = project.title;
  const marks = document.createElement('span');
  marks.className = 'project-marks';
  for (const src of project.logos || [project.logo]) {
    const logo = document.createElement('img');
    logo.className = 'engagement-logo';
    logo.src = src;
    logo.alt = '';
    marks.append(logo);
  }
  entry.append(sector, title, marks);
  if (!hasGallery) {
    entry.classList.add('diplomatic-entry');
    return entry;
  }
  entry.type = 'button';
  entry.setAttribute('aria-haspopup', 'dialog');
  entry.setAttribute('aria-label', 'View ' + project.title + ' photographs');
  const cue = document.createElement('span');
  cue.className = 'project-cue';
  cue.textContent = 'View photos';
  entry.append(cue);
  entry.addEventListener('click', () => openGallery(project));
  return entry;
}
byId('engagement-links').append(...portfolio.map(makeProject));
byId('safety-gallery').addEventListener('click', () => openGallery(safetyForEveryGirl));
viewer.querySelector('.x').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (activeProject && (event.target === viewer || event.target === content)) {
    viewer.close();
    return;
  }
  if(event.target !== viewer) return;
  const rect = viewer.getBoundingClientRect();
  if(event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
});
viewer.addEventListener('keydown', event => {
  if(!activeProject) return;
  if(event.key === 'ArrowRight') { event.preventDefault(); showPhoto(1); }
  if(event.key === 'ArrowLeft') { event.preventDefault(); showPhoto(-1); }
});
viewer.addEventListener('close', () => {
  const player = content.querySelector('video');
  if (player) { player.pause(); player.removeAttribute('src'); player.load(); }
  content.replaceChildren();
  activeProject = null;
  document.body.classList.remove('lock');
  lastFocus?.focus({preventScroll:true});
  applyMotion();
});

const form = byId('booking-form');
const otherField = byId('other-enquiry-field');
const otherInput = form.elements.other_enquiry;
const enquiryStatus = byId('enquiry-status');
let sending = false;

function updateEnquiryType() {
  const other = byId('service').value === 'Other enquiry';
  otherField.hidden = !other;
  otherInput.disabled = !other;
  otherInput.required = other;
  enquiryStatus.hidden = true;
}
byId('service').addEventListener('change', updateEnquiryType);
window.addEventListener('pageshow', updateEnquiryType);
updateEnquiryType();
form.addEventListener('input', () => { enquiryStatus.hidden = true; });

// Enquiries open in the visitor's own email app, addressed to Ify and filled in from the form.
const ENQUIRY_EMAIL = 'hello@ifyigwe.com';
function enquiryMailto(data) {
  const value = key => String(data.get(key) || '').trim();
  const service = value('service');
  const lines = [value('message'), '', 'Enquiry: ' + service];
  if (service === 'Other enquiry' && value('other_enquiry')) lines.push('Details: ' + value('other_enquiry'));
  for (const [key, label] of [['event', 'Date and location'], ['organisation', 'Organisation'],
                              ['referral', 'Heard about Ify via'], ['name', 'Name'], ['email', 'Email']]) {
    if (value(key)) lines.push(label + ': ' + value(key));
  }
  const subject = service + ' | ' + value('name');
  return 'mailto:' + ENQUIRY_EMAIL + '?subject=' + encodeURIComponent(subject) +
         '&body=' + encodeURIComponent(lines.join('\n').replace(/\r?\n/g, '\r\n'));
}
form.addEventListener('submit', event => {
  event.preventDefault();
  if (sending) return;
  const field = Array.from(form.elements).find(input => input.required && !input.disabled && !input.value.trim());
  if (field) {
    field.setCustomValidity('Please enter a little more detail.');
    field.reportValidity();
    field.addEventListener('input', () => field.setCustomValidity(''), {once:true});
    return;
  }
  sending = true;
  window.location.href = enquiryMailto(new FormData(form));
  enquiryStatus.textContent = 'Your email app should now open with your enquiry ready. Press send there to deliver it. ' +
    'If nothing opened, please email ' + ENQUIRY_EMAIL + ' directly.';
  enquiryStatus.hidden = false;
  setTimeout(() => { sending = false; }, 1500);
});

// Ease wheel and trackpad movement while leaving native touch gestures intact.
(() => {
  let destination = 0;
  let frame = 0;
  let anchorFrame = 0;
  let previousTime = 0;
  // Overall pace of the eased scrolling: 1 was the original feel, 1.5 is 50% faster.
  const SCROLL_SPEED = 1.5;
  function stop() {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(anchorFrame);
    frame = 0;
    anchorFrame = 0;
    previousTime = 0;
  }
  const anchorTop = target => Math.max(0, Math.min(
    window.scrollY + target.getBoundingClientRect().top - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0) - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0),
    document.documentElement.scrollHeight - window.innerHeight
  ));
  function finishAnchor(target) {
    const hash = '#' + target.id;
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (!target.hasAttribute('tabindex') && target.tabIndex < 0) target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
  // Discipline tabs switch panels. The keyboard skip link keeps its instant jump.
  document.querySelectorAll('a[href^="#"]:not(.discipline):not(.skip)').forEach(link => link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = byId(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    stop();
    const start = window.scrollY;
    const travel = anchorTop(target) - start;
    const distance = Math.abs(travel);
    if (reduceMotion.matches || distance < 2) {
      window.scrollTo(0, anchorTop(target));
      finishAnchor(target);
      return;
    }
    const screens = distance / window.innerHeight;
    // Use the booking glide as the reference for in-page navigation.
    let cruiseTime = Math.min(screens * 1550, 1800 + screens * 280, 5600);
    if (target.id === 'top') {
      cruiseTime = Math.min(screens * 680, 1180);
    } else if (target.id !== 'contact' && link.closest('.mast, .hero-actions')) {
      cruiseTime = Math.min(cruiseTime * .85, 4000);
    }
    cruiseTime /= SCROLL_SPEED;
    const rampTime = Math.min(420 / SCROLL_SPEED, cruiseTime);
    const duration = cruiseTime + rampTime;
    const ramp = rampTime / duration;
    const startTime = performance.now();
    function moveToAnchor(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      // A short ramp at either end keeps the long middle stretch at a steady speed.
      let eased = (progress - ramp / 2) / (1 - ramp);
      if (progress < ramp) eased = progress ** 2 / (2 * ramp * (1 - ramp));
      if (progress > 1 - ramp) eased = 1 - (1 - progress) ** 2 / (2 * ramp * (1 - ramp));
      window.scrollTo(0, progress < 1 ? start + travel * eased : anchorTop(target));
      if (progress < 1) anchorFrame = requestAnimationFrame(moveToAnchor);
      else { anchorFrame = 0; finishAnchor(target); }
    }
    anchorFrame = requestAnimationFrame(moveToAnchor);
  }));
  function glide(now) {
    const remaining = destination - window.scrollY;
    const elapsed = previousTime ? Math.min(50, now - previousTime) : 16;
    previousTime = now;
    const step = Math.max(1, Math.abs(remaining) * (1 - Math.exp(-elapsed * SCROLL_SPEED / 240)));
    const next = window.scrollY + Math.sign(remaining) * Math.min(step, Math.abs(remaining));
    window.scrollTo({top: next, behavior: 'instant'});
    if (Math.abs(destination - window.scrollY) <= 1) stop();
    else frame = requestAnimationFrame(glide);
  }
  window.addEventListener('wheel', event => {
    if (anchorFrame) stop();
    if (reduceMotion.matches || viewer.open || sectorDialog.open || document.fullscreenElement || !event.cancelable || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey || !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
        event.target.closest?.('dialog, textarea, select, input, [contenteditable="true"], .navlinks.open')) {
      stop();
      return;
    }
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
    const movement = event.deltaY * unit * 0.23 * SCROLL_SPEED;
    const sameDirection = Math.sign(destination - window.scrollY) === Math.sign(movement);
    const origin = frame && sameDirection ? destination : window.scrollY;
    destination = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, origin + movement));
    event.preventDefault();
    if (!frame) frame = requestAnimationFrame(glide);
  }, {capture: true, passive: false});
  for (const type of ['keydown', 'pointerdown', 'touchstart', 'pagehide', 'popstate', 'hashchange']) {
    window.addEventListener(type, stop, {passive: true});
  }
  reduceMotion.addEventListener('change', stop);
})();

// Reveal content once, independently of scroll speed or direction.
function animatePageEntrances() {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate || reduceMotion.matches) return;

  const timing = new Map();
  const playing = new Map();
  function reveal(entries, observer) {
    for (const entry of entries) {
      if (!entry.isIntersecting || (entry.target.matches('.client') && entry.intersectionRatio < .55)) continue;
      const element = entry.target;
      observer.unobserve(element);
      if (element.matches(':focus-within')) continue;
      const {duration, delay, rise} = timing.get(element);
      const opacity = getComputedStyle(element).opacity;
      let frames;
      if (element.matches('.client')) {
        frames = [
          {opacity:.08, translate:'0 12px', scale:'.90'},
          {opacity, translate:'0 0', scale:'1'}
        ];
      } else if (element.matches('.rooms-copy h2, .presence-copy h2, .speaking-copy h2')) {
        const offset = element.closest('.rooms-copy') ? '20px' : '-20px';
        frames = [{opacity:.12, translate:offset + ' 0'}, {opacity, translate:'0 0'}];
      } else if (element.matches('.expertise h2, #media h2')) {
        frames = [
          {clipPath:'inset(0 0 95% 0)', translate:'0 8px'},
          {clipPath:'inset(0 0 -5% 0)', translate:'0 0'}
        ];
      } else if (element.matches('p:not(.kicker,.lead,.roleline), blockquote, #standard-title')) {
        frames = [{opacity:.12}, {opacity}];
      } else if (element.matches('h1,h2,h3,.lead')) {
        frames = [{opacity:0, translate:'0 19px', scale:'.986'}, {opacity, translate:'0 0', scale:'1'}];
      } else {
        frames = [{opacity:0, translate:'0 ' + rise + 'px'}, {opacity, translate:'0 0'}];
      }
      const animation = element.animate(frames, {
        duration, delay, easing:'cubic-bezier(.38,.05,.28,1)', fill:'backwards'
      });
      playing.set(element, animation);
      animation.onfinish = animation.oncancel = () => playing.delete(element);
    }
  }
  const observer = new IntersectionObserver(reveal, {rootMargin:'0px 0px 24px 0px'});
  const logoObserver = new IntersectionObserver(reveal, {threshold:.55, rootMargin:'0px 0px -4% 0px'});

  function register(selectors, duration, rise, beat, watcher = observer) {
    const siblings = new Map();
    for (const element of document.querySelectorAll(selectors)) {
      const index = siblings.get(element.parentElement) || 0;
      siblings.set(element.parentElement, index + 1);
      timing.set(element, {duration, rise, delay:(watcher === logoObserver ? index : Math.min(index, 4)) * beat});
      watcher.observe(element);
    }
  }

  // Keep complete phrases together and allow adjacent lines to overlap in time.
  register([
    '.hero-copy > *', '.presence-copy > *', '.rooms-copy > *', '.engagement-heading > *',
    '.why-layout > div > *', '.standard-heading > *', '.expertise > header > *',
    '.adapt-content .section-head > div > *', '.speaking-copy > * > *',
    '#media .section-head h2', '#media .kicker', '.media-actions', '.quote-inner > *',
    '.partner > div > *', '.closing > div > *', '.booking-intro > :is(p,h2,a)',
    '.contact-lines > a', '#trusted', '#portrait-title', '.credits h3',
    '.sector-heading h3', '.industry-actions > a'
  ].join(','), 2050, 6, 140);

  register([
    '.engagement-link', '.standard-step',
    '.discipline', '.film-card', '#booking-form > :is(label,div,button)',
    '.footer-inner > *'
  ].join(','), 1900, 3, 125);

  register('.client-list > .client', 1400, 12, 165, logoObserver);
  register('.credit-mark', 2300, 0, 140);

  // Fade artwork in place to preserve the edge blends and portrait framing.
  register([
    '.mast > .brand', '.mast-actions', '.navlinks > a', '.portrait-player', '.presence-scene',
    '.rooms-media', '.engagement-portrait', '.why-photo', '.standard-portrait',
    '.standard-wordmark', '.adapt-still', '.sector-orbit', '.speaking-photo',
    '.testimonial-corner', '.closing > img'
  ].join(','), 2200, 0, 105);

  function showFocused(event) {
    for (let element = event.target; element; element = element.parentElement) {
      if (!timing.has(element)) continue;
      observer.unobserve(element);
      logoObserver.unobserve(element);
      playing.get(element)?.cancel();
    }
  }
  document.addEventListener('focusin', showFocused);
  reduceMotion.addEventListener('change', () => {
    observer.disconnect();
    logoObserver.disconnect();
    for (const animation of playing.values()) animation.cancel();
    document.removeEventListener('focusin', showFocused);
  }, {once:true});
}
animatePageEntrances();
