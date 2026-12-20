import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isLanguage } from '@/i18n'
import { loadMarketplaceDocument, type MarketplaceApp } from '@/utils/marketplace'

const paletteTokens = [
    '--palette-page', '--palette-surface', '--palette-panel', '--palette-hover', '--palette-deep',
    '--palette-text', '--palette-muted', '--palette-dim', '--palette-border', '--palette-accent',
    '--palette-highlight', 'color-scheme'
] as const;
const themeMessage = 'deskelio:mini-app-theme';
const themeBridge = `<script>
window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.data?.type !== ${JSON.stringify(themeMessage)}) return;
    const style = document.documentElement.style;
    for (const token of ${JSON.stringify(paletteTokens)}) {
        const value = event.data.palette?.[token];
        if (typeof value === 'string' && value) style.setProperty(token, value, 'important');
    }
});
</script>`;

export default function InstalledMiniApp({ app }: { app: MarketplaceApp }) {
    const { t } = useTranslation('marketplace', { useSuspense: true });
    const [result, setResult] = useState<{ html: string } | { error: true } | null>(null);

    useEffect(() => {
        let active = true;
        loadMarketplaceDocument(app).then(
            (html) => { if (active) setResult({ html }); },
            () => { if (active) setResult({ error: true }); }
        );
        return () => { active = false; };
    }, [app]);

    if (!result) return <p role='status' className='p-4'>{t('marketplace.loading')}</p>;
    if ('error' in result) return <p role='alert' className='p-4'>{t('marketplace.launchError')}</p>;

    return <MiniAppFrame app={{ name: app.name, html: result.html }} />;
}

export function MiniAppFrame({ app }: { app: { name: string; html: string } }) {
    const { i18n } = useTranslation();
    const frame = useRef<HTMLIFrameElement>(null);
    const sendTheme = useCallback(() => {
        const target = frame.current?.contentWindow;
        if (!target) return;
        const styles = getComputedStyle(document.documentElement);
        const palette = Object.fromEntries(paletteTokens.map((token) => [token, styles.getPropertyValue(token).trim()]));
        // A sandboxed document has an opaque origin. Only send theme colors to its window.
        target.postMessage({ type: themeMessage, palette }, '*');
    }, []);

    useEffect(() => {
        const observer = new MutationObserver(sendTheme);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
        return () => observer.disconnect();
    }, [sendTheme]);

    const language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';
    const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src blob: data:; worker-src blob:; form-action 'none'; base-uri 'none'";
    const html = app.html.replace(/^\s*<!doctype html>/i,
        '<!doctype html><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="' + policy
        + '"><meta name="deskelio-language" content="' + language + '">' + themeBridge);

    return <iframe ref={frame} onLoad={sendTheme} title={app.name} srcDoc={html} sandbox='allow-scripts allow-pointer-lock' referrerPolicy='no-referrer'
        allowFullScreen className='block h-full min-h-0 w-full border-0' />;
}
