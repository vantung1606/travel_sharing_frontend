const STORAGE_KEYS = {
  notifAlerts: 'wayfare_pref_notif_alerts',
  chatAlerts: 'wayfare_pref_chat_alerts',
  autoplayVideo: 'wayfare_pref_autoplay_video',
};

const DEFAULT_PREFS = {
  notifAlerts: true,
  chatAlerts: true,
  autoplayVideo: true,
};

function readFromStorage() {
  try {
    return {
      notifAlerts: localStorage.getItem(STORAGE_KEYS.notifAlerts) !== 'false',
      chatAlerts: localStorage.getItem(STORAGE_KEYS.chatAlerts) !== 'false',
      autoplayVideo: localStorage.getItem(STORAGE_KEYS.autoplayVideo) !== 'false',
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

let currentPrefs = readFromStorage();
const listeners = new Set();

function notify() {
  const snapshot = { ...currentPrefs };
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export const appPreferences = {
  get() {
    return { ...currentPrefs };
  },

  set(key, value) {
    if (!(key in STORAGE_KEYS)) return;
    currentPrefs = { ...currentPrefs, [key]: Boolean(value) };
    try {
      localStorage.setItem(STORAGE_KEYS[key], String(Boolean(value)));
    } catch {
      // ignore storage errors
    }
    notify();
  },

  subscribe(listener) {
    listeners.add(listener);
    listener({ ...currentPrefs });
    return () => {
      listeners.delete(listener);
    };
  },
};

