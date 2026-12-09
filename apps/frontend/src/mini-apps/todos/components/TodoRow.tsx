import { useEffect, useRef, useState, type SubmitEvent, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuArrowDown, LuArrowUp, LuEllipsis, LuGripVertical, LuPencil, LuTrash2 } from 'react-icons/lu'
import { motion, useReducedMotion } from 'motion/react'
import Button from '@/components/common/Button'
import Checkbox from '@/components/common/Checkbox'
import TextInput from '@/components/common/TextInput'
import TodoDateField from './TodoDateField'
import type { Todo } from '@deskelio/shared'
import type { TodoDateSection } from '../utils/todo-dates'
import { cn } from '@/utils/cn'
import dayjs from '@/utils/date'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'

interface Props {
    todo: Todo;
    section: TodoDateSection;
    pending: boolean;
    editing: boolean;
    onEdit: () => void;
    onCancelEdit: () => void;
    onSave: (title: string, createdAt: string) => Promise<void>;
    onToggle: () => void;
    onDelete: () => void;
    onMoveUp?: () => void;
    onMoveDown?: () => void;
    reorderDisabled?: boolean;
    dragging?: boolean;
    dropPlacement?: 'before' | 'after';
    onDragStart?: (event: DragEvent<HTMLButtonElement>) => void;
    onDragEnd?: () => void;
    onDragOver?: (event: DragEvent<HTMLLIElement>) => void;
    onDrop?: (event: DragEvent<HTMLLIElement>) => void;
}

const actionClass =
    'size-9 shrink-0 border border-transparent p-0 text-theme-muted hover:bg-theme-hover focus-visible:ring-2 focus-visible:ring-theme-accent';

const TodoEditor = ({
    todo,
    pending,
    onSave,
    onCancel,
}: Pick<Props, 'todo' | 'pending' | 'onSave'> & { onCancel: () => void }) => {
    const { t } = useTranslation(['todos', 'translation']);
    const originalDate = dayjs(todo.createdAt).format('YYYY-MM-DD');
    const [title, setTitle] = useState(todo.title);
    const [date, setDate] = useState(originalDate);
    useUnsavedChanges(title.trim() !== todo.title || date !== originalDate);
    const [invalidTitle, setInvalidTitle] = useState(false);
    const [invalidDate, setInvalidDate] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => {
        input.current?.focus();
        input.current?.select();
    }, []);

    const submit = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending) return;
        const value = title.trim();
        if (value.length < 3 || value.length > 200) {
            setInvalidTitle(true);
            input.current?.focus();
            return;
        }
        const target = dayjs(date, 'YYYY-MM-DD', true);
        if (!target.isValid()) {
            setInvalidDate(true);
            return;
        }
        await onSave(value, date === originalDate ? todo.createdAt : target.startOf('day').toISOString());
    };

    return (
        <form
            onSubmit={submit}
            className='flex min-w-0 flex-col gap-4'
            onKeyDown={(event) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                if (!pending) {
                    onCancel();
                }
            }}
        >
            <TextInput
                ref={input}
                label={t('todo.titleLabel')}
                value={title}
                maxLength={200}
                autoComplete='off'
                disabled={pending}
                aria-invalid={invalidTitle}
                error={invalidTitle ? t('todo.titleHint') : undefined}
                onChange={(event) => {
                    setTitle(event.target.value);
                    setInvalidTitle(false);
                }}
            />
            <TodoDateField
                value={date}
                disabled={pending}
                invalid={invalidDate}
                onChange={(value) => {
                    setDate(value);
                    setInvalidDate(false);
                }}
            />
            <div className='flex flex-wrap gap-2'>
                <Button
                    type='submit'
                    loading={pending}
                    className='w-auto border border-theme-accent bg-theme-accent/10 text-theme-highlight focus-visible:ring-2 focus-visible:ring-theme-accent'
                >
                    {t('translation:common.saveChanges')}
                </Button>
                <Button
                    type='button'
                    disabled={pending}
                    onClick={onCancel}
                    className='w-auto border border-theme-border/30 text-theme-muted focus-visible:ring-2 focus-visible:ring-theme-accent'
                >
                    {t('translation:common.cancel')}
                </Button>
            </div>
        </form>
    );
};

