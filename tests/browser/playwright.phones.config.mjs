import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config.mjs'

// Perfiles de navegador táctil. Las pruebas nativas requieren dispositivos o simuladores.
export default defineConfig({
  ...base,
  testMatch: [base.testMatch, '**/phones.touch.mjs'],
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 15'], browserName: 'webkit' } },
    { name: 'pixel-chromium', use: { ...devices['Pixel 7'], browserName: 'chromium' } }
  ]
})
