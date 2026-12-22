# LearnAI Hub

**Expert-led courses with an AI tutor that knows which lesson you're on.**

LearnAI Hub is a full-stack e-learning platform. Students take courses made of videos, PDFs and images, ask a context-aware AI tutor when they get stuck, pass a final quiz and earn a certificate. Instructors build and submit courses; admins review them before they go live.

![LearnAI Hub landing page](./screenshots/landing.png)

## Features

**AI tutor that knows the context**
The tutor (Gemini) is one click away throughout the app. On a course page it already knows the course outline and the lesson you have open, so you can just ask "explain this" without setting the scene. Conversations are saved per user so you can pick them up later.

**Learning flow**
Enrol in one click, work through each lesson (YouTube videos, PDFs and images), mark lessons done and watch your progress. Courses with a quiz unlock it when every lesson is finished. Quizzes are graded on the server, and passing one issues a certificate of completion you can download as a PDF.

**Three role-based workspaces**
- **Students:** progress overview, "continue learning", recent activity, and a library of enrolled and completed courses
- **Instructors:** a studio to create courses, upload thumbnails and materials, build quizzes and submit courses for review
- **Admins:** platform stats, a moderation queue to approve, reject or unpublish courses, and user and role management

**Secure by default**
Every private API verifies a signed JWT and the caller's role on the server. Quiz answers stay on the server until you submit, and uploads are type- and size-checked.

## Screenshots

### Browse and learn

| Course catalogue | Course page |
|:---:|:---:|
| ![Course catalogue with category tabs, search and sort](./screenshots/catalogue.png) | ![Course page with syllabus and enrol card](./screenshots/course-page.png) |
| **Lesson player** | **AI tutor, aware of the open lesson** |
| ![Lesson player with syllabus rail and video](./screenshots/course-player.png) | ![AI tutor panel open on a course](./screenshots/ai-tutor.png) |

![Completed course with certificate](./screenshots/course-complete.png)

### Student workspace

| Overview | My courses |
|:---:|:---:|
| ![Student overview dashboard](./screenshots/student-dashboard.png) | ![Student course library](./screenshots/student-my-courses.png) |

### Instructor studio

| Studio overview | Course manager |
|:---:|:---:|
| ![Instructor overview](./screenshots/instructor-dashboard.png) | ![Instructor course manager](./screenshots/instructor-courses.png) |

![Course editor with basics, cover image, materials and quiz builder](./screenshots/instructor-course-editor.png)

### Admin console

| Overview | Course moderation |
|:---:|:---:|
| ![Admin overview with stats and activity](./screenshots/admin-dashboard.png) | ![Course moderation list](./screenshots/admin-moderation.png) |

![Admin course review](./screenshots/admin-course-review.png)

### Mobile and sign-in

![Landing, catalogue and course page on mobile](./screenshots/mobile.png)

![Sign-in page](./screenshots/sign-in.png)

<details>
<summary>Full landing page</summary>

![Full landing page](./screenshots/landing-full.png)

</details>

## Design

The UI uses a custom design system called **Schoolhouse**, inspired by education brands such as Codecademy, Memrise and Khan Academy:

- **Colours:** deep navy `#142A4F` for hero, footer and sidebars; school-bus yellow `#FFC629` for primary actions; cool white `#F5F7FB` reading surfaces. All text and background pairs meet WCAG AA contrast.
- **Type:** Instrument Serif for headings, Geist for the interface, Geist Mono for small labels.
- **Detail:** hairline borders instead of heavy shadows, spring animations (Motion) that respect reduced-motion settings, and layouts that work down to 390px wide.

All colours are theme tokens in [`src/app/globals.css`](src/app/globals.css), so the palette can be changed in one place.

## Tech stack

- **Framework:** Next.js 16 (App Router) and React 19, TypeScript
- **Styling:** Tailwind CSS v4 and Motion
- **Data:** MongoDB with Mongoose
- **Auth:** JWT and Google OAuth
- **AI:** Gemini API for the tutor
- **Uploads:** Vercel Blob in production
- **Hosting:** Vercel

## Getting started

### Requirements

- Node.js 24 (Node 22 also works)
- A MongoDB database (MongoDB Atlas works well)
- A Gemini API key

### Installation

```bash
git clone https://github.com/Dhiachairet/ai-learning-platform.git
cd ai-learning-platform
npm install
```

### Environment variables

Create `.env.local` in the project root:

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Secret used to sign login tokens. Use a long random value, e.g. `openssl rand -base64 48` |
| `GEMINI_API_KEY` | yes | Gemini API key for the AI tutor |
| `GEMINI_MODEL` | no | Override the Gemini model the tutor uses |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | for Google sign-in | OAuth client credentials |
| `BLOB_READ_WRITE_TOKEN` | in production | Added automatically when a Vercel Blob store is connected |

### Run

```bash
npm run dev     # development server on http://localhost:3000
npm run build   # production build
npm start       # serve the production build
```

### Creating an admin

Admins are created with a local script; there is no public endpoint for it:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long passphrase' \
  node --env-file=.env.local scripts/create-admin.mjs
```

It creates the admin, or promotes an existing user with that email and sets their password.

> **Older deployments:** earlier versions exposed a public `/createadmin` URL that created `admin@learnaihub.com` with the password `admin`. If that account exists in your database, run the script above with that email and a strong password, or create your own admin and delete `admin@learnaihub.com` from **Admin → Users**.

## Deploying to Vercel

1. Import the repository in Vercel. It detects Next.js automatically.
2. Under **Settings → Environment Variables**, add the variables above for Production (and Preview if you use it) **before** the first build. `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is built into the client bundle, so changing it later needs a redeploy.
3. Under **Storage**, create a **public** Blob store and connect it to the project, so instructors can upload thumbnails and PDFs. Vercel's filesystem is read-only, so local uploads only work in development.
4. In MongoDB Atlas → **Network Access**, allow connections from Vercel (`0.0.0.0/0`, or Vercel's Atlas integration).
5. For Google sign-in, add `https://<your-domain>/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for local development) under **Authorized redirect URIs** in the Google Cloud console.

The home page is regenerated every 60 seconds (ISR), and course changes made by instructors or admins refresh it right away.

## Project structure

```
src/app/
  page.tsx               landing page (sections in components/landing)
  courses/               catalogue and course page / lesson player
  dashboard/             student, instructor and admin workspaces (+ their API routes)
  auth/                  sign-in, sign-up, role selection and auth API routes
  api/auth/google/       Google OAuth callback
  components/ui/         design-system components (Button, Panel, Modal, ...)
  lib/                   database, auth, session and upload helpers
  model/                 Mongoose models
scripts/create-admin.mjs create or promote an admin account
```
