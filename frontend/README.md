# Frontend Layer

This folder documents the Vercel-facing frontend layer.

## Deployment role

Deploy the user interface on Vercel.

The frontend is responsible for:

- public marketing pages
- auth screens
- dashboard UI and client-side interactions
- browser-side API calls routed through `NEXT_PUBLIC_BACKEND_URL`

## Deploy root

Use `frontend` as the Vercel root directory.

## Vercel variables

Keep these on Vercel:

- `NEXT_PUBLIC_APP_URL`
- `APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_BACKEND_URL`
- `AI_CORE_API_URL`
- `AI_CORE_SHARED_SECRET`
- `AI_PIPELINE_MODE`
- `AI_INLINE_FALLBACK_ENABLED`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`

For a public web launch, `AI_PIPELINE_MODE=railway_remote` requires both
`AI_CORE_API_URL` and `AI_CORE_SHARED_SECRET`. The readiness endpoint will keep
the launch blocked when either value is missing, when `/health` cannot be
reached, when the worker is stale, or when direct execution is disabled. These
values must be real production secrets configured in Vercel or the deployment
platform; do not commit them to the repo.

During migration, some server-side Next.js flows still exist in the app. The long-term target is to remove server-only business logic from the Vercel deployment and keep private backend secrets only on Railway.

## Current migration status

Browser-side fetches now support a dedicated Railway backend origin. The remaining migration work is to move server-side route logic from `src/app/api` and server-only dashboard data loaders into the Railway backend layer.
