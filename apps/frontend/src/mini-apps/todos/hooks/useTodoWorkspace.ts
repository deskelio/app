import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { GatewayTodo as Todo } from '@deskelio/shared'
import dayjs from '@/utils/date'
import { useTodos } from './useTodos'
import { getTodoDateSections, localDateKey } from '../utils/todo-dates'
import type { TodoDeleteRequest } from '../components/TodoDeleteDialog'

export const useTodoWorkspace = () => {
    const { t, i18n } = useTranslation(['todos', 'translation']);
    const collection = useTodos();
    const { todos, isCreating } = collection;
    const [title, setTitle] = useState('');
    const [invalidTitle, setInvalidTitle] = useState(false);
    const [draftDate, setDraftDate] = useState<string | null>(null);
    const [invalidDraftDate, setInvalidDraftDate] = useState(false);
    const [now, setNow] = useState(() => dayjs().toDate());
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteRequest, setDeleteRequest] = useState<TodoDeleteRequest | null>(null);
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

    const sortedTodos = [...todos].sort((a, b) =>
        Number(a.isCompleted) - Number(b.isCompleted) ||
        dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf() ||
        a.id.localeCompare(b.id),
    );
    const sections = getTodoDateSections(sortedTodos, now);
    const hasVisibleEdit = todos.some((todo) => todo.id === editingId);

    const fullDateLabel = (date: Date) => {
        const value = dayjs(date);
        return value.isValid() ? value.locale(i18n.resolvedLanguage?.split('-')[0] ?? 'en').format('LL') : '';
    };

    const dateLabel = (date: Date) => {
        const value = dayjs(date);
        if (value.isSame(now, 'day')) return t('todo.today');
        if (value.isSame(dayjs(now).subtract(1, 'day'), 'day')) return t('todo.yesterday');
        if (value.isSame(dayjs(now).add(1, 'day'), 'day')) return t('todo.tomorrow');
        return fullDateLabel(date) || t('todo.unknownDate');
    };

    const focusList = () => {
        requestAnimationFrame(() => listHeading.current?.focus());
    };

    const createTodo = async (event: SubmitEvent<HTMLFormElement>) => {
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
        if (await collection.create(value, target.isSame(today, 'day') ? undefined : target.startOf('day').toISOString())) {
            setTitle('');
            setInvalidTitle(false);
            setDraftDate(null);
            requestAnimationFrame(() => composer.current?.focus());
        }
    };

    const saveTodo = async (todo: Todo, value: string, createdAt: string) => {
        if ((value === todo.title && createdAt === todo.createdAt) ||
            await collection.update(todo.id, { title: value, createdAt })) {
            setEditingId(null);
            focusList();
        }
    };

    const requestDuplication = (key: string, date: Date) => {
        collection.dismissError();
        setDestination(localDateKey(dayjs().toDate()));
        setInvalidDestination(false);
        setDuplicateRequest({ key, label: fullDateLabel(date) });
    };

    const requestDateDeletion = (key: string, date: Date) => {
        collection.dismissError();
        const value = dayjs(key, 'YYYY-MM-DD', true);
        setDeleteRequest({
            kind: 'date',
            label: fullDateLabel(date) || dateLabel(date),
            scope: {
                scope: 'date',
                start: value.startOf('day').toISOString(),
                end: value.add(1, 'day').startOf('day').toISOString(),
            },
        });
    };

    const confirmDuplication = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!duplicateRequest || isCreating) return;
        const target = dayjs(destination, 'YYYY-MM-DD', true);
        if (!target.isValid()) {
            setInvalidDestination(true);
            return;
        }
        const source = dayjs(duplicateRequest.key, 'YYYY-MM-DD', true);
        if (await collection.duplicateDate({
            sourceStart: source.startOf('day').toISOString(),
            sourceEnd: source.add(1, 'day').startOf('day').toISOString(),
            destination: target.startOf('day').toISOString(),
        })) {
            setDuplicateRequest(null);
            focusList();
        }
    };

    const confirmDeletion = async () => {
        if (!deleteRequest || deleteLock.current) return;
        deleteLock.current = true;
        setDeleting(true);
        try {
            const success = deleteRequest.kind === 'single'
                ? await collection.remove(deleteRequest.id)
                : await collection.removeScope(deleteRequest.scope);
            if (success) {
                setEditingId(null);
                setDeleteRequest(null);
                focusList();
            }
        } finally {
            deleteLock.current = false;
            setDeleting(false);
        }
    };

    return {
        collection, title, setTitle, invalidTitle, setInvalidTitle,
        draftDate, setDraftDate, invalidDraftDate, setInvalidDraftDate, now,
        editingId, setEditingId, deleteRequest, setDeleteRequest, deleting,
        duplicateRequest, setDuplicateRequest, destination, setDestination,
        invalidDestination, setInvalidDestination, composer, listHeading,
        sections, hasVisibleEdit, fullDateLabel, dateLabel, focusList,
        createTodo, saveTodo, requestDuplication, requestDateDeletion,
        confirmDuplication, confirmDeletion,
    };
};

export type TodoWorkspaceState = ReturnType<typeof useTodoWorkspace>;
