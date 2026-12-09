import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LuCalendarDays, LuCopy, LuTrash2 } from 'react-icons/lu'
import type { TodoDateGroup as DateGroup, TodoDateSection } from '../utils/todo-dates'
import { cn } from '@/utils/cn'

const actionClass = 'flex size-9 cursor-pointer items-center justify-center text-theme-dim transition-colors hover:bg-theme-border/10 hover:text-theme-text focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-40';

const TodoDateGroup = ({ group, section, label, fullDate, disabled, onDuplicate, onDelete, children }: {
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
    return <section aria-labelledby={`todo-date-${group.key}`} className='min-w-0 border border-theme-border/20 bg-theme-surface/25'>
        <header className='relative flex items-center gap-3 border-b border-theme-border/15 bg-theme-surface/50 px-3 py-2 sm:px-4'>
            <LuCalendarDays aria-hidden size={15} className={cn('shrink-0', section === 'overdue' ? 'text-red-400/80' : 'text-theme-muted')} />
            <h3 id={`todo-date-${group.key}`} title={fullDate || label} className='min-w-0 flex-1 truncate text-sm font-semibold'>{label}</h3>
            <span title={t('todo.loadedTasks')} aria-label={t('todo.dayProgress', { done, total })} className='text-[11px] tabular-nums text-theme-dim'>{done}/{total}</span>
            <div className='flex shrink-0'>
                {onDuplicate && <button type='button' disabled={disabled} onClick={onDuplicate} className={actionClass}
                    aria-label={t('todo.duplicateDate', { date: fullDate || label })} title={t('todo.duplicateDate', { date: fullDate || label })}><LuCopy aria-hidden size={14} /></button>}
                {onDelete && <button type='button' disabled={disabled} onClick={onDelete} className={cn(actionClass, 'hover:text-red-400')}
                    aria-label={t('todo.deleteDate', { date: fullDate || label })} title={t('todo.deleteDate', { date: fullDate || label })}><LuTrash2 aria-hidden size={14} /></button>}
            </div>
            <div aria-hidden className='absolute bottom-0 left-0 h-px bg-theme-accent/70 transition-[width] duration-200' style={{ width: `${done / total * 100}%` }} />
        </header>
        <ul className='divide-y divide-theme-border/10'>{children}</ul>
    </section>;
};

export default TodoDateGroup;
