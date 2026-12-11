/* The original film stays in place in the DOM and is promoted to the top
   layer. Holding its layout slot avoids a jump in the reading position. */
let closeMediaDetail;
// Each drawing is a 24 px outline icon. Buttons retain a textual name on small screens.
const detailIcons = {
  prev:'M14.5 5 7.5 12l7 7',next:'m9.5 5 7 7-7 7',
  play:'m8 5 11 7-11 7Z',pause:'M8 5v14m8-14v14',close:'m6 6 12 12M18 6 6 18',
  sound:'M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  silent:'M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m0-6-6 6'
};
function openMediaDetail(host, trigger, label, playback, audioControl, session) {
  if (closeMediaDetail) return;
  const doc = document.documentElement;
  const origin = session || { top:scrollY, trigger };
  const original = getComputedStyle(host);
  const inFlow = original.position !== "absolute";
  const spacer = document.createElement("div");
  if (inFlow) {
    spacer.setAttribute("aria-hidden", "true");
    Object.assign(spacer.style, {width:original.width, height:original.height, gridArea:original.gridArea, margin:original.margin, pointerEvents:"none"});
    host.before(spacer);
  }
  const isBackstage = host.classList.contains("workReelScreen");
  const isHero = host.classList.contains("cover");
  const originalLabel = host.getAttribute("aria-label");
  const panel = document.createElement("div");
  panel.className = "zoomTools";
  const head = document.createElement("div");
  head.className = "zoomHead";
  head.innerHTML = '<div class="zoomHeading"><span class="zoomContext"></span><strong class="zoomTitle"></strong></div>';
  const title = head.querySelector(".zoomTitle");
  const context = head.querySelector(".zoomContext");
  function control(parent,className,icon,name,action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg><span></span>';
    setControl(button,icon,name);
    button.onclick = action;
    parent.append(button);
    return button;
  }
  function setControl(button, icon, name) {
    button.querySelector("path").setAttribute("d",detailIcons[icon]);
    button.querySelector("span").textContent = name;
    button.setAttribute("aria-label",name);
  }
  const firstPosition = isHero ? frames.findIndex(frame=>frame.dataset.id === (host.dataset.activeId || "5")) : index;
  function step(direction) {
    if (isBackstage) {
      host.dispatchEvent(new CustomEvent("backstage-step", {detail:direction}));
      return;
    }
    if (!reduce.matches) {
      const video = host.querySelector("video.ready");
      const source = video?.readyState >= 2 ? video : host.querySelector("img");
      const width = source?.videoWidth || source?.naturalWidth;
      const height = source?.videoHeight || source?.naturalHeight;
      if (width && height) {
        const still = document.createElement("canvas");
        still.width = width;
        still.height = height;
        still.className = "zoomOutgoing";
        still.setAttribute("aria-hidden","true");
        still.getContext("2d").drawImage(source,0,0,width,height);
        origin.outgoing = still;
      }
    }
    const position = (firstPosition + direction + total) % total;
    close(true);
    clearTimeout(timer);
    clearCollectionCut();
    destination = null;
    const targetSlot = total + position;
    rail.scrollTo({left:offset(targetSlot),behavior:"instant"});
    filmPaused = false;
    select(targetSlot);
    const target = slides[targetSlot];
    openMediaDetail(target.querySelector(".frameImage"),target.querySelector(".pick"),
      target.querySelector("figcaption span").textContent,pause,sound,origin);
    document.querySelector(direction===1 ? ".mediaExpanded .zoomNext" : ".mediaExpanded .zoomPrev")?.focus({preventScroll:true});
  }
  const closeButton = control(head,"zoomClose","close","Fechar",() => close());
  control(panel,"zoomPrev","prev","Anterior",() => step(-1));
  const pauseButton = control(panel,"zoomPlayback","pause","Pausar",() => playback.click());
  const soundButton = (audioControl || isHero) && control(panel,"zoomSound","silent","Ativar som",() => {
    if (audioControl) audioControl.click();
    else {hero.muted=!hero.muted;labels();}
  });
  const nextButton = control(panel,"zoomNext","next","Próximo",() => step(1));
  function labels() {
    const playing = (playback.getAttribute("aria-label") || playback.textContent).includes("Pausar");
    setControl(pauseButton, playing?"pause":"play", playing?"Pausar":"Reproduzir");
    if (soundButton) {
      const silent = isHero ? hero.muted : audioControl.getAttribute("aria-pressed")!=="true";
      setControl(soundButton,silent?"silent":"sound",silent?"Ativar som":"Silenciar");
    }
    const current = isBackstage ? Number(host.dataset.chapterIndex) : firstPosition;
    const count = isBackstage ? Number(host.dataset.chapterCount) : total;
    title.textContent = isBackstage ? host.dataset.chapter : label;
    context.textContent = (isBackstage ? "Bastidores" : "Filmes") + " · " + String(current+1).padStart(2,"0") + " / " + count;
  }
  labels();
  const observer = new MutationObserver(labels);
  for (const element of [playback,audioControl].filter(Boolean)) observer.observe(element,{subtree:true,childList:true,attributes:true,characterData:true});
  if (isBackstage) host.addEventListener("backstage-chapter-change",labels);
  const popoverSupported = typeof host.showPopover === "function";
  let fallback;
  const siblings = [];
  for (let el = host; el.parentElement && el !== document.body; el = el.parentElement) {
    for (const sibling of el.parentElement.children) {
      if (sibling !== el && !sibling.inert && !["LINK","SCRIPT","STYLE"].includes(sibling.tagName)) {
        sibling.inert = true;
        siblings.push(sibling);
      }
    }
  }
  function keys(event) {
    if (event.key === "Escape") { event.preventDefault(); close(); }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); event.stopPropagation(); step(event.key === "ArrowRight" ? 1 : -1); return;
    }
    if (event.key !== "Tab") return;
    const first = closeButton;
    if (event.shiftKey && document.activeElement === first) {event.preventDefault(); nextButton.focus();}
    else if (!event.shiftKey && document.activeElement === nextButton) {event.preventDefault(); first.focus();}
  }
  function close(switching = false) {
    document.removeEventListener("keydown", keys, true);
    observer.disconnect();
    if (isBackstage) host.removeEventListener("backstage-chapter-change",labels);
    if (popoverSupported) {host.hidePopover(); host.removeAttribute("popover");}
    else {fallback.marker.replaceWith(host); fallback.dialog.close(); fallback.dialog.remove();}
    host.classList.remove("mediaExpanded");
    host.removeAttribute("role");
    host.removeAttribute("aria-modal");
    if (originalLabel === null) host.removeAttribute("aria-label"); else host.setAttribute("aria-label", originalLabel);
    head.remove();panel.remove();spacer.remove();
    host.querySelector(".zoomOutgoing")?.remove();
    if (isHero) {
      hero.muted = true;
      host.dispatchEvent(new CustomEvent("hero-presentation",{detail:{expanded:false}}));
    }
    siblings.forEach(el => el.inert = false);
    closeMediaDetail = null;
    if (switching) return;
    doc.classList.remove("mediaDetailOpen");
    window.scrollTo({top:origin.top,behavior:"instant"});
    origin.trigger.focus({preventScroll:true});
    document.dispatchEvent(new Event("media-detail-change"));
    sync();
  }
  closeMediaDetail = close;
  if (isHero) host.dispatchEvent(new CustomEvent("hero-presentation",{detail:{expanded:true}}));
  host.append(head,panel);
  host.classList.add("mediaExpanded");
  host.setAttribute("role","dialog");
  host.setAttribute("aria-modal","true");
  host.setAttribute("aria-label", label);
  doc.classList.add("mediaDetailOpen");
  if (popoverSupported) {
    host.setAttribute("popover","manual");
    host.showPopover();
  } else {
    const dialog = document.createElement("dialog");
    const marker = document.createComment("film position");
    host.before(marker);
    document.body.append(dialog);
    dialog.append(host);
    dialog.addEventListener("cancel",event=>{event.preventDefault();close();});
    dialog.showModal();
    fallback = {dialog,marker};
  }
  if (origin.outgoing) {
    const still = origin.outgoing;
    delete origin.outgoing;
    host.append(still);
    const dissolve = still.animate([{opacity:1},{opacity:0}],{duration:740,easing:"ease-in-out",fill:"forwards"});
    dissolve.onfinish = () => still.remove();
  }
  document.dispatchEvent(new Event("media-detail-change"));
  sync();
  document.addEventListener("keydown", keys, true);
  closeButton.focus({preventScroll:true});
}

for (const [selector,label,source] of [
  [".cover","Filme de casamento","#heroToggle"],
  [".workReelScreen","Bastidores",".workReelToggle"]
]) {
  const host = document.querySelector(selector);
  if (!host) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "zoomTrigger";
  button.setAttribute("aria-label","Ampliar vídeo: " + label);
  button.setAttribute("aria-haspopup","dialog");
  host.append(button);
  button.onclick = () => openMediaDetail(host,button,host.dataset.filmTitle || label,document.querySelector(source));
}
