import type { CSSProperties } from 'react'

export const profilePalette = (primaryColor: string): CSSProperties => ({
    colorScheme: 'dark',
    '--palette-page': `color-mix(in oklab, ${primaryColor} 8%, #090b10)`,
    '--palette-surface': `color-mix(in oklab, ${primaryColor} 12%, #111319)`,
    '--palette-panel': `color-mix(in oklab, ${primaryColor} 16%, #1a1c24)`,
    '--palette-hover': `color-mix(in oklab, ${primaryColor} 22%, #252833)`,
    '--palette-deep': `color-mix(in oklab, ${primaryColor} 7%, #050609)`,
    '--palette-text': `color-mix(in oklab, ${primaryColor} 8%, #f5f6fa)`,
    '--palette-muted': `color-mix(in oklab, ${primaryColor} 15%, #b8bdcc)`,
    '--palette-dim': `color-mix(in oklab, ${primaryColor} 20%, #8a91a3)`,
    '--palette-border': `color-mix(in oklab, ${primaryColor} 35%, #a4aaba)`,
    '--palette-accent': `color-mix(in oklab, ${primaryColor} 65%, #ffffff)`,
    '--palette-highlight': `color-mix(in oklab, ${primaryColor} 30%, #ffffff)`
} as CSSProperties);
