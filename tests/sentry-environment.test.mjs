import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldStartSentry } from '../src/services/sentryEnvironment.js';

const site = new URL('https://hal9000movies.vercel.app/');
const defaults = { productionBuild: true, location: site };
const enabled = (overrides = {}) => shouldStartSentry({ ...defaults, ...overrides });

test('preserves monitoring on the public URLs with or without a Vercel build marker', () => {
  for (const host of ['hal9000movies.vercel.app', 'hal9000-chus-agenda.vercel.app', 'hal9000-git-main-chus-agenda.vercel.app']) {
    const location = new URL('https://' + host);
    assert.equal(enabled({ location, deploymentEnv: 'production' }), true);
    assert.equal(enabled({ location }), true);
  }
});

test('does not initialize on Vercel previews or unknown environments', () => {
  assert.equal(enabled({ deploymentEnv: 'preview' }), false);
  assert.equal(enabled({ deploymentEnv: 'development' }), false);
  assert.equal(enabled({ deploymentEnv: 'staging' }), false);
  assert.equal(enabled({ location: new URL('https://hal9000-git-branch-chus-agenda.vercel.app') }), false);
});

test('does not initialize on local, test or insecure URLs, even with a production build', () => {
  assert.equal(enabled({ productionBuild: false }), false);
  for (const url of ['http://localhost:5173', 'http://127.0.0.1:4173', 'https://localhost:4173', 'https://test.invalid', 'http://hal9000movies.vercel.app']) {
    assert.equal(enabled({ location: new URL(url), deploymentEnv: 'production' }), false);
  }
});
