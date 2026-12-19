const productionHosts = new Set([
  'hal9000movies.vercel.app',
  'hal9000-chus-agenda.vercel.app',
  'hal9000-git-main-chus-agenda.vercel.app',
]);

export function shouldStartSentry({ productionBuild, deploymentEnv, location }) {
  // A local preview can be a production-mode build too. Require a public
  // production hostname, even when Vercel system variables are not exposed.
  return productionBuild === true
    && (!deploymentEnv || deploymentEnv === 'production')
    && location?.protocol === 'https:'
    && productionHosts.has(location.hostname);
}
