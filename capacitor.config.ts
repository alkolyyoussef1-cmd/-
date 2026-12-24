import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tomox.app',
  appName: 'TOMOX',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
