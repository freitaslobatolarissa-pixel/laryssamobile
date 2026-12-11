(() => {
  const root = document.scrollingElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover:hover) and (pointer:fine)");
  const forcedColors = matchMedia("(forced-colors:active)");
  const edge = document.createElement("div");
  const handle = document.createElement("span");
  edge.className = "scrollEdge";
  handle.className = "scrollHandle";
  edge.setAttribute("aria-hidden", "true");
  edge.append(handle);
  document.body.append(edge);

  let maxScroll = 0;
  let thumbTravel = 0;
  let restingTimer;
  let drag;
  let wheelFrame = 0;
  let target = 0;
  let lastTime = 0;
  function position() {
    const progress = maxScroll ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
    edge.style.setProperty("--handle-y", (progress * thumbTravel) + "px");
  }
  function measure() {
    maxScroll = Math.max(0, root.scrollHeight - innerHeight);
    const track = edge.clientHeight;
    const height = Math.min(track, Math.max(34, track * innerHeight / root.scrollHeight));
    thumbTravel = track - height;
    edge.style.setProperty("--handle-height", height + "px");
    position();
  }
  function flash() {
    if (!finePointer.matches || forcedColors.matches) return;
    edge.classList.add("show");
    clearTimeout(restingTimer);
    restingTimer = setTimeout(() => { if (!drag) edge.classList.remove("show"); }, 660);
  }
  function cancelWheel() { cancelAnimationFrame(wheelFrame); wheelFrame = 0; }
  function advance(now) {
    const gap = target - scrollY;
    const dt = Math.min(50, Math.max(1, now - lastTime));
    lastTime = now;
    if (Math.abs(gap) < 1.5) {
      window.scrollTo({top:target, behavior:"instant"});
      wheelFrame = 0;
      return;
    }
    const step = Math.sign(gap) * Math.max(1, Math.abs(gap) * (1 - Math.exp(-dt / 60)));
    window.scrollTo({top:scrollY + step, behavior:"instant"});
    wheelFrame = requestAnimationFrame(advance);
  }
  window.addEventListener("wheel", event => {
    // Pixel-precise trackpads supply their own acceleration. Interpolate only
    // a conventional mouse notch, leaving zoom and horizontal gestures native.
    if (document.documentElement.classList.contains("mediaDetailOpen")) { cancelWheel(); return; }
    const delta = event.deltaY;
    const notched = event.deltaMode !== 0 || (Number.isInteger(delta) && Math.abs(delta) >= 100 && (delta % 100 === 0 || delta % 120 === 0));
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.defaultPrevented || !event.cancelable ||
        event.deltaX || !notched || !finePointer.matches || reduced.matches || forcedColors.matches) {
      cancelWheel(); return;
    }
    const pixels = delta * (event.deltaMode === 2 ? innerHeight : event.deltaMode === 1 ? 18 : 1);
    const start = wheelFrame && Math.sign(target - scrollY) === Math.sign(delta) ? target : scrollY;
    target = Math.max(0, Math.min(maxScroll, start + pixels));
    event.preventDefault();
    if (!wheelFrame) { lastTime = performance.now(); wheelFrame = requestAnimationFrame(advance); }
  }, {passive:false});
  window.addEventListener("scroll", () => { position(); flash(); }, {passive:true});
  window.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && e.clientX >= innerWidth - 13) flash(); }, {passive:true});
  for (const type of ["keydown","pointerdown","touchstart","hashchange","pagehide","blur"]) {
    window.addEventListener(type, cancelWheel, {capture:true,passive:true});
  }
  reduced.addEventListener("change", cancelWheel);
  handle.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag = {y:e.clientY, start:scrollY};handle.setPointerCapture(e.pointerId);
    edge.classList.add("dragging");flash();
  });
  handle.addEventListener("pointermove", e => {
    if (drag && thumbTravel) window.scrollTo({top:drag.start + (e.clientY-drag.y) * maxScroll/thumbTravel, behavior:"instant"});
  });
  handle.addEventListener("lostpointercapture", () => { drag=null;edge.classList.remove("dragging");flash(); });
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener("resize", measure, {passive:true});
  measure();
})();
