import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { CrmFilters } from './CrmFilters';

describe('CrmFilters', () => {
    const defaultProps = {
        searchInput: '',
        tier: '' as const,
        minScore: '',
        maxScore: '',
        ordering: '-score',
        onSearchChange: vi.fn(),
        onTierChange: vi.fn(),
        onMinScoreChange: vi.fn(),
        onMaxScoreChange: vi.fn(),
        onToggleSort: vi.fn(),
        onClearFilters: vi.fn(),
    };

    it('renders all filter controls', () => {
        render(<CrmFilters {...defaultProps} />);
        expect(screen.getByPlaceholderText('Search... (⌘K)')).toBeInTheDocument();
        expect(screen.getByText('All Tiers')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Min')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('Max')).toBeInTheDocument();
        // The reset button only appears when there are filters
    });

    it('calls onSearchChange when typing', () => {
        render(<CrmFilters {...defaultProps} />);
        const input = screen.getByPlaceholderText('Search... (⌘K)');
        fireEvent.change(input, { target: { value: 'acme' } });
        expect(defaultProps.onSearchChange).toHaveBeenCalledWith('acme');
    });

    it('calls onClearFilters when clear button is clicked', () => {
        render(<CrmFilters {...defaultProps} searchInput="acme" />);
        const clearBtn = screen.getByText('Reset');
        fireEvent.click(clearBtn);
        expect(defaultProps.onClearFilters).toHaveBeenCalled();
    });

    it('calls onToggleSort when clicking sort buttons', () => {
        render(<CrmFilters {...defaultProps} />);
        const sortScoreBtn = screen.getByRole('button', { name: /score/i });
        fireEvent.click(sortScoreBtn);
        expect(defaultProps.onToggleSort).toHaveBeenCalledWith('score');
    });
});
