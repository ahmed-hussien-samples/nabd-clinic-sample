/**
 * ONE FILE TO RE-SKIN THE PRODUCT.
 *
 * Change the brand block, the palette, the default language or the module
 * switches here and the whole app follows: navigation, routes, titles,
 * logos, colours, direction and formatting.
 */
export type Language = 'en' | 'ar';
export type ModuleKey =
  | 'dashboard'
  | 'appointments'
  | 'patients'
  | 'records'
  | 'billing'
  | 'staff'
  | 'services'
  | 'settings';

export const appConfig = {
  brand: {
    name: 'Nabd',
    nameAr: 'نبض',
    product: 'Clinic',
    productAr: 'العيادة',
    tagline: 'Appointments, patient records and billing in one place',
    taglineAr: 'المواعيد والملفات الطبية والفواتير في مكان واحد',
    logoMark: import.meta.env.BASE_URL + 'logo-mark.svg',
    supportEmail: 'hello@nabdclinic.example',
  },

  /** Solid colours only. Values are HSL channels, applied as CSS variables. */
  theme: {
    light: {
      primary: '174 72% 26%',
      primaryForeground: '0 0% 100%',
      primarySoft: '174 60% 95%',
      accent: '174 55% 93%',
      accentForeground: '174 72% 20%',
      background: '40 24% 98%',
      ring: '174 72% 26%',
    },
    dark: {
      primary: '174 55% 45%',
      primaryForeground: '200 30% 8%',
      primarySoft: '174 40% 16%',
      accent: '174 35% 18%',
      accentForeground: '174 60% 82%',
      background: '200 22% 7%',
      ring: '174 55% 45%',
    },
    radius: '0.75rem',
  },

  locale: {
    default: 'en' as Language,
    supported: ['en', 'ar'] as Language[],
    rtl: ['ar'] as Language[],
    direction: { en: 'ltr', ar: 'rtl' } as Record<Language, 'ltr' | 'rtl'>,
  },

  currency: { code: 'EGP', symbol: 'EGP', locale: 'en-EG' },

  /** Turn a module off and its nav item, route and dashboard shortcuts disappear. */
  modules: {
    dashboard: true,
    appointments: true,
    patients: true,
    records: true,
    billing: true,
    staff: true,
    services: true,
    settings: true,
  } as Record<ModuleKey, boolean>,

  /** Which modules each role can reach. The API enforces the same rules. */
  roleModules: {
    admin: ['dashboard', 'appointments', 'patients', 'records', 'billing', 'staff', 'services', 'settings'],
    doctor: ['dashboard', 'appointments', 'patients', 'records'],
    receptionist: ['dashboard', 'appointments', 'patients', 'billing'],
  } as Record<string, ModuleKey[]>,

  sample: {
    enabled: true,
    label: 'Sample data',
    labelAr: 'بيانات تجريبية',
    note: 'Demo clinic with fictional patients. Do not enter real medical information.',
    noteAr: 'عيادة تجريبية ببيانات مرضى افتراضية. لا تُدخل بيانات طبية حقيقية.',
  },

  /** Booking grid granularity, in minutes. */
  slotMinutes: 15,
};

export type AppConfig = typeof appConfig;
