// Each scene runs on arrival, even when someone goes directly to an anchor.
// Without JavaScript or animation support the portfolio is in its final layout.
document.documentElement.classList.add("scenesOn");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const scenes = document.querySelectorAll("[data-scene]");
const sceneObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const scene = entry.target;
    scene.classList.add("inScene");
    sceneObserver.unobserve(scene);
    if (scene.dataset.scene !== "strip" || motionPreference.matches) continue;
    // Animate only the stills the visitor can see. The rail itself stays put
    // so a swipe or a button press has the same target during the entrance.
    const onScreen = [...scene.querySelectorAll(".frame")].filter(frame => {
      const box = frame.getBoundingClientRect();
      return box.right > 0 && box.left < document.documentElement.clientWidth;
    });
    onScreen.forEach((frame, i) => {
      frame.animate([
        { transform:"translateY(25px) rotate(1.7deg)", opacity:.5 },
        { transform:"none", opacity:1 }
      ], {duration:975, delay:i*90, easing:"cubic-bezier(.23,1,.32,1)", fill:"backwards"});
    });
  }
}, {threshold:.09});
scenes.forEach(scene => sceneObserver.observe(scene));

const prints = [...document.querySelectorAll(".print")];
const turnPrint = document.querySelector(".turnPrint");
const albumStatus = document.querySelector("#albumStatus");
let front = 0;
const albumAnimations = new Map();
turnPrint.addEventListener("click", () => {
  const outgoing = prints[front];
  const liftFrom = getComputedStyle(outgoing).transform;
  // The collection advances on the tap. The outgoing image can finish
  // settling underneath it while the visitor chooses another photograph.
  albumAnimations.get(outgoing)?.cancel();
  front = (front + 1) % prints.length;
  albumAnimations.get(prints[front])?.cancel();
  prints.forEach((print, i) => {
    const slot = (i - front + prints.length) % prints.length;
    print.dataset.slot = String(slot);
    print.setAttribute("aria-hidden", String(slot !== 0));
  });
  albumStatus.textContent = prints[front].querySelector("img").alt;
  if (motionPreference.matches) return;

  const lifted = "translate(-21%, -9%) rotate(-15deg) scale(1.02)";
  const settle = "translate(0%, -8%) rotate(3deg) scale(.94)";
  const turn = outgoing.animate([
    { transform:liftFrom, zIndex:4, offset:0, easing:"cubic-bezier(.23,1,.32,1)" },
    { transform:lifted, zIndex:4, offset:.35 },
    { transform:lifted, zIndex:0, offset:.351, easing:"cubic-bezier(.32,.72,0,1)" },
    { transform:settle, zIndex:0, offset:1 }
  ], { duration:900 });
  albumAnimations.set(outgoing, turn);
  turn.onfinish = () => albumAnimations.delete(outgoing);
  turn.oncancel = () => {
    if (albumAnimations.get(outgoing) === turn) albumAnimations.delete(outgoing);
  };
});

motionPreference.addEventListener("change", () => {
  if (motionPreference.matches) {
    for (const animation of albumAnimations.values()) animation.cancel();
  }
});
