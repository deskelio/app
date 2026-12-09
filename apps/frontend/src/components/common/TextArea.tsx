import type { Ref, TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'
import ScrambleText from '../ScrambleText'

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string | null; ref?: Ref<HTMLTextAreaElement> };

export default function TextArea({ label, error, className, ...props }: Props) {
    return <label className='flex min-w-0 flex-col gap-2 text-xs font-bold uppercase tracking-widest text-theme-highlight'>
        <ScrambleText text={label} />
        <textarea {...props} aria-invalid={props['aria-invalid'] ?? !!error}
            className={cn('w-full resize-y rounded-none border border-theme-border/30 bg-theme-surface px-3 py-2 font-mono text-sm font-normal normal-case tracking-normal text-theme-text outline-none placeholder:text-theme-dim focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30 disabled:opacity-50', error && 'border-red-400', className)} />
        {error && <span role='alert' className='font-normal normal-case tracking-normal text-red-400'>{error}</span>}
    </label>;
}
