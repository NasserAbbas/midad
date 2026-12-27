import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.midad.vocab',
  appName: 'مداد',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#1E3A5F',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_midad',
      iconColor: '#E2B25A',
    },
  },
};

export default config;
