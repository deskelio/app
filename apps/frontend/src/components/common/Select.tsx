import type { Ref, SelectHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'
import ScrambleText from '../ScrambleText'

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string; ref?: Ref<HTMLSelectElement> };

export default function Select({ label, className, children, ...props }: Props) {
    return <label className='flex min-w-0 flex-col gap-2 text-xs font-bold uppercase tracking-widest text-theme-highlight'>
        <ScrambleText text={label} />
        <select {...props} className={cn('min-h-10 w-full rounded-none border border-theme-border/30 bg-theme-surface px-3 py-2 font-mono text-sm font-normal normal-case tracking-normal text-theme-text outline-none focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30 disabled:opacity-50', className)}>{children}</select>
    </label>;
}
