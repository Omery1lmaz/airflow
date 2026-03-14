import { NextResponse } from "next/server";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        
        const { fullName, email, company, role, teamSize, useCase, message, website } = body;

        // Basic honeypot check
        if (website) {
            console.warn("Spam detected via honeypot field");
            return NextResponse.json({ success: true, message: "Request received" });
        }

        // Validation
        if (!fullName || !email || !company || !role || !teamSize || !useCase) {
            return NextResponse.json(
                { success: false, message: "Missing required fields" },
                { status: 400 }
            );
        }

        // Simple email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return NextResponse.json(
                { success: false, message: "Invalid email format" },
                { status: 400 }
            );
        }

        // Processing (Logging for demo purposes)
        console.log("--- NEW DEMO REQUEST ---");
        console.log(`Name: ${fullName}`);
        console.log(`Email: ${email}`);
        console.log(`Company: ${company}`);
        console.log(`Role: ${role}`);
        console.log(`Team Size: ${teamSize}`);
        console.log(`Use Case: ${useCase}`);
        console.log(`Notes: ${message || "N/A"}`);
        console.log(`Timestamp: ${new Date().toISOString()}`);
        console.log("------------------------");

        return NextResponse.json({ 
            success: true, 
            message: "Demo request received successfully" 
        });

    } catch (error) {
        console.error("Demo request API error:", error);
        return NextResponse.json(
            { success: false, message: "Internal server error" },
            { status: 500 }
        );
    }
}
