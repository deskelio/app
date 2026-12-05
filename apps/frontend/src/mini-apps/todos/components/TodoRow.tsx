import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuPencil, LuTrash2 } from 'react-icons/lu'
import Button from '@/components/common/Button'
import Checkbox from '@/components/common/Checkbox'
import TextInput from '@/components/common/TextInput'
import TodoDateField from './TodoDateField'
import type { GatewayTodo as Todo } from '@deskelio/shared'
import type { TodoDateSection } from '../utils/todo-dates'
import { cn } from '@/utils/cn'
import dayjs from '@/utils/date'

type Props = {
    todo: Todo;
    section: TodoDateSection;
    pending: boolean;
    editing: boolean;
    onEdit: () => void;
    onCancelEdit: () => void;
    onSave: (title: string, createdAt: string) => Promise<void>;
    onToggle: () => void;
    onDelete: () => void;
};

const actionClass =
    'size-11 shrink-0 border border-transparent p-0 text-theme-muted hover:border-theme-border/30 hover:bg-theme-hover focus-visible:ring-2 focus-visible:ring-theme-accent';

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
                if (!pending) onCancel();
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
    todo,
    section,
    pending,
    editing,
    onEdit,
    onCancelEdit,
    onSave,
    onToggle,
    onDelete,
}: Props) => {
    const { t } = useTranslation(['todos', 'translation']);
    return (
        <li
            aria-busy={pending}
            className={cn(
                'min-w-0 border bg-theme-surface/40 px-3 py-2 transition-colors sm:px-4',
                editing
                    ? 'border-theme-accent/60 p-4'
                    : 'border-theme-border/20 hover:border-theme-border/50',
                !editing &&
                    !todo.isCompleted &&
                    (section === 'overdue'
                        ? 'border-l-2 border-l-red-400/70'
                        : section === 'tomorrow' && 'border-l-2 border-l-theme-accent/70 bg-theme-accent/5'),
            )}
        >
            {editing ? (
                <TodoEditor todo={todo} pending={pending} onSave={onSave} onCancel={onCancelEdit} />
            ) : (
                <div className='flex min-w-0 items-start gap-3'>
                    <Checkbox
                        className='min-h-11 w-11 shrink-0 justify-center'
                        checked={todo.isCompleted}
                        disabled={pending}
                        onChange={onToggle}
                        aria-label={t(todo.isCompleted ? 'todo.reopenTask' : 'todo.completeTask', {
                            title: todo.title,
                        })}
                    />
                    <p
                        className={cn(
                            'min-w-0 flex-1 whitespace-pre-wrap py-2.5 text-sm leading-6 [overflow-wrap:anywhere]',
                            todo.isCompleted && 'text-theme-dim line-through',
                        )}
                    >
                        {todo.title}
                    </p>
                    <div className='flex shrink-0'>
                        <Button
                            type='button'
                            disabled={pending}
                            onClick={onEdit}
                            aria-label={t('todo.editTask', { title: todo.title })}
                            title={t('translation:common.edit')}
                            className={actionClass}
                        >
                            <LuPencil aria-hidden size={15} />
                        </Button>
                        <Button
                            type='button'
                            disabled={pending}
                            onClick={onDelete}
                            aria-label={t('todo.deleteTask', { title: todo.title })}
                            title={t('translation:common.delete')}
                            className={cn(actionClass, 'hover:text-red-400')}
                        >
                            <LuTrash2 aria-hidden size={15} />
                        </Button>
                    </div>
                </div>
            )}
        </li>
    );
};

export default TodoRow;
