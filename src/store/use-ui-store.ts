import { create } from 'zustand';

/**
 * UI-only state. Server state lives in TanStack Query; identity and
 * permissions live in the session context.
 */
interface UiState {
  /**
   * Set when the API layer reports that the refresh token is gone. The sign-in
   * screen reads it to explain why the user was returned there; it is cleared
   * when a new sign-in starts.
   */
  sessionExpired: boolean;
  markSessionExpired: () => void;
  clearSessionExpired: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  sessionExpired: false,
  markSessionExpired: () => set({ sessionExpired: true }),
  clearSessionExpired: () => set({ sessionExpired: false }),
}));
