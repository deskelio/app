import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LuLoaderCircle, LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { useAuth } from '@/contexts/AuthContext';
import { useTodos } from '../hooks/useTodos';
import { Gateway as gateway } from '@/utils/gateway';
import { cn } from '@/utils/cn';
import { translateError } from '@/i18n';
import { getTodoDateSections, localDateKey } from '../utils/todo-dates';
import dayjs from '@/utils/date';
import Dialog from '@/components/Dialog';
import Button from '@/components/common/Button';
import TextInput from '@/components/common/TextInput';
import TodoDateField from '../components/TodoDateField';
import TodoRow from '../components/TodoRow';
import TodoDateGroup from '../components/TodoDateGroup';
import type { GatewayTodo as Todo } from '@nodus/shared';

type DeleteRequest = { ids: string[] } & (
    { kind: 'single'; title: string } | { kind: 'date'; key: string; label: string } | { kind: 'all' }
);
const focusClass =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-accent';

function TodoWorkspace() {
    const { t, i18n } = useTranslation(['todos', 'translation']);
    const collection = useTodos();
    const { todos, pendingIds, loading, isCreating, error } = collection;
    const [title, setTitle] = useState('');
    const [invalidTitle, setInvalidTitle] = useState(false);
    const [draftDate, setDraftDate] = useState<string | null>(null);
    const [invalidDraftDate, setInvalidDraftDate] = useState(false);
    const [now, setNow] = useState(() => dayjs().toDate());
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [duplicateRequest, setDuplicateRequest] = useState<{ key: string; label: string } | null>(null);
    const [destination, setDestination] = useState('');
    const [invalidDestination, setInvalidDestination] = useState(false);
    const deleteLock = useRef(false);
    const composer = useRef<HTMLInputElement>(null);
    const listHeading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(dayjs().toDate()), 30_000);
        return () => window.clearInterval(timer);
    }, []);
    const sortedTodos = [...todos].sort(
        (a, b) =>
            Number(a.isCompleted) - Number(b.isCompleted) ||
            dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf() ||
            a.id.localeCompare(b.id),
    );
    const sections = getTodoDateSections(sortedTodos, now);
    function fullDateLabel(date: Date) {
        const value = dayjs(date);
        return value.isValid() ? value.locale(i18n.resolvedLanguage?.split('-')[0] ?? 'en').format('LL') : '';
    }

    function dateLabel(date: Date) {
        const value = dayjs(date);
        if (value.isSame(now, 'day')) return t('todo.today');
        if (value.isSame(dayjs(now).subtract(1, 'day'), 'day')) return t('todo.yesterday');
        if (value.isSame(dayjs(now).add(1, 'day'), 'day')) return t('todo.tomorrow');
        return fullDateLabel(date) || t('todo.unknownDate');
    }

    function focusList() {
        requestAnimationFrame(() => listHeading.current?.focus());
    }

    async function createTodo(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isCreating || deleteLock.current) return;
        const value = title.trim();
        if (value.length < 3 || value.length > 200) {
            setInvalidTitle(true);
            composer.current?.focus();
            return;
        }
        const today = dayjs();
        const target = draftDate === null ? today : dayjs(draftDate, 'YYYY-MM-DD', true);
        if (!target.isValid()) {
            setInvalidDraftDate(true);
            return;
        }
        if (
            await collection.create(
                value,
                target.isSame(today, 'day') ? undefined : target.startOf('day').toISOString(),
            )
        ) {
            setTitle('');
            setInvalidTitle(false);
            setDraftDate(null);
            requestAnimationFrame(() => composer.current?.focus());
        }
    }

    async function saveTodo(todo: Todo, value: string, createdAt: string) {
        if (
            (value === todo.title && createdAt === todo.createdAt) ||
            (await collection.update(todo.id, { title: value, createdAt }))
        ) {
            setEditingId(null);
            focusList();
        }
    }

    async function confirmDuplication(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!duplicateRequest || isCreating) return;
        const target = dayjs(destination, 'YYYY-MM-DD', true);
        if (!target.isValid()) {
            setInvalidDestination(true);
            return;
        }
        const source = dayjs(duplicateRequest.key, 'YYYY-MM-DD', true);
        if (
            await collection.duplicateDate({
                sourceStart: source.startOf('day').toISOString(),
                sourceEnd: source.add(1, 'day').startOf('day').toISOString(),
                destination: target.startOf('day').toISOString(),
            })
        ) {
            setDuplicateRequest(null);
            focusList();
        }
    }

    async function confirmDeletion() {
        if (!deleteRequest || deleteLock.current) return;
        const request = deleteRequest;
        const ids = request.ids.filter((id) =>
            todos.some(
                (todo) =>
                    todo.id === id &&
                    (request.kind !== 'date' || localDateKey(dayjs(todo.createdAt).toDate()) === request.key),
            ),
        );
        if (!ids.length) {
            setDeleteRequest(null);
            return;
        }
        deleteLock.current = true;
        setDeleting(true);
        collection.dismissError();
        const failed: string[] = [];
        try {
            for (let index = 0; index < ids.length; index += 4) {
                const batch = ids.slice(index, index + 4);
                const results = await Promise.all(batch.map((id) => collection.remove(id, true)));
                results.forEach((success, position) => {
                    if (!success) failed.push(batch[position]);
                });
            }
            setEditingId((current) =>
                current && ids.includes(current) && !failed.includes(current) ? null : current,
            );
            setDeleteRequest(failed.length ? { ...request, ids: failed } : null);
            if (!failed.length) focusList();
        } finally {
            deleteLock.current = false;
            setDeleting(false);
        }
    }

    return (
        <section className='h-full overflow-y-auto p-4 font-mono text-theme-text sm:p-6'>
            <div className='mx-auto flex w-full max-w-3xl flex-col gap-6 sm:gap-8'>
                <header className='flex flex-wrap items-center justify-between gap-3 border-b border-theme-border/20 pb-5'>
                    <h1 className='text-2xl font-bold tracking-tight'>{t('todo.title')}</h1>
                    {todos.length > 0 && (
                        <button
                            type='button'
                            disabled={deleting || loading || isCreating || pendingIds.size > 0}
                            onClick={() => {
                                collection.dismissError();
                                setDeleteRequest({ kind: 'all', ids: todos.map((todo) => todo.id) });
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

                <form
                    onSubmit={createTodo}
                    className='flex flex-col items-start gap-4 border border-theme-border/20 bg-theme-surface/40 p-4 sm:p-5'
                >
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
                            onChange={(event) => {
                                setTitle(event.target.value);
                                setInvalidTitle(false);
                            }}
                        />
                        <TodoDateField
                            value={draftDate ?? localDateKey(now)}
                            disabled={isCreating || deleting}
                            invalid={invalidDraftDate}
                            onChange={(value) => {
                                setDraftDate(value);
                                setInvalidDraftDate(false);
                            }}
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
                                                    : () => {
                                                          collection.dismissError();
                                                          setDestination(localDateKey(dayjs().toDate()));
                                                          setInvalidDestination(false);
                                                          setDuplicateRequest({
                                                              key: group.key,
                                                              label: fullDateLabel(group.date),
                                                          });
                                                      }
                                            }
                                            onDelete={() => {
                                                collection.dismissError();
                                                setDeleteRequest({
                                                    kind: 'date',
                                                    key: group.key,
                                                    label: fullDateLabel(group.date) || dateLabel(group.date),
                                                    ids: group.todos.map((todo) => todo.id),
                                                });
                                            }}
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
                                                        void collection.update(todo.id, {
                                                            isCompleted: !todo.isCompleted,
                                                        });
                                                    }}
                                                    onDelete={() => {
                                                        collection.dismissError();
                                                        setDeleteRequest({
                                                            kind: 'single',
                                                            title: todo.title,
                                                            ids: [todo.id],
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
                <span role='status' aria-live='polite' className='sr-only'>
                    {isCreating || pendingIds.size > 0 ? t('translation:common.saving') : ''}
                </span>
            </div>

            {duplicateRequest && (
                <Dialog
                    title={t('todo.duplicateDateTitle')}
                    isPending={isCreating}
                    onClose={() => setDuplicateRequest(null)}
                >
                    <form onSubmit={confirmDuplication} className='flex flex-col gap-5 p-5 sm:p-6'>
                        <p className='text-sm leading-7 text-theme-muted'>
                            {t('todo.duplicateDateDescription', { date: duplicateRequest.label })}
                        </p>
                        <TodoDateField
                            label={t('todo.duplicateDateDestination')}
                            value={destination}
                            disabled={isCreating}
                            invalid={invalidDestination}
                            onChange={(value) => {
                                setDestination(value);
                                setInvalidDestination(false);
                            }}
                        />
                        {error && (
                            <p role='alert' className='text-xs text-red-400'>
                                {translateError(error)}
                            </p>
                        )}
                        <div className='flex justify-end gap-3'>
                            <button
                                type='button'
                                disabled={isCreating}
                                onClick={() => setDuplicateRequest(null)}
                                className={cn(
                                    'min-h-11 cursor-pointer border border-theme-border/30 px-4 text-xs text-theme-muted disabled:opacity-40',
                                    focusClass,
                                )}
                            >
                                {t('translation:common.cancel')}
                            </button>
                            <button
                                type='submit'
                                disabled={isCreating}
                                className={cn(
                                    'flex min-h-11 cursor-pointer items-center gap-2 border border-theme-accent/50 bg-theme-accent/10 px-4 text-xs text-theme-highlight hover:bg-theme-accent/20 disabled:opacity-40',
                                    focusClass,
                                )}
                            >
                                {isCreating && (
                                    <LuLoaderCircle aria-hidden size={14} className='animate-spin' />
                                )}
                                {t('todo.duplicateDateAction')}
                            </button>
                        </div>
                    </form>
                </Dialog>
            )}

            {deleteRequest && (
                <Dialog
                    title={t(
                        deleteRequest.kind === 'single'
                            ? 'todo.deleteTitle'
                            : deleteRequest.kind === 'all'
                              ? 'todo.deleteAllTitle'
                              : 'todo.deleteDateTitle',
                    )}
                    isPending={deleting}
                    onClose={() => setDeleteRequest(null)}
                >
                    <div className='flex flex-col gap-5 p-5 sm:p-6'>
                        <p className='text-sm leading-7 text-theme-muted [overflow-wrap:anywhere]'>
                            {deleteRequest.kind === 'single'
                                ? t('todo.deleteConfirm', { title: deleteRequest.title })
                                : deleteRequest.kind === 'all'
                                  ? t('todo.deleteAllConfirm', { count: deleteRequest.ids.length })
                                  : t('todo.deleteDateConfirm', {
                                        count: deleteRequest.ids.length,
                                        date: deleteRequest.label,
                                    })}
                        </p>
                        {error && (
                            <p role='alert' className='text-xs text-red-400'>
                                {translateError(error)}
                            </p>
                        )}
                        <div className='flex justify-end gap-3'>
                            <button
                                type='button'
                                disabled={deleting}
                                onClick={() => setDeleteRequest(null)}
                                className={cn(
                                    'min-h-11 cursor-pointer border border-theme-border/30 px-4 text-xs text-theme-muted disabled:opacity-40',
                                    focusClass,
                                )}
                            >
                                {t('translation:common.cancel')}
                            </button>
                            <button
                                type='button'
                                disabled={deleting}
                                onClick={() => {
                                    void confirmDeletion();
                                }}
                                className={cn(
                                    'min-h-11 cursor-pointer border border-red-400/50 bg-red-500/10 px-4 text-xs text-red-400 hover:bg-red-500/20 disabled:opacity-40',
                                    focusClass,
                                )}
                            >
                                {t('translation:common.delete')}
                            </button>
                        </div>
                    </div>
                </Dialog>
            )}
        </section>
    );
}

export default function TodoPage() {
    const { user } = useAuth();
    useEffect(() => gateway.subscribeTopic('todos'), []);
    return user ? <TodoWorkspace key={user.id} /> : null;
}
