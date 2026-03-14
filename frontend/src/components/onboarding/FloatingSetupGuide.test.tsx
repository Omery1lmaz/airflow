import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FloatingSetupGuide } from './FloatingSetupGuide';

describe('FloatingSetupGuide Component', () => {
    beforeEach(() => {
        localStorage.clear();
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ completed_steps: [0, 1] })
        });
    });

    const mockUser = {
        memberships: [
            { workspace: { id: '1' }, role: 'admin' }
        ]
    };

    it('Renders the checklist when a workspace is selected', () => {
        render(
            <FloatingSetupGuide
                user={mockUser}
                selectedWorkspace="1"
                onNavigate={vi.fn()}
            />
        );

        expect(screen.getByText(/Setup Guide/i)).toBeInTheDocument();
        expect(screen.getByText(/Add team members/i)).toBeInTheDocument();
        expect(screen.getByText(/Import CRM data/i)).toBeInTheDocument();
    });

    it('Does not render when no workspace is selected', () => {
        const { container } = render(
            <FloatingSetupGuide
                user={mockUser}
                selectedWorkspace={null}
                onNavigate={vi.fn()}
            />
        );

        expect(screen.queryByText(/Setup Guide/i)).not.toBeInTheDocument();
    });

    it('Fetches completed steps from API and renders progress', async () => {
        render(
            <FloatingSetupGuide
                user={mockUser}
                selectedWorkspace="1"
                onNavigate={vi.fn()}
            />
        );

        // API mock returns [0, 1] which is 2 of 5 = 40%
        expect(await screen.findByText('40% Completed')).toBeInTheDocument();

        // Ensure the API was called correctly
        expect(global.fetch).toHaveBeenCalledWith('/api/workspaces/1/progress/', expect.any(Object));

        // Verify visual states based on the [0, 1] mock
        // Since the component uses Lucide CheckCircle2 for completed steps, we can look for it implicitly via an element attribute or just confirm the text is struck-through.
        const step1Title = await screen.findByText('Add team members');
        expect(step1Title).toHaveClass('line-through'); // The text gets line-through if completed

        const step3Title = await screen.findByText('Review CRM scores');
        expect(step3Title).not.toHaveClass('line-through'); // Step index 2 is NOT in [0, 1]
    });

    it('Can be minimized and maximized', async () => {
        const user = userEvent.setup();

        render(
            <FloatingSetupGuide
                user={mockUser}
                selectedWorkspace="1"
                onNavigate={vi.fn()}
            />
        );

        // Click minimize
        const minimizeBtn = screen.getByTitle('Minimize');
        await user.click(minimizeBtn);

        // Setup Guide is still there but smaller
        expect(screen.getByText('Setup Guide')).toBeInTheDocument();
        // The list items should no longer be rendered
        expect(screen.queryByText(/Add team members/i)).not.toBeInTheDocument();

        // Click it again to expand
        // It's the only button in the document now besides the expand trigger which is the container button
        const expandBtn = screen.getByRole('button');
        await user.click(expandBtn);

        // Should be expanded again
        expect(screen.getByText(/Add team members/i)).toBeInTheDocument();
    });
});
