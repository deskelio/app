import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import './setup'
import TodoDateField from '../components/TodoDateField'

const DateField = ({ disabled = false, invalid = false, onChange = vi.fn() }) => {
    const [value, setValue] = useState('2026-01-14');
    return <TodoDateField value={value} disabled={disabled} invalid={invalid} onChange={next => {
        setValue(next);
        onChange(next);
    }} />;
};

describe('TodoDateField interactions', () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 0, 15, 12)); });
    afterEach(() => { vi.useRealTimers(); });
    it('selects today and tomorrow through the real shortcut buttons', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<DateField onChange={onChange} />);
        await user.click(screen.getByRole('button', { name: 'Today' }));
        expect(onChange).toHaveBeenLastCalledWith('2026-01-15');
        expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
        await user.click(screen.getByRole('button', { name: 'Tomorrow' }));
        expect(onChange).toHaveBeenLastCalledWith('2026-01-16');
        expect(screen.getByRole('button', { name: 'Tomorrow' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false');
        expect(await screen.findByLabelText('Date', {}, { timeout: 3000 })).toHaveValue('2026-01-16');
    });
    it('disables the input and shortcuts while pending', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<DateField disabled onChange={onChange} />);
        expect(await screen.findByLabelText('Date', {}, { timeout: 3000 })).toBeDisabled();
        for (const button of screen.getAllByRole('button')) { expect(button).toBeDisabled(); await user.click(button); }
        expect(onChange).not.toHaveBeenCalled();
    });
    it('marks an invalid date for assistive technologies', async () => {
        render(<DateField invalid />);
        expect(await screen.findByLabelText('Date', {}, { timeout: 3000 })).toHaveAttribute('aria-invalid', 'true');
    });
});
