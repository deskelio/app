import { useTranslation } from 'react-i18next'
import { RiToolsFill } from 'react-icons/ri'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { cn } from '@/utils/cn'

export default function UserBadges({ flags, compact = false }: { flags: number; compact?: boolean }) {
    const { t } = useTranslation();
    if (!hasFlag(flags, UserFlags.ADMIN)) {
        return null;
    }

    return <span role='group' aria-label={t('userBadges.title')}
        className={cn('inline-flex w-fit items-center', compact ? 'shrink-0' : 'mt-2 gap-1 bg-theme-deep/50 px-1.5 py-1')}>
        <span role='img' aria-label={t('userBadges.administrator')} tabIndex={0}
            className={cn('group/badge relative inline-flex cursor-default items-center justify-center text-theme-accent outline-none transition-colors hover:text-theme-highlight focus-visible:ring-2 focus-visible:ring-theme-accent', compact ? 'size-5' : 'size-7')}>
            <RiToolsFill aria-hidden size={compact ? 16 : 22} className='transition-transform duration-150 group-hover/badge:scale-110 group-focus-visible/badge:scale-110' />
            <span aria-hidden className='pointer-events-none absolute bottom-full left-0 z-30 mb-2 whitespace-nowrap border border-white/10 bg-[#111214] px-3 py-2 text-[11px] font-semibold normal-case tracking-normal text-[#f2f3f5] opacity-0 shadow-xl transition-opacity duration-150 group-hover/badge:opacity-100 group-focus-visible/badge:opacity-100'>
                {t('userBadges.administrator')}
                <span className='absolute -bottom-1 left-2.5 size-2 rotate-45 border-b border-r border-white/10 bg-[#111214]' />
            </span>
        </span>
    </span>;
}
