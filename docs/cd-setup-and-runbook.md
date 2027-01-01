# ViVu Continuous Deployment Setup & Operations Runbook

This runbook documents the one-time cloud bootstrap, GitHub Environments setup, day-2 promotion workflow, and verified rollback procedures for ViVu's trunk-based CD pipeline:

- **Backend API & Jobs:** Google Cloud Run (`vivu-api`, `vivu-migrate`, `vivu-seed-catalog`) in `asia-southeast1` + shared Staging Artifact Registry + GCP Secret Manager (keyless GitHub OIDC auth).
- **Frontend SPA & `/api/*` Edge Proxy:** Cloudflare Workers Static Assets (`wrangler.json` + `apps/web/src/worker.ts`) on the **$0/month free tier** (unlimited static bandwidth, 100k/day `/api/*` proxy requests, full `SameSite=Lax` cookie support for `vivu.sid`, `vivu.google.*`, and `vivu.signup`, and manual `302` forwarding for Google OAuth).
- **Database:** Neon PostgreSQL 16 in `ap-southeast-1` (isolated `staging` and `production` branches).
- **Workflows:** [`.github/workflows/cd-staging.yml`](../.github/workflows/cd-staging.yml) and [`.github/workflows/promote-production.yml`](../.github/workflows/promote-production.yml).

> **No custom domain required:** Cloudflare Workers provides free HTTPS subdomains (`https://vivu-staging.<your-subdomain>.workers.dev` and `https://vivu-prod.<your-subdomain>.workers.dev`). You can attach a custom domain anytime later (e.g., for public Google OAuth verification beyond 100 test users) by updating Workers Custom Domains, `vars.APP_ORIGIN`, and your Google OAuth redirect URI.

---

## 1. Prerequisites & GCP Project Bootstrap

Run the commands below in **Google Cloud Shell** (or any terminal with authenticated `gcloud`).

### 1.1 Choose Project IDs & Export Shell Variables

```bash
export GCP_STAGING_PROJECT_ID="vivu-staging-<unique-suffix>"
export GCP_PROD_PROJECT_ID="vivu-prod-<unique-suffix>"
export BILLING_ACCOUNT_ID="<YOUR_GCP_BILLING_ACCOUNT_ID>"
export GITHUB_REPO="ViVu-Group12/ViVu"
export REGION="asia-southeast1"
```

### 1.2 Create Projects, Link Billing & Set $10/Month Budget Alert

```bash
gcloud projects create "${GCP_STAGING_PROJECT_ID}" --name="ViVu Staging"
gcloud projects create "${GCP_PROD_PROJECT_ID}" --name="ViVu Production"

gcloud billing projects link "${GCP_STAGING_PROJECT_ID}" --billing-account="${BILLING_ACCOUNT_ID}"
gcloud billing projects link "${GCP_PROD_PROJECT_ID}" --billing-account="${BILLING_ACCOUNT_ID}"

gcloud services enable billingbudgets.googleapis.com --project="${GCP_STAGING_PROJECT_ID}"
gcloud billing budgets create \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --billing-account="${BILLING_ACCOUNT_ID}" \
  --display-name="ViVu Monthly 10 USD Cap Alert" \
  --budget-amount=10USD \
  --calendar-period=month \
  --threshold-rule=percent=0.5 \
  --threshold-rule=percent=0.8 \
  --threshold-rule=percent=1.0
```

### 1.3 Enable Required GCP APIs & Materialize Prod Cloud Run Service Agent

