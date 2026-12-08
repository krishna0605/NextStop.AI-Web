import { NextResponse } from "next/server";

import { queueMeetingProcessing, uploadAudioAssetThroughServer } from "@/lib/ai-pipeline";
import { internalServerErrorResponse } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase-admin";
import { createClient } from "@/lib/supabase-server";
import { finalizeMeetingCaptureSession } from "@/lib/workspace-capture-server";

export const runtime = "nodejs";

const MAX_MULTIPART_UPLOAD_BYTES = 50 * 1024 * 1024;
const SUPPORTED_AUDIO_UPLOAD_TYPES = new Set([
  "application/octet-stream",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "video/webm",
]);

function parseContentLength(request: Request) {
  const rawLength = request.headers.get("content-length");

  if (!rawLength) {
    return null;
  }

  const parsed = Number(rawLength);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

async function readRequestWithBodyLimit(request: Request, maxBytes: number) {
  const contentLength = parseContentLength(request);

  if (contentLength !== null && contentLength > maxBytes) {
    return null;
  }

  if (!request.body) {
    return request;
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    totalBytes += value.byteLength;

    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }

    chunks.push(value);
  }

  const blobParts = chunks.map(
    (chunk) =>
      chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer
  );

  return new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: new Blob(blobParts),
  });
}

function normalizeMimeType(value: string | null | undefined) {
  return value?.split(";")[0]?.trim().toLowerCase() ?? "";
}

function isSupportedAudioUploadType(value: string | null | undefined) {
  const mimeType = normalizeMimeType(value);
  return Boolean(mimeType) && SUPPORTED_AUDIO_UPLOAD_TYPES.has(mimeType);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> }
) {
  try {
    const { meetingId } = await params;
    const contentType = request.headers.get("content-type") || "";

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const rateLimit = await enforceRateLimit({
      policyName: "meeting_finalize",
      userId: user.id,
      meetingId,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Finalize rate limit reached. Retry in a few minutes.",
          code: "rate_limited",
          retryAfterSeconds: rateLimit.retryAfterSeconds,
          policyName: rateLimit.policyName,
        },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const { data: meeting, error: meetingError } = await admin
      .from("web_meetings")
      .select("*")
      .eq("id", meetingId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (meetingError) {
      throw meetingError;
    }

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found." }, { status: 404 });
    }

    let sourceText = "";
    let captureSessionId: string | null = null;
    let uploadedAsset:
      | {
          bucket: string;
          path: string;
          mimeType?: string | null;
          byteSize?: number | null;
          checksum?: string | null;
        }
      | null = null;

    if (contentType.includes("multipart/form-data")) {
      const boundedRequest = await readRequestWithBodyLimit(
        request,
        MAX_MULTIPART_UPLOAD_BYTES
      );

      if (!boundedRequest) {
        return NextResponse.json(
          {
            error: "Audio upload exceeds the 50MB limit.",
            code: "upload_too_large",
          },
          { status: 413 }
        );
      }

      const formData = await boundedRequest.formData();
      const audio = formData.get("audio");

      if (audio instanceof File && audio.size > 0) {
        if (audio.size > MAX_MULTIPART_UPLOAD_BYTES) {
          return NextResponse.json(
            {
              error: "Audio upload exceeds the 50MB limit.",
              code: "upload_too_large",
            },
            { status: 413 }
          );
        }

        const requestedMimeType =
          typeof formData.get("mimeType") === "string"
            ? String(formData.get("mimeType"))
            : audio.type;

        if (!isSupportedAudioUploadType(requestedMimeType || audio.type)) {
          return NextResponse.json(
            {
              error: "Unsupported audio upload type.",
              code: "unsupported_upload_type",
            },
            { status: 415 }
          );
        }

        uploadedAsset = await uploadAudioAssetThroughServer({
          meetingId,
          userId: user.id,
          file: audio,
          mimeType: requestedMimeType,
        });
      }
    } else {
      const body = (await request.json().catch(() => ({}))) as {
        sourceText?: string;
        captureSessionId?: string;
        bucket?: string;
        path?: string;
        mimeType?: string;
        byteSize?: number;
        checksum?: string;
      };
      sourceText = body.sourceText?.trim() || "";
      captureSessionId = body.captureSessionId?.trim() || null;
      uploadedAsset =
        body.bucket && body.path
          ? {
              bucket: body.bucket,
              path: body.path,
              mimeType: body.mimeType ?? null,
              byteSize: typeof body.byteSize === "number" ? body.byteSize : null,
              checksum: body.checksum ?? null,
            }
          : null;
    }

    if (captureSessionId) {
      const pipeline = await finalizeMeetingCaptureSession({
        meetingId,
        userId: user.id,
        captureSessionId,
      });

      return NextResponse.json({
        redirectTo: `/dashboard/review/${meetingId}`,
        ...pipeline,
      });
    }

    const pipeline = await queueMeetingProcessing({
      meetingId,
      userId: user.id,
      audioAsset: uploadedAsset,
      sourceText,
    });

    return NextResponse.json({
      redirectTo: `/dashboard/review/${meetingId}`,
      ...pipeline,
    });
  } catch (error) {
    return internalServerErrorResponse(
      "Unable to finalize the meeting session.",
      error,
      "[workspace] Failed to finalize meeting session"
    );
  }
}
