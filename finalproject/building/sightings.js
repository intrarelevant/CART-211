const COUNT = 7;
const IMAGES = Array.from({ length: COUNT }, (_, i) =>
  `cameras/asset_${String(i + 1).padStart(2, '0')}.jpeg`
);
const PAPER = '#F7ECE1';
const SHRINK_TO_FIT = true;
const NATIVE_PIXELS = true;
const WHEEL_STEP = 300;
const TOUCH_STEP = 250;
const KEYS = [
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'PageUp', 'PageDown', ' ',
];
const MIN_INTERVAL_MS = 300;
const ONLY_WHEN_VISIBLE = true;

const cache = {};      // path -> loaded p5.Image, so each file loads only once
let current = null;    // the image currently on screen
let lastPath = null;   // used to avoid showing the same image twice in a row
let progress = 0;      // 0..1 meter filled by wheel / touch / keys
let lastChangeTime = 0;
let canvasVisible = true;

function setup() {
  const holder = document.getElementById('flood-canvas');
  const cnv = createCanvas(holder.clientWidth, holder.clientHeight);
  cnv.parent(holder);

  // Fires only for clicks/taps on the canvas itself, not elsewhere on the page
  cnv.mousePressed(showRandomImage);

  noLoop();            // only redraw when something changes
  showRandomImage();   // show one on page load

  setupVisibility(holder);
  setupInput();
}

// Track whether the canvas is on screen
function setupVisibility(holder) {
  if (!ONLY_WHEN_VISIBLE) return;
  new IntersectionObserver(([entry]) => {
    canvasVisible = entry.isIntersecting;
    progress = 0;   // start fresh each time it appears
  }).observe(holder);
}

// Every input source ends up here. "fraction" is how much of one
// full change the movement is worth (1 = change immediately).
function advance(fraction) {
  if (ONLY_WHEN_VISIBLE && !canvasVisible) return;

  progress = min(progress + fraction, 1);   // capped, so a long spin doesn't "bank" extra changes

  const now = millis();
  if (progress >= 1 && now - lastChangeTime >= MIN_INTERVAL_MS) {
    progress = 0;
    lastChangeTime = now;
    showRandomImage();
  }
}

// Mouse wheel / trackpad. p5 calls this on every wheel event.
// Returning nothing (not false) lets the page keep scrolling normally.
function mouseWheel(event) {
  advance(abs(event.delta) / WHEEL_STEP);
}

// Touch and keyboard use native listeners. All are passive, so they
// never block normal page scrolling.
function setupInput() {
  // --- Touch: add up finger travel in any direction ---
  let lastX = 0;
  let lastY = 0;

  window.addEventListener('touchstart', (e) => {
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    advance((abs(t.clientX - lastX) + abs(t.clientY - lastY)) / TOUCH_STEP);
    lastX = t.clientX;
    lastY = t.clientY;
  }, { passive: true });

  // --- Keyboard ---
  window.addEventListener('keydown', (e) => {
    if (!KEYS.includes(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;   // leave browser shortcuts alone

    // Don't react while typing in a form field
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;

    advance(1);
  });
}

function draw() {
  blendMode(BLEND);         // reset first, so the background paints normally
  background(PAPER);

  if (current) {
    // MULTIPLY: result = image x canvas.
    // White pixels become the canvas color; black stays black.
    blendMode(MULTIPLY);
    drawNative(current);
    blendMode(BLEND);
  }
}

// Pick a random path, different from the last one when possible
function showRandomImage() {
  let path;
  do {
    path = random(IMAGES);
  } while (path === lastPath && IMAGES.length > 1);
  lastPath = path;

  if (cache[path]) {
    current = cache[path];
    redraw();
    return;
  }

  // Load on demand so the page doesn't download every image up front
  loadImage(
    path,
    (img) => {
      cache[path] = img;
      if (path === lastPath) {   // ignore a slow load that is no longer the latest pick
        current = img;
        redraw();
      }
    },
    () => console.warn('Could not load', path)
  );
}

// Draw centered at native resolution; only ever scales DOWN, never up
function drawNative(img) {
  // Size of one image pixel in CSS pixels
  const unit = NATIVE_PIXELS ? 1 / pixelDensity() : 1;
  let w = img.width * unit;
  let h = img.height * unit;

  if (SHRINK_TO_FIT) {
    const s = min(1, width / w, height / h);   // capped at 1: no upscaling
    w *= s;
    h *= s;
  }

  // Snap to whole device pixels so edges stay crisp
  const d = pixelDensity();
  const x = round(((width - w) / 2) * d) / d;
  const y = round(((height - h) / 2) * d) / d;
  image(img, x, y, w, h);
}

function windowResized() {
  const holder = document.getElementById('flood-canvas');
  resizeCanvas(holder.clientWidth, holder.clientHeight);
  redraw();
}
