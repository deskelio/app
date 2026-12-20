import { useTranslation } from 'react-i18next'
import { LuLoaderCircle } from 'react-icons/lu'
import Dialog from '@/components/Dialog'
import { translateError } from '@/i18n'
import TodoDateField from './TodoDateField'
import type { TodoWorkspaceState } from '../hooks/useTodoWorkspace'

const TodoDuplicateDialog = ({ workspace }: { workspace: TodoWorkspaceState }) => {
    const { t } = useTranslation(['todos', 'translation']);
    const {
        collection: { isCreating, error }, duplicateRequest, setDuplicateRequest,
        confirmDuplication, destination, setDestination, invalidDestination, setInvalidDestination,
    } = workspace;
    if (!duplicateRequest) {
        return null;
    }

    return (
        <Dialog title={t('todo.duplicateDateTitle')} isPending={isCreating} onClose={() => setDuplicateRequest(null)}>
            <form onSubmit={confirmDuplication} className='flex flex-col gap-5 p-5 sm:p-6'>
                <p className='text-sm leading-7 text-theme-muted'>
                    {t('todo.duplicateDateDescription', { date: duplicateRequest.label })}
                </p>
                <TodoDateField
                    label={t('todo.duplicateDateDestination')}
                    value={destination}
                    disabled={isCreating}
                    invalid={invalidDestination}
                    onChange={(value) => { setDestination(value); setInvalidDestination(false); }}
                />
                {error && <p role='alert' className='text-xs text-red-400'>{translateError(error)}</p>}
                <div className='flex justify-end gap-3'>
                    <button
                        type='button'
                        disabled={isCreating}
                        onClick={() => setDuplicateRequest(null)}
                        className='min-h-11 cursor-pointer border border-theme-border/30 px-4 text-xs text-theme-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent'
                    >
                        {t('translation:common.cancel')}
                    </button>
                    <button
                        type='submit'
                        disabled={isCreating}
                        className='flex min-h-11 cursor-pointer items-center gap-2 border border-theme-accent/50 bg-theme-accent/10 px-4 text-xs text-theme-highlight hover:bg-theme-accent/20 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent'
                    >
                        {isCreating && <LuLoaderCircle aria-hidden size={14} className='animate-spin' />}
                        {t('todo.duplicateDateAction')}
                    </button>
                </div>
            </form>
        </Dialog>
    );
};

export default TodoDuplicateDialog;
