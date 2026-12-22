# Ami Care CRM

Web app (HTML, CSS, JavaScript) with no build step.

## Supabase
1. Run `supabase.sql` in the Supabase SQL Editor and add a row in `profiles` for each login.
2. In Vercel, set `PROJECT_URL` and `SUPABASE_KEY` (publishable key only), then redeploy. To let admins add employees inside the CRM (Users & Roles > + Add employee), also set `SUPABASE_SERVICE_ROLE_KEY` to the secret key. Only the server function `api/add-user.js` reads it.

With them, the login page also offers the demo roles, which use sample data in the browser and never touch Supabase.

Without those two values the app runs as the browser-only demo described below.

## Deploy on Vercel
1. Put these files at the top level of a GitHub repository.
2. In Vercel: Add New > Project > import the repository.
3. Framework Preset: **Other**. Leave the build command empty. Deploy.

## Run on your computer
    node serve.js
Then open http://localhost:5178

## Before using real data
- Data is saved in each visitor's own browser. Nothing is shared between people or devices.
- The login is a demo only. It is checked in the browser, and the login page offers one-click access to every role, including Super Admin.
- The shared demo password is `DEMO_PASSWORD` in `data.js`. Do not reuse a real password there.
- All customers, leads and documents included are made-up demo data.

