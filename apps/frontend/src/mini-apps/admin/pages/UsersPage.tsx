import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { LuChevronLeft, LuChevronRight, LuPencil, LuRefreshCw, LuSearch, LuTrash2, LuUser } from 'react-icons/lu'
import { AdminAPI, type UserSearchResponse, type UserStatus } from '../api/AdminAPI'
import UserEditor from '../components/UserEditor'
import UserBadges from '@/components/UserBadges'
import UserProfileCard from '@/components/UserProfileCard'
import Dialog from '@/components/Dialog'
import Button from '@/components/common/Button'
import TextInput from '@/components/common/TextInput'
import Select from '@/components/common/Select'
import ProgressBar from '@/components/common/ProgresBar'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'
import { translateError } from '@/i18n'
import { useAuth } from '@/contexts/AuthContext'
import type { User } from '@/types/user'
import { getApiErrorCode } from '@/utils/api-error'
import { cn } from '@/utils/cn'
import { formatSessionActivity } from '@/utils/sessionActivity'
import { getWallpaperUrl } from '@/utils/wallpaper'

const iconButton = 'size-9 w-9 shrink-0 border border-theme-border/20 bg-transparent p-0 text-theme-muted hover:border-theme-accent/50 hover:bg-theme-border/10 focus-visible:ring-theme-accent';

