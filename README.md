# HomeFix – Find. Book. Relax.
React + Firebase (Auth, Firestore) + Zustand. Deploy on Vercel.

## Run
    cp .env.example .env
    npm install
    npm run dev

Set the `VITE_FIREBASE_*` values in `.env` to your Firebase project's web app configuration.

## One-time Firebase setup (console.firebase.google.com → homefix-e6cb1)
1. **Authentication → Sign-in method**: enable **Email/Password** and **Anonymous** (Anonymous powers guest booking).
2. **Firestore Database**: create it, then paste `firestore.rules` into **Rules** and publish.
3. **Make yourself admin**: sign up in the app, then in Firestore open `users/<your uid>` and set `role` = `admin`.
4. In the Admin page click **Save default services to Firestore** (optional – defaults also work without it).
5. Providers sign up as "Service provider" and appear in Admin → Providers for approval.

## How guest booking works
Booking without login signs the visitor in anonymously, so the booking is owned by a real uid and protected by the same rules.
Signing up afterwards upgrades that same account, so guest bookings are kept. Logging in to an existing account on a device that has guest bookings will not merge them.

## Privacy
Phone + full address are stored in `bookings/{id}/private/contact`; only the owner, admin, and the provider who accepted can read it.

## Deploy
Push to GitHub, import in Vercel (framework: Vite). `vercel.json` handles SPA routing. Add your Vercel domain in Firebase → Authentication → Settings → Authorized domains.
