import { useEffect, useRef } from 'react';

/**
 * Requests a Screen Wake Lock while `enabled` is true so court-side tablets/phones
 * do not dim or lock mid-match. Silently falls back if unsupported or not HTTPS.
 */
export function useWakeLock(enabled: boolean): void {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      try {
        if (document.visibilityState !== 'visible' || cancelled) return;
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await lock.release();
          return;
        }
        sentinelRef.current = lock;
      } catch {
        // Wake Lock may fail on non-HTTPS or low-power mode — ignore gracefully
      }
    };

    acquire();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        acquire();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, [enabled]);
}
