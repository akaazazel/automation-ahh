import { type NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { inngest } from "@/inngest/client";
import { NodeType } from "@/generated/prisma/enums";

type RouteContext = { params: Promise<{ workflowId: string }> };

async function parseBody(request: NextRequest): Promise<unknown> {
    const text = await request.text();
    if (!text) return null;

    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
        try {
            return JSON.parse(text);
        } catch {
            return text;
        }
    }

    if (contentType.includes("application/x-www-form-urlencoded")) {
        return Object.fromEntries(new URLSearchParams(text));
    }

    return text;
}

async function handle(request: NextRequest, { params }: RouteContext) {
    const { workflowId } = await params;

    const webhookNode = await prisma.node.findFirst({
        where: { workflowId, type: NodeType.WEBHOOK },
        select: { id: true },
    });

    if (!webhookNode) {
        return NextResponse.json(
            { success: false, error: "No webhook trigger found for this workflow" },
            { status: 404 },
        );
    }

    const body = await parseBody(request);

    await inngest.send({
        name: "workflows/execute.workflow",
        data: {
            workflowId,
            initialData: {
                webhook: {
                    method: request.method,
                    headers: Object.fromEntries(request.headers),
                    query: Object.fromEntries(request.nextUrl.searchParams),
                    body,
                },
            },
        },
    });

    return NextResponse.json({ success: true }, { status: 202 });
}

export const POST = handle;
export const GET = handle;
