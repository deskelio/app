import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { getHomeGridField, getHomeGridSize } from '@/utils/layout'
import HomeGrid, { type HomeGridHandle } from './home/HomeGrid'
import LoadingDialog from './LoadingDialog'
import { getWidgetDefinition, type WidgetAddition } from '@/utils/widgets'
import type { MouseEvent, RefObject } from 'react'
import { getHomeWidgetKind, type HomeWidgetId, type HomeWidgetKind, type UserPreferences } from '@deskelio/shared'
import type { MiniApp, MiniAppState } from '@/contexts/MiniAppContext'

export type HomeSettingsSection = 'wallpaper' | 'widgets';
export interface HomeContentProps {
    apps: MiniApp[];
    miniAppState: MiniAppState | null;
    appRefs: RefObject<Record<string, HTMLDivElement | null>>;
    onOpen: (event: MouseEvent<HTMLAnchorElement>, app: MiniApp) => void;
    settings: UserPreferences;
    width: number;
    customizing: boolean;
    setCustomizing: (value: boolean) => void;
}

const HomeSettingsForm = lazy(() => import('./HomeSettingsForm').then((module) => ({ default: module.HomeSettingsForm })));
const WidgetSettingsDialog = lazy(() => import('./WidgetSettingsDialog'));
const WidgetCatalog = lazy(() => import('./WidgetCatalog'));

const footerHeight = 80;

const HomeContent = (props: HomeContentProps) => {
    const frame = useRef<HTMLDivElement>(null);
    const gridActions = useRef<HomeGridHandle>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [settingsSection, setSettingsSection] = useState<HomeSettingsSection | null>(null);
    const [editingWidget, setEditingWidget] = useState<HomeWidgetId | null>(null);
    const [addition, setAddition] = useState<WidgetAddition | null>(null);
    const [catalogDragKind, setCatalogDragKind] = useState<HomeWidgetKind | null>(null);
    const catalogOpen = settingsSection === 'widgets' && editingWidget === null;
    const endCatalogDrag = () => { setCatalogDragKind(null); gridActions.current?.clearCatalogPreview(); };
    const closeWidgets = () => { setSettingsSection(null); setEditingWidget(null); setAddition(null); endCatalogDrag(); };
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
    const grid = getHomeGridSize(size.width, height, field);
    return (
        <div ref={frame} className='relative z-10 h-full min-h-0 min-w-0'>
            {size.width > 0 && (
                <HomeGrid
                    key={`${field}:${grid.columns}:${grid.rows}`}
                    {...props}
                    ref={gridActions}
                    field={field}
                    grid={grid}
                    height={height}
                    dialogOpen={settingsSection === 'wallpaper' || editingWidget !== null}
                    catalogOpen={catalogOpen}
                    catalogDragKind={catalogDragKind}
                    onEndCatalogDrag={endCatalogDrag}
                    onConfigureWidget={(request) => { setAddition(request); setEditingWidget(request.widget.id); setSettingsSection('widgets'); }}
                    onOpenSettings={(section) => { setAddition(null); setEditingWidget(null); setSettingsSection(section); }}
                    onEditWidget={(id) => {
                        if (!getWidgetDefinition(getHomeWidgetKind(id))?.capabilities.configurable) return;
                        setAddition(null);
                        setEditingWidget(id);
                        setSettingsSection('widgets');
                    }}
                />
            )}
            <Suspense fallback={<LoadingDialog onClose={closeWidgets} />}>
                {settingsSection === 'wallpaper' && <HomeSettingsForm onClose={() => setSettingsSection(null)} />}
                {catalogOpen && <WidgetCatalog widgets={props.settings.homeWidgets} onClose={closeWidgets}
                    onAdd={(kind) => gridActions.current?.addWidget(kind)}
                    onDragStart={(kind) => { props.setCustomizing(true); setCatalogDragKind(kind); }} onDragEnd={endCatalogDrag} />}
                {settingsSection === 'widgets' && editingWidget && (
                    <WidgetSettingsDialog key={editingWidget} initialWidgetId={editingWidget} addition={addition} onClose={closeWidgets} />
                )}
            </Suspense>
        </div>
    );
};

export default HomeContent;
