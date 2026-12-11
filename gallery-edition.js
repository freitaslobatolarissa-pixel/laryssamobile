// A partial image invites a swipe. Its caption appears when the whole film
// enters the strip, so neither edge ever shows a fragment of a title or time.
(() => {
  const strip = document.querySelector(".galleryEdition .rail");
  if (!strip) return;
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const frame = entry.boundingClientRect;
      const shownWidth = entry.intersectionRect.width;
      entry.target.toggleAttribute("data-clipped", shownWidth < frame.width - 2);
    }
  }, {root:strip,threshold:[0,.99,.995,1]});
  strip.querySelectorAll(".frame").forEach(frame => visibility.observe(frame));
})();
