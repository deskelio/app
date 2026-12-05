import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import './setup'
import TodoRow from '../components/TodoRow'

const todo = {
    id: 'todo-1', title: 'Write integration tests', isCompleted: false,
    createdAt: new Date(2026, 0, 15, 12).toISOString(), updatedAt: new Date(2026, 0, 15, 12).toISOString()
};

const setup = (overrides: Partial<React.ComponentProps<typeof TodoRow>> = {}) => {
    const user = userEvent.setup();
    const props = {
        todo, section: 'today' as const, pending: false, editing: false,
        onEdit: vi.fn(), onCancelEdit: vi.fn(), onSave: vi.fn().mockResolvedValue(undefined),
        onToggle: vi.fn(), onDelete: vi.fn(), ...overrides
    };
    render(<ul><TodoRow {...props} /></ul>);
    return { user, props };
};

const titleInput = async () => {
    return screen.findByRole('textbox', { name: 'Task title' }, { timeout: 3000 });
};

describe('TodoRow interactions', () => {
    it('lets the user complete, edit and delete a task', async () => {
        const { user, props } = setup();
        expect(screen.getByText(todo.title)).toBeVisible();
        await user.click(screen.getByRole('checkbox', { name: `Complete: ${todo.title}` }));
        await user.click(screen.getByRole('button', { name: `Edit: ${todo.title}` }));
        await user.click(screen.getByRole('button', { name: `Delete: ${todo.title}` }));
        expect(props.onToggle).toHaveBeenCalledOnce();
        expect(props.onEdit).toHaveBeenCalledOnce();
        expect(props.onDelete).toHaveBeenCalledOnce();
    });
    it('exposes a checked control for reopening a completed task', async () => {
        const { user, props } = setup({ todo: { ...todo, isCompleted: true } });
        const checkbox = screen.getByRole('checkbox', { name: `Mark as to do: ${todo.title}` });
        expect(checkbox).toBeChecked();
        await user.click(checkbox);
        expect(props.onToggle).toHaveBeenCalledOnce();
    });
    it('blocks actions while a request is pending', async () => {
        const { user, props } = setup({ pending: true });
        expect(screen.getByRole('listitem')).toHaveAttribute('aria-busy', 'true');
        for (const control of [screen.getByRole('checkbox'), ...screen.getAllByRole('button')]) {
            expect(control).toBeDisabled();
            await user.click(control);
        }
        expect(props.onToggle).not.toHaveBeenCalled();
        expect(props.onEdit).not.toHaveBeenCalled();
        expect(props.onDelete).not.toHaveBeenCalled();
    });
    it('saves a trimmed title while preserving the original timestamp', async () => {
        const { user, props } = setup({ editing: true });
        const input = await titleInput();
        await user.clear(input);
        await user.type(input, '  Updated task  ');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        await waitFor(() => expect(props.onSave).toHaveBeenCalledExactlyOnceWith('Updated task', todo.createdAt));
    });
    it('rejects a title shorter than three characters, then clears the error after typing', async () => {
        const { user, props } = setup({ editing: true });
        const input = await titleInput();
        await user.clear(input);
        await user.type(input, 'x');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(props.onSave).not.toHaveBeenCalled();
        await user.type(input, 'yz');
        expect(input).toHaveAttribute('aria-invalid', 'false');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        await waitFor(() => expect(props.onSave).toHaveBeenCalledWith('xyz', todo.createdAt));
    });
    it('cancels editing with Escape without saving', async () => {
        const { user, props } = setup({ editing: true });
        await titleInput();
        await user.keyboard('{Escape}');
        expect(props.onCancelEdit).toHaveBeenCalledOnce();
        expect(props.onSave).not.toHaveBeenCalled();
    });
    it('blocks saving and cancellation while an edit is pending', async () => {
        const { user, props } = setup({ editing: true, pending: true });
        expect(await titleInput()).toBeDisabled();
        await user.click(screen.getByRole('button', { name: 'Save changes' }));
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(props.onSave).not.toHaveBeenCalled();
        expect(props.onCancelEdit).not.toHaveBeenCalled();
    });
});
