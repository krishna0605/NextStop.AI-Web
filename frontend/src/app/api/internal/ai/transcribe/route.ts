import { NextResponse } from "next/server";

import { executeTranscriptionJob } from "@/lib/ai-pipeline";
import { authorizeInternalAiRequest } from "@/lib/internal-ai-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!authorizeInternalAiRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { jobId?: string };

    if (!body.jobId) {
      return NextResponse.json({ error: "jobId is required." }, { status: 400 });
    }

    await executeTranscriptionJob(body.jobId, "railway_remote");

    return NextResponse.json({ ok: true, jobId: body.jobId });
  } catch (error) {
    console.error("[internal-ai] Failed to execute transcription job", {
      message: error instanceof Error ? error.message : "unknown error",
    });

    return NextResponse.json(
      {
        error: "Unable to execute the transcription job.",
      },
      { status: 500 }
    );
  }
}
