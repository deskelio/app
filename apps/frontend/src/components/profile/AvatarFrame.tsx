import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export default function AvatarFrame({ isOnline = false, className, children }: {
    isOnline?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn(
            'relative flex shrink-0 items-center justify-center border',
            isOnline ? 'border-[#2ecc71]' : 'border-theme-border/20',
            className
        )}>
            {children}
        </div>
    );
}
