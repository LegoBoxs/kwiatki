import "./style.css";
import { BouquetScene } from "./scene/BouquetScene.js";

/* =========================================================
   Licznik: 5 września 2026, 00:00 czasu polskiego (UTC+2)
   ========================================================= */
const START_DATE = new Date("2026-09-05T00:00:00+02:00");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const counterEl = document.getElementById("counter");
const unitConfigs = [
  { id: "unit-days", key: "days", minLength: 3 },
  { id: "unit-hours", key: "hours", minLength: 2 },
  { id: "unit-minutes", key: "minutes", minLength: 2 },
  { id: "unit-seconds", key: "seconds", minLength: 2 },
];

const units = unitConfigs.map((config) => {
  const element = document.getElementById(config.id);
  return { ...config, element, slots: [], current: null };
});

function createDigitFace(char, entering, delay = 0) {
  const face = document.createElement("span");
  face.className = "digit-face" + (entering ? " is-entering" : "");
  face.textContent = char;
  if (entering) face.style.animationDelay = `${delay}ms`;
  return face;
}

function renderUnit(unit, value, animate = true) {
  const next = String(value);
  const old = unit.current;

  // Pierwsze wypełnienie albo zmiana liczby cyfr – budujemy slot od nowa.
  if (old === null || old.length !== next.length) {
    unit.element.textContent = "";
    unit.slots = [];
    const padded = next.padStart(unit.minLength, "0");
    [...padded].forEach((char, i) => {
      const slot = document.createElement("span");
      slot.className = "digit-slot";
      const face = createDigitFace(char, old !== null && animate, i * 45);
      slot.appendChild(face);
      unit.element.appendChild(slot);
      unit.slots.push({ slot, face, char });
    });
    // Nadmiarowe cyfry (np. dni >= 1000) też mają klasę slotu.
    unit.current = next;
    return;
  }

  [...next].forEach((char, i) => {
    const slotData = unit.slots[i];
    if (!slotData || slotData.char === char) return;

    slotData.face.classList.remove("is-entering");
    slotData.face.classList.add("is-leaving");
    const leaving = slotData.face;
    window.setTimeout(() => leaving.remove(), 640);

    const entering = createDigitFace(char, true, 0);
    entering.classList.add("is-entering");
    slotData.slot.appendChild(entering);
    slotData.face = entering;
    slotData.char = char;
  });
  unit.current = next;
}

function updateCounter(animate = true) {
  const diff = Math.max(0, Date.now() - START_DATE.getTime());
  const totalSeconds = Math.floor(diff / 1000);
  const values = {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };

  units.forEach((unit) => {
    const value = values[unit.key];
    const padded = unit.key === "days" ? String(value).padStart(3, "0") : String(value).padStart(2, "0");
    if (unit.current === null) {
      renderUnit(unit, padded, false);
    } else if (unit.current !== padded) {
      renderUnit(unit, padded, animate);
    }
  });

  counterEl.setAttribute(
    "aria-label",
    `Od 5 września 2026 minęło ${values.days} dni, ${values.hours} godzin, ${values.minutes} minut i ${values.seconds} sekund`
  );
}

updateCounter(false);
// Częstsze sprawdzanie niż 1 s gwarantuje, że zmiana sekundy jest natychmiast widoczna.
window.setInterval(() => updateCounter(true), 200);

/* =========================================================
   Efekt maszyny do pisania
   ========================================================= */
function typeText(element, text, { speed = 80, startDelay = 0, onDone } = {}) {
  if (reducedMotion) {
    element.textContent = text;
    onDone?.();
    return;
  }
  let index = 0;
  const step = () => {
    if (index <= text.length) {
      element.textContent = text.slice(0, index);
      index += 1;
      const pause = text[index - 1] === " " ? speed + 60 : speed;
      window.setTimeout(step, pause);
    } else {
      onDone?.();
    }
  };
  window.setTimeout(step, startDelay);
}

const openingTyped = document.getElementById("openingTyped");
const loveTyped = document.getElementById("loveTyped");
const loveCaret = document.getElementById("loveCaret");
const heartTrigger = document.getElementById("heartTrigger");

let introStarted = false;
function startIntroText() {
  if (introStarted) return;
  introStarted = true;

  typeText(openingTyped, "Real flowers die. These don't.", {
    speed: 46,
    startDelay: 900,
  });

  typeText(loveTyped, "You're forever", {
    speed: 92,
    startDelay: 2300,
    onDone: () => {
      loveCaret.classList.add("is-done");
      window.setTimeout(() => heartTrigger.classList.add("is-visible"), 180);
    },
  });
}

/* =========================================================
   Animowane serduszka
   ========================================================= */
const heartsLayer = document.getElementById("heartsLayer");
const heartColors = ["#ff5d99", "#ff85b3", "#ff3c81", "#ffb1cd", "#e02a6e", "#ffd0e0"];
let heartSvgId = 0;

