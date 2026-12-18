import { useState } from 'react'
import { LuPackage } from 'react-icons/lu'
import type { IconBaseProps } from 'react-icons'
import { marketplaceIconUrl, type MarketplaceApp } from '@/utils/marketplace'

export function MarketplaceIcon({ app, size = '1em', ...props }: IconBaseProps & { app: MarketplaceApp }) {
    return <MiniAppIcon {...props} size={size} url={marketplaceIconUrl(app)} />;
}

export function MiniAppIcon({ url, size = '1em', ...props }: IconBaseProps & { url?: string }) {
    const [failedUrl, setFailedUrl] = useState<string>();
    if (!url || failedUrl === url) return <LuPackage {...props} size={size} />;

    return (
        <svg {...props} width={size} height={size} viewBox='0 0 24 24'>
            <image href={url} width={24} height={24} onError={() => setFailedUrl(url)} />
        </svg>
    );
}
