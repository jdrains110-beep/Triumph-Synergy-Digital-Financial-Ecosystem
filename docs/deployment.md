# Deployment Guide

## Overview

This guide covers deploying Triumph-Synergy to various environments.

## Quick Deploy

### Replit (Staging)

Deploy to staging via Replit: <https://Triumph-Synergy.replit.app>

1. Fork / import the repository into Replit
2. Configure environment variables in the Replit Secrets pane
3. Run the development server and promote to deploy

### Manual Deploy

```bash
# Pull latest main inside the Replit container
git reset --hard origin/main

# Install + build (use yarn since lockfile is yarn)
yarn install --frozen-lockfile
yarn build

# Start (Replit auto-runs `yarn start` when configured)
yarn start
```

## Environment Configuration

### Required Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/database

# Redis (for sessions/cache)
REDIS_URL=redis://user:password@host:6379

# Authentication
AUTH_SECRET=your-random-auth-secret-min-32-bytes
NEXTAUTH_URL=https://triumphsynergy.com

# Pi Network
PI_API_KEY=your-pi-api-key
PI_INTERNAL_API_KEY=your-internal-api-key

# Stellar
STELLAR_HORIZON_URL=https://horizon.stellar.org
STELLAR_PAYMENT_ACCOUNT=Gxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
STELLAR_PAYMENT_SECRET=Sxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Pi Value Configuration
INTERNAL_PI_MULTIPLIER=1.5
INTERNAL_PI_MIN_VALUE=10.0
EXTERNAL_PI_MIN_VALUE=1.0
```

Pi sessions are signed with `AUTH_SECRET`. Generate a unique secret with
`openssl rand -base64 32`; changing it invalidates existing Pi sessions.
Existing unsigned Pi sessions must sign in again after upgrading.

Set `PI_OWNER_UID` to the founder's Pi UID obtained from a verified Pi sign-in.
The Pi HSM signing, DVP HSM submission, and token issuance endpoints require
both that signed-in owner session and `SAIB_SERVICE_TOKEN`. Token issuance
is disabled even for the owner until secure key management and verified
settlement are implemented. The endpoints fail closed
when the owner UID or signing secret is missing. This does not establish
owner-only protection for other treasury or transaction endpoints.

The ecosystem tick runs read-only HTTP health checks and reports diagnostic
recommendations; it does not restart services, invoke mesh actions, or run the
legacy v5 executor. Non-HTTP services are reported as unknown rather than
healthy. The legacy v5 forecasting and persistent memory are not available
through this tick.

The Pi approval and completion routes require a verified testnet session,
`PI_API_KEY_TESTNET` (or `PI_API_KEY_SANDBOX`), and a Pi Platform payment
belonging to that user on Pi Testnet. The legacy `/api/pi_payment` routes also
require an idempotency key. These checks do **not** establish
an authoritative order for goods or services. Approval is limited to the
existing homepage's one-test-Pi demonstration. Checkout must not be deployed
for real fulfillment until server-side product orders and Pi Browser testnet
end-to-end testing are completed. Sovereign storefront checkout is unavailable
and retains the cart; the storefront loyalty balance is not verified. Both
SAIB conversion execution endpoints return 503 until real settlement exists.
Incomplete one-test-Pi demonstration payments can be recovered only after Pi
confirms the matching user's Testnet transaction; unresolved or unrecognized
payments remain available for review and must not be retried blindly.

`POST /api/pi/payment` submits a native Pi Testnet payment from the app wallet
(`PI_TESTNET_APP_WALLET_SEED`) and returns only after Horizon reports the
transaction successful. It requires `X-Admin-Token` matching
`PI_PAYMENT_ADMIN_TOKEN` (401 otherwise; 503 if either variable is unset),
caps each payment at 10 PI, and uses the Pi Testnet passphrase and fee from
`/fee_stats`. `GET /api/pi/payment?hash=` checks a Testnet transaction. Redis
is connected only when `REDIS_URL` is set.

The optional `PI_TESTNET2_HORIZON_URL` configures the read-only
`/api/pi/testnet2/ledger` endpoint (for Pi Desktop on the same host, use
`http://host.docker.internal:31401`). The response labels its source and
freshness; it does not select a payment network or verify chain identity.
Testnet2 and the public Testnet endpoint must not be assumed to share history.
The simulated write operations at `/api/pi/transactions` also return 503;
their in-memory transaction, vault, contract, and upgrade results are not
verified Pi Network operations.
The Stellar consensus submission endpoint is also unavailable until secure
owner authorization and key management replace accepting wallet secrets in
requests.

Legacy Pi payment and value, banking Pi payment, transaction history,
testnet transaction, and GCV transaction endpoints return 503 until verified
authorization and settlement are implemented. Their previous responses used
unverified records, fabricated identifiers, rates, or settlement statuses.
Testnet hub gaming, utility, domain, and rental examples do not execute or
confirm payments, registrations, rewards, or investments.

The `/catalog` page lets verified Pi users create, edit, and hide their own
product, service, and goods listings. It requires `DATABASE_URL` and the
`0010_seller_catalog` migration; apply the migration to the target database
after a backup and before enabling the page. Listing prices are seller-provided
and do not enable purchases. Testnet checkout, seller fulfillment and
settlement are not implemented yet. The migration runner uses
`SUPABASE_DB_URL` when set, otherwise `DATABASE_URL`. The standalone runtime
image does not include the migration runner or SQL files; run migrations from
the matching source revision with its dependencies rather than from that image.

