import { memo, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getHomeWidgetKind, type HomeWidget } from '@deskelio/shared'
import { getWallpaperUrl } from '@/utils/wallpaper'
import WeatherWidget from '@/components/WeatherWidget'
import { cn } from '@/utils/cn'
import { canUseWidget, getWidgetDefinition } from '@/utils/widgets'
import { useAuth } from '@/contexts/AuthContext'
import ErrorBoundary from './ErrorBoundary'

interface HomeWidgetsProps {
    widget: HomeWidget;
    editing: boolean;
    compact: boolean;
    hasWallpaper: boolean;
    preview?: boolean;
}

const HomeWidgets = ({ widget, compact, hasWallpaper, editing, preview }: HomeWidgetsProps) => {
    const { t, i18n } = useTranslation();
    const kind = getHomeWidgetKind(widget.id);
    const { user } = useAuth();
    const definition = getWidgetDefinition(kind);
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

    if (definition?.Component) {
        if (!canUseWidget(definition, user)) {
            return null;
        }
        const Widget = definition.Component;
        return <ErrorBoundary key={widget.id} fallback={<p role='alert' className={card}>{t('widgets.loadFailed')}</p>}>
            <Suspense fallback={<p className={card}>{t('common.loading')}</p>}>
                <Widget widget={widget} compact={compact} editing={editing} preview={preview} />
            </Suspense>
        </ErrorBoundary>;
    }

    if (!definition || !canUseWidget(definition, user)) {
        return null;
    }

    if (kind === 'weather') {
        return widget.location ? <WeatherWidget location={widget.location} compact={compact} className={card} /> : null;
    }

    if (kind === 'image') {
        const source = getWallpaperUrl(widget.image ?? null);
        return source && <img src={source} alt={t('home.image')} draggable={false} style={{ objectFit: widget.imageFit ?? 'contain' }}
            className='h-full w-full border border-theme-border/30 bg-theme-surface/90' />;
    }

    return <section className={cn(card, 'items-center justify-center', compact && 'p-1.5')}>
            <time dateTime={now.toISOString()} className='flex w-full min-w-0 flex-col items-center gap-1'>
                <span className={cn('font-light tabular-nums tracking-tight text-theme-highlight', compact ? 'text-xs' : 'text-3xl')}>
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: widget.timeZone
                    }).format(now)}
                </span>
                <span className={cn('max-w-full text-center capitalize text-theme-text [overflow-wrap:anywhere]', compact ? 'text-[10px] leading-tight' : 'text-xs leading-relaxed')}>
                    {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
                        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: widget.timeZone
                    }).format(now)}
                </span>
            </time>
            {widget.timeZone && <span className={cn('max-w-full truncate text-theme-muted', compact ? 'text-[9px]' : 'text-[10px]')}>
                {widget.timeZone.replaceAll('_', ' ')}
            </span>}
        </section>;
};

export default memo(HomeWidgets);
