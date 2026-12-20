import { useEffect, useState } from 'react'
import type { User } from '@/types/user'
import Popover from './Popover'
import BottomSheet from './BottomSheet'
import UserProfileCard from './UserProfileCard'
import { useAdminPresence } from '@/hooks/useAdminPresence'
import { useGateway } from '@/hooks/useGateway'

export default function UserProfileOverlay({ user, anchor, onClose }: {
    user: User;
    anchor: DOMRect;
    onClose: () => void;
}) {
    const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
    useEffect(() => {
        const media = window.matchMedia('(min-width: 1024px)');
        const change = () => setDesktop(media.matches);
        media.addEventListener('change', change);
        return () => media.removeEventListener('change', change);
    }, []);
    const presence = useAdminPresence();
    const ownPresence = useGateway((state) => state.status === 'ready' && state.user?.id === user.id);
    const isOnline = ownPresence || presence?.[user.id] === true;
    const profile = { ...user, isOnline };
    const label = user.displayName || user.username;
    return desktop ? <Popover anchor={anchor} label={label} onClose={onClose} className='w-[340px]'>
        <UserProfileCard user={profile} />
    </Popover> : <BottomSheet label={label} onClose={onClose}>
        <UserProfileCard user={profile} className='min-h-full border-0 pb-[env(safe-area-inset-bottom)]' />
    </BottomSheet>;
}
