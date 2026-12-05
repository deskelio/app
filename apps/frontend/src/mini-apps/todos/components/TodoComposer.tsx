import { useTranslation } from 'react-i18next'
import { LuPlus } from 'react-icons/lu'
import Button from '@/components/common/Button'
import TextInput from '@/components/common/TextInput'
import TodoDateField from './TodoDateField'
import { localDateKey } from '../utils/todo-dates'
import type { TodoWorkspaceState } from '../hooks/useTodoWorkspace'

const TodoComposer = ({ workspace }: { workspace: TodoWorkspaceState }) => {
    const { t } = useTranslation('todos');
    const {
        collection: { isCreating }, deleting, duplicateRequest, createTodo, composer,
        title, setTitle, invalidTitle, setInvalidTitle, draftDate, setDraftDate,
        invalidDraftDate, setInvalidDraftDate, now,
    } = workspace;

    return (
        <form onSubmit={createTodo} className='flex flex-col items-start gap-4 border border-theme-border/20 bg-theme-surface/40 p-4 sm:p-5'>
            <div className='grid w-full gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]'>
                <TextInput
                    ref={composer}
                    label={t('todo.titleLabel')}
                    value={title}
                    placeholder={t('todo.titlePlaceholder')}
                    maxLength={200}
                    autoComplete='off'
                    disabled={isCreating || deleting}
                    aria-invalid={invalidTitle}
                    error={invalidTitle ? t('todo.titleHint') : undefined}
                    onChange={(event) => { setTitle(event.target.value); setInvalidTitle(false); }}
                />
                <TodoDateField
                    value={draftDate ?? localDateKey(now)}
                    disabled={isCreating || deleting}
                    invalid={invalidDraftDate}
                    onChange={(value) => { setDraftDate(value); setInvalidDraftDate(false); }}
                />
            </div>
            <Button
                type='submit'
                loading={isCreating && !duplicateRequest}
                disabled={deleting || isCreating}
                className='w-auto border border-theme-accent bg-theme-accent/10 text-theme-highlight hover:bg-theme-accent/20 focus-visible:ring-2 focus-visible:ring-theme-accent'
            >
                <LuPlus aria-hidden size={16} />
                {t('todo.add')}
            </Button>
        </form>
    );
};

export default TodoComposer;
