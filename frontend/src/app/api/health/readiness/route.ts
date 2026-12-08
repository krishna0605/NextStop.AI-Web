import { NextResponse } from "next/server";

import {
  getMissingEnvSummary,
  getRuntimeReadiness,
  isProductionRuntime,
  loadAiCoreHealthSnapshot,
} from "@/lib/env";

export const runtime = "nodejs";

type EvidenceSnapshot = Record<string, unknown> | null;
type ReadinessStatus = "pass" | "warn" | "fail";
type BlockerCategory =
  | "owner_credentials"
  | "deployment_runtime"
  | "release_evidence"
  | "code_config";
type ReadinessCheck = {
  name: string;
  status: ReadinessStatus;
  detail: string;
  category: BlockerCategory;
  ownerActionRequired?: boolean;
};

function asEvidenceSnapshot(value: unknown): EvidenceSnapshot {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function isHostedVerificationPassed(snapshot: EvidenceSnapshot) {
  return snapshot?.lastHostedVerificationStatus === "pass";
}

function isLaunchCertificationComplete(snapshot: EvidenceSnapshot) {
  return (
    snapshot?.lastLaunchCertificationStatus === "certified" &&
    snapshot.validationGreen === true &&
    snapshot.hostedVerificationPassed === true &&
    snapshot.operationalProofComplete === true
  );
}

function isProductionObservabilityReady(snapshot: EvidenceSnapshot) {
  return (
    snapshot?.environment === "production" &&
    snapshot.sentryConfigured === true &&
    snapshot.otlpConfigured === true
  );
}

function getAiCoreMissingEnvNames(readiness: ReturnType<typeof getRuntimeReadiness>) {
  const missing: string[] = [];

  if (readiness.aiCoreMissing.apiUrl) {
    missing.push("AI_CORE_API_URL");
  }

  if (readiness.aiCoreMissing.sharedSecret) {
    missing.push("AI_CORE_SHARED_SECRET");
  }

  return missing;
}

function getAiWorkerFailureDetail(args: {
  readiness: ReturnType<typeof getRuntimeReadiness>;
  aiCoreHealth: Awaited<ReturnType<typeof loadAiCoreHealthSnapshot>>;
}) {
  const missing = getAiCoreMissingEnvNames(args.readiness);

  if (args.readiness.aiPipelineMode !== "railway_remote") {
    return "Inline fallback mode is active.";
  }

  if (missing.length > 0) {
    return `${missing.join(" and ")} ${
      missing.length === 1 ? "is" : "are"
    } missing. Add the production AI core configuration outside code.`;
  }

  if (!args.aiCoreHealth?.ok) {
    return "AI core health is unreachable or returned a non-OK response. Check the AI core deployment, URL, and network path.";
  }

  const payload = args.aiCoreHealth.payload;

  if (!payload || typeof payload !== "object") {
    return "AI core health response is invalid.";
  }

  if (payload.workerReady !== true) {
    return "AI core worker is not ready.";
  }

  if (payload.directExecution !== true) {
    return "AI core direct execution is disabled.";
  }

  if (payload.workerStale === true) {
    return "AI core worker heartbeat is stale.";
  }

  return "Railway worker is healthy and executing jobs directly.";
}

export async function GET() {
  const readiness = getRuntimeReadiness();
  const missing = getMissingEnvSummary();
  const aiCoreHealth =
    readiness.aiPipelineMode === "railway_remote" && readiness.aiCoreConfigured
      ? await loadAiCoreHealthSnapshot()
      : null;
  const cleanupStatus =
    aiCoreHealth?.payload?.cleanup && typeof aiCoreHealth.payload.cleanup === "object"
      ? (aiCoreHealth.payload.cleanup as {
          lastCleanupSuccessAt?: string | null;
          lastCleanupError?: string | null;
        })
      : null;
  const aiWorkerReady =
    aiCoreHealth?.ok &&
    aiCoreHealth.payload &&
    aiCoreHealth.payload.workerReady === true &&
    aiCoreHealth.payload.directExecution === true &&
    aiCoreHealth.payload.workerStale !== true;
  const cleanupHealthy =
    readiness.transcriptStorageMode === "disabled"
      ? true
      : Boolean(cleanupStatus?.lastCleanupSuccessAt) && !cleanupStatus?.lastCleanupError;
  const serviceChecks: ReadinessCheck[] = [
    {
      name: "Supabase public auth",
      status: readiness.supabaseConfigured ? "pass" : "fail",
      detail: readiness.supabaseConfigured
        ? "Public Supabase envs are configured."
        : "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is missing.",
      category: "owner_credentials",
      ownerActionRequired: !readiness.supabaseConfigured,
    },
    {
      name: "Supabase admin",
      status: readiness.supabaseAdminConfigured ? "pass" : "fail",
      detail: readiness.supabaseAdminConfigured
        ? "Server-side admin access is configured."
        : "SUPABASE_SERVICE_ROLE_KEY is missing.",
      category: "owner_credentials",
      ownerActionRequired: !readiness.supabaseAdminConfigured,
    },
    {
      name: "Google OAuth",
      status: readiness.googleOauthConfigured ? "pass" : "fail",
      detail: readiness.googleRefreshConfigured
        ? "Google OAuth plus refresh-token recovery are configured."
        : readiness.googleOauthConfigured
          ? "Google OAuth is available, but silent refresh is not configured."
          : "Google OAuth is not configured.",
      category: "owner_credentials",
      ownerActionRequired: !readiness.googleOauthConfigured,
    },
    {
      name: "Notion workspace broker",
      status: readiness.notionOauthConfigured ? "pass" : "fail",
      detail: readiness.notionOauthConfigured
        ? "Notion local OAuth broker is configured."
        : "Notion OAuth broker envs are incomplete.",
      category: "owner_credentials",
      ownerActionRequired: !readiness.notionOauthConfigured,
    },
    {
      name: "Razorpay",
      status: readiness.razorpayConfigured ? "pass" : "fail",
      detail: readiness.razorpayConfigured
        ? "Billing credentials are configured."
        : "One or more Razorpay server credentials are missing.",
      category: "owner_credentials",
      ownerActionRequired: !readiness.razorpayConfigured,
    },
      {
        name: "Transcript policy",
        status:
          readiness.transcriptStorageMode === "disabled" || readiness.transcriptDownloadsEnabled
            ? "pass"
          : "warn",
      detail:
        readiness.transcriptStorageMode === "disabled"
          ? "Production-safe findings-only launch mode is active."
          : readiness.transcriptDownloadsEnabled
            ? "Temporary transcript downloads are enabled."
            : "Memory transcript mode is configured, but downloads are blocked in this runtime.",
      category: "code_config",
    },
    {
      name: "AI worker",
      status:
        readiness.aiPipelineMode !== "railway_remote"
          ? "pass"
          : !readiness.aiCoreConfigured
            ? "fail"
            : aiWorkerReady
              ? "pass"
              : "fail",
      detail: getAiWorkerFailureDetail({ readiness, aiCoreHealth }),
      category: !readiness.aiCoreConfigured ? "owner_credentials" : "deployment_runtime",
      ownerActionRequired: readiness.aiPipelineMode === "railway_remote" && !readiness.aiCoreConfigured,
    },
    {
      name: "Retention cleanup",
      status: cleanupHealthy ? "pass" : readiness.transcriptStorageMode === "disabled" ? "pass" : "warn",
      detail:
        readiness.transcriptStorageMode === "disabled"
          ? "No shared transcript retention worker is required in findings-only mode."
          : cleanupHealthy
            ? "Cleanup worker has completed a successful retention run."
            : typeof cleanupStatus?.lastCleanupError === "string"
              ? cleanupStatus.lastCleanupError
              : "Cleanup worker has not yet completed a successful retention run.",
      category: "deployment_runtime",
    },
  ];
  const blockingFailures = serviceChecks
    .filter((check) => check.status === "fail")
    .map((check) => ({ name: check.name, detail: check.detail, category: check.category }));
  const warnings = serviceChecks
    .filter((check) => check.status === "warn")
    .map((check) => ({ name: check.name, detail: check.detail }));
  const frontendVersion =
    process.env.RELEASE_VERSION?.trim() ||
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    "dev";
  const hostedVerification = asEvidenceSnapshot(aiCoreHealth?.payload?.hostedVerification);
  const launchCertification = asEvidenceSnapshot(aiCoreHealth?.payload?.launchCertification);
  const observability = asEvidenceSnapshot(aiCoreHealth?.payload?.observability);
  const productionEvidenceChecks: ReadinessCheck[] = isProductionRuntime()
    ? [
        {
          name: "Hosted verification",
          status: isHostedVerificationPassed(hostedVerification) ? "pass" : "fail",
          detail: isHostedVerificationPassed(hostedVerification)
            ? "Hosted verification has passed for this runtime."
            : "Hosted verification is missing or has not passed.",
          category: "release_evidence",
        },
        {
          name: "Launch certification",
          status: isLaunchCertificationComplete(launchCertification) ? "pass" : "fail",
          detail: isLaunchCertificationComplete(launchCertification)
            ? "Launch certification is complete."
            : "Launch certification is missing, pending, or incomplete.",
          category: "release_evidence",
        },
        {
          name: "Production observability",
          status: isProductionObservabilityReady(observability) ? "pass" : "fail",
          detail: isProductionObservabilityReady(observability)
            ? "Production Sentry and OTLP observability are configured."
            : "Production observability proof is missing or incomplete.",
          category: "release_evidence",
        },
      ]
    : [];
  const productionEvidenceFailures = productionEvidenceChecks
    .filter((check) => check.status === "fail")
    .map((check) => ({ name: check.name, detail: check.detail, category: check.category }));
  const allBlockingFailures = [...blockingFailures, ...productionEvidenceFailures];
  const credentialBlockers = [...serviceChecks, ...productionEvidenceChecks]
    .filter((check) => check.status === "fail" && check.category === "owner_credentials")
    .map((check) => ({
      name: check.name,
      detail: check.detail,
      ownerActionRequired: check.ownerActionRequired ?? true,
    }));
  const codeBlockers = [...serviceChecks, ...productionEvidenceChecks]
    .filter((check) => check.status === "fail" && check.category === "code_config")
    .map((check) => ({ name: check.name, detail: check.detail }));
  const deploymentBlockers = [...serviceChecks, ...productionEvidenceChecks]
    .filter((check) => check.status === "fail" && check.category === "deployment_runtime")
    .map((check) => ({ name: check.name, detail: check.detail }));
  const releaseEvidenceBlockers = productionEvidenceChecks
    .filter((check) => check.status === "fail")
    .map((check) => ({ name: check.name, detail: check.detail }));
  const launchDecision =
    allBlockingFailures.length > 0 ? "blocked" : warnings.length > 0 ? "degraded" : "ready";

  return NextResponse.json(
    {
      ok: launchDecision === "ready",
      timestamp: new Date().toISOString(),
      versions: {
        frontendVersion,
        workerVersion:
          aiCoreHealth?.payload && typeof aiCoreHealth.payload.workerVersion === "string"
            ? aiCoreHealth.payload.workerVersion
            : null,
      },
      readiness,
      aiCoreHealth: aiCoreHealth?.payload ?? null,
      hostedVerification,
      launchCertification,
      missing,
      checks: serviceChecks,
      serviceChecks,
      blockingFailures: allBlockingFailures,
      credentialBlockers,
      codeBlockers,
      deploymentBlockers,
      releaseEvidenceBlockers,
      warnings,
      productionEvidenceChecks,
      launchDecision,
    },
    {
      status: launchDecision === "ready" ? 200 : 503,
    }
  );
}
