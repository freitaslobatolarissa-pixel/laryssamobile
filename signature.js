(() => {
  const hero = document.querySelector("#inicio");
  const header = document.querySelector("body > header");
  if (!hero || !header) return;

  function fitOpening() {
    hero.style.setProperty("--masthead-height", header.getBoundingClientRect().height + "px");
  }
  fitOpening();
  hero.classList.add("signature");
  if (typeof ResizeObserver === "function") new ResizeObserver(fitOpening).observe(header);
  else window.addEventListener("resize", fitOpening, {passive:true});
})();
