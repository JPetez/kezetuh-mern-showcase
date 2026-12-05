/* Order alarms on this device (sound + notification), and installing the Studio as an app. Same as the live Studio. */
let audio = null, installPrompt = null;
export let alarmsOn = false;

addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

export async function enableAlarm() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (C) { audio ||= new C(); await audio.resume(); }
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  alarmsOn = true;
}

/* Three soft chimes. */
export function sound() {
  if (!audio) return;
  const t = audio.currentTime;
  for (let i = 0; i < 3; i++) {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = i % 2 ? 784 : 659;
    gain.gain.setValueAtTime(0, t + i * 0.35);
    gain.gain.linearRampToValueAtTime(0.17, t + i * 0.35 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.35 + 0.29);
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(t + i * 0.35); osc.stop(t + i * 0.35 + 0.3);
  }
}

/* Shows the browser's install prompt when it offered one; false when it did not. */
export async function installApp() {
  if (!installPrompt) return false;
  await installPrompt.prompt();
  installPrompt = null;
  return true;
}

/* A notification on this device (through the app's service worker when it has one). */
let sw = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').then(r => { sw = r; }).catch(() => {});
export async function notifyDevice(title, body, tag) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = sw || (await navigator.serviceWorker?.ready);
      if (reg) await reg.showNotification(title, { body, tag, requireInteraction: true, icon: '/app-icon.svg' });
      else new Notification(title, { body, tag });
    } catch {}
  }
}
