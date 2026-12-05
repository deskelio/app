import { useTranslation } from 'react-i18next'
import type { TodoWorkspaceState } from '../hooks/useTodoWorkspace'

const TodoPagination = ({ workspace }: { workspace: TodoWorkspaceState }) => {
    const { t } = useTranslation('todos');
    const { collection, deleting, hasVisibleEdit, focusList } = workspace;
    const { page, total, totalPages, loading, refreshing, isCreating, pendingIds } = collection;
    if (!total) return null;
    const disabled = loading || refreshing || deleting || isCreating || pendingIds.size > 0 || hasVisibleEdit;
    const buttonClass = 'min-h-11 cursor-pointer border border-theme-border/30 px-3 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent';
    const goToPage = (next: number) => { collection.setPage(next); focusList(); };

    return (
        <nav aria-label={t('todo.pagination.label')} className='flex flex-wrap items-center justify-between gap-3 border-t border-theme-border/20 pt-4 text-xs text-theme-muted'>
            <p aria-live='polite'>{t('todo.pagination.status', { page, pages: totalPages, total })}</p>
            <div className='flex gap-2'>
                <button type='button' disabled={page <= 1 || disabled} onClick={() => goToPage(page - 1)} className={buttonClass}>
                    {t('todo.pagination.previous')}
                </button>
                <button type='button' disabled={page >= totalPages || disabled} onClick={() => goToPage(page + 1)} className={buttonClass}>
                    {t('todo.pagination.next')}
                </button>
            </div>
            {totalPages > 1 && <p className='w-full text-[10px]'>{t('todo.pagination.scopeHint')}</p>}
        </nav>
    );
};

export default TodoPagination;
