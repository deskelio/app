import { describe, expect, it } from 'vitest';
import type { GatewayTodo } from '@nodus/shared';
import { getTodoDateSections, groupTodosByDate, localDateKey } from '../src/apps/todos/utils/todo-dates';

const now = new Date(2026, 0, 15, 12);
function todo(id: string, day: number, completed = false): GatewayTodo {
    const date = new Date(2026, 0, day, 12).toISOString();
    return { id, title: id, isCompleted: completed, createdAt: date, updatedAt: date };
}

describe('todo dates', () => {
    it('uses the local calendar day, including around midnight', () => {
        expect(localDateKey(new Date(2026, 0, 15, 0, 1))).toBe('2026-01-15');
        expect(localDateKey(new Date('invalid'))).toBe('unknown');
    });
    it('groups morning and evening tasks on the same local day', () => {
        const first = todo('morning', 15);
        const second = { ...todo('evening', 15), createdAt: new Date(2026, 0, 15, 23, 59).toISOString() };
        expect(groupTodosByDate([first, second])).toEqual([
            { key: '2026-01-15', date: new Date(first.createdAt), todos: [first, second] }
        ]);
    });
    it('classifies open and completed tasks into their date sections', () => {
        const sections = getTodoDateSections([
            todo('late', 14), todo('done', 13, true), todo('today', 15),
            todo('tomorrow', 16), todo('future', 20),
            { ...todo('undated', 15), createdAt: 'invalid' }
        ], now);
        expect(sections.map(section => section.key)).toEqual(['overdue', 'tomorrow', 'today', 'upcoming', 'past', 'undated']);
        expect(sections.map(section => section.groups[0].todos[0].id)).toEqual(['late', 'tomorrow', 'today', 'future', 'done', 'undated']);
    });
    it('keeps a past day overdue while at least one task remains open', () => {
        const sections = getTodoDateSections([todo('done', 14, true), todo('open', 14)], now);
        expect(sections.map(section => section.key)).toEqual(['overdue']);
        expect(sections[0].groups[0].todos).toHaveLength(2);
    });
    it('sorts overdue days oldest first and completed past days newest first', () => {
        const sections = getTodoDateSections([todo('a', 14), todo('b', 12), todo('c', 13, true), todo('d', 11, true)], now);
        expect(sections[0].groups.map(group => group.key)).toEqual(['2026-01-12', '2026-01-14']);
        expect(sections[1].groups.map(group => group.key)).toEqual(['2026-01-13', '2026-01-11']);
    });
    it('omits empty sections and classifies completed tomorrow tasks as upcoming', () => {
        expect(getTodoDateSections([], now)).toEqual([]);
        expect(getTodoDateSections([todo('done', 16, true)], now).map(section => section.key)).toEqual(['upcoming']);
    });
});
