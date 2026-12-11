/* Secondary films follow their real, clipped frames, including the copies at
   either end of the strip. The selected film and its audio belong to films.js. */
(() => {
  const inView = new Set();
  const owned = new Map();
  const observe = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0) {
        inView.add(entry.target);
      } else {
        inView.delete(entry.target);
      }
    }
    refresh();
  }, {threshold:[0, .01]});

  function take(frame) {
    const preview = owned.get(frame);
    if (!preview) return null;
    owned.delete(frame);
    preview.classList.remove('tilePreview');
    return preview;
  }

  function drop(frame) {
    const preview = take(frame);
    if (!preview) return;
    preview.pause();
    preview.removeAttribute('src');
    preview.load();
    preview.remove();
  }

  function add(frame) {
    const preview = document.createElement('video');
    preview.className = 'tilePreview';
    preview.muted = preview.defaultMuted = true;
    preview.playsInline = true;
    preview.loop = true;
    preview.setAttribute('aria-hidden','true');
    revealOnPlayback(preview);
    owned.set(frame,preview);
    frame.querySelector('.frameImage').append(preview);
    preview.src = pathFor(frame.dataset.id);
    return preview;
  }

  function refresh() {
    const exclusive = document.hidden || document.documentElement.classList.contains('mediaDetailOpen');
    for (const [frame, preview] of owned) {
      if (exclusive || !inView.has(frame) || frame === slides[activeSlot]) drop(frame);
      else if (reduce.matches || filmPaused) preview.pause();
    }
    if (exclusive || reduce.matches || filmPaused) return;
    for (const frame of inView) {
      if (frame === slides[activeSlot] || frame.querySelector('video:not(.tilePreview)')) continue;
      const preview = owned.get(frame) || add(frame);
      if (preview.paused && !preview.error) preview.play().catch(() => {});
    }
  }

  window.takeGalleryPreview = take;
  window.dropGalleryPreview = drop;
  for (const frame of slides) observe.observe(frame);
  document.addEventListener('gallery-selection',refresh);
  document.addEventListener('media-detail-change',refresh);
  document.addEventListener('visibilitychange',refresh);
  reduce.addEventListener('change',refresh);
  // Some environments resolve play() or the manual-pause click on the next task.
  // Sync those changes without reacting to the previews' own play/pause events.
  for (const name of ['play','pause']) {
    rail.addEventListener(name,event => {
      if (event.target === film) queueMicrotask(refresh);
    },true);
  }
  pause.addEventListener('click',() => queueMicrotask(refresh));
})();
