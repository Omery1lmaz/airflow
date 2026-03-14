import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DemoRequestForm from "./DemoRequestForm";
import { useRouter } from "next/navigation";

// Mock next/navigation
vi.mock("next/navigation", () => ({
    useRouter: vi.fn(),
}));

describe("DemoRequestForm", () => {
    it("renders focus fields correctly", () => {
        const mockPush = vi.fn();
        (useRouter as any).mockReturnValue({ push: mockPush });

        render(<DemoRequestForm />);
        
        expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/company name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/job title/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/team size/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/primary use case/i)).toBeInTheDocument();
    });

    it("shows error for invalid email", async () => {
        const mockPush = vi.fn();
        (useRouter as any).mockReturnValue({ push: mockPush });

        // Mock fetch failure for invalid email (server-side validation test)
        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            json: async () => ({ message: "Invalid email format" }),
        });

        render(<DemoRequestForm />);
        
        fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Test User" } });
        fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: "invalid-email" } });
        fireEvent.change(screen.getByLabelText(/company name/i), { target: { value: "Test Co" } });
        fireEvent.change(screen.getByLabelText(/job title/i), { target: { value: "Dev" } });
        fireEvent.change(screen.getByLabelText(/team size/i), { target: { value: "1-10" } });
        fireEvent.change(screen.getByLabelText(/primary use case/i), { target: { value: "CRM visibility" } });

        fireEvent.click(screen.getByRole("button", { name: /request personal demo/i }));

        await waitFor(() => {
            expect(screen.getByText(/invalid email format/i)).toBeInTheDocument();
        });
    });

    it("redirects to success on valid submission", async () => {
        const mockPush = vi.fn();
        (useRouter as any).mockReturnValue({ push: mockPush });

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: true }),
        });

        render(<DemoRequestForm />);
        
        fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Jane Doe" } });
        fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: "jane@acme.com" } });
        fireEvent.change(screen.getByLabelText(/company name/i), { target: { value: "Acme" } });
        fireEvent.change(screen.getByLabelText(/job title/i), { target: { value: "Manager" } });
        fireEvent.change(screen.getByLabelText(/team size/i), { target: { value: "11-50" } });
        fireEvent.change(screen.getByLabelText(/primary use case/i), { target: { value: "Workflow orchestration" } });

        fireEvent.click(screen.getByRole("button", { name: /request personal demo/i }));

        await waitFor(() => {
            expect(mockPush).toHaveBeenCalledWith("/demo-request/success");
        });
    });
});
