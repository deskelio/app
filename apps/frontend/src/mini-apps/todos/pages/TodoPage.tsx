import { useTranslation } from 'react-i18next'
import { LuLoaderCircle, LuTrash2, LuX } from 'react-icons/lu'
import { useAuth } from '@/contexts/AuthContext'
import { useTodoWorkspace } from '../hooks/useTodoWorkspace'
import TodoComposer from '../components/TodoComposer'
import TodoDuplicateDialog from '../components/TodoDuplicateDialog'
import TodoPagination from '../components/TodoPagination'
import { cn } from '@/utils/cn'
import { translateError } from '@/i18n'
import TodoRow from '../components/TodoRow'
import TodoDateGroup from '../components/TodoDateGroup'
import { TodoDeleteDialog } from '../components/TodoDeleteDialog'
const focusClass =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent';

const TodoWorkspace = () => {
    const { t } = useTranslation(['todos', 'translation']);
    const workspace = useTodoWorkspace();
    const {
        collection, editingId, setEditingId, deleteRequest, setDeleteRequest, deleting,
        listHeading, sections, fullDateLabel, dateLabel, focusList, saveTodo,
        requestDuplication, requestDateDeletion, confirmDeletion,
    } = workspace;
    const { todos, pendingIds, loading, isCreating, error, total } = collection;

    return (
        <section className='h-full overflow-y-auto p-4 font-mono text-theme-text sm:p-6'>
            <div className='mx-auto flex w-full max-w-3xl flex-col gap-6 sm:gap-8'>
                <header className='flex flex-wrap items-center justify-between gap-3 border-b border-theme-border/20 pb-5'>
                    <h1 className='text-2xl font-bold tracking-tight'>{t('todo.title')}</h1>
                    {total > 0 && (
                        <button
                            type='button'
                            disabled={deleting || loading || isCreating || pendingIds.size > 0}
                            onClick={() => {
                                collection.dismissError();
                                setDeleteRequest({ kind: 'all', scope: { scope: 'all' } });
                            }}
                            className={cn(
                                'flex min-h-11 cursor-pointer items-center gap-2 text-[10px] text-theme-muted hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40',
                                focusClass,
                            )}
                        >
                            <LuTrash2 aria-hidden size={14} />
                            {t('todo.deleteAll')}
                        </button>
                    )}
                </header>

                <TodoComposer workspace={workspace} />

                {error && (
                    <div
                        role='alert'
                        className='flex items-center gap-2 border border-red-400/25 p-3 text-xs text-red-400'
                    >
                        <p className='flex-1'>{translateError(error)}</p>
                        <button
                            type='button'
                            onClick={collection.retry}
                            className={cn('min-h-9 cursor-pointer px-2 underline', focusClass)}
                        >
                            {t('todo.retry')}
                        </button>
                        <button
                            type='button'
                            onClick={collection.dismissError}
                            aria-label={t('translation:common.close')}
                            className={cn(
                                'flex size-9 shrink-0 cursor-pointer items-center justify-center',
                                focusClass,
                            )}
                        >
                            <LuX aria-hidden size={16} />
                        </button>
                    </div>
                )}

                <div role='region' aria-labelledby='todo-list-heading' className='min-w-0'>
                    <h2 id='todo-list-heading' ref={listHeading} tabIndex={-1} className='sr-only'>
                        {t('todo.tasks')}
                    </h2>
                    {loading ? (
                        <div role='status' className='flex justify-center py-16 text-theme-dim'>
                            <LuLoaderCircle aria-hidden size={20} className='animate-spin' />
                            <span className='sr-only'>{t('translation:common.loading')}</span>
                        </div>
                    ) : !todos.length ? (
                        <p role='status' className='py-16 text-center text-xs text-theme-dim'>
                            {t('todo.noTasks')}
                        </p>
                    ) : (
                        <div className='flex flex-col gap-8'>
                            {sections.map((section) => (
                                <section
                                    key={section.key}
                                    aria-labelledby={`todo-section-${section.key}`}
                                    className='flex flex-col gap-5'
                                >
                                    <h3
                                        id={`todo-section-${section.key}`}
                                        className={cn(
                                            'text-[10px] font-bold uppercase tracking-[0.15em]',
                                            (section.key === 'today' || section.key === 'tomorrow') &&
                                                'sr-only',
                                            section.key === 'overdue' ? 'text-red-400' : 'text-theme-dim',
                                        )}
                                    >
                                        {t(`todo.dateSections.${section.key}`)}
                                    </h3>
                                    {section.groups.map((group) => (
                                        <TodoDateGroup
                                            key={group.key}
                                            group={group}
                                            section={section.key}
                                            label={dateLabel(group.date)}
                                            fullDate={fullDateLabel(group.date)}
                                            disabled={deleting || isCreating || pendingIds.size > 0}
                                            onDuplicate={
                                                group.key === 'unknown'
                                                    ? undefined
                                                    : () => requestDuplication(group.key, group.date)
                                            }
                                            onDelete={group.key === 'unknown'
                                                ? undefined
                                                : () => requestDateDeletion(group.key, group.date)}
                                        >
                                            {group.todos.map((todo) => (
                                                <TodoRow
                                                    key={todo.id}
                                                    todo={todo}
                                                    section={section.key}
                                                    pending={deleting || pendingIds.has(todo.id)}
                                                    editing={editingId === todo.id}
                                                    onEdit={() => setEditingId(todo.id)}
                                                    onCancelEdit={() => {
                                                        setEditingId(null);
                                                        focusList();
                                                    }}
                                                    onSave={(value, createdAt) =>
                                                        saveTodo(todo, value, createdAt)
                                                    }
                                                    onToggle={() => {
                                                        collection.update(todo.id, {
                                                            isCompleted: !todo.isCompleted,
                                                        });
                                                    }}
                                                    onDelete={() => {
                                                        collection.dismissError();
                                                        setDeleteRequest({
                                                            kind: 'single',
                                                            title: todo.title,
                                                            id: todo.id,
                                                        });
                                                    }}
                                                />
                                            ))}
                                        </TodoDateGroup>
                                    ))}
                                </section>
                            ))}
                        </div>
                    )}
                </div>
                <TodoPagination workspace={workspace} />
                <span role='status' aria-live='polite' className='sr-only'>
                    {isCreating || pendingIds.size > 0 ? t('translation:common.saving') : ''}
                </span>
            </div>

            <TodoDuplicateDialog workspace={workspace} />

            {deleteRequest && (
                <TodoDeleteDialog
                    request={deleteRequest}
                    isPending={deleting}
                    error={error}
                    onConfirm={confirmDeletion}
                    onClose={() => setDeleteRequest(null)}
                />
            )}
        </section>
    );
};

const TodoPage = () => {
    const { user } = useAuth();
    return user ? <TodoWorkspace key={user.id} /> : null;
};

export default TodoPage;
