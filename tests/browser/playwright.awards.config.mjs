import base from './playwright.config.mjs'

export default {
  ...base,
  testMatch: '**/award-predictions.live.mjs',
  webServer: {
    ...base.webServer,
    command: base.webServer.command.replace('VITE_SUPABASE_URL=', 'VITE_AWARD_PREDICTIONS_LIVE=true VITE_SUPABASE_URL=')
  }
}
