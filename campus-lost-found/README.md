# Campus Lost and Found Portal

Full-stack web application where students report lost or found items, search listings, submit claims and track recovery.
Built for the Sai University *Web Technology and Internet Programming* individual project.

**Stack:** HTML5, CSS3, JavaScript ES6 modules (frontend) · Node.js + Express (backend) · MongoDB + Mongoose · JWT auth · Postman · Git/GitHub

## Features

| Requirement | Where it lives |
|---|---|
| Home page with recent items and search | `public/index.html`, `js/home.js` |
| Register / login / logout, protected routes | `routes/auth.js`, `middleware/auth.js`, `js/auth.js` |
| Lost and found reports (name, category, description, location, date, optional image) | `public/report.html`, `routes/items.js`, `middleware/upload.js` |
| Search and filters (keyword, category, location, type) | `GET /api/items` |
| Claim management (submit, approve, reject, withdraw) | `routes/claims.js` |
| User dashboard (my listings, my claims, claims on my items) | `public/dashboard.html` |
| Admin dashboard (manage listings and claims, statistics, charts) | `public/admin.html`, `routes/admin.js` |
| **Custom feature:** duplicate-item alerts and date sorting | `GET /api/items/duplicates`, `sort=newest/oldest` |

Security: bcrypt password hashing, JWT with 7-day expiry, role checks (user/admin), ownership checks, input validation (express-validator), regex escaping in searches, Helmet security headers with a strict CSP, rate limiting on login/register, image type and size limits, centralised error handling.

## Run it locally

1. Install **Node.js 18+** and either local **MongoDB** or a free **MongoDB Atlas** cluster.
2. In this folder:
   ```bash
   npm install
   ```
3. Open `.env` (already created from `.env.example`) and set:
   ```
   MONGODB_URI=mongodb://127.0.0.1:27017/campus_lost_found     # or your Atlas connection string
   JWT_SECRET=any_long_random_string
   ```
4. Load the sample data (12 items, 4 users, 3 claims):
   ```bash
   npm run seed
   ```
5. Start the server:
   ```bash
   npm start
   ```
6. Open https://web-technology-project-abd9.onrender.com/

**Demo logins** (created by the seed script)

| Role | Email | Password |
|---|---|---|
| Admin | admin@campus.edu | Admin@123 |
| User | priya@campus.edu | User@123 |
| User | rahul@campus.edu | User@123 |
| User | meera@campus.edu | User@123 |

## API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/auth/me` | logged in |
| GET | `/api/items?q=&category=&location=&type=&status=&sort=&page=` | public |
| GET | `/api/items/duplicates?name=&category=&location=` | public |
| GET | `/api/items/mine` | logged in |
| GET | `/api/items/:id` | public |
| POST | `/api/items` (multipart or JSON) | logged in |
| PUT / DELETE | `/api/items/:id` | owner or admin |
| POST | `/api/claims` | logged in (not your own item) |
| GET | `/api/claims/mine`, `/api/claims/received`, `/api/claims/item/:id` | logged in / owner / admin |
| PUT | `/api/claims/:id/status` | item owner or admin |
| DELETE | `/api/claims/:id` | claimant, pending only |
| GET | `/api/admin/stats`, `/items`, `/claims`, `/users` | admin |

## Postman testing

1. Run `npm run seed` and `npm start`.
2. In Postman: **Import** `postman/LostFound.postman_collection.json`.
3. Click the collection, then **Run** and press **Run Campus Lost and Found API**. All 24 requests run in order and each has `pm.test` assertions (success, invalid input, retrieval, updates, claim submission, 401 and 403 unauthorized cases).
4. Screenshot the Runner results as your testing evidence, and export the run if your instructor wants a file.

Re-seed (`npm run seed`) before running the collection again, so the data starts clean.

## Deploy on Render (free)

1. Push this folder to a GitHub repository (see below).
2. Create a free MongoDB Atlas cluster, add a database user, allow access from anywhere (`0.0.0.0/0`), and copy the connection string.
3. On render.com: **New → Web Service**, connect the repo, then set:
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variables: `MONGODB_URI` (Atlas string) and `JWT_SECRET`
4. After the first deploy, seed the Atlas database once from your laptop: put the Atlas string in `.env` and run `npm run seed`.
5. Put the Render URL in your Classroom submission. Note: Render's free disk is wiped on redeploy, so uploaded photos can disappear. The seed items use icons instead of photos, so the demo still looks complete.

## Push to GitHub

```bash
git init
git add .
git commit -m "Campus Lost and Found Portal"
git branch -M main
git remote add origin https://github.com/<your-username>/campus-lost-found.git
git push -u origin main
```
`.env` is in `.gitignore`, so your secrets are not uploaded.

## Project structure

```
server.js            Express app, security middleware, routes
seed.js              Sample data (12 items)
config/              DB connection, shared category/building lists
models/              User, Item, Claim (Mongoose schemas)
middleware/          auth (JWT + admin), upload (multer), validate, error handler
routes/              auth, items, claims, admin
public/              Frontend: HTML pages, css/style.css, js/ (ES modules)
postman/             Postman collection (24 requests with tests)
docs/                Report and viva notes
```
