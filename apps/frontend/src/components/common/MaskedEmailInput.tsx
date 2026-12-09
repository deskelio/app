import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { LuEye, LuEyeOff } from 'react-icons/lu'
import TextInput from './TextInput'
import { cn } from '@/utils/cn'

type Props = Omit<ComponentProps<typeof TextInput>, 'type' | 'defaultValue' | 'value'> & { value: string };

export default function MaskedEmailInput({ value, className, required, readOnly, ...props }: Props) {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const action = t(visible ? 'accountLinks.hideEmail' : 'accountLinks.showEmail');
    return <div className='relative'>
        <TextInput {...props} type={visible ? 'email' : 'text'} value={visible ? value : value.includes('@') ? `*****@${value.slice(value.lastIndexOf('@') + 1)}` : value ? '*****' : ''}
            readOnly={!visible || readOnly} required={visible && required} autoComplete={visible ? 'email' : 'off'}
            className={cn('pr-12', className)} />
        <button type='button' aria-label={action} aria-pressed={visible} title={action}
            onClick={() => setVisible((previous) => !previous)}
            className='absolute bottom-0 right-1 flex size-11 items-center justify-center text-theme-muted hover:text-theme-highlight focus-visible:outline-2 focus-visible:outline-theme-accent'>
            {visible ? <LuEyeOff aria-hidden size={17} /> : <LuEye aria-hidden size={17} />}
        </button>
    </div>;
}
