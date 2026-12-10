# Deployment Guide — Nitya Sundaram ERP

## 1. Required Environment Variables
Configure all keys from `.env.example` in your hosting provider:
- **Database**: `MONGODB_URI` (MongoDB Atlas M10+ with automated daily snapshots)
- **Auth**: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HASH_SECRET` (32+ random bytes each), `NEXT_PUBLIC_APP_URL`
- **SMTP Email**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **Cloudinary Storage (PDF & Images <= 10 MB)**: `STORAGE_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`
- **Optional SMS / Payments**: `SMS_DLT_ENTITY_ID`, `SMS_SENDER_ID`, `SMS_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`

## 2. Build & Start Commands
```bash
npm ci
npm run typecheck
npm test
npm run build
npm run start
```

## 3. Cloud Deployment Targets

### Option A: Render (Web Service)
1. Connect GitHub repository to Render → **New Web Service** (Node 22).
2. Build Command: `npm ci && npm run build`
3. Start Command: `npm run start`
4. Add environment variables in Render Dashboard and enable Health Check Path `/api/v1/openapi.json`.

### Option B: Google Cloud Run
1. Build container with `node:22-alpine` (`npm ci && npm run build`, `EXPOSE 3000`, `CMD ["npm", "run", "start"]`).
2. Deploy:
   ```bash
   gcloud run deploy nitya-sundaram-erp --source . --region asia-south1 --allow-unauthenticated
   ```
3. Attach secrets via Secret Manager for `MONGODB_URI`, JWT secrets, `SMTP_PASS`, and `CLOUDINARY_API_SECRET`.

### Option C: AWS (EC2 / ECS + ALB)
1. Terminate TLS at AWS ALB (`HTTPS 443 -> HTTP 3000`).
2. Run Next.js behind PM2 or ECS Fargate with `NODE_ENV=production`.
3. Schedule `scripts/backup-restore-drill.ps1` (or `mongodump` cron) daily and run `-RunRestoreDrill` monthly to verify `< 4h` RTO.
