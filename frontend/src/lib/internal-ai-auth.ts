import "server-only";

import { timingSafeEqual } from "node:crypto";

function extractBearerToken(request: Request) {
  return request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
}

function timingSafeStringEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function authorizeInternalAiRequest(request: Request) {
  const expected = process.env.AI_CORE_SHARED_SECRET?.trim() ?? "";
  const token = extractBearerToken(request);

  if (!expected || !token) {
    return false;
  }

  return timingSafeStringEqual(token, expected);
}