Enable all 7 required APIs on **both** Staging and Production (`artifactregistry.googleapis.com` is required on Production too so `promote-production.yml` can apply `prod-<SHA>` tags under Production's quota project):

```bash
for PROJECT_ID in "${GCP_STAGING_PROJECT_ID}" "${GCP_PROD_PROJECT_ID}"; do
  gcloud services enable \
    run.googleapis.com \
    artifactregistry.googleapis.com \
    secretmanager.googleapis.com \
    iam.googleapis.com \
    iamcredentials.googleapis.com \
    sts.googleapis.com \
    serviceusage.googleapis.com \
    --project="${PROJECT_ID}"
done

# Ensure Production's Cloud Run Service Agent exists before cross-project AR IAM bindings
gcloud beta services identity create \
  --service=run.googleapis.com \
  --project="${GCP_PROD_PROJECT_ID}"

export STAGING_PROJECT_NUMBER="$(gcloud projects describe "${GCP_STAGING_PROJECT_ID}" --format='value(projectNumber)')"
export PROD_PROJECT_NUMBER="$(gcloud projects describe "${GCP_PROD_PROJECT_ID}" --format='value(projectNumber)')"
```

---

## 2. Neon PostgreSQL 16 Setup (`ap-southeast-1`)

1. Create a Neon project in **AWS Singapore (`ap-southeast-1`)** running **PostgreSQL 16**.
2. Create two isolated branches: `staging` and `production`.
3. For each branch, copy the connection string with **Connection pooling turned OFF** (direct endpoint):
   - **Why direct:** `apps/api/scripts/migration-runner.cjs` acquires a session-level lock (`pg_advisory_lock(18407, 18)`), which is unsafe under PgBouncer transaction pooling.
   - **TLS parameters for `pg@8.23+`:** Replace `sslmode=require` with `sslmode=verify-full` and remove `&channel_binding=require`.
   - Example shape: `postgresql://<user>:<pass>@ep-<id>.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full`
4. **Neon Free Tier CU-hour guardrail:** Neon Free provides **100 CU-hours/month** with 5-minute auto-suspend. Because `GET /api/health` runs `SELECT 1`, **do not** point frequent (<5 min) external uptime pingers at `/api/health`, or Neon will never suspend.

---

## 3. GCP Secret Manager & Least-Privilege IAM

### 3.1 Store Required Secrets (3 per Project = 6 Free Active Versions Total)

`apps/api/src/config.ts` and `apps/api/src/accounts/mail.ts` require `DATABASE_URL`, `AUTH_SECRET` (≥ 32 chars), and Gmail credentials (`GMAIL_PASSWORD` App Password) whenever `NODE_ENV=production`. Keeping 3 active secrets per project uses all **6 free active secret versions** on GCP Secret Manager ($0/month). Destroy superseded versions whenever you rotate a secret.

```bash
# Generate distinct 64-hex AUTH_SECRET values for Staging and Production
export STAGING_AUTH_SECRET="$(openssl rand -hex 32)"
export PROD_AUTH_SECRET="$(openssl rand -hex 32)"

# Populate NEON_STAGING_URL, NEON_PROD_URL, STAGING_GMAIL_PASSWORD, PROD_GMAIL_PASSWORD in your shell first
printf '%s' "${NEON_STAGING_URL}"       | gcloud secrets create DATABASE_URL   --project="${GCP_STAGING_PROJECT_ID}" --replication-policy="automatic" --data-file=-
printf '%s' "${STAGING_AUTH_SECRET}"    | gcloud secrets create AUTH_SECRET    --project="${GCP_STAGING_PROJECT_ID}" --replication-policy="automatic" --data-file=-
printf '%s' "${STAGING_GMAIL_PASSWORD}" | gcloud secrets create GMAIL_PASSWORD --project="${GCP_STAGING_PROJECT_ID}" --replication-policy="automatic" --data-file=-

printf '%s' "${NEON_PROD_URL}"          | gcloud secrets create DATABASE_URL   --project="${GCP_PROD_PROJECT_ID}" --replication-policy="automatic" --data-file=-
printf '%s' "${PROD_AUTH_SECRET}"       | gcloud secrets create AUTH_SECRET    --project="${GCP_PROD_PROJECT_ID}" --replication-policy="automatic" --data-file=-
printf '%s' "${PROD_GMAIL_PASSWORD}"    | gcloud secrets create GMAIL_PASSWORD --project="${GCP_PROD_PROJECT_ID}" --replication-policy="automatic" --data-file=-
```

> **Optional Secrets (`GOONG_API_KEY`, `OPENAI_API_KEY`, `VIVU_DISCOVERY_GOOGLE_PLACES_KEY`, `GOOGLE_CLIENT_SECRET`):** Because both CD workflows use `--update-secrets` (not `--set-secrets`), any optional secrets you attach once to `vivu-api` are preserved across future deploys ($0.06/active version/month beyond GCP's 6 free versions). Create the needed secrets in GCP Secret Manager (use a budget-capped OpenAI project key for `OPENAI_API_KEY`), grant `vivu-api-runtime` `roles/secretmanager.secretAccessor` on each, and attach only the ones you created once:
> `gcloud run services update vivu-api --project="<PROJECT_ID>" --region=asia-southeast1 --update-secrets=GOONG_API_KEY=GOONG_API_KEY:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest,VIVU_DISCOVERY_GOOGLE_PLACES_KEY=VIVU_DISCOVERY_GOOGLE_PLACES_KEY:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest`

### 3.2 Create Least-Privilege Runtime & Deployer Service Accounts

```bash
for PROJECT_ID in "${GCP_STAGING_PROJECT_ID}" "${GCP_PROD_PROJECT_ID}"; do
  gcloud iam service-accounts create vivu-api-runtime \
    --project="${PROJECT_ID}" \
    --display-name="ViVu API Cloud Run Runtime"

  gcloud iam service-accounts create github-cd-deployer \
    --project="${PROJECT_ID}" \
    --display-name="GitHub Actions CD Deployer"

  RUNTIME_SA="vivu-api-runtime@${PROJECT_ID}.iam.gserviceaccount.com"
  DEPLOYER_SA="github-cd-deployer@${PROJECT_ID}.iam.gserviceaccount.com"

  for SECRET_NAME in DATABASE_URL AUTH_SECRET GMAIL_PASSWORD; do
    gcloud secrets add-iam-policy-binding "${SECRET_NAME}" \
      --project="${PROJECT_ID}" \
      --member="serviceAccount:${RUNTIME_SA}" \
      --role="roles/secretmanager.secretAccessor"
  done

  for ROLE in roles/run.admin roles/serviceusage.serviceUsageConsumer; do
    gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
      --member="serviceAccount:${DEPLOYER_SA}" \
      --role="${ROLE}"
  done

  gcloud iam service-accounts add-iam-policy-binding "${RUNTIME_SA}" \
    --project="${PROJECT_ID}" \
    --member="serviceAccount:${DEPLOYER_SA}" \
    --role="roles/iam.serviceAccountUser"
done
```

---

## 4. Shared Artifact Registry & Cleanup Policy

### 4.1 Create Staging Docker Repository & Cross-Project Bindings

```bash
gcloud artifacts repositories create vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --repository-format=docker \
  --location="${REGION}" \
  --description="ViVu immutable API container images"

# Staging deployer pushes sha-<SHA> images
gcloud artifacts repositories add-iam-policy-binding vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --location="${REGION}" \
  --member="serviceAccount:github-cd-deployer@${GCP_STAGING_PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"

# Production Cloud Run Service Agent pulls images cross-project
gcloud artifacts repositories add-iam-policy-binding vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --location="${REGION}" \
  --member="serviceAccount:service-${PROD_PROJECT_NUMBER}@serverless-robot-prod.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.reader"

# Production deployer validates digests on deploy and adds prod-<SHA> retention tags
gcloud artifacts repositories add-iam-policy-binding vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --location="${REGION}" \
  --member="serviceAccount:github-cd-deployer@${GCP_PROD_PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"
```

### 4.2 Apply 4-Rule Cleanup Policy (Stays Under 0.5 GB Free Tier Without Deleting Prod Images)

```bash
cat <<'EOF' > ar-cleanup-policy.json
[
  {
    "name": "delete-old-untagged",
    "action": { "type": "Delete" },
    "condition": {
      "tagState": "untagged",
      "olderThan": "604800s"
    }
  },
  {
    "name": "delete-old-staging-sha",
    "action": { "type": "Delete" },
    "condition": {
      "tagState": "tagged",
      "tagPrefixes": ["sha-"],
      "olderThan": "2592000s"
    }
  },
  {
    "name": "keep-recent-api-versions",
    "action": { "type": "Keep" },
    "mostRecentVersions": {
      "packageNamePrefixes": ["api"],
      "keepCount": 10
    }
  },
  {
    "name": "keep-prod-releases",
    "action": { "type": "Keep" },
    "condition": {
      "tagState": "tagged",
      "tagPrefixes": ["prod-"]
    }
  }
]
EOF

# Preview first, then activate explicitly with --no-dry-run
gcloud artifacts repositories set-cleanup-policies vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --location="${REGION}" \
  --policy=ar-cleanup-policy.json \
  --dry-run

gcloud artifacts repositories set-cleanup-policies vivu \
  --project="${GCP_STAGING_PROJECT_ID}" \
  --location="${REGION}" \
  --policy=ar-cleanup-policy.json \
  --no-dry-run
```

---

## 5. Keyless GCP OIDC Workload Identity Federation

Create one Workload Identity Pool and OIDC Provider in **each** project, locked strictly to `ViVu-Group12/ViVu`, `refs/heads/main`, and its target GitHub Environment (`staging` vs `production`):

```bash
setup_oidc() {
  local project_id="$1"
  local project_number="$2"
  local gh_env="$3"

  gcloud iam workload-identity-pools create github-pool \
    --project="${project_id}" \
    --location="global" \
    --display-name="GitHub Actions Pool"

  gcloud iam workload-identity-pools providers create-oidc github-provider \
    --project="${project_id}" \
    --location="global" \
    --workload-identity-pool="github-pool" \
    --display-name="GitHub Actions Provider" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref,attribute.environment=assertion.environment" \
    --attribute-condition="assertion.repository == '${GITHUB_REPO}' && assertion.ref == 'refs/heads/main' && assertion.environment == '${gh_env}'"

  gcloud iam service-accounts add-iam-policy-binding \
    "github-cd-deployer@${project_id}.iam.gserviceaccount.com" \
    --project="${project_id}" \
    --role="roles/iam.workloadIdentityUser" \
    --member="principalSet://iam.googleapis.com/projects/${project_number}/locations/global/workloadIdentityPools/github-pool/attribute.repository/${GITHUB_REPO}"

  echo "GCP_WIF_PROVIDER (${gh_env}): projects/${project_number}/locations/global/workloadIdentityPools/github-pool/providers/github-provider"
}

setup_oidc "${GCP_STAGING_PROJECT_ID}" "${STAGING_PROJECT_NUMBER}" "staging"
setup_oidc "${GCP_PROD_PROJECT_ID}" "${PROD_PROJECT_NUMBER}" "production"
```

---

## 6. Cloudflare Workers Static Assets Setup ($0/Month Free Tier)

Cloudflare Workers Static Assets serves `apps/web/dist` with unlimited free bandwidth and runs `apps/web/src/worker.ts` on `/api/*` to proxy requests to Cloud Run while preserving **all `HttpOnly` `SameSite=Lax` auth cookies** (`vivu.sid`, `vivu.google.*`, `vivu.signup`), Google OAuth `302` redirects, and authentic client IPs (`CF-Connecting-IP` → `X-Forwarded-For`, paired with `TRUST_PROXY_HOPS=2` on Cloud Run).

1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) (Free plan) → **Workers & Pages** → copy your 32-hex **Account ID** (`CF_ACCOUNT_ID`) and note your `*.workers.dev` subdomain (e.g., `<your-subdomain>.workers.dev`).
2. Go to **My Profile → API Tokens → Create Token** → use the **Edit Cloudflare Workers** template:
   - Scope permissions strictly to **Account → Workers Scripts: Edit** on your account (no DNS, billing, or unrelated permissions).
   - Copy the generated token for `secrets.CLOUDFLARE_API_TOKEN` (optionally create separate tokens for `staging` and `production`).
3. Choose your Worker names and resulting HTTPS origins:
   - Staging: `CF_WORKER_NAME=vivu-staging` → `APP_ORIGIN=https://vivu-staging.<your-subdomain>.workers.dev`
   - Production: `CF_WORKER_NAME=vivu-prod` → `APP_ORIGIN=https://vivu-prod.<your-subdomain>.workers.dev`
4. *(Optional — Restrict Staging to Team Members via Cloudflare Access):* In Cloudflare Dashboard → **Workers & Pages → `vivu-staging` → Settings → Domains & Routes**, enable **Cloudflare Access** on `vivu-staging.<your-subdomain>.workers.dev` and configure:
   - An **Allow** policy for your team's email addresses (Email One-Time PIN or GitHub OAuth; Free plan supports up to 50 users).
   - A **Service Token** (**Zero Trust → Access → Service Auth → Create Service Token**) plus a **Service Auth** policy attached to the `vivu-staging` Access application, storing its Client ID and Client Secret in GitHub `staging` environment secrets (`CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`) so `CD - Staging`'s final smoke checks pass automatically.
5. *(Optional later — Custom Domain):* In Cloudflare Workers → **Settings → Domains & Routes → Add Custom Domain**, attach `staging.<yourdomain>` / `<yourdomain>`, then update `vars.APP_ORIGIN` (and your Google OAuth redirect URI `${APP_ORIGIN}/api/v1/auth/google/callback`).

---

## 7. GitHub Environments Configuration (Fail-Closed Order)

> **Fail-Closed Rule:** Create `production` and enable **Required Reviewers** + **Selected branches: `main`** **BEFORE** adding any Production variables or secrets.

### 7.1 `staging` Environment

- **Deployment branches:** Selected branches → `main`
- **Variables:**
  - `GCP_PROJECT_ID` = `<GCP_STAGING_PROJECT_ID>`
  - `GCP_WIF_PROVIDER` = `projects/<STAGING_PROJECT_NUMBER>/locations/global/workloadIdentityPools/github-pool/providers/github-provider`
  - `GCP_DEPLOYER_SA` = `github-cd-deployer@<GCP_STAGING_PROJECT_ID>.iam.gserviceaccount.com`
  - `APP_ORIGIN` = `https://vivu-staging.<your-subdomain>.workers.dev`
  - `GMAIL_SENDER` = `<your-gmail-sender@gmail.com>`
  - `CF_WORKER_NAME` = `vivu-staging`
  - `CF_ACCOUNT_ID` = `<32-hex-cloudflare-account-id>`
  - `GOOGLE_CLIENT_ID` *(optional)* = `<google-oauth-client-id>`
  - `OPENAI_MODEL` *(optional, default `gpt-5.4-mini`)* = `<openai-model>`
  - `VIVU_ORDERING_MODEL` *(optional)* = `<ordering-model>`
  - `VIVU_REVIEW_SUMMARY_MODEL` *(optional override for signed-in review summaries)* = `<review-summary-model>`
  - `VIVU_DISCOVERY_OPENAI_WEB_SEARCH` *(optional, `0` or `1`)* = `0`
  - `REVIEW_EVIDENCE_DIR` *(optional; defaults to container-local `/app/.private-storage/review-evidence`, set e.g. `/mnt/review-evidence` when mounting a Cloud Run GCS volume)* = `<writable-dir>`
  - `REVIEW_PUBLICATION_POLICY` *(optional, `PUBLISHED` default or `SUBMITTED`)* = `PUBLISHED`
  - `VITE_GOONG_MAPTILES_KEY` *(optional public key, HTTP-referrer restricted)* = `<goong-maptiles-key>`
  - `VITE_GOOGLE_MAPS_EMBED_KEY` *(optional public key, HTTP-referrer restricted)* = `<google-maps-embed-key>`
- **Secrets:**
  - `CLOUDFLARE_API_TOKEN` = `<scoped-workers-edit-token>`
  - `CF_ACCESS_CLIENT_ID` *(optional, required together with `CF_ACCESS_CLIENT_SECRET` when Cloudflare Access gates Staging)* = `<service-token-client-id>`
  - `CF_ACCESS_CLIENT_SECRET` *(optional)* = `<service-token-client-secret>`

### 7.2 `production` Environment

- **Protection rules (configure FIRST):**
  - Enable **Required reviewers** (add designated maintainer(s))
  - **Deployment branches:** Selected branches → `main`
- **Variables:**
  - `GCP_PROJECT_ID` = `<GCP_PROD_PROJECT_ID>`
  - `GCP_WIF_PROVIDER` = `projects/<PROD_PROJECT_NUMBER>/locations/global/workloadIdentityPools/github-pool/providers/github-provider`
  - `GCP_DEPLOYER_SA` = `github-cd-deployer@<GCP_PROD_PROJECT_ID>.iam.gserviceaccount.com`
  - `APP_ORIGIN` = `https://vivu-prod.<your-subdomain>.workers.dev`
  - `GMAIL_SENDER` = `<your-gmail-sender@gmail.com>`
  - `CF_WORKER_NAME` = `vivu-prod`
  - `CF_ACCOUNT_ID` = `<32-hex-cloudflare-account-id>`
  - `GOOGLE_CLIENT_ID` *(optional)* = `<google-oauth-client-id>`
  - `OPENAI_MODEL` *(optional, default `gpt-5.4-mini`)* = `<openai-model>`
  - `VIVU_ORDERING_MODEL` *(optional)* = `<ordering-model>`
  - `VIVU_REVIEW_SUMMARY_MODEL` *(optional override for signed-in review summaries)* = `<review-summary-model>`
  - `VIVU_DISCOVERY_OPENAI_WEB_SEARCH` *(optional, `0` or `1`)* = `0`
  - `REVIEW_EVIDENCE_DIR` *(optional; defaults to container-local `/app/.private-storage/review-evidence`, set e.g. `/mnt/review-evidence` when mounting a Cloud Run GCS volume)* = `<writable-dir>`
  - `REVIEW_PUBLICATION_POLICY` *(optional, `PUBLISHED` default or `SUBMITTED`)* = `PUBLISHED`
- **Secrets:**
  - `CLOUDFLARE_API_TOKEN` = `<scoped-workers-edit-token>`
  - `CF_ACCESS_CLIENT_ID` *(optional, required together with `CF_ACCESS_CLIENT_SECRET` when Cloudflare Access gates Staging)* = `<service-token-client-id>`
  - `CF_ACCESS_CLIENT_SECRET` *(optional)* = `<service-token-client-secret>`

---

## 8. Day-2 Operations & Verified Rollbacks

### 8.1 Promoting a Verified Staging Release to Production

1. Wait for **`CD - Staging`** to pass on `main` and verify Staging live at `https://vivu-staging.<your-subdomain>.workers.dev` (registration, login, cookies, trips, maps).
2. Copy the numeric Workflow Run ID from the `CD - Staging` URL (`.../actions/runs/<STAGING_RUN_ID>`).
3. Go to **Actions → `CD - Promote to Production` → Run workflow** (branch `main`), paste `staging_run_id`, leave `allow_rollback` as `false`, and click **Run workflow**.
4. Approve the `production` Required Reviewers prompt. Production deploys the **exact same container digest, SPA bundle, and Worker proxy** with zero rebuilds and tags the digest `prod-<SHA>` in Staging's Artifact Registry.

### 8.2 Instant API Rollback (Cloud Run)

```bash
# List revisions with commit SHA labels
gcloud run revisions list \
  --service=vivu-api \
  --region=asia-southeast1 \
  --project="<PROJECT_ID>" \
  --format="table(metadata.name,status.conditions[0].status,metadata.labels['vivu-commit-sha'],metadata.creationTimestamp)"

# Shift 100% traffic immediately to the previous healthy revision
gcloud run services update-traffic vivu-api \
  --region=asia-southeast1 \
  --project="<PROJECT_ID>" \
  --to-revisions="<PREVIOUS_REVISION>=100"
```

### 8.3 Instant Frontend / Worker Rollback (Cloudflare Workers)

```bash
# Instant rollback to previous deployed Worker + static assets version (up to 100 recent versions)
CLOUDFLARE_API_TOKEN="<TOKEN>" CLOUDFLARE_ACCOUNT_ID="<ACCOUNT_ID>" \
  npx --yes wrangler@4 rollback --name "<CF_WORKER_NAME>"
```

Alternatively, re-run **`CD - Promote to Production`** on `main` with a previous `staging_run_id` and **`allow_rollback=true`** to roll back both API and Frontend together.

### 8.4 Database Recovery, Catalog Seeding & Storage Hygiene

- **Migrations:** Always author **expand-and-contract** Drizzle migrations so previous API revisions stay compatible with newly applied schema changes. For catastrophic data loss, use **Neon Point-in-Time Restore** in the Neon Console.
- **Automatic Discovery Catalog Sync (`vivu-seed-catalog`):** Both `CD - Staging` and `CD - Promote to Production` automatically execute `apps/api/scripts/seed-catalog.cjs` via the `vivu-seed-catalog` Cloud Run Job right after `vivu-migrate`. The script is idempotent and monotonic (`ON CONFLICT (provider_id) DO UPDATE ... WHERE fetched_at <= excluded.fetched_at`), so curated updates in `apps/api/scripts/catalog-places.json` sync automatically on every deploy without overwriting newer records or touching user/provider data. To trigger a manual re-sync outside a deploy:
  ```bash
  gcloud run jobs execute vivu-seed-catalog --project="<PROJECT_ID>" --region=asia-southeast1 --wait
  ```
- **Review Evidence Storage (`PrivateEvidenceStorage`):** By default, uploaded review photos and receipts are stored inside the container at `/app/.private-storage/review-evidence` (writable by `USER node`, but **ephemeral** on Cloud Run when instances scale to zero or recycle). For persistent review evidence across restarts and instances, create a private Cloud Storage bucket, grant `vivu-api-runtime` `roles/storage.objectAdmin` on that bucket, mount it on `vivu-api` via Cloud Run GCS FUSE (`--add-volume=name=review-evidence,type=cloud-storage,bucket=<BUCKET> --add-volume-mount=volume=review-evidence,mount-path=/mnt/review-evidence`), and set `vars.REVIEW_EVIDENCE_DIR=/mnt/review-evidence` in the target GitHub Environment.
- **Secret version cleanup:** When rotating `DATABASE_URL`, `AUTH_SECRET`, or `GMAIL_PASSWORD`, destroy superseded versions so active versions stay within GCP's 6 free slots:
  ```bash
  gcloud secrets versions destroy <OLD_VERSION> --secret="<SECRET_NAME>" --project="<PROJECT_ID>"
  ```
- **Manual pruning of very old `prod-*` tags (if AR nears 0.5 GB):**
  ```bash
  gcloud artifacts docker tags delete \
    "asia-southeast1-docker.pkg.dev/${GCP_STAGING_PROJECT_ID}/vivu/api:prod-<OLD_SHA>" \
    --project="${GCP_STAGING_PROJECT_ID}" --quiet
  ```