The selected testnet booth-rent plan is Pi subscription service 419. A
read-only on-chain lookup found it active, owned by the configured testnet
app wallet, priced at 0.0003692 test Pi per 604,800-second week, with a
604,800-second trial. This replaces the earlier monthly pricing for the
current testnet plan. Rent is due after seven successful sales, where a sale
requires confirmed payment and seller-marked fulfillment. An active trial is
not a successful rent payment. Service 419 and subscription status must be
verified on the server, including binding the seller's Pi identity to their
wallet; subscription processing and paid-rent accounting are not implemented.
The internal reservation code does not use the unverified `rentPaidThrough`
field to authorize additional sales; it stops after seven completed or reserved
sales until verified rent handling is implemented. Do not enable marketplace
checkout or count trial periods toward the payout-fee threshold.

The requested payout policy is automatic seller payouts, with the network fee
deducted from the payout until 1,000 successful booth-rent payments have been
recorded platform-wide; thereafter Triumph Synergy pays the network fee. This
policy is not implemented. Test purchases and payouts must remain on testnet;
test Pi must not fund mainnet payouts.

### Optional Variables

```bash
# Monitoring
SENTRY_DSN=https://...
VERCEL_ANALYTICS_ID=...  # removed—analytics now via /api/health/check + GitHub Actions monitoring

# Email (optional)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...

# Feature Flags
ENABLE_BIOMETRIC_AUTH=true
ENABLE_STREAMING=true
```

## Database Setup

### Supabase (Recommended)

1. Create project at [supabase.com](https://supabase.com)
2. Get connection string from Settings > Database
3. Set `DATABASE_URL` environment variable

### Self-Hosted PostgreSQL

```bash
# Start PostgreSQL container
docker run -d \
  --name triumph-postgres \
  -e POSTGRES_USER=triumph \
  -e POSTGRES_PASSWORD=secure-password \
  -e POSTGRES_DB=triumph_synergy \
  -p 5432:5432 \
  postgres:16
```

### Run Migrations

```bash
# Generate migrations
pnpm db:generate

# Apply migrations
pnpm db:migrate
```

## Redis Setup

### Upstash (Recommended)

1. Create database at [upstash.com](https://upstash.com)
2. Get connection string
3. Set `REDIS_URL` environment variable

### Self-Hosted Redis

```bash
docker run -d \
  --name triumph-redis \
  -p 6379:6379 \
  redis:7
```

## Docker Deployment

### Build Image

```bash
docker build -t triumph-synergy .
```

### Run Container

```bash
docker run -d \
  --name triumph-synergy \
  -p 3000:3000 \
  -e POSTGRES_URL=... \
  -e REDIS_URL=... \
  -e AUTH_SECRET=... \
  triumph-synergy
```

### Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - POSTGRES_URL=postgresql://triumph:password@postgres:5432/triumph_synergy
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - redis

  postgres:
    image: postgres:16
    environment:
      - POSTGRES_USER=triumph
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=triumph_synergy
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

## CI/CD with GitHub Actions

### Deploy on Push

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: pnpm/action-setup@v4
        with:
          version: 9
          
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
          
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm test:unit
      - run: pnpm build
      
      - name: Notify Replit Deploy
        if: github.ref == 'refs/heads/main'
        run: |
          echo "Replit auto-pulls main; nothing to push here."
          echo "Production URL: https://Triumph-Synergy.replit.app"
```

### Required Secrets

Add to GitHub repo Settings > Secrets:

- `GITHUB_TOKEN`: provided automatically by Actions; used by SAIB external remediation
- `POSTGRES_PASSWORD`: production Postgres password set in Replit Secrets too

## Health Checks

### Endpoint

```bash
curl https://triumphsynergy.com/api/health
```

### Expected Response

```json
{
  "status": "healthy",
  "timestamp": "2026-01-13T12:00:00.000Z",
  "services": {
    "database": "connected",
    "redis": "connected",
    "stellar": "connected",
    "pi_network": "connected"
  }
}
```

## Monitoring

### Replit Built-in Logs

Replit captures stdout/stderr automatically; pair with `/api/health/check` polling for liveness alerting.

### Custom Monitoring

```typescript
// lib/monitoring.ts
export async function trackMetric(name: string, value: number) {
  // Send to your monitoring service
  await fetch('https://metrics.your-service.com/api/v1/write', {
    method: 'POST',
    body: JSON.stringify({ name, value, timestamp: Date.now() }),
  });
}
```

## Scaling

### Replit

- Manual scale via Replit plan tier
- Add a Cloudflare proxy in front for caching and DDoS protection

### Self-Hosted

```yaml
# kubernetes/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: triumph-synergy
spec:
  replicas: 3
  selector:
    matchLabels:
      app: triumph-synergy
  template:
    spec:
      containers:
        - name: app
          image: triumph-synergy:latest
          ports:
            - containerPort: 3000
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
```

## Rollback

### Replit

```bash
# Revert to a known-good commit and let Replit redeploy
git reset --hard <good-sha>
git push --force-with-lease origin main
```

### Docker

```bash
# Tag current as backup
docker tag triumph-synergy:latest triumph-synergy:backup

# Rollback
docker run -d triumph-synergy:previous
```

## Troubleshooting

### Build Failures

```bash
# Clear cache and rebuild
rm -rf .next node_modules
pnpm install
pnpm build
```

### Database Connection Issues

1. Check `POSTGRES_URL` is correct
2. Verify network connectivity
3. Check database server is running
4. Verify SSL settings

### Pi SDK Issues

1. Ensure running in Pi Browser
2. Check API key is valid
3. Verify sandbox mode matches environment

## Post-Deployment Checklist

- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] Health check returning healthy
- [ ] Pi payment test successful
- [ ] SSL certificate valid
- [ ] Domain DNS configured
- [ ] Monitoring alerts set up
- [ ] Backup strategy in place
