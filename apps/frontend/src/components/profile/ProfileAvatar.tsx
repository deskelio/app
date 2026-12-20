import type { ReactNode } from 'react'
import type { ImageCrop } from '@deskelio/shared'
import { cn } from '@/utils/cn'
import ProfileImage from './ProfileImage'
import AvatarFrame from './AvatarFrame'

export function ProfileAvatarContent({ name, source, file = null, crop }: { name: string; source: string | null; file?: File | null; crop?: ImageCrop }) {
    return <>
        <ProfileImage source={source} file={file} crop={crop} alt={name} className='size-full object-cover' />
        {!file && !source && <span className='flex size-full items-center justify-center bg-theme-accent/15 text-3xl font-semibold text-theme-highlight'>{name.slice(0, 1).toUpperCase()}</span>}
    </>;
}

export default function ProfileAvatar({ name, source, isOnline = false, children }: {
    name: string;
    source: string | null;
    isOnline?: boolean;
    children?: ReactNode;
}) {
    return (
        <AvatarFrame isOnline={isOnline}
            className={cn('-mt-12 mb-3 size-24 border-4 bg-theme-surface', !isOnline && 'border-theme-surface')}>
            {children ?? <div className='flex size-full items-center justify-center overflow-hidden'><ProfileAvatarContent name={name} source={source} /></div>}
        </AvatarFrame>
    );
}
