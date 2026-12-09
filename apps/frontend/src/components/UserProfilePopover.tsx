import type { User } from '@/types/user'
import Popover from './Popover'
import UserProfileCard from './UserProfileCard'
import { useAdminPresence } from '@/hooks/useAdminPresence'
import { useGateway } from '@/hooks/useGateway'

export default function UserProfilePopover({ user, anchor, onClose }: {
    user: User;
    anchor: DOMRect;
    onClose: () => void;
}) {
    const presence = useAdminPresence();
    const ownPresence = useGateway((state) => state.status === 'ready' && state.user?.id === user.id);
    const isOnline = ownPresence || presence?.[user.id] === true;
    return <Popover anchor={anchor} label={user.displayName || user.username} onClose={onClose} className='w-[340px]'>
        <UserProfileCard user={{ ...user, isOnline }} />
    </Popover>;
}
