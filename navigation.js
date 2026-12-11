(() => {
  const root = document.documentElement;
  const header = document.querySelector('body > header');
  const page = document.scrollingElement;
  let anchorInProgress = Boolean(location.hash);
  let turningPoint = scrollY;

  function show() {
    header.removeAttribute('data-stowed');
  }

  function fit() {
    root.style.setProperty('--nav-height', header.offsetHeight + 'px');
  }

  function trackDirection() {
    const y = Math.max(0, Math.min(scrollY, page.scrollHeight - page.clientHeight));
    if (y <= header.offsetHeight || anchorInProgress || root.classList.contains('mediaDetailOpen')) {
      turningPoint = y;
      show();
      return;
    }
    // Separate thresholds keep a fingertip adjustment or wheel rebound from
    // toggling the bar while the visitor is looking at a film.
    if (header.hasAttribute('data-stowed')) {
      turningPoint = Math.max(turningPoint, y);
      if (turningPoint - y < 18) return;
      show();
    } else {
      turningPoint = Math.min(turningPoint, y);
      if (y - turningPoint < 56) return;
      header.setAttribute('data-stowed', '');
    }
    turningPoint = y;
  }

  function pinDestination() {
    anchorInProgress = true;
    turningPoint = scrollY;
    show();
  }

  function releaseDestination() {
    if (anchorInProgress) turningPoint = scrollY;
    anchorInProgress = false;
  }

  fit();
  root.classList.add('directionalNav');
  new ResizeObserver(fit).observe(header);
  header.addEventListener('focusin', () => {
    turningPoint = scrollY;
    show();
  });
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) pinDestination();
  });
  window.addEventListener('hashchange', pinDestination);
  window.addEventListener('wheel', releaseDestination, {passive: true});
  window.addEventListener('pointerdown', releaseDestination, {passive: true});
  window.addEventListener('touchstart', releaseDestination, {passive: true});
  window.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) releaseDestination();
  });
  window.addEventListener('scroll', trackDirection, {passive: true});
})();
