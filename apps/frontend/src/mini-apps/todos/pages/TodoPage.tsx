import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuChevronDown, LuListTodo, LuLoaderCircle, LuTrash2, LuX } from 'react-icons/lu'
import { useAuth } from '@/contexts/AuthContext'
import { useTodoWorkspace } from '../hooks/useTodoWorkspace'
import TodoComposer from '../components/TodoComposer'
import TodoDuplicateDialog from '../components/TodoDuplicateDialog'
import { cn } from '@/utils/cn'
import { translateError } from '@/i18n'
import TodoRow from '../components/TodoRow'
import TodoDateGroup from '../components/TodoDateGroup'
import { TodoDeleteDialog } from '../components/TodoDeleteDialog'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent';
const dragType = 'application/x-deskelio-todo';

const TodoWorkspace = () => {
    const { t } = useTranslation(['todos', 'translation']);
    const workspace = useTodoWorkspace();
    const {
        collection, editingId, setEditingId, deleteRequest, setDeleteRequest, deleting,
        listHeading, sections, fullDateLabel, dateLabel, focusList, saveTodo,
        requestDuplication, requestDateDeletion, confirmDeletion,
    } = workspace;
    const { todos, pendingIds, loading, refreshing, loadingMore, hasMore, loadMore, isCreating, error, total } = collection;
    const scroll = useRef<HTMLElement>(null);
    const sentinel = useRef<HTMLDivElement>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [dropTarget, setDropTarget] = useState<{ id: string; placement: 'before' | 'after' } | null>(null);
    const blocked = deleting || isCreating || pendingIds.size > 0 || editingId !== null;
    const reorderDisabled = blocked || refreshing;

    useEffect(() => {
        if (!hasMore || refreshing || blocked || draggingId || error || !sentinel.current || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                loadMore();
            }
        }, { root: scroll.current, rootMargin: '320px' });
        observer.observe(sentinel.current);
        return () => observer.disconnect();
    }, [hasMore, refreshing, blocked, draggingId, error, loadMore]);

    const finishDrag = () => { setDraggingId(null); setDropTarget(null); };

    return <section ref={scroll} className='h-full overflow-y-auto font-mono text-theme-text'
        onScroll={(event) => {
            const element = event.currentTarget;
            if (!blocked && !draggingId && element.scrollHeight - element.scrollTop - element.clientHeight < 320) {
                loadMore();
            }
        }}>
        <div className='mx-auto flex w-full max-w-3xl flex-col px-4 pb-10 sm:px-7'>
            <div className='sticky top-0 z-30 space-y-4 bg-theme-background/95 pb-5 pt-5 backdrop-blur-sm sm:pt-7'>
                <header className='flex items-center gap-3'>
                    <LuListTodo aria-hidden size={21} className='text-theme-accent' />
                    <h1 className='min-w-0 flex-1 text-xl font-semibold tracking-tight'>{t('todo.title')}</h1>
                    {total > 0 && <span className='text-xs tabular-nums text-theme-dim'>{total}</span>}
                    {total > 0 && <button type='button' disabled={blocked || loading}
                        onClick={() => { collection.dismissError(); setDeleteRequest({ kind: 'all', scope: { scope: 'all' } }); }}
                        aria-label={t('todo.deleteAll')} title={t('todo.deleteAll')}
                        className={cn('flex size-10 cursor-pointer items-center justify-center text-theme-dim hover:text-red-400 disabled:opacity-40', focusClass)}>
                        <LuTrash2 aria-hidden size={16} />
                    </button>}
                </header>
                <TodoComposer workspace={workspace} />
            </div>

            {error && <div role='alert' className='mb-5 flex items-center gap-2 border border-red-400/25 p-3 text-xs text-red-400'>
                <p className='flex-1'>{translateError(error)}</p>
                <button type='button' onClick={collection.retry} className={cn('min-h-9 cursor-pointer px-2 underline', focusClass)}>{t('todo.retry')}</button>
                <button type='button' onClick={collection.dismissError} aria-label={t('translation:common.close')}
                    className={cn('flex size-9 shrink-0 cursor-pointer items-center justify-center', focusClass)}><LuX aria-hidden size={16} /></button>
            </div>}

            <div role='region' aria-labelledby='todo-list-heading' className='min-w-0'>
                <h2 id='todo-list-heading' ref={listHeading} tabIndex={-1} className='sr-only'>{t('todo.tasks')}</h2>
                {loading ? <div role='status' className='flex justify-center py-16 text-theme-dim'>
                    <LuLoaderCircle aria-hidden size={20} className='animate-spin' /><span className='sr-only'>{t('translation:common.loading')}</span>
                </div> : !todos.length ? <p role='status' className='py-16 text-center text-xs text-theme-dim'>{t('todo.noTasks')}</p> :
                    <div className='flex flex-col gap-5'>
                        {sections.flatMap((section) => section.groups.map((group) => <TodoDateGroup key={group.key}
                            group={group} section={section.key} label={dateLabel(group.date)} fullDate={fullDateLabel(group.date)} disabled={blocked || !!draggingId}
                            onDuplicate={group.key === 'unknown' ? undefined : () => requestDuplication(group.key, group.date)}
                            onDelete={group.key === 'unknown' ? undefined : () => requestDateDeletion(group.key, group.date)}>
                            {group.todos.map((todo, index) => <TodoRow key={todo.id} todo={todo} section={section.key}
                                pending={deleting || pendingIds.has('*') || pendingIds.has(todo.id)} editing={editingId === todo.id}
                                reorderDisabled={reorderDisabled} dragging={draggingId === todo.id}
                                dropPlacement={dropTarget?.id === todo.id ? dropTarget.placement : undefined}
                                onMoveUp={index > 0 ? () => { void collection.reorder(todo.id, group.todos[index - 1].id, 'before'); } : undefined}
                                onMoveDown={index < group.todos.length - 1 ? () => { void collection.reorder(todo.id, group.todos[index + 1].id, 'after'); } : undefined}
                                onDragStart={(event) => {
                                    if (reorderDisabled) {
                                        event.preventDefault();
                                        return;
                                    }
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData(dragType, todo.id);
                                    const row = event.currentTarget.closest('li');
                                    if (row) {
                                        event.dataTransfer.setDragImage(row, 32, row.clientHeight / 2);
                                    }
                                    setDraggingId(todo.id);
                                }}
                                onDragEnd={finishDrag}
                                onDragOver={(event) => {
                                    if (reorderDisabled || !draggingId || draggingId === todo.id || !group.todos.some((item) => item.id === draggingId)) return;
                                    event.preventDefault();
                                    event.dataTransfer.dropEffect = 'move';
                                    const bounds = event.currentTarget.getBoundingClientRect();
                                    const placement = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
                                    setDropTarget((previous) => previous?.id === todo.id && previous.placement === placement ? previous : { id: todo.id, placement });
                                }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    const id = event.dataTransfer.getData(dragType);
                                    if (!reorderDisabled && id !== todo.id && group.todos.some((item) => item.id === id)) {
                                        const bounds = event.currentTarget.getBoundingClientRect();
                                        void collection.reorder(id, todo.id, event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after');
                                    }
                                    finishDrag();
                                }}
                                onEdit={() => setEditingId(todo.id)} onCancelEdit={() => { setEditingId(null); focusList(); }}
                                onSave={(value, createdAt) => saveTodo(todo, value, createdAt)}
                                onToggle={() => { void collection.update(todo.id, { isCompleted: !todo.isCompleted }); }}
                                onDelete={() => { collection.dismissError(); setDeleteRequest({ kind: 'single', title: todo.title, id: todo.id }); }}
                            />)}
                        </TodoDateGroup>))}
                    </div>}
            </div>
            <div ref={sentinel} className='flex min-h-16 items-center justify-center'>
                {loadingMore ? <LuLoaderCircle role='status' aria-label={t('translation:common.loading')} size={18} className='animate-spin text-theme-dim' /> :
                    hasMore && !error && <button type='button' onClick={loadMore} disabled={blocked || refreshing} title={t('todo.loadMore')} aria-label={t('todo.loadMore')}
                        className={cn('flex size-11 cursor-pointer items-center justify-center text-theme-dim hover:text-theme-text disabled:opacity-30', focusClass)}><LuChevronDown aria-hidden size={18} /></button>}
            </div>
            <span role='status' aria-live='polite' className='sr-only'>{isCreating || pendingIds.size > 0 ? t('translation:common.saving') : ''}</span>
        </div>
        <TodoDuplicateDialog workspace={workspace} />
        {deleteRequest && <TodoDeleteDialog request={deleteRequest} isPending={deleting} error={error} onConfirm={confirmDeletion} onClose={() => setDeleteRequest(null)} />}
    </section>;
};

const TodoPage = () => {
    const { user } = useAuth();
    return user ? <TodoWorkspace key={user.id} /> : null;
};

export default TodoPage;
