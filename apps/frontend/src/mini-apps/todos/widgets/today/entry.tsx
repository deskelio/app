import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LuArrowUpRight, LuCheck, LuListTodo, LuRefreshCw } from 'react-icons/lu'
import Checkbox from '@/components/common/Checkbox'
import { motion, useReducedMotion } from 'motion/react'
import type { Todo } from '@deskelio/shared'
import type { WidgetViewProps } from '@/utils/widgets'
import { useGateway } from '@/hooks/useGateway'
import { Gateway } from '@/utils/gateway'
import { TodoAPI } from '../../api/TodoAPI'

const todayRange = () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
};

export default function TodayTasksWidget({ compact, editing, preview }: WidgetViewProps) {
    const { t, i18n } = useTranslation();
    const reduceMotion = useReducedMotion();
    const userId = useGateway((state) => state.user?.id);
    const [range, setRange] = useState(todayRange);
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState<{ userId: string; day: string; items: Todo[]; total: number; remaining: number } | null>(null);
    const [failed, setFailed] = useState(false);
    const [pending, setPending] = useState<string | null>(null);
    const [pendingValue, setPendingValue] = useState(false);
    const [mutationFailed, setMutationFailed] = useState(false);
    const mounted = useRef(false);
    const lock = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    useEffect(() => {
        if (preview) return;
        const refreshDay = () => {
            const next = todayRange();
            setRange((previous) => previous.start === next.start && previous.end === next.end ? previous : next);
        };
        const timer = window.setInterval(refreshDay, 30_000);
        document.addEventListener('visibilitychange', refreshDay);
        const unsubscribe = Gateway.onDispatch((packet) => {
            if (packet.t === 'TODO_LIST_INVALIDATED' || packet.t === 'READY') {
                setRevision((value) => value + 1);
            }
        });
        const unsubscribeTopic = Gateway.subscribeTopic('todo-changes');
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refreshDay); unsubscribe(); unsubscribeTopic(); };
    }, [preview]);
    useEffect(() => {
        if (preview || !userId) return;
        const controller = new AbortController();
        TodoAPI.today(range.start, range.end, controller.signal).then(({ data }) => {
            if (controller.signal.aborted) return;
            setResult({ ...data, userId, day: range.start });
            setFailed(false);
        }).catch(() => {
            if (!controller.signal.aborted) {
                setFailed(true);
            }
        });
        return () => controller.abort();
    }, [preview, userId, range, revision]);

    const current = result?.userId === userId && result?.day === range.start ? result : null;
    const items = preview ? [
        { id: 'preview-one', title: t('widgets.sampleTaskOne'), isCompleted: false, createdAt: range.start },
        { id: 'preview-two', title: t('widgets.sampleTaskTwo'), isCompleted: true, createdAt: range.start }
    ] : [...(current?.items ?? [])].sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted) ||
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const total = preview ? 2 : current?.total;
    const remaining = preview ? 1 : current?.remaining;
    const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(range.start));
    const toggle = async (todo: { id: string; isCompleted: boolean }) => {
        const { id } = todo;
        if (lock.current || editing || preview) return;
        lock.current = true;
        setPending(id);
        setPendingValue(!todo.isCompleted);
        setMutationFailed(false);
        try {
            const { data } = await TodoAPI.update(id, { isCompleted: !todo.isCompleted });
            if (mounted.current) {
                setResult((previous) => {
                    if (!previous || previous.userId !== userId) {
                        return previous;
                    }
                    const old = previous.items.find((item) => item.id === id);
                    return { ...previous, items: previous.items.map((item) => item.id === id ? data : item),
                        remaining: previous.remaining + (!old || old.isCompleted === data.isCompleted ? 0 : data.isCompleted ? -1 : 1) };
                });
                setRevision((value) => value + 1);
            }
        } catch {
            if (mounted.current) {
                setMutationFailed(true);
            }
        }
        finally {
            lock.current = false;
            if (mounted.current) {
                setPending(null);
            }
        }
    };

    return <section className='flex h-full min-h-0 min-w-0 flex-col overflow-hidden border border-theme-border/30 bg-theme-surface/95'>
        <header className={`flex shrink-0 items-center gap-3 border-b border-theme-border/20 ${compact ? 'px-3 py-2' : 'p-3'}`}>
            <span className='flex size-8 shrink-0 items-center justify-center border border-theme-accent/25 bg-theme-accent/10 text-theme-highlight'><LuListTodo aria-hidden size={16} /></span>
            <div className='min-w-0 flex-1'>
                <h3 className='truncate text-xs font-semibold text-theme-text'>{t('widgets.todayTitle')}</h3>
                {!compact && <p className='mt-0.5 text-[10px] capitalize text-theme-muted'>{date}</p>}
            </div>
            <span className='flex min-w-7 items-center justify-center border border-theme-border/30 px-2 py-1 text-xs tabular-nums text-theme-highlight'>{remaining ?? '…'}</span>
        </header>
        <motion.div layoutScroll className='min-h-0 flex-1 touch-auto overflow-y-auto overscroll-y-contain p-2'>
            {failed && !preview && <button type='button' data-widget-interactive disabled={editing}
                onClick={() => { setFailed(false); setRevision((value) => value + 1); }}
                className='mb-2 flex min-h-9 items-center gap-2 px-2 text-left text-xs text-red-400'><LuRefreshCw aria-hidden size={14} />{t('widgets.retry')}</button>}
            {!preview && !current && !failed ? <div role='status' aria-label={t('common.loading')} className='space-y-2 p-2 motion-safe:animate-pulse'>
                <div className='h-7 bg-theme-border/15' /><div className='h-7 w-3/4 bg-theme-border/15' />
            </div> : total === 0 ? <div className='flex h-full min-h-16 flex-col items-center justify-center gap-2 px-3 text-center'>
                <LuCheck aria-hidden size={22} className='text-theme-accent' />
                <p className='text-xs leading-relaxed text-theme-muted'>{t('widgets.todayEmpty')}</p>
            </div> : <ul className='space-y-1'>
                {items.map((todo, index) => <motion.li key={todo.id} aria-busy={pending === todo.id}
                    layout={reduceMotion || editing || preview ? false : 'position'} transition={{ duration: 0.2, ease: 'easeOut' }}>
                    {todo.isCompleted && (index === 0 || !items[index - 1].isCompleted) && <p className='mt-3 border-t border-theme-border/20 px-2 pb-1 pt-3 text-[10px] uppercase tracking-widest text-theme-muted'>{t('widgets.completedTasks')}</p>}
                    <div className='flex min-w-0 items-start gap-1 border border-transparent pr-2 hover:border-theme-border/20 hover:bg-theme-border/5'>
                        <div data-widget-interactive className='shrink-0'>
                            <Checkbox className='min-h-10 w-10 justify-center' checked={pending === todo.id ? pendingValue : todo.isCompleted}
                                disabled={editing || !!pending || preview} onChange={() => { void toggle(todo); }}
                                aria-label={t(todo.isCompleted ? 'widgets.reopenTask' : 'widgets.completeTask', { title: todo.title })} />
                        </div>
                        <p className={`min-w-0 flex-1 py-2.5 text-xs leading-5 [overflow-wrap:anywhere] ${todo.isCompleted ? 'text-theme-dim line-through' : 'text-theme-text'}`}>{todo.title}</p>
                    </div>
                </motion.li>)}
            </ul>}
            {mutationFailed && <p role='alert' className='px-2 py-1 text-xs text-red-400'>{t('widgets.updateFailed')}</p>}
        </motion.div>
        {!compact && <footer className='flex shrink-0 items-center justify-between gap-2 border-t border-theme-border/20 px-3 py-2'>
            <span className='text-[10px] text-theme-muted'>{t('widgets.remainingTasks', { count: remaining ?? 0 })}</span>
            {preview ? <span className='flex items-center gap-1 text-[10px] text-theme-highlight'>{t('widgets.openTasks')}<LuArrowUpRight aria-hidden size={12} /></span>
                : <Link to='/apps/todos' data-widget-interactive aria-disabled={editing} tabIndex={editing ? -1 : undefined}
                    onClick={(event) => {
                        if (editing) {
                            event.preventDefault();
                        }
                    }}
                    className={`flex min-h-7 items-center gap-1 text-[10px] text-theme-highlight hover:underline ${editing ? 'opacity-40' : ''}`}>
                    {t('widgets.openTasks')}<LuArrowUpRight aria-hidden size={12} />
                </Link>}
        </footer>}
    </section>;
}
