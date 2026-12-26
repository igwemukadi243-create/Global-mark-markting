export type PWAPlatformOS =
  | 'android'
  | 'ios'
  | 'ipados'
  | 'windows'
  | 'macos'
  | 'linux'
  | 'other';

export type PWABrowser =
  | 'chrome'
  | 'edge'
  | 'safari'
  | 'firefox'
  | 'samsung'
  | 'opera'
  | 'other';

export type PWAInstallStrategy =
  | 'already-installed'
  | 'native-prompt'
  | 'ios-safari'
  | 'ios-other-browser'
  | 'in-app-browser'
  | 'macos-safari'
  | 'firefox-android'
  | 'chromium-manual'
  | 'desktop-manual';

export interface PWAEnvironment {
  os: PWAPlatformOS;
  browser: PWABrowser;
  isMobile: boolean;
  isInAppBrowser: boolean;
  isStandalone: boolean;
  supportsServiceWorker: boolean;
  osLabel: string;
  browserLabel: string;
}

export function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches;
  const iosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const androidReferrer =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  return Boolean(mediaStandalone || iosStandalone || androidReferrer);
}

export function detectPWAEnvironment(): PWAEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'other',
      browser: 'other',
      isMobile: false,
      isInAppBrowser: false,
      isStandalone: false,
      supportsServiceWorker: false,
      osLabel: 'Appareil',
      browserLabel: 'Navigateur',
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const maxTouch = navigator.maxTouchPoints || 0;

  // OS detection (handles iPadOS 13+ reporting Macintosh with touch points)
  let os: PWAPlatformOS = 'other';
  if (/android/i.test(ua)) {
    os = 'android';
  } else if (/ipad/i.test(ua) || (/macintosh/i.test(ua) && maxTouch > 1)) {
    os = 'ipados';
  } else if (/iphone|ipod/i.test(ua)) {
    os = 'ios';
  } else if (/windows|win32|win64/i.test(ua)) {
    os = 'windows';
  } else if (/macintosh|mac os x/i.test(ua)) {
    os = 'macos';
  } else if (/linux/i.test(ua)) {
    os = 'linux';
  }

  // In-app browser (WhatsApp, Facebook, Instagram, TikTok, etc.)
  const isInAppBrowser =
    /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|BytedanceWebview|Musical_ly|TikTok|Line\/|Twitter|LinkedInApp/i.test(
      ua
    );

  // Browser detection (order matters because Chrome/Edge/Opera include Safari in UA)
  let browser: PWABrowser = 'other';
  if (/edg\/|edga\/|edgios\//i.test(ua)) {
    browser = 'edge';
  } else if (/samsungbrowser/i.test(ua)) {
    browser = 'samsung';
  } else if (/opr\/|opera/i.test(ua)) {
    browser = 'opera';
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'firefox';
  } else if (/crios|chrome/i.test(ua) && !/edg|opr|samsungbrowser/i.test(ua)) {
    browser = 'chrome';
  } else if (/safari/i.test(ua) && !/chrome|crios|fxios|edg|opr|android/i.test(ua)) {
    browser = 'safari';
  } else if (uaLower.includes('safari') && (os === 'ios' || os === 'ipados')) {
    browser = 'safari';
  }

  const osLabels: Record<PWAPlatformOS, string> = {
    android: 'Android',
    ios: 'iPhone',
    ipados: 'iPad',
    windows: 'Windows',
    macos: 'macOS',
    linux: 'Linux',
    other: 'Votre appareil',
  };

  const browserLabels: Record<PWABrowser, string> = {
    chrome: 'Chrome',
    edge: 'Microsoft Edge',
    safari: 'Safari',
    firefox: 'Firefox',
    samsung: 'Samsung Internet',
    opera: 'Opera',
    other: 'Votre navigateur',
  };

  return {
    os,
    browser,
    isMobile: os === 'android' || os === 'ios' || os === 'ipados',
    isInAppBrowser,
    isStandalone: detectStandaloneMode(),
    supportsServiceWorker: 'serviceWorker' in navigator,
    osLabel: osLabels[os],
    browserLabel: browserLabels[browser],
  };
}

export function resolveInstallStrategy(
  env: PWAEnvironment,
  hasNativePrompt: boolean,
  isInstalled: boolean
): PWAInstallStrategy {
  if (isInstalled || env.isStandalone) {
    return 'already-installed';
  }
  if (env.isInAppBrowser) {
    return 'in-app-browser';
  }
  if (hasNativePrompt) {
    return 'native-prompt';
  }
  if (env.os === 'ios' || env.os === 'ipados') {
    return env.browser === 'safari' ? 'ios-safari' : 'ios-other-browser';
  }
  if (env.os === 'macos' && env.browser === 'safari') {
    return 'macos-safari';
  }
  if (env.os === 'android' && env.browser === 'firefox') {
    return 'firefox-android';
  }
  if (
    env.browser === 'chrome' ||
    env.browser === 'edge' ||
    env.browser === 'samsung' ||
    env.browser === 'opera'
  ) {
    return 'chromium-manual';
  }
  return 'desktop-manual';
}

/**
 * Purges any dynamic runtime/session caches on logout without removing static app shell precaches.
 */
export async function clearPrivatePWACaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('caches' in window) {
      const names = await window.caches.keys();
      await Promise.all(
        names
          .filter(
            (name) =>
              !name.startsWith('workbox-precache') &&
              !name.startsWith('google-fonts') &&
              !name.startsWith('globalmark-public-assets')
          )
          .map((name) => window.caches.delete(name))
      );
    }
  } catch {
    // Ignore storage access errors in restricted private contexts
  }
}
