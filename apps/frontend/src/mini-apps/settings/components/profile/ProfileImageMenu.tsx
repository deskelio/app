import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuImage, LuTrash2 } from 'react-icons/lu'
import BottomSheet from '@/components/BottomSheet'
import Popover from '@/components/Popover'

export default function ProfileImageMenu({ kind, anchor, canChange, canRemove, onChoose, onRemove, onClose }: {
    kind: 'avatar' | 'banner';
    anchor: DOMRect;
    canChange: boolean;
    canRemove: boolean;
    onChoose: () => void;
    onRemove: () => void;
    onClose: () => void;
}) {
    const { t } = useTranslation('settings', { keyPrefix: 'profile' });
    const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 1023px)').matches);
    useEffect(() => {
        const media = window.matchMedia('(max-width: 1023px)');
        const change = () => setMobile(media.matches);
        media.addEventListener('change', change);
        return () => media.removeEventListener('change', change);
    }, []);
    const actions = <div className='flex flex-col p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] font-mono'>
        <button type='button' disabled={!canChange} onClick={() => { onChoose(); onClose(); }}
            className='flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm text-theme-text outline-none hover:bg-theme-border/10 focus-visible:bg-theme-border/10 disabled:cursor-not-allowed disabled:opacity-40'>
            <LuImage aria-hidden size={18} className='shrink-0' />
            <span>{t(kind === 'avatar' ? 'chooseAvatar' : 'chooseBanner')}</span>
        </button>
        <button type='button' disabled={!canRemove} onClick={() => { onRemove(); onClose(); }}
            className='flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm text-red-400 outline-none hover:bg-red-400/10 focus-visible:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-40'>
            <LuTrash2 aria-hidden size={18} className='shrink-0' />
            <span>{t('removeImage')}</span>
        </button>
    </div>;
    const label = t(kind);
    return mobile ? <BottomSheet label={label} onClose={onClose} compact closeOnBackdrop>
        <div aria-hidden className='flex h-9 touch-none items-center justify-center'><span className='h-1 w-10 bg-theme-muted/50' /></div>
        {actions}
    </BottomSheet> : <Popover anchor={anchor} label={label} onClose={onClose} className='w-72 border border-theme-border/30 bg-theme-surface'>
        {actions}
    </Popover>;
}
