(() => {
  const section = document.querySelector('.workReel');
  const screen = section.querySelector('.workReelScreen');
  const video = screen.querySelector('video');
  const toggle = section.querySelector('.workReelToggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = [
    { start: 0, name: 'A gravação' },
    { start: 4.4, name: 'O enquadramento' }
  ];
  let paused = motion.matches;
  let visible = false;
  let blocked = false;
  let queuedSeek;
  let playRequest = 0;

  function updateChapter(time = video.currentTime) {
    const index = time >= chapters[1].start ? 1 : 0;
    if (screen.dataset.chapterIndex === String(index)) return;
    screen.dataset.chapterIndex = String(index);
    screen.dataset.chapter = chapters[index].name;
    screen.dataset.chapterStart = String(chapters[index].start);
    screen.dispatchEvent(new Event('backstage-chapter-change'));
  }
  function updateToggle() {
    const title = paused || blocked ? 'Reproduzir' : 'Pausar';
    toggle.dataset.state = paused || blocked ? 'paused' : 'playing';
    toggle.textContent = title;
    toggle.setAttribute('aria-label', title + ' vídeo dos bastidores');
  }
  function sync() {
    const active = document.documentElement.classList.contains('mediaDetailOpen')
      ? screen.classList.contains('mediaExpanded') : visible;
    const request = ++playRequest;
    if (active && !document.hidden && !paused && !blocked) {
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      video.play().catch(error => {
        if (request !== playRequest || error.name === 'AbortError') return;
        blocked = true;
        updateToggle();
      });
    } else {
      video.pause();
    }
    updateToggle();
  }
  function seek(time) {
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      video.currentTime = time;
    } else {
      queuedSeek = time;
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      video.preload = 'auto';
    }
    updateChapter(time);
  }
  screen.addEventListener('backstage-step', event => {
    const next = (Number(screen.dataset.chapterIndex) + event.detail + chapters.length) % chapters.length;
    seek(chapters[next].start);
  });
  toggle.addEventListener('click', () => {
    if (blocked && video.error) video.load();
    paused = blocked ? false : !paused;
    blocked = false;
    sync();
  });
  video.addEventListener('loadedmetadata', () => {
    if (queuedSeek === undefined) return;
    seek(queuedSeek);
    queuedSeek = undefined;
  });
  video.addEventListener('playing', () => {
    const reveal = () => { if (!video.seeking && video.readyState >= 2) video.classList.add('ready'); };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else requestAnimationFrame(reveal);
  });
  video.addEventListener('seeked', () => {
    if (video.readyState >= 2) video.classList.add('ready');
    updateChapter();
  });
  video.addEventListener('timeupdate', () => {
    if (!video.seeking && queuedSeek === undefined) updateChapter();
  });
  video.addEventListener('error', () => {
    blocked = true;
    video.classList.remove('ready');
    updateToggle();
  });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('media-detail-change', sync);
  motion.addEventListener('change', () => { paused = motion.matches; sync(); });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(screen);
  const entrance = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      section.classList.add('inScene');
      entrance.disconnect();
    }
  });
  entrance.observe(section);
  screen.dataset.chapterCount = String(chapters.length);
  updateChapter(0);
  updateToggle();
  toggle.hidden = false;
})();
