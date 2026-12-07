/**
 * What an example artifact relies on, detected from its source.
 *
 * Each capability is a pattern over the page's HTML and scripts. They are
 * deliberately simple: the point is to find every example that touches an
 * API when that API changes or breaks, so a false positive is cheaper than a
 * miss. Libraries are recorded with their version, e.g. `lib:three@r128`.
 */

/** id → [what it means, pattern]. Order is the order they are listed in. */
export const CAPABILITIES = {
  storage: ['Saves data in localStorage', /\blocalStorage\b/],
  'storage-sync': ['Re-renders on storage events from other devices', /addEventListener\(\s*['"]storage['"]/],
  'theme-marker': ['Follows Jones’s html[data-relic-color-scheme] marker', /data-relic-color-scheme/],
  'theme-event': ['Listens for the reliccolorschemechange event', /reliccolorschemechange/],
  canvas: ['Draws on a 2D canvas', /getContext\(\s*['"]2d['"]/],
  webgl: ['Uses WebGL (directly or via three.js)', /getContext\(\s*['"](?:webgl2?|experimental-webgl)['"]|THREE\.WebGLRenderer/],
  svg: ['Builds SVG from script', /createElementNS\(\s*['"]http:\/\/www\.w3\.org\/2000\/svg['"]|<svg[\s>]/],
  animation: ['Animates with requestAnimationFrame', /requestAnimationFrame/],
  pointer: ['Handles pointer events (drag, draw, swipe)', /pointerdown|PointerEvent/],
  keyboard: ['Handles keyboard input', /addEventListener\(\s*['"]key(?:down|up|press)['"]/],
  audio: ['Makes sound with the Web Audio API', /AudioContext/],
  microphone: ['Records from the microphone', /getUserMedia\([^)]*audio|getUserMedia\(\s*\{\s*audio/],
  camera: ['Uses the camera', /getUserMedia\([^)]*video|facingMode/],
  'media-recorder': ['Records media with MediaRecorder', /\bMediaRecorder\b/],
  'speech-synthesis': ['Speaks with speechSynthesis', /speechSynthesis/],
  'speech-recognition': ['Listens with SpeechRecognition', /SpeechRecognition/],
  geolocation: ['Asks for the device location', /navigator\.geolocation/],
  motion: ['Reads device orientation or motion', /deviceorientation|devicemotion|DeviceOrientationEvent|DeviceMotionEvent/],
  vibration: ['Vibrates with navigator.vibrate', /navigator\.vibrate/],
  clipboard: ['Copies to the clipboard', /navigator\.clipboard/],
  share: ['Opens the share sheet', /navigator\.share\b/],
  fullscreen: ['Goes fullscreen', /requestFullscreen/],
  'wake-lock': ['Keeps the screen awake', /wakeLock/],
  notifications: ['Shows notifications', /\bNotification\b/],
  print: ['Prints (window.print / @media print)', /\bprint\(\)|@media print/],
  download: ['Saves a file with <a download>', /\.download\s*=|\sdownload[=\s>]/],
  'file-input': ['Opens files the user picks', /type=["']?file|FileReader|\.files\b/],
  dialogs: ['Uses alert/confirm/prompt dialogs', /\b(?:confirm|prompt|alert)\(/],
  iframe: ['Embeds an iframe', /<iframe|\.srcdoc\b/],
  worker: ['Runs a Web Worker', /new Worker\(/],
  network: ['Fetches from the network at runtime', /\bfetch\(|XMLHttpRequest|new WebSocket/],
  'reduced-motion': ['Honours prefers-reduced-motion', /prefers-reduced-motion/],
};

/** CDN libraries as recorded in `lib:<name>@<version>`. */
const LIBRARY = /<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/([^/]+)\/([^/]+)\//g;

/** Capabilities of one example's HTML, in CAPABILITIES order, then libraries. */
export function detectCapabilities(html) {
  const found = Object.entries(CAPABILITIES)
    .filter(([, [, pattern]]) => pattern.test(html))
    .map(([id]) => id);
  const libs = [...html.matchAll(LIBRARY)].map((m) => `lib:${m[1]}@${m[2]}`);
  return [...found, ...[...new Set(libs)].sort()];
}

/** Human description of a capability id, including `lib:` ones. */
export function describeCapability(id) {
  if (id.startsWith('lib:')) return `Loads ${id.slice(4).replace('@', ' ')} from cdnjs`;
  return CAPABILITIES[id]?.[0] ?? id;
}
