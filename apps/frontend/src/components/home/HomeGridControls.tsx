import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { LuImage, LuLayoutGrid, LuX } from 'react-icons/lu'
import Button from '@/components/common/Button'
import BuildVersion from '@/components/common/BuildVersion'
import { cn } from '@/utils/cn'
import type { HomeSettingsSection } from '@/components/HomeContent'

const footerHeight = 80;
const dockAction = 'h-10 w-auto gap-2 border border-transparent px-2 py-0 text-xs text-theme-text hover:border-theme-border/40 hover:bg-theme-hover focus-visible:ring-2 focus-visible:ring-theme-accent sm:px-3';

interface Props {
    pageCount: number;
    currentPage: number;
    disabled: boolean;
    customizing: boolean;
    showPage: (page: number) => void;
    onOpenSettings: (section: HomeSettingsSection) => void;
    exitCustomization: () => void;
}

const HomeGridControls = ({
    pageCount,
    currentPage,
    disabled,
    customizing,
    showPage,
    onOpenSettings,
    exitCustomization,
}: Props) => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    return (
        <div
            className='flex shrink-0 flex-col items-center justify-end gap-0.5 pb-1'
            style={{ height: footerHeight }}
        >
            {pageCount > 1 && (
                <nav
                    data-home-controls
                    aria-label={t('home.pagination')}
                    className='flex items-center rounded-full bg-black/45 px-0.5'
                >
                    {Array.from({ length: pageCount }, (_, index) => (
                        <button
                            key={index}
                            type='button'
                            aria-label={t('home.page', { page: index + 1, total: pageCount })}
                            aria-current={index === currentPage ? 'page' : undefined}
                            disabled={disabled}
                            onClick={() => showPage(index)}
                            className='group flex size-6 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white disabled:cursor-default'
                        >
                            <span
                                aria-hidden
                                className={cn(
                                    'size-1.5 rounded-full motion-safe:transition-[background-color,transform]',
                                    index === currentPage
                                        ? 'scale-125 bg-white'
                                        : 'bg-white/40 group-hover:bg-white/75',
                                )}
                            />
                        </button>
                    ))}
                </nav>
            )}
            {customizing && (
                <motion.div
                    data-home-controls
                    aria-label={t('home.customize')}
                    role='group'
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className='flex max-w-full items-center gap-1 border border-theme-border/40 bg-theme-surface/95 p-1 shadow-lg backdrop-blur sm:gap-2'
                >
                    <Button
                        type='button'
                        className={dockAction}
                        disabled={disabled}
                        onClick={() => onOpenSettings('widgets')}
                    >
                        <LuLayoutGrid aria-hidden size={16} className='shrink-0 text-theme-highlight' />
                        {t('homeSettings.widgets')}
                    </Button>
                    <Button
                        type='button'
                        className={dockAction}
                        disabled={disabled}
                        onClick={() => onOpenSettings('wallpaper')}
                    >
                        <LuImage aria-hidden size={16} className='shrink-0 text-theme-highlight' />
                        {t('homeSettings.wallpaper')}
                    </Button>
                    <Button
                        type='button'
                        className={cn(
                            dockAction,
                            'shrink-0 border-theme-accent/40 bg-theme-accent/10 text-theme-highlight',
                        )}
                        aria-label={t('home.finishCustomization')}
                        title={t('home.finishCustomization')}
                        disabled={disabled}
                        onClick={exitCustomization}
                    >
                        <LuX aria-hidden size={16} />
                        {t('home.exit')}
                    </Button>
                </motion.div>
            )}
            <BuildVersion />
        </div>
    );
};

export default HomeGridControls;
