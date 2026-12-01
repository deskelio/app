import { pathToFileURL } from 'node:url';

export async function cancelRun({ env = process.env, request = fetch } = {}) {
    const { GITHUB_API_URL: api, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: runId, GH_TOKEN: token } = env;
    if (!token || !api?.startsWith('https://') || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || !/^\d+$/.test(runId ?? '')) {
        throw new Error('Missing or invalid current-run cancellation context.');
    }
    const response = await request(`${api}/repos/${repo}/actions/runs/${runId}/cancel`, {
        method: 'POST', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` }
    });
    if (response.status === 202 || response.status === 409) {
        console.log('Cancellation requested for the current workflow run.');
    } else if (response.status === 403) {
        console.warn('Cancellation unavailable with this token. Failed dependencies still block publication.');
    } else throw new Error(`Cannot cancel current run: HTTP ${response.status}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await cancelRun();
