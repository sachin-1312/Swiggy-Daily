import {defineConfig} from '@playwright/test';
import {loadEnvConfig} from '@next/env';
loadEnvConfig(process.cwd());
const baseURL=process.env.APP_BASE_URL??'http://localhost:3000';
export default defineConfig({testDir:'tests/browser',workers:1,timeout:60000,use:{baseURL,trace:'retain-on-failure'},webServer:{command:'npm run dev',url:baseURL,reuseExistingServer:true,timeout:120000}});
