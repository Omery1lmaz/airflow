import { describe, it, expect, vi } from "vitest";
import { POST } from "./route";
import { NextResponse } from "next/server";

describe("Demo Request API", () => {
    it("returns 400 if fields are missing", async () => {
        const req = {
            json: async () => ({ fullName: "Test" }), // Missing fields
        } as any;

        const res = await POST(req);
        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data.success).toBe(false);
        expect(data.message).toContain("Missing required fields");
    });

    it("returns 200 on valid submission", async () => {
        const req = {
            json: async () => ({
                fullName: "Jane Doe",
                email: "jane@acme.com",
                company: "Acme",
                role: "Lead",
                teamSize: "1-10",
                useCase: "Data operations",
            }),
        } as any;

        const res = await POST(req);
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.success).toBe(true);
    });
});
