# HomeFix – Find. Book. Relax.
React + Firebase Authentication + an Express API backed by Firebase Admin / Firestore.

## Run locally
Use Node.js 22 or newer.

1. Copy `.env.example` to `.env` and set the Firebase web-app values.
2. Set backend credentials in `.env` using one of:
   - `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from a Firebase service account; or
   - `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file; or
   - `FIREBASE_SERVICE_ACCOUNT` to the service-account JSON as a single-line value.
3. Install dependencies with `npm install`.
4. Start the API and frontend in separate terminals:

       npm run dev:server
       npm run dev

The API listens on port 3001. Vite proxies `/api` to it during development. Never put service-account credentials in a `VITE_*` variable or commit them.

## Backend structure
- `server/controllers/` contains request handlers for users, services, bookings, providers, and admins.
- `server/models/` contains Firestore data access and serialization.
- `server/middleware/` contains async error forwarding and Firebase token/role checks.
- `server/index.js` configures Express middleware and maps API routes to controllers.

## One-time Firebase setup (console.firebase.google.com → homefix-e6cb1)
1. **Authentication → Sign-in method**: enable **Email/Password** and **Anonymous** (Anonymous powers guest booking). Ensure account creation is not restricted to administrators; otherwise guest booking can fail with `auth/admin-restricted-operation`.
2. **Firestore Database**: create it and publish the rules in `firestore.rules`.
3. Create a Firebase service account for the backend and set its credentials in the server environment.
4. **Make yourself admin**: sign up in the app, then in Firestore open `users/<your uid>` and set `role` = `admin`.
5. In the Admin page click **Save default services to Firestore** (optional – defaults also work without it).
6. Providers sign up as "Service provider" and appear in Admin → Providers for approval.

## API and deployment
The Express API verifies Firebase ID tokens and uses Firebase Admin for all profile, service, and booking data. It exposes `/api/health`, `/api/services`, authenticated booking and profile endpoints, provider job endpoints, and admin endpoints.

Deploy the Node API and frontend as separate services. Configure the API's `FIREBASE_PROJECT_ID`, service-account credentials, `PORT`, and `CORS_ORIGINS` (the frontend origin). Set the frontend's `VITE_API_URL` to the deployed API base URL ending in `/api`. The frontend still needs the public `VITE_FIREBASE_*` web-app settings. For Vercel frontend deployments, add your Vercel domain to Firebase → Authentication → Authorized domains.

## Useful commands
    npm run dev:server
    npm run dev
    npm run build
    npm start

## How guest booking works
Booking without login signs the visitor in anonymously, so the booking is owned by a real uid and authorized by the API.
Signing up afterwards upgrades that same account, so guest bookings are kept. Logging in to an existing account on a device that has guest bookings will not merge them.

## Privacy
Phone + full address are stored in `bookings/{id}/private/contact`; only the owner, admin, and the provider who accepted can read it.
