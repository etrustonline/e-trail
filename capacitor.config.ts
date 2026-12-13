// Hosted web shell pilot; native auth, deep links, privacy and app-store review still required.
import type { CapacitorConfig } from '@capacitor/cli';
const config:CapacitorConfig={appId:'online.etrust.tryonai',appName:'Try On AI',webDir:'dist',...(process.env.MOBILE_WEB_URL?{server:{url:process.env.MOBILE_WEB_URL,cleartext:false}}:{})};
export default config;
