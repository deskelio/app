import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '@/utils/cn'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    loading?: boolean;
    ref?: Ref<HTMLButtonElement>;
}

const Button = ({ children, loading = false, disabled, className, ...props }: ButtonProps) => {
    return (
        <button
            disabled={disabled || loading}
            className={cn(
                'outline-none flex w-full items-center justify-center gap-2 px-4 py-3 cursor-pointer',
                'text-sm font-semibold duration-200',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className
            )}
            {...props}
        >
            {loading && <span className='h-4 w-4 animate-spin border-2 border-current border-r-transparent' />}

            {children}
        </button>
    );
};

export default Button;
