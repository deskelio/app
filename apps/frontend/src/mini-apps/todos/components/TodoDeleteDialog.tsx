import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuLoaderCircle } from 'react-icons/lu'
import Dialog from '@/components/Dialog'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { TodoAPI, type TodoScope } from '../api/TodoAPI'

export type TodoDeleteRequest =
    | { kind: 'single'; id: string; title: string }
    | { kind: 'date'; label: string; scope: Extract<TodoScope, { scope: 'date' }> }
    | { kind: 'all'; scope: { scope: 'all' } };

export const TodoDeleteDialog = ({ request, isPending, error, onConfirm, onClose }: {
    request: TodoDeleteRequest;
    isPending: boolean;
    error: string | null;
    onConfirm: () => Promise<void>;
    onClose: () => void;
}) => {
    const { t } = useTranslation(['todos', 'translation']);
    const [count, setCount] = useState<number | null>(request.kind === 'single' ? 1 : null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (request.kind === 'single') return;
        const controller = new AbortController();
        TodoAPI.count(request.scope, controller.signal).then(({ data }) => {
            if (!controller.signal.aborted) {
                setCount(data.count);
            }
        }).catch((failure) => {
            if (!controller.signal.aborted) {
                setLoadError(getApiErrorCode(failure));
            }
        });
        return () => controller.abort();
    }, [request, attempt]);

    const displayError = loadError ?? error;
    const message = request.kind === 'single'
        ? t('todo.deleteConfirm', { title: request.title })
        : request.kind === 'all'
            ? t('todo.deleteAllConfirm', { count: count ?? 0 })
            : t('todo.deleteDateConfirm', { count: count ?? 0, date: request.label });

    return (
        <Dialog
            title={t(request.kind === 'single' ? 'todo.deleteTitle' : request.kind === 'all' ? 'todo.deleteAllTitle' : 'todo.deleteDateTitle')}
            isPending={isPending}
            onClose={onClose}
        >
            <div className='flex flex-col gap-5 p-5 sm:p-6'>
                {count === null && !loadError ? (
                    <p role='status' className='text-sm text-theme-muted'>{t('translation:common.loading')}</p>
                ) : count !== null && (
                    <p className='text-sm leading-7 text-theme-muted [overflow-wrap:anywhere]'>{count === 0 ? t('todo.noTasks') : message}</p>
                )}
                {displayError && <p role='alert' className='text-xs text-red-400'>{translateError(displayError)}</p>}
                <div className='flex justify-end gap-3'>
                    <button type='button' disabled={isPending} onClick={onClose}
                        className='min-h-11 cursor-pointer border border-theme-border/30 px-4 text-xs text-theme-muted focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-40'>
                        {t('translation:common.cancel')}
                    </button>
                    {loadError ? (
                        <button type='button' onClick={() => { setLoadError(null); setAttempt((value) => value + 1); }}
                            className='min-h-11 cursor-pointer px-4 text-xs text-theme-text underline focus-visible:outline-2 focus-visible:outline-theme-accent'>
                            {t('todo.retry')}
                        </button>
                    ) : (
                        <button type='button' disabled={isPending || count === null || count === 0} onClick={() => { onConfirm(); }}
                            className='flex min-h-11 cursor-pointer items-center gap-2 border border-red-400/50 bg-red-500/10 px-4 text-xs text-red-400 hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-40'>
                            {isPending && <LuLoaderCircle aria-hidden size={14} className='animate-spin' />}
                            {t('translation:common.delete')}
                        </button>
                    )}
                </div>
            </div>
        </Dialog>
    );
};
