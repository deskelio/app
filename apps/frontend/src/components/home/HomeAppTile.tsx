import { Link } from 'react-router'
import { cn } from '@/utils/cn'
import type { MiniApp } from '@/contexts/MiniAppContext'
import type { HomeContentProps } from '@/components/HomeContent'

type Props = Pick<HomeContentProps, 'appRefs' | 'customizing' | 'onOpen'> & {
    app: MiniApp;
    hasWallpaper: boolean;
};

const HomeAppTile = ({ app, appRefs: appElementsRef, customizing, hasWallpaper, onOpen }: Props) => {
    const className = 'flex h-full min-h-0 flex-col items-center justify-center gap-1 text-center';
    const content = (
        <>
            <div
                ref={(element) => {
                    appElementsRef.current[app.path] = element;
                }}
                className='flex aspect-square max-h-[72%] w-18 max-w-full items-center justify-center border border-theme-border/40 bg-theme-surface/95 text-theme-muted group-hover:border-theme-accent group-hover:text-theme-highlight'
            >
                <app.Icon aria-hidden size={26} />
            </div>
            <span
                className={cn(
                    'max-w-full truncate px-1.5 py-0.5 text-xs font-semibold',
                    hasWallpaper && 'bg-theme-surface/95',
                )}
            >
                {app.name}
            </span>
        </>
    );

    if (customizing) {
        return <div className={cn(className, 'cursor-grab')}>{content}</div>;
    }

    return (
        <Link
            to={app.path}
            onClick={(event) => onOpen(event, app)}
            draggable={false}
            className={cn(className, 'group focus-visible:outline-2 focus-visible:outline-theme-accent')}
        >
            {content}
        </Link>
    );
};

export default HomeAppTile;