const TodoRow = ({
    todo, section, pending, editing, onEdit, onCancelEdit, onSave, onToggle, onDelete,
    onMoveUp, onMoveDown, reorderDisabled, dragging, dropPlacement, onDragStart, onDragEnd, onDragOver, onDrop,
}: Props) => {
    const { t } = useTranslation(['todos', 'translation']);
    const reduceMotion = useReducedMotion();
    return <motion.li layout={reduceMotion ? false : 'position'} transition={{ type: 'spring', stiffness: 440, damping: 36 }}
        aria-busy={pending} data-section={section} onDragOver={onDragOver} onDrop={onDrop}
        className={cn('group relative min-w-0 px-2 py-1 transition-colors sm:px-3',
            editing ? 'bg-theme-accent/5 p-4 outline-1 outline-theme-accent/40' : 'hover:bg-theme-border/5',
            dragging && 'opacity-30',
            dropPlacement === 'before' && 'before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-0.5 before:bg-theme-accent',
            dropPlacement === 'after' && 'after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-0.5 after:bg-theme-accent')}>
        {editing ? <TodoEditor todo={todo} pending={pending} onSave={onSave} onCancel={onCancelEdit} /> : <div className='flex min-w-0 items-center gap-1'>
            <button type='button' draggable={!pending && !reorderDisabled} disabled={pending || reorderDisabled}
                onDragStart={onDragStart} onDragEnd={onDragEnd}
                aria-label={t('todo.reorderTask', { title: todo.title })} title={t('todo.reorderTask', { title: todo.title })}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowUp' && onMoveUp) {
                        event.preventDefault();
                        onMoveUp();
                    }

                    if (event.key === 'ArrowDown' && onMoveDown) {
                        event.preventDefault();
                        onMoveDown();
                    }
                }}
                className='flex min-h-11 w-7 shrink-0 cursor-grab items-center justify-center text-theme-dim/60 hover:text-theme-muted focus-visible:outline-2 focus-visible:outline-theme-accent active:cursor-grabbing disabled:cursor-default disabled:opacity-30'>
                <LuGripVertical aria-hidden size={15} />
            </button>
            <Checkbox className='min-h-11 w-9 shrink-0 justify-center' checked={todo.isCompleted} disabled={pending} onChange={onToggle}
                aria-label={t(todo.isCompleted ? 'todo.reopenTask' : 'todo.completeTask', { title: todo.title })} />
            <p className={cn('min-w-0 flex-1 whitespace-pre-wrap px-1 py-2 text-sm leading-6 [overflow-wrap:anywhere]',
                todo.isCompleted && 'text-theme-dim line-through')}>{todo.title}</p>
            <details className='relative shrink-0'>
                <summary aria-label={t('todo.actions')} title={t('todo.actions')}
                    className='flex size-9 cursor-pointer list-none items-center justify-center text-theme-dim hover:text-theme-text focus-visible:outline-2 focus-visible:outline-theme-accent [&::-webkit-details-marker]:hidden'>
                    <LuEllipsis aria-hidden size={18} />
                </summary>
                <div className='absolute right-0 top-full z-20 flex border border-theme-border/30 bg-theme-surface p-1 shadow-lg'>
                    <Button type='button' disabled={pending || reorderDisabled || !onMoveUp} onClick={onMoveUp} className={actionClass}
                        aria-label={t('todo.moveUp')} title={t('todo.moveUp')}><LuArrowUp aria-hidden size={15} /></Button>
                    <Button type='button' disabled={pending || reorderDisabled || !onMoveDown} onClick={onMoveDown} className={actionClass}
                        aria-label={t('todo.moveDown')} title={t('todo.moveDown')}><LuArrowDown aria-hidden size={15} /></Button>
                    <Button type='button' disabled={pending} onClick={onEdit} className={actionClass}
                        aria-label={t('todo.editTask', { title: todo.title })} title={t('translation:common.edit')}><LuPencil aria-hidden size={15} /></Button>
                    <Button type='button' disabled={pending} onClick={onDelete} className={cn(actionClass, 'hover:text-red-400')}
                        aria-label={t('todo.deleteTask', { title: todo.title })} title={t('translation:common.delete')}><LuTrash2 aria-hidden size={15} /></Button>
                </div>
            </details>
        </div>}
    </motion.li>;
};

export default TodoRow;
