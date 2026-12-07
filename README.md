# Meridian Ledger

A responsive finance tracking application built with plain HTML, CSS and JavaScript, Firebase
(Authentication and Firestore) for accounts and storage, and Chart.js for charts.

Individual accounts track income, expenditure, net savings and the savings rate.
Business accounts track revenue, expenditure, net profit and profit margin, and support team
members with the roles Owner, Manager, Staff and Viewer.

---

## 1. Folder structure

```
meridian-ledger/
├── index.html              Landing page
├── auth.html               Sign in, create account, password recovery
├── demo.html               Public demonstration dashboard (sample records)
├── dashboard.html          Summary cards, briefing, expenditure analysis, three charts
├── transactions.html       Create / edit / delete records, search, period and filters
├── goals.html              Savings goals with progress bars
├── reports.html            Twelve-month summary and CSV export
├── settings.html           Profile, currency, theme, security, team administration
│
├── css/
│   ├── base.css            Design tokens, reset, typography, layout primitives
│   ├── components.css      Navigation, buttons, forms, tables, modals, feedback
│   └── pages.css           Page compositions and responsive behaviour
│
├── js/
│   ├── firebase-config.js  Your Firebase project credentials (edit this file)
│   ├── theme.js            Light / dark / system theme controller (loads in <head>)
│   ├── utils.js            Formatting, validation, CSV export, toasts, constants
│   ├── ui.js               Icons, top navigation, dialogs, authentication guard
│   ├── store.js            Firebase init, session, Firestore data access
│   ├── charts.js           Chart.js wrapper, theme-aware colours
│   ├── app.js              Bootstrap for protected pages
│   ├── site.js             Landing page behaviour
│   ├── auth.js             Authentication page behaviour
│   ├── dashboard.js        Dashboard module
│   ├── demo.js             Demonstration dashboard (sample records, no Firebase)
│   ├── transactions.js     Transactions module
│   ├── goals.js            Savings goals module
│   ├── reports.js          Reports module
│   └── settings.js         Settings module
│
├── assets/svg/
│   └── favicon.svg         Application mark
│
├── firestore.rules         Security rules (private data, business roles)
├── firestore.indexes.json  Composite index definitions
├── firebase.json           Firebase Hosting configuration and security headers
├── .firebaserc             Firebase project alias
├── netlify.toml            Alternative Netlify configuration
├── vercel.json             Vercel configuration (headers, caching)
├── .gitignore              Git exclusions (dependencies, tool artefacts)
└── README.md               This document
```

All illustrations are inline SVG inside the HTML, so they inherit the active theme colours and
switch automatically between light and dark mode.

---

## 2. Plan

1. **Design system** — `css/base.css` defines plain tokens only: white, light grey, dark navy
   text, one muted blue accent, and muted green/red reserved for positive and negative amounts.
   Inter is loaded from Google Fonts.
2. **Shared layers** — `utils.js` (validation and formatting), `theme.js` (theme persistence),
   `ui.js` (navigation, dialogs, auth guard), `store.js` (Firebase and Firestore).
3. **Public pages** — landing and authentication.
4. **Application pages** — dashboard, transactions, savings goals, reports, settings.
5. **Security** — `firestore.rules` restricts every record to its owner, and business records to
   members of that business with an appropriate role.
6. **Delivery** — static site, deployable to Firebase Hosting or Netlify with no build step.
7. **Interaction and motion** — count-up summary figures, scroll reveals, staggered row and card
   entrances, skeleton loaders, and interactive toasts (deletions offer an **Undo** action with a
   countdown). Keyboard shortcuts: `/` focuses search, `n` opens a new record or goal. All motion
   is neutralised automatically under `prefers-reduced-motion`.
8. **Final polish** — the colour theme *recasts* (surfaces, text and illustrations glide to the
   new palette together), the landing hero artwork drifts subtly with a desktop pointer, reports
   print as clean paper documents with a branded header, browser autofill stays on the design
   palette, iOS focus zoom is suppressed on forms, and a `theme-color` meta keeps the mobile
   browser chrome in step with the active theme.
9. **Period filtering and briefing** — the Transactions page offers a period selector (this week,
   this month, this year, or a custom date range that takes over as soon as the dates are edited
   by hand), and the dashboard writes a formal **briefing** of the selected month: totals,
   month-on-month movement, the largest category of spending, the largest single payment, the
   running balance, and the outstanding payment position for business accounts. The briefing is
   generated locally by `js/briefing.js` from the account's own records — no external service,
   no key, and nothing leaves the browser.
10. **Expenditure analysis and demonstration** — the dashboard's expenditure card switches between
    four forms of the same data: **Share** (doughnut), **Ranked** (horizontal bars), **Daily**
    (day-by-day line) and **Composition** (six-month stacked bars), each with its own subtitle and
    accessible description. Every chart reports its figures through a fixed readout line beneath the
    card header: the line rests on the chart's headline figure and names the hovered slice, bar or
    point in place, rather than a box that follows the pointer. `demo.html` runs the genuine
    dashboard against a six-month sample dataset generated locally by `js/demo.js`, so visitors can
    explore the month selector, chart forms and briefing from the landing page before creating an
    account — no Firebase, no account, and nothing leaves the browser.

