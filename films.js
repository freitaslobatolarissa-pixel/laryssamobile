const rail = document.querySelector(".rail");
const frames = [...rail.querySelectorAll(".frame")];
const total = frames.length;
function repeatFrames() {
  const block = document.createDocumentFragment();
  for (const frame of frames) {
    const copy = frame.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.querySelector("button").tabIndex = -1;
    block.append(copy);
  }
  return block;
}
rail.prepend(repeatFrames());
rail.append(repeatFrames());
const slides = [...rail.querySelectorAll(".frame")];
let activeSlot = total;
const filters = [...document.querySelectorAll("[data-start]")];
const filterRow = document.querySelector(".filters");
const compactPicker = document.createElement("label");
compactPicker.className = "compactCollection";
const pickerLabel = document.createElement("span");
pickerLabel.textContent = "Coleção";
const picker = document.createElement("select");
for (const button of filters) picker.add(new Option(button.textContent, button.dataset.start));
compactPicker.append(pickerLabel, picker);
filterRow.after(compactPicker);
const collectionMarker = document.createElement("span");
collectionMarker.className = "collectionMarker";
collectionMarker.setAttribute("aria-hidden", "true");
filterRow.append(collectionMarker);
const counter = document.querySelector("#count");
const currentNumber = document.createElement("b");
currentNumber.className = "currentNumber";
counter.replaceChildren(currentNumber, document.createTextNode(" / " + total));
const hero = document.querySelector(".cover video");
const heroToggle = document.querySelector("#heroToggle");
const pause = document.querySelector("#pause");
const sound = document.querySelector("#sound");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let index = 0;
let destination = null;
let film;
let heroVisible = false;
let galleryVisible = false;
let heroPaused = reduce.matches;
let filmPaused = reduce.matches;
let muted = true;
let selectedFilter;
let collectionCut;
let cutAnimation;
let counterAnimation;

function alignCollectionMarker() {
  if (!selectedFilter) return;
  collectionMarker.style.transform =
    "translateX(" + selectedFilter.offsetLeft + "px) translateY(" + (selectedFilter.offsetTop + selectedFilter.offsetHeight - filterRow.clientHeight) + "px) scaleX(" + selectedFilter.offsetWidth + ")";
}
new ResizeObserver(alignCollectionMarker).observe(filterRow);

function clearCollectionCut() {
  cutAnimation?.cancel();
  collectionCut?.remove();
  collectionCut = null;
  cutAnimation = null;
}

// Keep the outgoing exposures on screen while the rail lands on a different collection.
function prepareCollectionCut() {
  clearCollectionCut();
  if (reduce.matches) return;
  const bounds = rail.getBoundingClientRect();
  const shotBounds = slides[activeSlot].querySelector(".frameImage").getBoundingClientRect();
  if (!shotBounds.height || bounds.bottom < 0 || bounds.top > innerHeight) return;
  const section = rail.parentElement;
  const sheet = document.createElement("div");
  sheet.className = "collectionCut";
  sheet.setAttribute("aria-hidden", "true");
  sheet.style.top = (shotBounds.top - section.getBoundingClientRect().top) + "px";
  sheet.style.height = shotBounds.height + "px";
  for (const slide of slides) {
    const card = slide.querySelector(".frameImage");
    const rect = card.getBoundingClientRect();
    if (rect.right <= bounds.left || rect.left >= bounds.right) continue;
    const video = card.querySelector("video.ready");
    let still;
    if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      still = document.createElement("canvas");
      still.width = video.videoWidth;
      still.height = video.videoHeight;
      still.getContext("2d").drawImage(video, 0, 0);
    } else {
      still = card.querySelector("img").cloneNode(false);
      still.loading = "eager";
      still.alt = "";
    }
    still.style.left = (rect.left - bounds.left) + "px";
    still.style.width = rect.width + "px";
    sheet.append(still);
  }
  section.append(sheet);
  collectionCut = sheet;
}

