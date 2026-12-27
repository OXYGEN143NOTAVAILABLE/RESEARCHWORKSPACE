// Synchronous user ID read from Supabase localStorage session.
// Safe to call at module load time — session is persisted before any component renders.
// On sign-out, window.location.href reload resets this to 'anon'.
function getStoredUserId(): string {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('sb-') && key.endsWith('-auth-token')) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const { user } = JSON.parse(raw);
          return user?.id ?? 'anon';
        }
      }
    }
  } catch {}
  return 'anon';
}

export const userId: string = getStoredUserId();
