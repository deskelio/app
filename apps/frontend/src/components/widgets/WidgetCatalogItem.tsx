import { useTranslation } from 'react-i18next'
import { LuGrip, LuPlus } from 'react-icons/lu'
import type { DragEventHandler } from 'react'
import type { HomeWidgetKind } from '@deskelio/shared'
import type { WidgetDefinition } from '@/utils/widgets'
import HomeWidgets from '@/components/HomeWidgets'

export default function WidgetCatalogItem({ definition, count, locked, disabled, onAdd, onDragStart, onDragEnd }: {
    definition: WidgetDefinition;
    count: number;
    locked: boolean;
    disabled: boolean;
    onAdd: (kind: HomeWidgetKind) => void;
    onDragStart: DragEventHandler<HTMLElement>;
    onDragEnd: DragEventHandler<HTMLElement>;
}) {
    const { t } = useTranslation();
    const Icon = definition.Icon;
    const action = t(locked ? 'accountLinks.verifyToUnlock' : disabled ? 'home.widgetLimitReached' : 'home.widgetAddAction');
    return <article draggable={!disabled} onDragStart={onDragStart} onDragEnd={onDragEnd}
        className={`flex min-w-0 items-center gap-3 border border-theme-border/30 p-3 ${disabled ? 'opacity-60' : 'sm:cursor-grab hover:border-theme-accent/60 hover:bg-theme-accent/5'}`}>
        <div aria-hidden className='flex size-10 shrink-0 items-center justify-center bg-theme-accent/10 text-theme-highlight sm:hidden'><Icon size={20} /></div>
        <div aria-hidden className='pointer-events-none hidden h-20 w-28 shrink-0 overflow-hidden border border-theme-border/20 bg-theme-border/5 sm:block' inert>
            {definition.kind === 'weather' ? <div className='flex h-full items-center justify-center gap-2 text-theme-highlight'><Icon size={24} /><span className='text-lg'>18°</span></div>
                : definition.kind === 'image' || definition.Component ? <div className='flex h-full items-center justify-center bg-linear-to-br from-theme-accent/20 to-theme-border/10'><Icon size={30} className='text-theme-highlight' /></div>
                    : <HomeWidgets widget={{ id: definition.kind }} compact editing preview hasWallpaper={false} />}
        </div>
        <div className='min-w-0 flex-1'>
            <div className='flex flex-wrap items-baseline gap-x-2 gap-y-0.5'>
                <h3 className='text-xs font-semibold sm:text-sm'>{definition.name()}</h3>
                <span className='text-[10px] tabular-nums text-theme-muted'>{count}/{definition.limit}</span>
            </div>
            <p className='mt-1 line-clamp-2 text-[11px] leading-relaxed text-theme-muted'>{definition.description()}</p>
            {disabled && <p className='mt-1 text-[10px] text-theme-muted'>{action}</p>}
        </div>
        <LuGrip aria-hidden size={16} className='hidden shrink-0 text-theme-muted sm:block' />
        <button type='button' draggable={false} disabled={disabled} onClick={() => onAdd(definition.kind)}
            aria-label={`${action} — ${definition.name()}`} title={action}
            className='flex size-11 shrink-0 items-center justify-center border border-theme-accent/40 text-theme-highlight hover:bg-theme-accent/10 focus-visible:outline-2 focus-visible:outline-theme-accent disabled:cursor-not-allowed disabled:border-theme-border/20 disabled:text-theme-muted'>
            <LuPlus aria-hidden size={18} />
        </button>
    </article>;
}
