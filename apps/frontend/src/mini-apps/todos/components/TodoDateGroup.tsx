import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LuCalendarDays, LuCopy, LuTrash2 } from 'react-icons/lu'
import Button from '@/components/common/Button'
import type { TodoDateGroup as DateGroup, TodoDateSection } from '../utils/todo-dates'
import { cn } from '@/utils/cn'

const actionClass =
    'size-11 shrink-0 border border-theme-border/30 p-0 text-theme-muted hover:bg-theme-hover focus-visible:ring-2 focus-visible:ring-theme-accent';

const TodoDateGroup = ({
    group,
    section,
    label,
    fullDate,
    disabled,
    onDuplicate,
    onDelete,
    children,
}: {
    group: DateGroup;
    section: TodoDateSection;
    label: string;
    fullDate: string;
    disabled: boolean;
    onDuplicate?: () => void;
    onDelete?: () => void;
    children: ReactNode;
}) => {
    const { t } = useTranslation(['todos', 'translation']);
    const done = group.todos.filter((todo) => todo.isCompleted).length;
    const total = group.todos.length;
    const dateColor =
        section === 'overdue'
            ? 'text-red-400'
            : section === 'tomorrow'
              ? 'text-theme-highlight'
              : 'text-theme-muted';
    const actionDate = fullDate || label;

    return (
        <section aria-labelledby={`todo-date-${group.key}`} className='flex min-w-0 flex-col gap-3'>
            <header className='flex flex-wrap items-center justify-between gap-3 border-b border-theme-border/20 pb-3'>
                <div className='flex min-w-0 items-start gap-3'>
                    <LuCalendarDays aria-hidden size={18} className={cn('mt-0.5 shrink-0', dateColor)} />
                    <div className='flex min-w-0 flex-col gap-1'>
                        <h4
                            id={`todo-date-${group.key}`}
                            className='flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-theme-text'
                        >
                            {label}
                            {fullDate && fullDate !== label && (
                                <span className='text-xs font-normal text-theme-muted'>{fullDate}</span>
                            )}
                        </h4>
                        <p className='text-xs tabular-nums text-theme-muted'>
                            {t('todo.dayProgress', { done, total })}
                        </p>
                    </div>
                </div>
                <div className='ml-auto flex shrink-0 gap-2'>
                    {onDuplicate && (
                        <Button
                            type='button'
                            disabled={disabled}
                            onClick={onDuplicate}
                            aria-label={t('todo.duplicateDate', { date: actionDate })}
                            title={t('todo.duplicateDate', { date: actionDate })}
                            className={cn(
                                actionClass,
                                'hover:border-theme-accent/60 hover:text-theme-highlight',
                            )}
                        >
                            <LuCopy aria-hidden size={15} />
                        </Button>
                    )}
                    {onDelete && (
                        <Button
                            type='button'
                            disabled={disabled}
                            onClick={onDelete}
                            aria-label={t('todo.deleteDate', { date: actionDate })}
                            title={t('todo.deleteDate', { date: actionDate })}
                            className={cn(actionClass, 'hover:border-red-400/60 hover:text-red-400')}
                        >
                            <LuTrash2 aria-hidden size={15} />
                        </Button>
                    )}
                </div>
            </header>
            <ul className='flex flex-col gap-2'>{children}</ul>
        </section>
    );
};

export default TodoDateGroup;
