/**
 * Mobile i18n runtime.
 *
 * English is the default and the fallback. The saved preference lives in
 * AsyncStorage (`poms.language`), which is never cleared by sign-out, so the
 * choice survives app restarts and logout/login. `initI18n()` is awaited by
 * the root layout before the signed-in shell renders, so there is no flash of
 * the wrong language.
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import bnAudit from '@/locales/bn/audit.json';
import bnAuthentication from '@/locales/bn/authentication.json';
import bnCommon from '@/locales/bn/common.json';
import bnDashboard from '@/locales/bn/dashboard.json';
import bnEmployees from '@/locales/bn/employees.json';
import bnInvitations from '@/locales/bn/invitations.json';
import bnNavigation from '@/locales/bn/navigation.json';
import bnOrders from '@/locales/bn/orders.json';
import bnProduction from '@/locales/bn/production.json';
import bnReports from '@/locales/bn/reports.json';
import bnSettings from '@/locales/bn/settings.json';
import bnStatuses from '@/locales/bn/statuses.json';
import bnTargets from '@/locales/bn/targets.json';
import bnUsers from '@/locales/bn/users.json';
import bnValidation from '@/locales/bn/validation.json';
import enAudit from '@/locales/en/audit.json';
import enAuthentication from '@/locales/en/authentication.json';
import enCommon from '@/locales/en/common.json';
import enDashboard from '@/locales/en/dashboard.json';
import enEmployees from '@/locales/en/employees.json';
import enInvitations from '@/locales/en/invitations.json';
import enNavigation from '@/locales/en/navigation.json';
import enOrders from '@/locales/en/orders.json';
import enProduction from '@/locales/en/production.json';
import enReports from '@/locales/en/reports.json';
import enSettings from '@/locales/en/settings.json';
import enStatuses from '@/locales/en/statuses.json';
import enTargets from '@/locales/en/targets.json';
import enUsers from '@/locales/en/users.json';
import enValidation from '@/locales/en/validation.json';

export type LanguageCode = 'en' | 'bn';

export const DEFAULT_LANGUAGE: LanguageCode = 'en';
export const SUPPORTED_LANGUAGES: readonly {
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
}[] = [
  { code: 'en', nativeLabel: 'English', englishLabel: 'English' },
  { code: 'bn', nativeLabel: 'বাংলা', englishLabel: 'Bengali' },
];

export const NAMESPACES = [
  'common',
  'navigation',
  'authentication',
  'validation',
  'statuses',
  'dashboard',
  'orders',
  'production',
  'targets',
  'employees',
  'users',
  'reports',
  'settings',
  'audit',
  'invitations',
] as const;

/** Shared with the web client so both platforms remember the same choice. */
const STORAGE_KEY = 'poms.language';

const resources = {
  en: {
    common: enCommon,
    navigation: enNavigation,
    authentication: enAuthentication,
    validation: enValidation,
    statuses: enStatuses,
    dashboard: enDashboard,
    orders: enOrders,
    production: enProduction,
    targets: enTargets,
    employees: enEmployees,
    users: enUsers,
    reports: enReports,
    settings: enSettings,
    audit: enAudit,
    invitations: enInvitations,
  },
  bn: {
    common: bnCommon,
    navigation: bnNavigation,
    authentication: bnAuthentication,
    validation: bnValidation,
    statuses: bnStatuses,
    dashboard: bnDashboard,
    orders: bnOrders,
    production: bnProduction,
    targets: bnTargets,
    employees: bnEmployees,
    users: bnUsers,
    reports: bnReports,
    settings: bnSettings,
    audit: bnAudit,
    invitations: bnInvitations,
  },
};

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return value === 'en' || value === 'bn';
}

void i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: ['en', 'bn'],
  defaultNS: 'common',
  ns: [...NAMESPACES],
  fallbackNS: 'common',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

async function persistLanguage(code: LanguageCode): Promise<void> {
  try {
    // Loaded lazily so pure-logic tests that import i18n never touch native
    // storage modules.
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    await AsyncStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Storage failure must never block the language change.
  }
}

i18n.on('languageChanged', (lng) => {
  if (isSupportedLanguage(lng)) void persistLanguage(lng);
});

let initPromise: Promise<void> | null = null;

/**
 * Load the persisted preference once, before the app renders.
 * A storage failure falls back to English and never blocks startup.
 */
export function initI18n(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (isSupportedLanguage(stored) && stored !== i18n.language) {
          await i18n.changeLanguage(stored);
        }
      } catch {
        // Keep the English default.
      }
    })();
  }
  return initPromise;
}

export function getLanguage(): LanguageCode {
  return isSupportedLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE;
}

/** Change the active language immediately; persistence happens in the listener. */
export async function changeLanguage(code: LanguageCode): Promise<void> {
  if (!isSupportedLanguage(code) || code === getLanguage()) return;
  await i18n.changeLanguage(code);
}

/** Locale used for Intl date/number formatting. English = en-GB. */
export function localeFor(language: LanguageCode = getLanguage()): string {
  return language === 'bn' ? 'bn-BD' : 'en-GB';
}

/** Reset the memoized init (tests only). */
export function resetI18nInitForTests(): void {
  initPromise = null;
}

export default i18n;
