# Medaura

Medaura is a React/Vite healthcare marketplace prototype with an Express/MongoDB authentication API. The frontend retains its sample marketplace inventory, seller listings, map, cart, checkout and order flows; backend authentication and seller onboarding use real API requests and HTTP-only session cookies.

Products, marketplace seller listings, prices, availability, map locations and demo orders are still fictional frontend data. Checkout and payment remain simulated. Seller applications are stored by the API and remain pending until an administrator verifies them.

## Requirements

- Node.js 20.19 or newer
- npm
- MongoDB Atlas URI or a reachable MongoDB instance

## Configure the API

```powershell
Copy-Item server\.env.example server\.env
```

Set `MONGO_URI` to your MongoDB connection string and `JWT_SECRET` to a unique random value of at least 32 characters in `server\.env`. Keep this file private; it is ignored by git. Local development defaults to `CLIENT_URL=http://localhost:5173` and `COOKIE_SAME_SITE=lax`.

Install backend dependencies and run the API:

```powershell
cd server
npm install
npm run dev
```

The API listens on port 5000 by default. `GET /api/health` reports whether its MongoDB connection is ready.

In another terminal, install and start the frontend from the project root:

```powershell
npm install
npm run dev
```

Vite proxies `/api` requests to `http://localhost:5000`. The Axios client sends credentialed requests; authentication tokens are never stored in browser localStorage.

## API endpoints

All responses use `{ "success": boolean, "data"?: ..., "error"?: ... }`. Authenticated requests use the `medaura_session` HTTP-only cookie.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | API and MongoDB readiness |
| POST | `/api/auth/register` | Public, rate-limited | Create a customer or seller account; seller accounts also receive a pending seller profile |
| POST | `/api/auth/login` | Public, rate-limited | Verify credentials and set the session cookie |
| POST | `/api/auth/logout` | Public, rate-limited | Clear the session cookie |
| GET | `/api/auth/me` | Public session check | Restore the safe user profile, or return `user: null` when signed out |
| PATCH | `/api/auth/me` | Signed in | Update profile name and phone |
| GET | `/api/customer/me` | Customer | Example customer-protected endpoint |
| GET | `/api/sellers/application` | Seller | Read the current seller application |
| PUT | `/api/sellers/application` | Seller | Submit business details; verification remains pending |
| GET | `/api/admin/me` | Admin | Example admin-protected endpoint |

Public registration accepts only `customer` and `seller`; admin accounts are created only by the seed command. The example customer/admin routes demonstrate role enforcement and are not marketplace inventory or order APIs.

Browser write requests must use the configured frontend origin and include `X-Medaura-Request: 1`; the frontend Axios client adds this header automatically. Auth endpoints also have an IP-based rate limit.

## Create an admin account

Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters with uppercase, lowercase and a digit), and `ADMIN_PHONE` in the private `server/.env`. Then run:

```powershell
cd server
npm run seed:admin
```

The script refuses to promote an existing non-admin account, is safe to rerun for an existing admin, and does not print credentials.

## Test and build

```powershell
cd server
npm test
cd ..
npm run lint
npm run build
```

Backend integration tests use an ephemeral MongoDB server and do not require Atlas credentials. To verify a connection to your own MongoDB instance, start the API with your configured `MONGO_URI` and check `GET http://localhost:5000/api/health`.

## Frontend quality checks

```powershell
npm run lint
npm run build
```

## Project layout

- `src/App.jsx` — customer marketplace, shared layout, authentication forms and protected account/onboarding pages
- `src/context/` — shared cart and authentication state
- `src/services/api.js` — credentialed Axios API client
- `src/data/` — fictional frontend marketplace and sample order data
- `server/src/models/` — Mongoose user and seller models
- `server/src/controllers/`, `routes/`, `middleware/`, `validators/` — API layers
- `server/test/` — authentication and authorization integration tests
