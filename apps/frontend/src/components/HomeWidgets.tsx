import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getHomeWidgetKind, type HomeWidget } from '@deskelio/shared'
import { getWallpaperUrl } from '@/utils/wallpaper'
import WeatherWidget from '@/components/WeatherWidget'
import { cn } from '@/utils/cn'

interface HomeWidgetsProps {
    widget: HomeWidget;
    editing: boolean;
    compact: boolean;
    hasWallpaper: boolean;
}

const HomeWidgets = ({ widget, compact, hasWallpaper }: HomeWidgetsProps) => {
    const { t, i18n } = useTranslation();
    const kind = getHomeWidgetKind(widget.id);
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        if (kind !== 'clock') return;
        const update = () => setNow(new Date());
        update();
        const interval = window.setInterval(update, 1000);
        document.addEventListener('visibilitychange', update);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', update);
        };
    }, [kind]);

    const card = cn(
        'flex h-full min-w-0 flex-col justify-center gap-1 overflow-hidden border border-theme-border/30 p-3',
        hasWallpaper && 'bg-theme-surface/90'
    );

    if (kind === 'weather') return widget.location ? <WeatherWidget location={widget.location} compact={compact} className={card} /> : null;
    if (kind === 'image') {
        const source = getWallpaperUrl(widget.image ?? null);
        return source && <img src={source} alt={t('home.image')} draggable={false} style={{ objectFit: widget.imageFit ?? 'contain' }}
            className='h-full w-full border border-theme-border/30 bg-theme-surface/90' />;
    }

    return <section className={cn(card, 'items-center justify-center', compact && 'p-1.5')}>
            <time dateTime={now.toISOString()} className='flex w-full min-w-0 flex-col items-center gap-1'>
                <span className={cn('font-light tabular-nums tracking-tight text-theme-highlight', compact ? 'text-xs' : 'text-3xl')}>
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
                    }).format(now)}
                </span>
                <span className={cn('max-w-full text-center capitalize text-theme-text [overflow-wrap:anywhere]', compact ? 'text-[10px] leading-tight' : 'text-xs leading-relaxed')}>
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
                    }).format(now)}
                </span>
            </time>
        </section>;
};

export default HomeWidgets;
