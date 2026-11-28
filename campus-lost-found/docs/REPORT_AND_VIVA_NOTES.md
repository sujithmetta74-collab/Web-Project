# Report and viva notes

The report must follow the **official Sai University format**. Use the PDF attached to the Classroom post ("Web_Tech_Project_Sa...") for the cover page, fonts and margins, and fill the sections with the material below.

## Section material

- **Objectives:** build a database-driven portal for reporting, searching and claiming lost items; practise REST APIs, auth and deployment.
- **System design:** three-layer architecture (browser, Express REST API, MongoDB). Entities: User, Item, Claim. A user reports many items; an item receives many claims; one claim per user per item (unique index).
- **Implementation:** JWT auth with bcrypt; middleware chain `protect → validate → handler`; multer image upload; approval of a claim sets the item to resolved and auto-rejects other pending claims.
- **Database:** collections `users`, `items`, `claims` with fields from `models/`.
- **Screenshots:** home, search results, report form with duplicate alert, item page with claim form, user dashboard, admin dashboard.
- **Testing:** the 24 Postman requests, with a Runner screenshot and a table of expected vs actual status codes.
- **Deployment:** Render + MongoDB Atlas (steps in README).
- **Custom feature:** duplicate-item alerts and date sorting.
- **AI-use disclosure:** state clearly that an AI assistant (Claude) was used to help generate and structure the code, and describe what you reviewed, ran and understood yourself. Follow the exact wording the university format asks for.

## Viva: be ready to explain

1. Request flow of `POST /api/items`: multer → express-validator → `validate` → create.
2. How JWT login works and what `protect` does in `middleware/auth.js`.
3. Why `adminOnly` and `canManage` exist (authorization vs authentication).
4. What happens in `PUT /api/claims/:id/status` when a claim is approved.
5. How the duplicate alert scores matches (`routes/items.js`, `/duplicates`).
6. Why search text is regex-escaped, and why the CSP blocks inline scripts.
7. A small change you might be asked to make: add a new category (edit `config/constants.js`), change the page size (`limit` in `js/home.js`), or add a field to Item (schema, validation rule, form, card).
