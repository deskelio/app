import { ScrambleText } from '@deskelio/ui'
import { Modal } from './Modal'

interface ProtocolHeaderProps {
    title: string;
    status: string;
}

export default function ProtocolHeader({ title, status }: ProtocolHeaderProps) {
    return (
        <Modal.Header className='items-center justify-between'>
            <span className='text-2xs uppercase tracking-[0.2em] text-theme-muted'>
                <ScrambleText text={title} duration={850} />
            </span>
            <span className='flex text-2xs items-center gap-2 uppercase tracking-widest text-theme-accent'>
                <ScrambleText text={status} duration={1250} />
                <span className='h-1.5 w-1.5 animate-blink bg-theme-accent' />
                <span>//</span>
            </span>
        </Modal.Header>
    );
}
