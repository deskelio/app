import { pathToFileURL } from 'node:url';

export async function cleanupArtifacts({ env = process.env, request = fetch } = {}) {
    const { GITHUB_API_URL: api, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: runId, GH_TOKEN: token } = env;
    if (!token || !api?.startsWith('https://') || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || !/^\d+$/.test(runId ?? '')) {
        throw new Error('Missing or invalid current-run cleanup context.');
    }
    const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` };
    const names = new Set(['shared-package', 'backend-build', 'nodus-api', 'nodus-web']);
    // Collect all pages before deleting, so deletions cannot shift pagination.
    const candidates = [];
    for (let page = 1; ; page++) {
        const response = await request(`${api}/repos/${repo}/actions/runs/${runId}/artifacts?per_page=100&page=${page}`, { headers });
        if (response.status === 403) { console.warn('Artifact cleanup unavailable; artifacts expire after one day.'); return; }
        if (!response.ok) throw new Error(`Cannot list current-run artifacts: HTTP ${response.status}`);
        const { artifacts } = await response.json();
        if (!Array.isArray(artifacts)) throw new Error('Invalid artifact list.');
        for (const artifact of artifacts) {
            if (!names.has(artifact.name) || artifact.expired) continue;
            if (!Number.isSafeInteger(artifact.id) || artifact.id <= 0 || (artifact.workflow_run?.id !== undefined && String(artifact.workflow_run.id) !== runId)) {
                throw new Error('Refusing to delete an artifact outside the current run.');
            }
            candidates.push(artifact);
        }
        if (artifacts.length < 100) break;
    }
    for (const artifact of candidates) {
        const response = await request(`${api}/repos/${repo}/actions/artifacts/${artifact.id}`, { method: 'DELETE', headers });
        if (response.status === 403) { console.warn('Artifact deletion unavailable; artifacts expire after one day.'); return; }
        if (![204, 404].includes(response.status)) throw new Error(`Cannot delete temporary artifact: HTTP ${response.status}`);
        console.log(`Removed current-run artifact: ${artifact.name}`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await cleanupArtifacts();
