import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Login } from './Login';
import { Register } from './Register';

describe('Auth Components', () => {
    it('Login password eye toggle works', async () => {
        const user = userEvent.setup();
        render(<Login onLogin={vi.fn()} onNavigateRegister={vi.fn()} />);

        const passwordInput = screen.getByLabelText(/^password$/i);
        const eyeButton = screen.getByRole('button', { name: /show password/i });

        expect(passwordInput).toHaveAttribute('type', 'password');

        await user.click(eyeButton);
        expect(passwordInput).toHaveAttribute('type', 'text');

        await user.click(eyeButton);
        expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('Register confirm password mismatch shows validation', async () => {
        const user = userEvent.setup();
        const handleRegister = vi.fn();
        render(<Register onRegister={handleRegister} onNavigateLogin={vi.fn()} />);

        await user.type(screen.getByLabelText(/first name/i), 'John');
        await user.type(screen.getByLabelText(/last name/i), 'Doe');
        await user.type(screen.getByLabelText(/email/i), 'john@example.com');
        await user.type(screen.getByLabelText(/username/i), 'johndoe');
        await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
        await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123!');
        // Checkbox role sometimes loses label linkage in headless radix UI tests, click label directly
        await user.click(screen.getByText(/terms of service/i));

        await user.click(screen.getByRole('button', { name: /create account/i }));

        expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
        expect(handleRegister).not.toHaveBeenCalled();
    }, 10000);

    it('Registration blocks invalid submit (short password)', async () => {
        const user = userEvent.setup();
        const handleRegister = vi.fn();
        render(<Register onRegister={handleRegister} onNavigateLogin={vi.fn()} />);

        await user.type(screen.getByLabelText(/first name/i), 'John');
        await user.type(screen.getByLabelText(/last name/i), 'Doe');
        await user.type(screen.getByLabelText(/email/i), 'john@example.com');
        await user.type(screen.getByLabelText(/username/i), 'johndoe');
        await user.type(screen.getByLabelText(/^password$/i), 'short');
        await user.type(screen.getByLabelText(/confirm password/i), 'short');
        await user.click(screen.getByText(/terms of service/i));

        await user.click(screen.getByRole('button', { name: /create account/i }));

        expect(screen.getByText(/password must be at least 8 characters long/i)).toBeInTheDocument();
        expect(handleRegister).not.toHaveBeenCalled();
    }, 10000);

    it('Registration succeeds with valid data', async () => {
        const user = userEvent.setup();
        const handleRegister = vi.fn();
        render(<Register onRegister={handleRegister} onNavigateLogin={vi.fn()} />);

        await user.type(screen.getByLabelText(/first name/i), 'John');
        await user.type(screen.getByLabelText(/last name/i), 'Doe');
        await user.type(screen.getByLabelText(/email/i), 'john@example.com');
        await user.type(screen.getByLabelText(/username/i), 'johndoe');
        await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
        await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
        await user.click(screen.getByText(/terms of service/i));

        await user.click(screen.getByRole('button', { name: /create account/i }));

        await waitFor(() => {
            expect(handleRegister).toHaveBeenCalledWith({
                first_name: 'John',
                last_name: 'Doe',
                email: 'john@example.com',
                username: 'johndoe',
                password: 'Password123!',
                workspace_name: '',
                plan: 'free'
            });
        });
    }, 10000);
});
