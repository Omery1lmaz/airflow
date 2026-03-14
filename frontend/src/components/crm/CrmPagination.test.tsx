import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { CrmPagination } from './CrmPagination';

describe('CrmPagination', () => {
    it('disables correct buttons at boundaries', () => {
        const setOffset = vi.fn();
        const { rerender } = render(<CrmPagination offset={0} limit={10} totalCount={100} setOffset={setOffset} />);

        expect(screen.getByTitle('Previous page')).toBeDisabled();
        expect(screen.getByTitle('Next page')).not.toBeDisabled();

        rerender(<CrmPagination offset={90} limit={10} totalCount={100} setOffset={setOffset} />);

        expect(screen.getByTitle('Previous page')).not.toBeDisabled();
        expect(screen.getByTitle('Next page')).toBeDisabled();
    });

    it('updates ui based on boundary props correctly', () => {
        const { rerender } = render(<CrmPagination offset={0} limit={10} totalCount={100} setOffset={vi.fn()} />);
        expect(screen.getByTitle('Previous page')).toBeDisabled();

        rerender(<CrmPagination offset={90} limit={10} totalCount={100} setOffset={vi.fn()} />);
        expect(screen.getByTitle('Next page')).toBeDisabled();
    });

    it('renders null if totalCount <= limit', () => {
        const setOffset = vi.fn();
        const { container } = render(<CrmPagination offset={0} limit={10} totalCount={5} setOffset={setOffset} />);

        expect(container.firstChild).toBeNull();
    });

    it('calls setOffset correctly when clicking Next', () => {
        const setOffset = vi.fn();
        render(<CrmPagination offset={10} limit={10} totalCount={100} setOffset={setOffset} />);

        const nextBtn = screen.getByTitle('Next page');
        fireEvent.click(nextBtn);
        expect(setOffset).toHaveBeenCalledWith(20);
    });

    it('calls setOffset correctly when clicking Prev', () => {
        const setOffset = vi.fn();
        render(<CrmPagination offset={20} limit={10} totalCount={100} setOffset={setOffset} />);

        const prevBtn = screen.getByTitle('Previous page');
        fireEvent.click(prevBtn);
        expect(setOffset).toHaveBeenCalledWith(10);
    });
});
