import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { LuX } from 'react-icons/lu'
import Button from '@/components/common/Button'
import { useAppNavigation } from '@/contexts/AppNavigationContext'
import { cn } from '@/utils/cn'

function NavigationDrawer({ id, label, onClose, children }: { id: string; label: string; onClose: () => void; children: ReactNode }) {
    const { t } = useTranslation();
    const dialog = useRef<HTMLDialogElement>(null);
    const reduceMotion = useReducedMotion();
    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 768px)');
        if (desktop.matches) {
            onClose();
            return;
        }
        const element = dialog.current;
        const previousFocus = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        const resize = () => {
            if (desktop.matches) {
                onClose();
            }
        };
        document.body.style.overflow = 'hidden';
        element?.showModal();
        desktop.addEventListener('change', resize);
        return () => {
            desktop.removeEventListener('change', resize);
            element?.close();
            document.body.style.overflow = previousOverflow;
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
                previousFocus.focus();
            }
        };
    }, [onClose]);
    return createPortal(<motion.dialog ref={dialog} id={`${id}-drawer`} aria-modal='true' aria-labelledby={`${id}-title`}
        initial={{ x: reduceMotion ? 0 : '100%', opacity: reduceMotion ? 1 : 0 }} animate={{ x: 0, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
        onCancel={(event) => { event.preventDefault(); onClose(); }}
        onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
                onClose();
            }
        }}
        className='fixed bottom-0 left-auto right-0 top-0 m-0 h-dvh max-h-dvh w-80 max-w-[calc(100vw-2rem)] flex-col border-0 border-l border-theme-border/30 bg-theme-panel p-0 font-mono text-theme-text shadow-2xl backdrop:bg-black/60 open:flex'>
        <header className='flex shrink-0 items-center gap-3 border-b border-theme-border/20 p-4'>
            <h2 id={`${id}-title`} className='min-w-0 flex-1 text-sm font-semibold'>{label}</h2>
            <Button type='button' onClick={onClose} aria-label={t('common.close')} className='size-9 w-9 shrink-0 border border-theme-border/25 bg-transparent p-0 text-theme-muted'><LuX aria-hidden size={18} /></Button>
        </header>
        <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4'>{children}</div>
    </motion.dialog>, document.body);
}

export default function AppSidebar({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
    const id = useId();
    const { register, menu, open, close } = useAppNavigation();
    useLayoutEffect(() => register({ id, label }), [id, label, register]);
    return <>
        <aside className={cn('hidden flex-col md:flex', className)}>{children}</aside>
        {open && menu?.id === id && <NavigationDrawer id={id} label={label} onClose={close}>{children}</NavigationDrawer>}
    </>;
}