function spawnHearts(originRect, count = 14) {
  if (!originRect) return;
  const centerX = originRect.left + originRect.width / 2;
  const centerY = originRect.top + originRect.height / 2;

  for (let i = 0; i < count; i++) {
    const size = 12 + Math.random() * 22 + (i === 0 ? 7 : 0);
    const left = centerX + (Math.random() - 0.5) * originRect.width * 0.9;
    const top = centerY + (Math.random() - 0.5) * originRect.height * 0.7;
    const drift = (Math.random() - 0.5) * 230;
    const rise = 130 + Math.random() * 200;
    const rotation = (Math.random() - 0.5) * 70;
    const color = heartColors[Math.floor(Math.random() * heartColors.length)];
    const gradientId = `miniHeart${heartSvgId++}`;

    const el = document.createElement("span");
    el.className = "floating-heart";
    el.innerHTML = `<svg viewBox="0 0 32 29" width="${size}" height="${size * 0.92}" aria-hidden="true"><defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0eb"/><stop offset=".45" stop-color="${color}"/><stop offset="1" stop-color="${color}"/></linearGradient></defs><path d="M16 27.2S1.8 18.6 1.8 8.9C1.8 4.4 5.3 1 9.3 1c2.7 0 5.2 1.4 6.7 3.7C17.5 2.4 20 1 22.7 1c4 0 7.5 3.4 7.5 7.9 0 9.7-14.2 18.3-14.2 18.3Z" fill="url(#${gradientId})"/><path d="M8.2 5.2c-1.6.8-2.6 2.4-2.6 4.1" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.3" stroke-linecap="round"/></svg>`;
    heartsLayer.appendChild(el);

    if (reducedMotion || typeof el.animate !== "function") {
      el.style.transform = `translate(${left + drift * 0.5}px, ${top - rise * 0.6}px) translate(-50%, -50%)`;
      el.style.opacity = "0.9";
      window.setTimeout(() => {
        el.style.transition = "opacity 0.8s ease";
        el.style.opacity = "0";
        window.setTimeout(() => el.remove(), 900);
      }, 1000 + i * 50);
      continue;
    }

    const animation = el.animate(
      [
        {
          transform: `translate(${left}px, ${top}px) translate(-50%, -50%) scale(.25) rotate(0deg)`,
          opacity: 0,
        },
        {
          transform: `translate(${left + drift * 0.28}px, ${top - rise * 0.38}px) translate(-50%, -50%) scale(1.08) rotate(${rotation * 0.35}deg)`,
          opacity: 1,
          offset: 0.2,
        },
        {
          transform: `translate(${left + drift * 0.72}px, ${top - rise * 0.8}px) translate(-50%, -50%) scale(.9) rotate(${rotation * 0.8}deg)`,
          opacity: 0.9,
          offset: 0.65,
        },
        {
          transform: `translate(${left + drift}px, ${top - rise}px) translate(-50%, -50%) scale(.55) rotate(${rotation}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 1700 + Math.random() * 1200,
        delay: i * 42,
        easing: "cubic-bezier(.16, .62, .3, 1)",
        fill: "forwards",
      }
    );
    animation.onfinish = () => el.remove();
  }
}

heartTrigger.addEventListener("click", () => {
  spawnHearts(heartTrigger.getBoundingClientRect(), 15);
});

/* =========================================================
   Ukryta wiadomość
   ========================================================= */
const letterOverlay = document.getElementById("letterOverlay");
const letter = letterOverlay.querySelector(".letter");
let lastFocusedBeforeLetter = null;
let letterHeartsTimer = 0;

// Serduszka lecą bez przerwy, dopóki list jest otwarty.
function startLetterHearts() {
  stopLetterHearts();
  if (reducedMotion) {
    spawnHearts(letter.getBoundingClientRect(), 10);
    return;
  }
  const pulse = () => {
    spawnHearts(letter.getBoundingClientRect(), 5);
    letterHeartsTimer = window.setTimeout(pulse, 520);
  };
  letterHeartsTimer = window.setTimeout(pulse, 360);
}

function stopLetterHearts() {
  window.clearTimeout(letterHeartsTimer);
  letterHeartsTimer = 0;
}

function openLetter() {
  if (letterOverlay.classList.contains("is-open")) return;
  lastFocusedBeforeLetter = document.activeElement;
  letterOverlay.classList.add("is-open");
  letterOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("has-interacted");
  window.setTimeout(() => letter.focus({ preventScroll: true }), 120);
  startLetterHearts();
}

function closeLetter() {
  if (!letterOverlay.classList.contains("is-open")) return;
  stopLetterHearts();
  letterOverlay.classList.remove("is-open");
  letterOverlay.setAttribute("aria-hidden", "true");
  if (lastFocusedBeforeLetter && typeof lastFocusedBeforeLetter.focus === "function") {
    lastFocusedBeforeLetter.focus({ preventScroll: true });
  }
}

letterOverlay.querySelectorAll("[data-close-letter]").forEach((el) => {
  el.addEventListener("click", closeLetter);
});

document.addEventListener("keydown", (event) => {
  if (!letterOverlay.classList.contains("is-open")) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeLetter();
    return;
  }
  if (event.key === "Tab") {
    const focusable = [...letter.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.hasAttribute("disabled")
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === letter)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

/* =========================================================
   Muzyka (nagranie z przesłanego wideo). Gra od razu po wejściu;
   jeśli przeglądarka blokuje dźwięk bez kliknięcia, włącza się
   przy pierwszym dotknięciu strony.
   ========================================================= */
const soundToggle = document.getElementById("soundToggle");
const soundLabel = soundToggle.querySelector(".sound-toggle__label");
const audio = new Audio("audio/music.mp3");
audio.loop = true;
audio.preload = "auto";
audio.volume = 0;

let soundFadeFrame = 0;
let soundOn = false;
let soundStarting = false;
let soundGesture = false;

function fadeAudio(targetVolume, duration, onDone) {
  cancelAnimationFrame(soundFadeFrame);
  const startVolume = audio.volume;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    const eased = p * p * (3 - 2 * p);
    audio.volume = startVolume + (targetVolume - startVolume) * eased;
    if (p < 1) soundFadeFrame = requestAnimationFrame(step);
    else onDone?.();
  };
  soundFadeFrame = requestAnimationFrame(step);
}

function setSoundUi(on) {
  soundOn = on;
  soundToggle.classList.toggle("is-playing", on);
  soundToggle.setAttribute("aria-pressed", String(on));
  soundToggle.setAttribute("aria-label", on ? "Wyłącz muzykę" : "Włącz muzykę");
  if (soundLabel) soundLabel.textContent = on ? "Wycisz" : "Muzyka";
}

async function startSound() {
  if (soundOn) return;
  if (soundStarting) {
    // Próba trwa – zapamiętujemy gest, żeby ponowić ją od razu po błędzie.
    soundGesture = true;
    return;
  }
  soundStarting = true;
  try {
    audio.volume = 0;
    await audio.play();
    soundStarting = false;
    soundGesture = false;
    if (!soundOn) {
      setSoundUi(true);
      fadeAudio(0.62, 900);
      removeUnlockListeners();
    }
  } catch (error) {
    soundStarting = false;
    // Autoodtwarzanie zablokowane – próbujemy jeszcze raz, jeśli gest
    // pojawił się w trakcie, albo czekamy na kolejne dotknięcie.
    if (soundGesture) {
      soundGesture = false;
      window.setTimeout(() => {
        if (!soundOn) startSound();
      }, 40);
    }
  }
}

function removeUnlockListeners() {
  window.removeEventListener("pointerdown", unlockSound, true);
  window.removeEventListener("pointerup", unlockSound, true);
  window.removeEventListener("click", unlockSound, true);
  window.removeEventListener("keydown", unlockSound, true);
  window.removeEventListener("touchstart", unlockSound, true);
  window.removeEventListener("touchend", unlockSound, true);
  window.removeEventListener("scroll", unlockSound, true);
}

function unlockSound(event) {
  if (event.target instanceof Element && event.target.closest("#soundToggle")) return;
  if (!soundOn) startSound();
}

// Próba włączenia od razu. Jeśli przeglądarka ją odrzuci,
// dźwięk rusza przy pierwszym kliknięciu lub dotknięciu.
startSound();
window.addEventListener("pointerdown", unlockSound, true);
window.addEventListener("pointerup", unlockSound, true);
window.addEventListener("click", unlockSound, true);
window.addEventListener("keydown", unlockSound, true);
window.addEventListener("touchstart", unlockSound, { capture: true, passive: true });
window.addEventListener("touchend", unlockSound, { capture: true, passive: true });
window.addEventListener("scroll", unlockSound, { capture: true, passive: true });

soundToggle.addEventListener("click", () => {
  if (!soundOn) {
    startSound();
  } else {
    setSoundUi(false);
    fadeAudio(0, 320, () => audio.pause());
  }
});

audio.addEventListener("error", () => setSoundUi(false));

/* =========================================================
   Scena 3D
   ========================================================= */
const canvas = document.getElementById("bouquet-canvas");
const loader = document.getElementById("loader");

function revealPage() {
  document.body.classList.add("is-ready");
  loader.classList.add("is-done");
  window.setTimeout(() => loader.remove(), 1200);
  startIntroText();
}

async function boot() {
  try {
    await Promise.race([document.fonts.ready, new Promise((resolve) => window.setTimeout(resolve, 1400))]);
  } catch (error) {
    // Brak dostępu do Font Loading API nie blokuje sceny.
  }

  let scene;
  try {
    scene = new BouquetScene(canvas, {
      onFirstFrame: revealPage,
      onTagClick: () => openLetter(),
      onBloom: () => document.body.classList.add("has-interacted"),
    });
    window.__bouquetScene = scene;
    scene.start();
  } catch (error) {
    console.error("Nie udało się uruchomić sceny 3D:", error);
    revealPage();
    canvas.style.display = "none";
    const note = document.createElement("p");
    note.className = "fallback-note";
    note.textContent = "Aby zobaczyć kwiaty 3D, otwórz stronę w przeglądarce z obsługą WebGL.";
    document.getElementById("stage").appendChild(note);
  }
}

boot();
