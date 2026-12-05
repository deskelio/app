import { useLayoutEffect, useRef, useState } from 'react'
import { getHomeGridField, getHomeGridSize } from '@/utils/layout'
import { HomeSettingsForm } from '@/components/HomeSettingsForm'
import WidgetSettingsDialog from '@/components/WidgetSettingsDialog'
import HomeGrid from './home/HomeGrid'
import type { MouseEvent, RefObject } from 'react'
import type { UserPreferences } from '@deskelio/shared'
import type { MiniApp, MiniAppState } from '@/contexts/MiniAppContext'

export type HomeSettingsSection = 'wallpaper' | 'widgets';
export type HomeContentProps = {
    apps: MiniApp[];
    miniAppState: MiniAppState | null;
    appRefs: RefObject<Record<string, HTMLDivElement | null>>;
    onOpen: (event: MouseEvent<HTMLAnchorElement>, app: MiniApp) => void;
    settings: UserPreferences;
    width: number;
    customizing: boolean;
    setCustomizing: (value: boolean) => void;
};

const footerHeight = 80;

const HomeContent = (props: HomeContentProps) => {
    const frame = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [settingsSection, setSettingsSection] = useState<HomeSettingsSection | null>(null);
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        const measure = () => {
            const width = element.clientWidth;
            const height = element.clientHeight;
            setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    const field = getHomeGridField(props.width);
    const height = Math.max(0, size.height - footerHeight);
    const grid = {
        ...getHomeGridSize(size.width, height, field),
        clockSize: props.settings.homeClockSize,
        weatherSize: props.settings.homeWeatherSize,
    };
    return (
        <div ref={frame} className='relative z-10 h-full min-h-0 min-w-0'>
            {size.width > 0 && (
                <HomeGrid
                    key={`${field}:${grid.columns}:${grid.rows}:${grid.clockSize}:${grid.weatherSize}`}
                    {...props}
                    field={field}
                    grid={grid}
                    height={height}
                    dialogOpen={settingsSection !== null}
                    onOpenSettings={setSettingsSection}
                />
            )}
            {settingsSection === 'wallpaper' && <HomeSettingsForm onClose={() => setSettingsSection(null)} />}
            {settingsSection === 'widgets' && (
                <WidgetSettingsDialog onClose={() => setSettingsSection(null)} />
            )}
        </div>
    );
};

export default HomeContent;
