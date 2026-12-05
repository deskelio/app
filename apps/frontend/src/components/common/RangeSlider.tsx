import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
    label: ReactNode;
    value: number;
    valueLabel?: string;
    onChange: (value: number) => void;
};

const RangeSlider = ({
    id,
    label,
    value,
    valueLabel,
    onChange,
    className,
    disabled,
    ...props
}: Props) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
        <div className={cn('flex min-w-0 flex-col gap-3', disabled && 'opacity-50', className)}>
            <div className='flex items-center justify-between gap-4 border-b border-theme-border/20 pb-3'>
                <label htmlFor={inputId} className='text-xs uppercase tracking-[0.2em] text-theme-muted'>
                    {label}
                </label>
                <span className='shrink-0 text-xs tabular-nums text-theme-muted'>{valueLabel ?? value}</span>
            </div>
            <div className='relative flex min-h-11 items-center border border-theme-border/30 px-4'>
                <input
                    {...props}
                    id={inputId}
                    type='range'
                    value={value}
                    disabled={disabled}
                    aria-valuetext={valueLabel}
                    onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
                    className='range-slider relative min-h-11 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent disabled:cursor-not-allowed'
                />
            </div>
        </div>
    );
};

export default RangeSlider;