export default function UsersPage() {
    const { t, i18n } = useTranslation(['admin', 'translation']);
    const { getUser, logout } = useAuth();
    const navigate = useNavigate();
    const { clearMiniApp } = useMiniApp();
    const { withoutPrompt } = useUnsavedChangesGuard();
    const [now, setNow] = useState(Date.now);
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<UserStatus>('all');
    const [page, setPage] = useState(1);
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState<UserSearchResponse>({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } });
    const requestKey = JSON.stringify([query, page, status, revision]);
    const [requestState, setRequestState] = useState<{ key: string; error: string | null } | null>(null);
    const isLoading = requestState?.key !== requestKey;
    const [isPending, setIsPending] = useState(false);
    const [actionError, setActionError] = useState<{ key: string; value: string | null } | null>(null);
    const error = actionError?.key === requestKey ? actionError.value : requestState?.key === requestKey ? requestState.error : null;
    const setError = (value: string | null) => setActionError({ key: requestKey, value });
    const [feedback, setFeedback] = useState<'updated' | 'deleted' | null>(null);
    const [viewing, setViewing] = useState<User | null>(null);
    const [editing, setEditing] = useState<User | null>(null);
    const [editorDirty, setEditorDirty] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 15000);
        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        let inFlight = false;
        const loadUsers = async () => {
            if (inFlight) return;
            inFlight = true;
            try {
                const response = await AdminAPI.searchUsers(query, page, status, controller.signal);
                if (controller.signal.aborted) return;
                if (page > response.meta.totalPages) { setPage(Math.max(1, response.meta.totalPages)); return; }
                setResult(response); setRequestState({ key: requestKey, error: null });
            } catch (failure) {
                if (!controller.signal.aborted) setRequestState({ key: requestKey, error: getApiErrorCode(failure) });
            } finally { inFlight = false; }
        };
        void loadUsers();
        const timer = window.setInterval(() => { void loadUsers(); }, 30000);
        return () => { controller.abort(); window.clearInterval(timer); };
    }, [query, page, status, revision, requestKey]);

    const handleSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isPending) return;
        setQuery(search.trim()); setPage(1); setRevision(value => value + 1); setFeedback(null);
    };
    const handleSaved = (updated: User) => {
        if (String(getUser()?.id) === String(updated.id) && (hasFlag(updated.flags, UserFlags.DISABLED) || !hasFlag(updated.flags, UserFlags.ADMIN))) {
            withoutPrompt(() => { clearMiniApp(); navigate('/', { replace: true }); });
            return;
        }
        setEditing(null); setFeedback('updated'); setRevision(value => value + 1);
    };
    const handleDelete = async () => {
        if (!deleteTarget || isPending) return;
        setIsPending(true); setError(null); setFeedback(null);
        try {
            await AdminAPI.deleteUser(deleteTarget.id);
            if (String(getUser()?.id) === String(deleteTarget.id)) {
                withoutPrompt(() => { logout(); clearMiniApp(); navigate('/auth/login', { replace: true }); });
                return;
            }
            setDeleteTarget(null); setFeedback('deleted'); setRevision(value => value + 1);
        } catch (failure) { setError(getApiErrorCode(failure)); }
        finally { setIsPending(false); }
    };

    return <section className='h-full overflow-y-auto p-4 sm:p-5'>
        <div className='flex w-full flex-col gap-4'>
            <form onSubmit={handleSearch} className='grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto_auto]'>
                <div className='col-span-3 sm:col-span-1'><TextInput id='admin-search' className='min-h-10 px-3 py-2' label={t('admin.searchLabel')}
                    placeholder={t('admin.searchPlaceholder')} value={search} onChange={event => setSearch(event.target.value)} maxLength={100} disabled={isPending} autoComplete='off' /></div>
                <Select id='admin-status' label={t('admin.statusLabel')} value={status} disabled={isPending}
                    onChange={event => { setStatus(event.target.value as UserStatus); setPage(1); setQuery(search.trim()); setFeedback(null); }}>
                    {(['all', 'active', 'disabled'] as const).map(value => <option key={value} value={value}>{t(`admin.status.${value}`)}</option>)}
                </Select>
                <Button type='submit' disabled={isPending || isLoading} aria-label={t('admin.search')} title={t('admin.search')}
                    className='size-10 w-10 border border-theme-accent/40 bg-theme-accent/10 p-0 text-theme-highlight'><LuSearch aria-hidden size={17} /></Button>
                <Button type='button' disabled={isPending || isLoading} onClick={() => setRevision(value => value + 1)} aria-label={t('admin.refresh')} title={t('admin.refresh')}
                    className={cn(iconButton, 'size-10 w-10')}><LuRefreshCw aria-hidden size={16} className={isLoading ? 'animate-spin' : undefined} /></Button>
            </form>
            {error && !deleteTarget && <p role='alert' className='border-l-2 border-red-400/50 px-3 py-2 text-xs text-red-400'>{translateError(error)}</p>}
            {feedback && <p role='status' className='text-xs text-theme-highlight'>{t(`admin.${feedback}`)}</p>}
            <div aria-busy={isLoading} className='min-w-0 border border-theme-border/20'>
                <div className='flex items-center justify-between border-b border-theme-border/20 bg-theme-surface/50 px-3 py-2'>
                    <h2 className='text-xs font-semibold'>{t('admin.users')}</h2>
                    <span className='text-[11px] tabular-nums text-theme-dim'>{t('admin.results', { count: result.meta.total })}</span>
                </div>
                {isLoading ? <div role='status' className='p-6'><ProgressBar infinite label={t('translation:common.loading')} /></div> :
                    !result.data.length ? <p className='px-4 py-10 text-center text-xs text-theme-dim'>{t('admin.noUsers')}</p> :
                    <div className='divide-y divide-theme-border/15'>
                        {result.data.map(user => {
                            const disabled = hasFlag(user.flags, UserFlags.DISABLED);
                            const avatar = getWallpaperUrl(user.avatar);
                            const activity = user.isOnline ? t('admin.online') : (() => {
                                const time = formatSessionActivity(user.lastActiveAt, i18n.resolvedLanguage ?? i18n.language, now);
                                return time ? t('admin.lastActive', { time }) : t('admin.activityUnknown');
                            })();
                            return <article key={user.id}
                                onClick={event => {
                                    if (isPending || (event.target instanceof Element && event.target.closest('button, a, input, select, textarea'))) return;
                                    setViewing(user);
                                }}
                                className={cn('grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 hover:bg-theme-border/5 sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,11rem)_auto_auto]', !isPending && 'cursor-pointer')}> 
                                <span className='flex size-8 items-center justify-center overflow-hidden border border-theme-border/20 bg-theme-border/5 text-theme-muted'>
                                    {avatar ? <img src={avatar} alt='' className='size-full object-cover' /> : <LuUser aria-hidden size={17} />}
                                </span>
                                <div className='min-w-0'>
                                    <h3 title={`ID: ${user.id}`} className='flex items-center gap-2 text-sm font-semibold'>
                                        <button type='button' disabled={isPending} onClick={() => setViewing(user)} aria-label={t('admin.viewProfile', { username: user.username })}
                                            className='min-w-0 cursor-pointer truncate text-left outline-none hover:underline focus-visible:outline-2 focus-visible:outline-theme-accent'>{user.username}</button>
                                        <UserBadges flags={user.flags} compact /></h3>
                                    {user.displayName && <p className='truncate text-xs text-theme-muted'>{user.displayName}</p>}
                                    <p className={cn('truncate text-[10px] sm:hidden', user.isOnline ? 'text-emerald-500' : 'text-theme-dim')}>{activity}</p>
                                    {disabled && <span className='text-[10px] text-red-400 sm:hidden'>{t('admin.status.disabled')}</span>}
                                </div>
                                <p title={activity} className={cn('hidden truncate text-[11px] sm:block', user.isOnline ? 'text-emerald-500' : 'text-theme-dim')}>{activity}</p>
                                <span className={cn('hidden border px-2 py-1 text-[10px] sm:inline', disabled ? 'border-red-400/25 text-red-400' : 'border-theme-border/25 text-theme-muted')}>{t(`admin.status.${disabled ? 'disabled' : 'active'}`)}</span>
                                <div className='flex gap-1'>
                                    <Button type='button' disabled={isPending} className={iconButton} aria-label={t('admin.editUser', { username: user.username })} title={t('translation:common.edit')}
                                        onClick={() => { setEditing(user); setDeleteTarget(null); setFeedback(null); setError(null); }}><LuPencil aria-hidden size={14} /></Button>
                                    <Button type='button' disabled={isPending} className={cn(iconButton, 'hover:border-red-400/40 hover:text-red-400')}
                                        aria-label={t('admin.confirmDelete', { username: user.username })} title={t('translation:common.delete')}
                                        onClick={() => { setDeleteTarget(user); setEditing(null); setFeedback(null); setError(null); }}><LuTrash2 aria-hidden size={14} /></Button>
                                </div>
                            </article>;
                        })}
                    </div>}
            </div>
            {result.meta.totalPages > 1 && <nav aria-label={t('admin.pagination')} className='flex items-center justify-end gap-3'>
                <span className='mr-auto text-[11px] tabular-nums text-theme-muted'>{t('admin.page', { page, total: result.meta.totalPages })}</span>
                <Button type='button' disabled={isPending || isLoading || page <= 1} onClick={() => setPage(value => value - 1)} className={iconButton} aria-label={t('admin.previous')}><LuChevronLeft aria-hidden size={16} /></Button>
                <Button type='button' disabled={isPending || isLoading || page >= result.meta.totalPages} onClick={() => setPage(value => value + 1)} className={iconButton} aria-label={t('admin.next')}><LuChevronRight aria-hidden size={16} /></Button>
            </nav>}
        </div>
        {viewing && <Dialog title={t('admin.viewProfile', { username: viewing.username })} isPending={false} onClose={() => setViewing(null)}>
            <div className='p-4'><UserProfileCard user={result.data.find(user => user.id === viewing.id) ?? viewing} /></div>
        </Dialog>}
        {editing && <Dialog title={t('admin.editUser', { username: editing.username })} isPending={isPending} onClose={() => setEditing(null)} hasUnsavedChanges={editorDirty}>
            <UserEditor key={editing.id} user={editing} onSaved={handleSaved} onCancel={() => setEditing(null)} onPendingChange={setIsPending} onDirtyChange={setEditorDirty} />
        </Dialog>}
        {deleteTarget && <Dialog title={t('admin.confirmDelete', { username: deleteTarget.username })} isPending={isPending} onClose={() => { setDeleteTarget(null); setError(null); }}>
            <div className='space-y-4 p-4'>
                <p className='break-words text-sm font-semibold'>{deleteTarget.username} <span className='text-xs font-normal text-theme-dim'>· {deleteTarget.id}</span></p>
                <p className='text-xs leading-relaxed text-theme-muted'>{t('admin.deleteWarning')}</p>
                {error && <p role='alert' className='text-xs text-red-400'>{translateError(error)}</p>}
                <div className='flex flex-wrap justify-end gap-2'>
                    <Button type='button' disabled={isPending} onClick={() => { setDeleteTarget(null); setError(null); }} className='min-h-10 w-auto border border-theme-border/30 px-3 py-2 text-xs'>{t('translation:common.cancel')}</Button>
                    <Button type='button' disabled={isPending} onClick={handleDelete} className='min-h-10 w-auto border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-400'>{t('admin.confirmDeletion')}</Button>
                </div>
            </div>
        </Dialog>}
    </section>;
}
