import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuCalendarDays, LuPlus } from 'react-icons/lu'
import TodoDateField from './TodoDateField'
import { localDateKey } from '../utils/todo-dates'
import type { TodoWorkspaceState } from '../hooks/useTodoWorkspace'
import dayjs from '@/utils/date'

const TodoComposer = ({ workspace }: { workspace: TodoWorkspaceState }) => {
    const { t } = useTranslation('todos');
    const [showDate, setShowDate] = useState(false);
    const {
        collection: { isCreating, pendingIds }, deleting, createTodo, composer,
        title, setTitle, invalidTitle, setInvalidTitle, draftDate, setDraftDate,
        invalidDraftDate, setInvalidDraftDate, now,
    } = workspace;
    const disabled = isCreating || deleting || pendingIds.size > 0;
    const date = draftDate ?? localDateKey(now);
    return <form onSubmit={createTodo} className='border border-theme-border/30 bg-theme-surface/70 focus-within:border-theme-accent/60'>
        <div className='flex min-w-0 items-center gap-1 p-2'>
            <input ref={composer} value={title} aria-label={t('todo.titleLabel')} placeholder={t('todo.titlePlaceholder')}
                maxLength={200} autoComplete='off' disabled={disabled} aria-invalid={invalidTitle}
                aria-describedby={invalidTitle ? 'todo-composer-error' : undefined}
                onChange={(event) => { setTitle(event.target.value); setInvalidTitle(false); }}
                className='min-h-11 min-w-0 flex-1 bg-transparent px-2 text-sm text-theme-text outline-none placeholder:text-theme-dim disabled:opacity-50' />
            <button type='button' disabled={disabled} title={t('todo.date')} aria-label={t('todo.date')} aria-expanded={showDate}
                onClick={() => setShowDate((value) => !value)} className='flex min-h-11 shrink-0 cursor-pointer items-center gap-2 px-2 text-theme-muted hover:text-theme-highlight focus-visible:outline-2 focus-visible:outline-theme-accent'>
                <LuCalendarDays aria-hidden size={16} /><span className='hidden text-xs sm:inline'>{date === localDateKey(now) ? t('todo.today') : dayjs(date).format('DD/MM')}</span>
            </button>
            <button type='submit' disabled={disabled} title={t('todo.add')} aria-label={t('todo.add')}
                className='flex size-11 shrink-0 cursor-pointer items-center justify-center bg-theme-accent/15 text-theme-highlight hover:bg-theme-accent/25 focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-40'>
                <LuPlus aria-hidden size={20} />
            </button>
        </div>
        {invalidTitle && <p id='todo-composer-error' role='alert' className='px-4 pb-3 text-xs text-red-400'>{t('todo.titleHint')}</p>}
        {(showDate || invalidDraftDate) && <div className='border-t border-theme-border/20 p-4'>
            <TodoDateField value={date} disabled={disabled} invalid={invalidDraftDate}
                onChange={(value) => { setDraftDate(value); setInvalidDraftDate(false); }} />
        </div>}
    </form>;
};

export default TodoComposer;
