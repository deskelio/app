import { useTranslation } from 'react-i18next'
import Button from '@/components/common/Button'
import TextInput from '@/components/common/TextInput'
import { cn } from '@/utils/cn'
import dayjs from '@/utils/date'

interface Props {
    label?: string;
    value: string;
    disabled: boolean;
    invalid: boolean;
    onChange: (value: string) => void;
}

const TodoDateField = ({ label, value, disabled, invalid, onChange }: Props) => {
    const { t } = useTranslation(['todos', 'translation']);
    const today = dayjs();
    const shortcuts = [
        { label: t('todo.today'), date: today.format('YYYY-MM-DD') },
        { label: t('todo.tomorrow'), date: today.add(1, 'day').format('YYYY-MM-DD') },
    ];

    return (
        <div className='flex min-w-0 flex-col gap-2'>
            <TextInput
                type='date'
                label={label ?? t('todo.date')}
                value={value}
                disabled={disabled}
                required
                aria-invalid={invalid}
                error={invalid ? t('todo.invalidDate') : undefined}
                onChange={(event) => onChange(event.target.value)}
                className='min-w-0 disabled:opacity-50'
            />
            <div className='flex flex-wrap gap-2'>
                {shortcuts.map(({ label, date }) => (
                    <Button
                        key={date}
                        type='button'
                        disabled={disabled}
                        aria-pressed={value === date}
                        onClick={() => onChange(date)}
                        className={cn(
                            'min-h-11 w-auto border px-3 py-2 text-xs focus-visible:ring-2 focus-visible:ring-theme-accent',
                            value === date
                                ? 'border-theme-accent/60 bg-theme-accent/10 text-theme-highlight'
                                : 'border-theme-border/30 text-theme-muted hover:border-theme-accent/60',
                        )}
                    >
                        {label}
                    </Button>
                ))}
            </div>
        </div>
    );
};

export default TodoDateField;