function changeCollection(button) {
  const target = total + Number(button.dataset.start);
  if (index === target % total) return;
  prepareCollectionCut();
  destination = target;
  const forward = target % total > index;
  rail.scrollTo({left:offset(target), behavior:"instant"});
  select(target);
  if (!collectionCut) return;
  const sheet = collectionCut;
  const from = "polygon(0 0, 100% 0, 100% 100%, 0 100%)";
  const to = forward
    ? "polygon(0 0, -8% 0, 0% 100%, 0 100%)"
    : "polygon(108% 0, 100% 0, 100% 100%, 100% 100%)";
  cutAnimation = sheet.animate([{clipPath:from},{clipPath:to}], {
    duration:790, easing:"cubic-bezier(.32,.72,0,1)", fill:"forwards"
  });
  cutAnimation.onfinish = () => {
    if (collectionCut === sheet) clearCollectionCut();
  };
}

function pathFor(id) {
  return "assets/filme-" + String(Number(id) + 1).padStart(2, "0") + ".mp4";
}
function heroExcerptPath(id) {
  return "assets/destaque-" + String(id).padStart(2, "0") + ".mp4";
}
function revealOnPlayback(video) {
  video.addEventListener("playing", () => {
    const reveal = () => { if (!video.paused) video.classList.add("ready"); };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else requestAnimationFrame(reveal);
  });
  video.addEventListener("error", () => video.classList.remove("ready"));
}
function updateLabels() {
  const stopped = heroPaused || (heroVisible && hero.paused);
  heroToggle.setAttribute("aria-label", stopped ? "Reproduzir filme da capa" : "Pausar filme da capa");
  heroToggle.dataset.stopped = String(stopped);
  pause.textContent = filmPaused || !film || film.paused ? "Reproduzir" : "Pausar";
  sound.textContent = muted ? "Ativar som" : "Silenciar";
  sound.setAttribute("aria-pressed", String(!muted));
}
function play(video) {
  if (video.paused) video.play().catch(updateLabels);
}
function sync() {
  const detail = document.querySelector(".mediaExpanded");
  const visible = !document.hidden && (!document.documentElement.classList.contains("mediaDetailOpen") || !!detail);
  if (visible && (detail ? detail === hero.parentElement : heroVisible) && !heroPaused) {
    if (!hero.hasAttribute("src")) hero.src = heroExcerptPath(hero.parentElement.dataset.activeId);
    play(hero);
  } else hero.pause();
  if (visible && (detail ? rail.contains(detail) : galleryVisible) && !filmPaused) {
    if (!film) {
      const holder = slides[activeSlot].querySelector(".frameImage");
      const preview = window.takeGalleryPreview?.(slides[activeSlot]);
      film = preview || document.createElement("video");
      film.classList.remove("tilePreview");
      film.muted = muted;
      film.defaultMuted = muted;
      film.loop = true;
      film.playsInline = true;
      film.setAttribute("aria-hidden", "true");
      if (!preview) revealOnPlayback(film);
      film.addEventListener("play", updateLabels);
      film.addEventListener("pause", updateLabels);
      if (!preview) film.src = pathFor(frames[index].dataset.id);
      if (!preview) holder.append(film);
    }
    play(film);
  } else if (film) film.pause();
  updateLabels();
  document.dispatchEvent(new Event("gallery-selection"));
}
function select(slot) {
  const i = slot % total;
  const switched = i !== index;
  const direction = slot < activeSlot ? -1 : 1;
  if (i !== index && film) {
    film.pause();
    film.removeAttribute("src");
    film.load();
    film.remove();
    film = null;
  } else if (film && slot !== activeSlot) {
    window.dropGalleryPreview?.(slides[slot]);
    slides[slot].querySelector(".frameImage").append(film);
  }
  for (let copy = 0; copy < slides.length; copy += total) {
    slides[copy + index].classList.remove("isSelected");
    slides[copy + i].classList.add("isSelected");
  }
  index = i;
  activeSlot = slot;
  if (!currentNumber.textContent || switched) {
    currentNumber.textContent = String(i + 1).padStart(2, "0");
  }
  if (switched && !reduce.matches) {
    counterAnimation?.cancel();
    counterAnimation = currentNumber.animate([
      {transform:"translateY(" + (direction * 45) + "%)", opacity:.3},
      {transform:"translateY(0)", opacity:1}
    ], {duration:350, easing:"ease-out"});
  }
  const group = frames[i].dataset.group;
  selectedFilter = filters.find(button => frames[Number(button.dataset.start)].dataset.group === group);
  filters.forEach(button => button.setAttribute("aria-pressed", String(button === selectedFilter)));
  picker.value = selectedFilter.dataset.start;
  alignCollectionMarker();
  sync();
}
function offset(slot) { return slides[slot].offsetLeft - slides[0].offsetLeft; }
function go(slot) {
  clearTimeout(timer);
  clearCollectionCut();
  if (slot < 0 || slot >= slides.length) {
    const middle = total + index;
    const step = slot - activeSlot;
    rail.scrollTo({left:offset(middle),behavior:"instant"});
    slot = middle + step;
  }
  destination = slot;
  select(slot);
  rail.scrollTo({left:offset(slot), behavior:reduce.matches ? "instant" : "smooth"});
  timer = setTimeout(settle, 850);
}
function settle() {
  if (rail.querySelector(".mediaExpanded")) return;
  const left = rail.scrollLeft;
  // Some browsers stop at the earlier snap point if a second click interrupts a smooth scroll.
  // A gesture clears destination, so touch and wheel scrolling still settle where the visitor stops.
  const nearest = destination ?? slides.reduce((best, _, i) => Math.abs(offset(i)-left) < Math.abs(offset(best)-left) ? i : best, 0);
  const middle = total + nearest % total;
  destination = null;
  if (Math.abs(left - offset(middle)) > 1) rail.scrollTo({left:offset(middle),behavior:"instant"});
  select(middle);
}
let timer;
function beginGesture() {
  destination = null;
  clearTimeout(timer);
  clearCollectionCut();
}
rail.addEventListener("pointerdown", beginGesture, {passive:true});
rail.addEventListener("wheel", beginGesture, {passive:true});
rail.addEventListener("scroll", () => {
  clearTimeout(timer);
  timer = setTimeout(settle, 125);
}, {passive:true});
previous.onclick = () => go((destination ?? activeSlot) - 1);
next.onclick = () => go((destination ?? activeSlot) + 1);
filters.forEach(button => button.onclick = () => changeCollection(button));
picker.addEventListener("change", () => changeCollection(filters[picker.selectedIndex]));
slides.forEach((frame, i) => {
  const trigger = frame.querySelector(".pick");
  trigger.setAttribute("aria-label", trigger.getAttribute("aria-label").replace(/^Assistir/, "Ampliar"));
  trigger.onclick = () => {
    clearTimeout(timer);
    clearCollectionCut();
    destination = null;
    filmPaused = false;
    select(i);
    openMediaDetail(frame.querySelector(".frameImage"), trigger, frame.querySelector("figcaption span").textContent, pause, sound);
  };
});
rail.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  go((destination ?? activeSlot) + (event.key === "ArrowLeft" ? -1 : 1));
});
heroToggle.onclick = () => { heroPaused = !hero.paused; sync(); };
heroToggle.hidden = false;
pause.onclick = () => { filmPaused = !!film && !film.paused; sync(); };
sound.onclick = () => {
  muted = !muted;
  if (film) film.muted = muted;
  filmPaused = false;
  sync();
};
hero.addEventListener("play", updateLabels);
hero.addEventListener("pause", updateLabels);
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const shown = entry.intersectionRatio >= .25;
    if (entry.target === rail) galleryVisible = shown;
    else heroVisible = shown;
  }
  sync();
}, {threshold:[0,.25]});
observer.observe(hero.closest(".hero"));
observer.observe(rail);
document.addEventListener("visibilitychange", sync);
reduce.addEventListener("change", () => {
  if (reduce.matches) {
    clearCollectionCut();
    counterAnimation?.cancel();
  }
  heroPaused = filmPaused = reduce.matches;
  sync();
});
rail.scrollTo({left:offset(total),behavior:"instant"});
select(total);
