import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function checkVisibility(mode, {
  env = process.env,
  request = fetch,
  delay = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  if (!['before', 'after'].includes(mode)) throw Error('Expected mode: before or after.');
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${env.GH_TOKEN}`,
  };
  let endpoint = env.PACKAGE_ENDPOINT;
  if (mode === 'before') {
    const owner = encodeURIComponent(env.GITHUB_REPOSITORY_OWNER);
    const account = await request(`${env.GITHUB_API_URL}/users/${owner}`, { headers });
    if (!account.ok) throw Error(`Cannot identify package owner: HTTP ${account.status}`);
    const kind = (await account.json()).type === 'Organization' ? 'orgs' : 'users';
    endpoint = `${env.GITHUB_API_URL}/${kind}/${owner}/packages/container/nodus-${env.COMPONENT}`;
  }
  if (!endpoint) throw Error('Package endpoint is required.');
  const attempts = mode === 'after' ? 6 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await request(endpoint, { headers });
    if (response.ok) {
      if ((await response.json()).visibility !== 'private') {
        throw Error(mode === 'before'
          ? 'Refusing to publish: existing package is not private.'
          : 'Published package is not private. Check package settings immediately.');
      }
      console.log('Private package visibility confirmed.');
      return endpoint;
    }
    if (response.status !== 404) throw Error(`Cannot verify package visibility: HTTP ${response.status}`);
    if (mode === 'before') {
      console.log('No accessible existing package. New GHCR packages are private by default.');
      return endpoint;
    }
    if (attempt < attempts - 1) await delay(2000);
  }
  throw Error('Package visibility could not be verified after publication.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  const endpoint = await checkVisibility(mode);
  if (mode === 'before') appendFileSync(process.env.GITHUB_OUTPUT, `endpoint=${endpoint}\n`);
}
