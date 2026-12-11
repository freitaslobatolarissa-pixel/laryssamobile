(() => {
  const host = document.querySelector('#inicio .cover');
  if (!host) return;
  const video = host.querySelector('video');
  const poster = host.querySelector('img');
  const caption = document.querySelector('#inicio .reelCaption');
  const name = caption.querySelector('.sceneTitle');
  const marks = caption.querySelector('.sceneMarks');
  const sequence = [
    { id:7, name:'Casamento / 03', alt:poster.alt, poster:poster.getAttribute('src'), start:17.5, duration:7.5 },
    { id:18, name:'G4 Valley', alt:'Palestrante com microfone no palco do G4 Valley.', poster:'assets/capa-g4-valley.jpg', start:23, duration:5.5 },
    { id:4, name:'Casamento / 05', alt:'Os noivos se beijam sob as árvores durante a cerimônia.', poster:'assets/capa-casamento-05.jpg', start:25.4, duration:8 },
    { id:0, name:'Chá revelação / 01', alt:'O casal sorri durante a revelação, ao lado do bolo.', poster:'assets/capa-cha-01.jpg', start:33.8, duration:8 }
  ];
  const segments = sequence.map((shot, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Cena ' + (i + 1) + ' de ' + sequence.length + ': ' + shot.name);
    button.addEventListener('click', () => showShot(i, true));
    marks.append(button);
    return button;
  });
  marks.addEventListener('keydown', event => {
    const i = segments.indexOf(event.target);
    if (i < 0) return;
    const count = segments.length;
    const destination = {ArrowLeft:(i + count - 1) % count, ArrowRight:(i + 1) % count, Home:0, End:count - 1}[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    showShot(destination, true);
    segments[destination].focus({preventScroll:true});
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const unavailable = new Set();
  const fullFallback = new Set();
  let current = 0;
  let expanded = false;
  let inlinePosition = 0;
  let seekTime = 0;
  let hold = null;
  let generation = 0;
  let waitingForFrame = true;
  let seekApplied = true;

  function label() {
    const shot = sequence[current];
    name.textContent = shot.name;
    segments.forEach((segment, i) => segment.setAttribute('aria-pressed', String(i === current)));
    host.dataset.activeId = String(shot.id);
    host.dataset.filmTitle = shot.name;
    host.querySelector('.zoomTrigger')?.setAttribute('aria-label', 'Ampliar vídeo: ' + shot.name);
  }

  function canRotate() {
    return !expanded && heroVisible && !heroPaused && !document.hidden && !reduced.matches &&
      !document.documentElement.classList.contains('mediaDetailOpen');
  }

  function sourcePath() {
    const id = sequence[current].id;
    return expanded || fullFallback.has(current) ? pathFor(id) : heroExcerptPath(id);
  }
  function sourceMatches() {
    return video.currentSrc === new URL(sourcePath(), document.baseURI).href;
  }

  function snapshot() {
    const previous = [...host.querySelectorAll('.heroReelStill')];
    const ready = video.classList.contains('ready') && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
    const source = ready ? video : poster.complete && poster.naturalWidth ? poster : previous.at(-1);
    if (!source) return;
    const surface = document.createElement('canvas');
    surface.width = source.videoWidth || source.naturalWidth || source.width;
    surface.height = source.videoHeight || source.naturalHeight || source.height;
    if (!surface.width || !surface.height) return;
    surface.getContext('2d').drawImage(source, 0, 0);
    surface.className = 'heroReelStill';
    surface.setAttribute('aria-hidden', 'true');
    surface.style.objectPosition = getComputedStyle(source).objectPosition;
    video.after(surface);
    previous.forEach(still => still.remove());
    hold = surface;
  }

  function uncover(revision) {
    if (revision !== generation || !hold) return;
    const outgoing = hold;
    hold = null;
    outgoing.animate([{opacity:1},{opacity:0}], {
      duration:reduced.matches ? 0 : 850, easing:'ease-in-out', fill:'forwards'
    }).finished.then(() => outgoing.remove(), () => outgoing.remove());
  }

  function firstFrame() {
    if (!waitingForFrame || !seekApplied || video.seeking || !sourceMatches() ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const revision = generation;
    const reveal = (_, frame) => {
      if (revision !== generation || !waitingForFrame || video.seeking || !sourceMatches()) return;
      if (video.currentTime < seekTime - .10) return;
      if (frame && frame.mediaTime < seekTime - .10) {
        firstFrame();
        return;
      }
      waitingForFrame = false;
      video.classList.add('ready');
      uncover(revision);
    };
    if (video.requestVideoFrameCallback && !video.paused) video.requestVideoFrameCallback(reveal);
    else requestAnimationFrame(reveal);
  }

  function nextShot() {
    let next = (current + 1) % sequence.length;
    while (next !== current && unavailable.has(next)) next = (next + 1) % sequence.length;
    if (next === current && !unavailable.has(current)) {
      video.currentTime = fullFallback.has(current) ? sequence[current].start : 0;
      play(video);
      return;
    }
    showShot(next);
  }

  function updateLoop() {
    video.loop = expanded || (reduced.matches && !fullFallback.has(current));
  }

  function setSource(position) {
    generation++;
    waitingForFrame = true;
    seekApplied = false;
    seekTime = position;
    video.classList.remove('ready');
    video.pause();
    updateLoop();
    video.preload = expanded ? 'auto' : 'none';
    video.src = sourcePath();
  }

  function showShot(next, manual = false) {
    if (expanded || next === current) return;
    if (manual) unavailable.delete(next);
    snapshot();
    current = next;
    inlinePosition = 0;
    const shot = sequence[current];
    poster.src = shot.poster;
    poster.alt = shot.alt;
    label();
    setSource(fullFallback.has(current) ? shot.start : 0);
    const revision = generation;
    poster.decode().then(() => uncover(revision), () => {});
    sync();
  }

  function seekToPosition() {
    if (!waitingForFrame || !sourceMatches()) return;
    seekTime = Math.min(seekTime, Math.max(0,video.duration - .05));
    if (seekTime > 0) video.currentTime = seekTime;
    seekApplied = true;
  }
  video.addEventListener('loadedmetadata', seekToPosition);
  video.addEventListener('loadeddata', firstFrame);
  video.addEventListener('seeked', firstFrame);
  video.addEventListener('playing', firstFrame);
  video.addEventListener('ended', () => {
    if (sourceMatches() && canRotate()) nextShot();
  });
  video.addEventListener('timeupdate', () => {
    if (expanded || !fullFallback.has(current) || waitingForFrame || video.seeking || video.paused) return;
    const shot = sequence[current];
    if (video.currentTime < shot.start + shot.duration) return;
    if (canRotate()) nextShot();
    else if (reduced.matches) video.currentTime = shot.start;
  });
  video.addEventListener('error', () => {
    if (expanded || !sourceMatches()) return;
    if (!fullFallback.has(current)) {
      const position = seekApplied ? Math.max(video.currentTime,seekTime) : seekTime;
      fullFallback.add(current);
      setSource(sequence[current].start + Math.min(position,sequence[current].duration - .05));
      sync();
      return;
    }
    unavailable.add(current);
    if (canRotate() && unavailable.size < sequence.length) nextShot();
  });
  host.addEventListener('hero-presentation', event => {
    const next = event.detail.expanded;
    if (expanded === next) return;
    const shot = sequence[current];
    const position = seekApplied && sourceMatches() ? video.currentTime : seekTime;
    if (next) inlinePosition = Math.max(0,Math.min(position - (fullFallback.has(current) ? shot.start : 0),shot.duration - .05));
    else if (position >= shot.start && position < shot.start + shot.duration - .05) inlinePosition = position - shot.start;
    const target = next || fullFallback.has(current) ? shot.start + inlinePosition : inlinePosition;
    if (fullFallback.has(current) && sourceMatches() && !video.error) {
      expanded = next;
      updateLoop();
      if (Math.abs(position - target) > .1 && video.readyState >= 1) video.currentTime = target;
      return;
    }
    snapshot();
    expanded = next;
    setSource(target);
  });
  reduced.addEventListener('change', updateLoop);
  updateLoop();
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) seekToPosition();
  firstFrame();
  label();
})();
