import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  clearGoogleAccessToken,
  disconnectGoogleWorkspace,
  initGoogleAuth,
  signInWithGoogleWorkspace,
} from '../lib/googleAuth';
import { GoogleApiError } from '../lib/googleWorkspaceApi';

interface GoogleWorkspaceContextValue {
  googleUser: User | null;
  accessToken: string | null;
  isChecking: boolean;
  isConnected: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  clearNotice: () => void;
  connect: () => Promise<{ user: User; accessToken: string } | null>;
  disconnect: () => Promise<void>;
  handleApiError: (error: unknown) => string;
}

const GoogleWorkspaceContext = createContext<GoogleWorkspaceContextValue | null>(null);

export function GoogleWorkspaceProvider({ children }: { children: ReactNode }) {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setIsChecking(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setIsChecking(false);
      },
    );
    return unsubscribe;
  }, []);

  const connect = useCallback(async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogleWorkspace();
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
      return result;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthNotice('Sign-in was cancelled before finishing. Click Sign in with Google whenever you are ready.');
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice('Your browser blocked the Google sign-in window. Please allow pop-ups for this site and try again.');
      } else {
        setAuthNotice(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await disconnectGoogleWorkspace();
    } finally {
      clearGoogleAccessToken();
      setGoogleUser(null);
      setAccessToken(null);
      setAuthNotice(null);
    }
  }, []);

  const handleApiError = useCallback((error: unknown): string => {
    if (error instanceof GoogleApiError && error.status === 401) {
      clearGoogleAccessToken();
      setAccessToken(null);
      setAuthNotice('Your Google session expired. Sign in with Google again to continue.');
      return 'Your Google session expired. Please reconnect.';
    }
    return error instanceof Error ? error.message : 'Could not complete the Google Workspace request.';
  }, []);

  return (
    <GoogleWorkspaceContext.Provider
      value={{
        googleUser,
        accessToken,
        isChecking,
        isConnected: Boolean(googleUser && accessToken),
        isSigningIn,
        authNotice,
        clearNotice: () => setAuthNotice(null),
        connect,
        disconnect,
        handleApiError,
      }}
    >
      {children}
    </GoogleWorkspaceContext.Provider>
  );
}

export function useGoogleWorkspace(): GoogleWorkspaceContextValue {
  const ctx = useContext(GoogleWorkspaceContext);
  if (!ctx) {
    throw new Error('useGoogleWorkspace must be used inside GoogleWorkspaceProvider.');
  }
  return ctx;
}
