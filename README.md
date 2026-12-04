# Roomsplits — Student Accommodation Platform

Full-stack PG & Hostel discovery, `₹9` scheduled visits, tenancy bookings, inspection evidence vault, and security deposit escrow platform.

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`/frontend`)
- **Backend:** Node.js, Express, MongoDB (`mongoose`), Redis (`ioredis`), Razorpay, Cloudinary, MSG91 (`/server`)

## Local Development (Persistent Local DB)

1. Backend (runs on `http://localhost:5001`, persists data in `server/.dev-db/`):
   ```bash
   cd server
   npm install
   npm start
   ```
2. Frontend (runs on `http://localhost:3000`, proxies `/api` and `/uploads` to `:5001`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Production Deployment

### Option A: Single-Server Deploy (Render / Railway / VPS) — Recommended
[render.yaml](./render.yaml) is preconfigured to build `frontend/dist` and serve both the React app and `/api/v1/*` from one Node service (`SERVE_FRONTEND=true`).

Required environment variables in `server/.env` (see `server/.env.example`):
- `MONGO_URI`: MongoDB Atlas connection string (`mongodb+srv://...`)
- `REDIS_URL`: Redis Cloud / Upstash connection string (or `memory` for single-instance demo)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: 64-char random secrets
- `ADMIN_EMAIL` & `ADMIN_INITIAL_PASSWORD`: automatically creates the initial Admin user on startup
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: free Email OTP via Nodemailer (e.g. Gmail App Password)
- `MSG91_API_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID`: optional live SMS OTP delivery (or `ALLOW_DEV_OTP=true` for staging)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (plus `VITE_RAZORPAY_KEY_ID` when building `frontend`)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: persistent cloud media & document uploads

### Option B: Split Deploy (Frontend on Vercel + Backend on Render)
- Deploy `frontend/` to Vercel with `VITE_API_URL=https://your-api.onrender.com/api/v1` and `VITE_RAZORPAY_KEY_ID=...`
- Deploy `server/` with `FRONTEND_URL=https://your-app.vercel.app` and `COOKIE_SAME_SITE=none`
