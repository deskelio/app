import type { Todo } from '@deskelio/shared'
import dayjs from '../../../utils/date.ts'

export const localDateKey = (date: Date): string => {
    const value = dayjs(date);
    return value.isValid() ? value.format('YYYY-MM-DD') : 'unknown';
};

export interface TodoDateGroup {
    key: string;
    date: Date;
    todos: Todo[];
}

export type TodoDateSection = 'overdue' | 'today' | 'tomorrow' | 'past' | 'upcoming' | 'undated';

export const groupTodosByDate = (todos: Todo[]) => {
    const groups = new Map<string, TodoDateGroup>();
    for (const todo of todos) {
        const date = dayjs(todo.createdAt).toDate();
        const key = localDateKey(date);
        const group = groups.get(key);
        if (group) {
            group.todos.push(todo);
        }
        else {
            groups.set(key, { key, date, todos: [todo] });
        }
    }
    return [...groups.values()];
};

export const getTodoDateSections = (todos: Todo[], now: Date) => {
    const sections: Record<TodoDateSection, TodoDateGroup[]> = { overdue: [], today: [], tomorrow: [], past: [], upcoming: [], undated: [] };
    const tomorrow = dayjs(now).add(1, 'day');
    for (const group of groupTodosByDate(todos)) {
        const date = dayjs(group.date);
        const hasOpenTasks = group.todos.some((todo) => !todo.isCompleted);
        const section = !date.isValid() ? 'undated'
            : date.isSame(now, 'day') ? 'today'
                : date.isAfter(now, 'day')
                    ? hasOpenTasks && date.isSame(tomorrow, 'day') ? 'tomorrow' : 'upcoming'
                    : hasOpenTasks ? 'overdue' : 'past';
        sections[section].push(group);
    }
    sections.overdue.sort((a, b) => a.key.localeCompare(b.key));
    sections.past.sort((a, b) => b.key.localeCompare(a.key));
    sections.upcoming.sort((a, b) => a.key.localeCompare(b.key));
    return (['today', 'overdue', 'tomorrow', 'upcoming', 'past', 'undated'] as const)
        .filter((key) => sections[key].length > 0)
        .map((key) => ({ key, groups: sections[key] }));
};
