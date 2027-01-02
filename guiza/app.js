const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// barra de progreso
const avance = () => {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  $("[data-progreso]").style.width = (max > 0 ? Math.min(1, h.scrollTop / max) * 100 : 0) + "%";
};
addEventListener("scroll", avance, { passive: true });
avance();

// aparición al desplazarse
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { threshold: 0.08 });
  $$(".reveal").forEach((el) => io.observe(el));
} else $$(".reveal").forEach((el) => el.classList.add("is-in"));

// filtros y rutas
const ON = ["border-[var(--gold)]", "bg-[var(--gold)]", "text-[var(--ink)]", "font-bold"];
const OFF = ["border-[var(--line)]", "text-[var(--muted)]", "hover:border-[var(--gold)]", "hover:text-[var(--paper)]"];
function filtrar(f) {
  $$("[data-filtro]").forEach((b) => {
    const a = b.dataset.filtro === f;
    b.setAttribute("aria-pressed", a);
    ON.forEach((c) => b.classList.toggle(c, a));
    OFF.forEach((c) => b.classList.toggle(c, !a));
  });
  $$("[data-ruta]").forEach((b) => {
    const a = b.dataset.ruta === f;
    b.setAttribute("aria-pressed", a);
    b.classList.toggle("bg-[var(--ink2)]", a);
  });
  let n = 0;
  $$("[data-cap]").forEach((el) => {
    const a = f === "TODOS" || el.dataset.cap === f;
    if (a) n++;
    el.classList.toggle("opacity-100", a);
    el.classList.toggle("opacity-[0.16]", !a);
  });
  const c = $("[data-cuenta]");
  c.hidden = f === "TODOS";
  c.textContent = n + " en esta ruta";
}
$$("[data-filtro]").forEach((b) => b.addEventListener("click", () => filtrar(b.dataset.filtro)));
$$("[data-ruta]").forEach((b) => b.addEventListener("click", () => {
  filtrar(b.dataset.ruta);
  $("#indice").scrollIntoView({ behavior: "smooth" });
}));

// citas
let cita = 0;
$$("[data-paso]").forEach((b) => b.addEventListener("click", () => {
  const q = $$("[data-cita]");
  cita = (cita + Number(b.dataset.paso) + q.length) % q.length;
  q.forEach((el, i) => (el.hidden = i !== cita));
  $("[data-contador]").textContent = `${cita + 1} / ${q.length}`;
}));

// mini pódcast
const audio = $("audio");
if (audio) {
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const pintar = () => {
    const total = audio.duration || 1712;
    $("[data-tiempo]").textContent = `${mmss(audio.currentTime)} / ${mmss(total)}`;
    $$("[data-barra]").forEach((el, i) => (el.style.background = i / 56 <= audio.currentTime / total ? "var(--gold2)" : "rgba(201,168,76,.4)"));
  };
  const estado = () => {
    const on = !audio.paused;
    $("[data-podcast] > div").classList.toggle("playing", on);
    const icono = $('[data-play="icono"]');
    icono.setAttribute("aria-label", on ? "Pausar el mini pódcast" : "Reproducir el mini pódcast");
    icono.textContent = on ? "❚❚" : "▶";
    $('[data-play="texto"]').textContent = on ? "Pausar el pódcast" : "Escuchar el pódcast";
  };
  $$("[data-play]").forEach((b) => b.addEventListener("click", () => (audio.paused ? audio.play() : audio.pause())));
  ["play", "pause", "ended"].forEach((e) => audio.addEventListener(e, estado));
  ["timeupdate", "loadedmetadata"].forEach((e) => audio.addEventListener(e, pintar));
  $("[data-volumen]").addEventListener("input", (e) => (audio.volume = e.target.value));
  const onda = $("[data-barra]").parentElement;
  onda.style.cursor = "pointer";
  onda.addEventListener("click", (e) => {
    const r = onda.getBoundingClientRect();
    if (audio.duration) audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
  });
}


// visor de imágenes
if (window.GLightbox) GLightbox({ selector: ".glightbox" });

// viento de arena entre portada y capítulos
$$('a[href^="capitulo-"], a[href^="index.html"]').forEach((a) => a.addEventListener("click", (e) => {
  if (!window.arena || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  window.arena(() => { sessionStorage.setItem("arena", "1"); location.href = a.href; });
}));
if (window.arena && sessionStorage.getItem("arena")) {
  sessionStorage.removeItem("arena");
  window.arena(null);
}
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });

// alto de la cabecera para fijar la barra de capítulo debajo
const cab = () => document.documentElement.style.setProperty("--cab", $("header").offsetHeight + "px");
addEventListener("resize", cab);
addEventListener("load", cab);
cab();

// filtro de la lista lateral: oculta
$$("[data-lado]").forEach((b) => b.addEventListener("click", () => {
  const f = b.dataset.lado;
  $$("[data-lado]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  $$("[data-lado-ruta]").forEach((li) => (li.hidden = f !== "TODOS" && li.dataset.ladoRuta !== f));
}));