---

## 3. Setup

### 3.1 Create the Firebase project

1. Go to <https://console.firebase.google.com> and create a project.
2. **Authentication → Sign-in method → Email/Password** and enable it.
3. **Firestore Database → Create database** (production mode) and choose a region.
4. **Project settings → Your apps → Web app** and register a web application.
5. Copy the configuration object into `js/firebase-config.js`, replacing the placeholders.

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
};
```

Until these values are replaced, the site runs in an unconfigured state and the sign-in page
displays a configuration notice.

### 3.2 Apply the security rules

```bash
npm install -g firebase-tools
firebase login
firebase use --add          # select your project, alias: default
firebase deploy --only firestore:rules
```

Or paste the contents of `firestore.rules` into **Firestore → Rules** in the console and press
*Publish*.

### 3.3 Run locally

Any static file server works. For example:

```bash
npx serve .
# or
python -m http.server 8080
```

Open the printed address in a browser. Firebase Authentication requires the current origin to be
allowed; `localhost` is permitted by default.

---

## 4. Deployment

### Vercel (recommended)

The project is a static site with no build step, so Vercel deploys it directly from the
repository root. `vercel.json` supplies the security and caching headers.

**From the GitHub repository:**

1. Push the repository to GitHub (see section 5).
2. Open <https://vercel.com/new>, import the repository.
3. Leave the framework preset as **Other** and the build command empty; the output directory is
   the repository root (`.`).
4. Deploy.

**From the command line:**

```bash
npm install -g vercel
vercel            # preview deployment
vercel --prod     # production deployment
```

After the first deploy, add the domain (`your-site.vercel.app` and any custom domain) to
**Firebase Authentication → Settings → Authorised domains**, otherwise sign-in will be refused
on the deployed site.

### GitHub + Vercel (automatic)

Connect the GitHub repository to a Vercel project and enable **Git deployments**: every push to
the default branch produces a new production deployment, and every pull request produces a
preview deployment.

### Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase use --add                 # select the project created above
firebase deploy                    # hosting + firestore rules
firebase deploy --only hosting     # hosting only
```

`firebase.json` publishes the project root and adds security headers.

### Netlify

**Drag and drop:** open <https://app.netlify.com/drop> and drop this folder.

**CLI:**

```bash
npm install -g netlify-cli
netlify deploy --prod --dir .
```

**Git:** connect the repository, set the publish directory to the repository root and leave the
build command empty.

After deploying, add the deployed URL to **Authentication → Settings → Authorised domains** in
the Firebase console.

---

## 5. Publishing to GitHub

The folder is a Git repository with an initial commit already made (`.gitignore` excludes
dependencies, Vercel and Firebase artefacts).

**With the GitHub CLI (`gh`):**

```bash
gh auth login                                   # once per machine
gh repo create meridian-ledger --public --source=. --remote=origin --push
```

**Without the GitHub CLI:**

1. Create an empty repository at <https://github.com/new> — do not add a README, `.gitignore`
   or licence.
2. Connect and push:

```bash
git remote add origin https://github.com/<your-user>/meridian-ledger.git
git branch -M main
git push -u origin main
```

Subsequent changes:

```bash
git add -A
git commit -m "Describe the change"
git push
```

Then import the repository into Vercel (section 4) to deploy every push automatically.

---

## 6. Account types and roles

| Account type | Figures tracked                                   |
| ------------ | ------------------------------------------------- |
| Individual   | Income, expenditure, net savings, savings rate     |
| Business     | Revenue, expenditure, net profit, profit margin    |

| Role   | Access                                                             |
| ------ | ------------------------------------------------------------------ |
| Owner  | Full control, may delete the business and change member roles      |
| Manager| Records, reports and team administration                           |
| Staff  | Records and reports                                                |
| Viewer | Read-only access                                                   |

Invitations are issued from **Settings → Team Members** by email address. The invitation is
accepted automatically when the invited person signs in with that address.

---

## 7. Data model

```
users/{uid}                          profile: name, email, accountType, currency, theme,
                                     businessId, businessName, role
users/{uid}/transactions/{id}        type, amount, category, date, note,
                                     partyName, paymentStatus (business)
users/{uid}/goals/{id}               name, target, saved, deadline
businesses/{businessId}              name, ownerId
businesses/{id}/members/{uid}        role, name, email
businesses/{id}/invites/{email}      email, role, invitedBy
businesses/{id}/transactions/{id}    as above, shared with the team
businesses/{id}/goals/{id}           as above, shared with the team
```

---

## 8. Validation

- Email addresses are checked against a regular expression.
- Passwords require a minimum of six characters and must match on confirmation.
- Amounts must be positive numbers with no more than two decimal places.
- Dates, categories, notes and (for businesses) counterparty names are required.
- Every field reports its error inline and the first invalid field receives focus.

---

## 9. Browser support

Current versions of Chrome, Edge, Firefox and Safari. The application uses native `<dialog>`
elements, `Intl.NumberFormat` and CSS custom properties.
