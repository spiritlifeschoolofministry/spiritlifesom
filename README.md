# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Node.js 22 (required: Vite 8 and Vitest 5 do not run on Node 20; see `.nvmrc`)
- Vite 8 (Rolldown bundler) and Vitest 5
- TypeScript
- React 19 with React Router 7
- Zod 4 for form validation
- shadcn-ui
- Tailwind CSS
- three.js with React Three Fiber (3D graphics), plus the animation, chart and 2D libraries listed below

## 3D graphics (three.js)

three.js is installed and ready to use, along with React Three Fiber and drei:

| Package | Version | Purpose |
| --- | --- | --- |
| `three` | ^0.187 | The 3D engine |
| `@types/three` | ^0.187 | TypeScript types (dev) |
| `@react-three/fiber` | ^9.8 | Write three.js scenes as React components |
| `@react-three/drei` | ^10.7 | Helpers: camera controls, loaders, text, environments |

Fiber 9 and drei 10 require React 19. Don't downgrade React without moving them back to fiber 8 / drei 9.

Minimal example:

```tsx
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

export default function Scene() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 4] }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2, 2, 2]} />
      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="hotpink" />
      </mesh>
      <OrbitControls />
    </Canvas>
  );
}
```

Guidelines:

- Load 3D pages with `React.lazy` so three.js (~150 KB gzipped) stays out of the main bundle.
- Use small, compressed glTF models (Draco). Put them in `public/`, or in R2 if they are large.
- Cap the pixel ratio (`dpr={[1, 2]}`) so the Android app runs well on low-end phones.

`src/components/three/SceneCanvas.tsx` wraps all of this: `<SceneCanvas><mesh>…</mesh></SceneCanvas>` gives you a canvas with lighting, capped pixel ratio and orbit controls. Put model files in `public/models/` and load them with drei's `useGLTF("/models/name.glb")`.

### 3D certificate card

`src/components/three/Certificate3D.tsx` shows a certificate card that turns over from its gold seal to its face, then sways and tilts toward the pointer. It appears on the student Certificate page once the certificate is issued, and on the public Verify page for a genuine (not revoked) certificate. The details come from the page: name, session, graduation date and serial.

- **Plain three.js, not React Three Fiber.** It uses named imports, so the bundle keeps only what the scene uses: about 132 KB gzipped against 243 KB with Fiber. It lives in its own chunk.
- **Lazy and safe.** `LazyCertificate3D.tsx` loads it with `React.lazy` only when WebGL is available (`hasWebGL()` in `src/lib/certificate-card.ts`). An error boundary hides it if WebGL fails mid-way.
- **Cheap to run.** It renders only while on screen (IntersectionObserver), holds a still angle under reduced motion, and caps the pixel ratio at 2.
- **Accessible.** The canvas is `aria-hidden`; the same details are on the page as text. The card text layout is tested in `src/test/certificate-card.test.ts`.

### Certificate layout editor

Superadmins can move the elements of a cohort's certificate: **Admin › Settings › Certificates › Edit** (a cohort) **› Edit layout**. Drag the logo/school name, title, "certify" line, recipient name, student code, rule, main text, sub text, date, serial/verify line and each signatory block; they snap to the sheet's centre lines. For keyboard use, pick an element from the list and move it with the arrow keys (Shift = 10px), or type its position, size and (for text blocks) width. **Reset to default** puts everything back; **Save layout** stores it for that cohort.

- **Where it is stored.** `cohort_certificate_settings.layout` (jsonb, nullable), added by `supabase/migrations/20261114090000_certificate_layout.sql`. The existing policies apply unchanged: staff and the cohort's own students read it, only superadmins (the `admin` role) write it.
- **Shape.** An object keyed by element (`header`, `title`, `certify`, `recipientName`, `studentCode`, `rule`, `mainText`, `subText`, `date`, `serial`, `signatory1`, `signatory2`), each `{ x, y, fontScale?, width? }`. `x`/`y` are the element's anchor point as fractions 0–1 of the A4-landscape sheet (top centre for most, top-left for the header, bottom-left/bottom-right for the signatories). `fontScale` multiplies the type size; `width` is a wrapping block's width as a fraction of the sheet. Missing elements keep their default place; the student code and sub text follow the name and main text until they are moved. Only changed elements are saved, and a layout with no changes saves as `null`.
- **Where it is used.** `CertificateArtwork` takes a `layout` prop. With `null` it draws the original fixed certificate, unchanged; with a layout it places each element by it. The student Certificate page (screen, Print, PDF/PNG export) and the admin preview both load and pass it.
- **Code.** `src/lib/certificate-layout.ts` (type, defaults, `parseCertificateLayout`, `serialiseCertificateLayout`, geometry helpers; tested in `src/test/certificate-layout.test.ts`), `src/components/admin/CertificateLayoutEditor.tsx` (react-konva, loaded with `React.lazy` so konva stays out of every other chunk). `src/test/certificate-artwork.test.tsx` checks that a certificate with no layout renders exactly as before.

## Graphics, charts and animation libraries

Import the heavy ones only from pages loaded with `React.lazy`, or with a dynamic `import()`, so they stay out of the main bundle.

| Area | Package | Version | Where it is used |
| --- | --- | --- | --- |
| Animation | `framer-motion` | ^14.13 | Page transitions in the portals (see "Portal navigation"); list changes planned |
| Animation | `gsap` + `@gsap/react` | ^3.15 / ^2.1 | Installed and kept for future animations; nothing uses it yet (the home page uses CSS and `Reveal`). |
| Charts | `recharts` | ^3.10 | Dashboard charts (admin Analytics) |
| Charts | `d3` (+ `@types/d3`, dev) | ^7.9 | Cohort funnel scale (admin Analytics) |
| 2D | `konva` + `react-konva` | ^10.9 / ^19.3 | Certificate layout editor (see "Certificate layout editor"), in its own lazy chunk |
| 3D | `three` (+ `@react-three/fiber`, `@react-three/drei` for `SceneCanvas`) | see "3D graphics" | 3D certificate card (see "3D graphics") |

Removed in November 2026 because nothing used them and other packages already cover them: Babylon.js (`@babylonjs/core`, `@babylonjs/loaders`, `babylonjs-gltf2interface`), PixiJS (`pixi.js`, `@pixi/react`), `animejs`, and Chart.js (`chart.js`, `react-chartjs-2`).

Version constraints (the app is on React 19):

- **react-konva 19, fiber 9 and drei 10 all require React 19.**
- **React 19 brought these upgrades:** `next-themes` 0.4, `vaul` 1.1 and `react-day-picker` 9. `src/components/ui/calendar.tsx` uses day-picker 9's class names and `Chevron` component; pass `autoFocus`, not the removed `initialFocus`.
- **Recharts 3** no longer puts `payload` and `label` on `Tooltip`'s props, and pie `label` callbacks get the data row under `payload`. `src/components/ui/chart.tsx` is already adapted.

## Visual design

The portal follows the redesign canvas ("SLSOM Redesign" artifact). Colours are CSS variables in `src/index.css` (`:root` and `.dark`):

- **Base colours:** ink `#17112B` for text, ground `#F9F8FC`, primary purple `#5B21B6` (dark mode: a lighter purple with white text).
- **Softer tones:** soft lavender for secondary surfaces and hovers, a muted grey for secondary text, and a 0.875rem radius.
- **Sidebars:** both portal sidebars use `.gradient-purple`, now a deep plum.
- **Standout colour:** `.gradient-flame` is now the primary purple with white text, the same as "Apply now" (it was gold until November 2026, and the class name is kept). It's used for the active nav item and the main call to action. Every other gold on the site (buttons, badges, the staff-preview banner, count badges, the "gold" tone in `redesign/student-pages/ui.tsx` and `TodayTimetable`) is now that purple too; gold text on dark panels became a light tint of it (`#C4B5FD`). Two things keep gold on purpose: the printed certificate artwork (its seal and ribbon, in `src/components/certificate/` and the 3D card) and amber status colours (warnings, "Pending", "Late", "Missed"), which carry meaning.

## Redesigned screens

Built to the boards on the "SLSOM Redesign" canvas; the home page follows Option A of the "SLSOM Homepage Options" canvas (see "Home page"). Shared pieces live under `src/components/redesign/`:

- **Public** (`public/`): every public page except `/` uses the white header (Home, About, Courses, Faculty, Contact, Verify, Log in, Apply now) and footer from `PublicLayout`; `/` draws its own (see "Home page"). The page list, social links and WhatsApp number are shared from `public-links.ts`. Login, Forgot and Reset password share the card style in `auth.tsx`.
- **Apply** (`apply/`): Register and Complete profile use one frame (back button, thin progress bar, "Step n of m", pinned Back/Continue footer). It also has the admissions-closed screen.
- **Student**:
  - `student/`: the More sheet, the application tracker for pending students, and Today's timetable (`useTodayPlan`).
  - `student-pages/`: shared cards and status pills, and the exam Start/Resume/Enter rules (`exam-paper.ts`, tested).
- **Admin** (`admin/`): layout primitives, and the receipt queue used by Fees and Payments. The Admissions page is a review queue with bulk approve and J/K/A/M/R shortcuts. Rejecting a receipt keeps the student's own note and adds "Rejected: reason" after it (`src/lib/rejection-note.ts`).

## Fee adjustments, waivers and other recent additions

- **Adjust or waive a student's fee** (Admin › Money › Fees and payments › Student fee records): **Adjust** sets the amount due, and **Waive** / **Undo waiver** takes a reason. Both go through admin-only database functions `admin_set_fee_due` and `admin_set_fee_waived`, added in migration `20261114100000_admin_fee_adjust_waive.sql`. They recompute Paid, Partial or Unpaid, refuse an amount due below what has been paid, and are recorded by the existing audit trigger on `fees`. Teachers can't change money.
- **Today on admin Home** (`src/components/admin/AdminToday.tsx`): today's classes, exam windows and school events, each linking to Attendance, the exam monitor or the Calendar. Hidden on an empty day.
- **Session progress on My Courses**: courses still running show "held / planned sessions" from the schedule.
- **Courses shared between cohorts** (`supabase/migrations/20261122090000_course_offerings.sql`): a course lives in its home cohort (`courses.cohort_id`) and can be shared into others via `course_cohorts` (Admin › Teaching › Courses › Share). Each share can be **tailored** per cohort — its own lecturer, semester, start date and completed flag; a blank field inherits from the course. The view `course_offerings` is the one answer to "which courses does this cohort see" (home + shared, overrides applied, `is_shared` flag), and every student page (My Courses, dashboard counts, transcript, discussions, course feedback) reads it, so shared courses actually appear to students. Unsharing is guarded: a delete on `course_cohorts` is refused while the cohort still has materials, exams, scheduled classes or assignments for that course, and a course's home-cohort row can't be removed at all (change the course's cohort instead). A trigger keeps the home row present, and `course_cohorts` is readable by signed-in users only (the anonymous role's read was revoked).
- **Contact subject**: the Contact form has an optional Subject field. `send-contact-email` accepts it (one line, at most 120 characters), puts it in the email subject, and now HTML-escapes every visitor field.
- **Email sender**: every email the app sends through Resend (contact form, student emails, resends, WhatsApp health alerts, mailbox credentials) comes from `Spirit Life SOM <noreply@spiritlifesom.org>`. The domain is verified in Resend for sending; its "partially verified" label refers only to the optional tracking records. Never go back to `onboarding@resend.dev` — Resend only delivers that test sender to the account owner, so students would silently receive nothing.
- **Staff on the Students page**: `/admin/students` has a Students / Staff switch beside the search. Staff have no student record, so the Staff view is a separate read-only list (`src/components/admin/StaffList.tsx`) of every profile whose role is not `student`, the same definition the Mailboxes page uses. Search applies to it; status, cohort, language and mode filters and bulk actions apply to students only. A staff member who is also enrolled shows "Also a student" and opens their student record.
- **Send WhatsApp from the Students page**: each student row (desktop and mobile menus), the bulk bar for selected students, and each row of the Staff view can open a WhatsApp dialog (`src/components/admin/WhatsAppSendDialog.tsx`). It calls the `whatsapp-direct-send` edge function, which: requires an admin session (role read from `profiles`); takes portal profile ids only, never a typed number, and resolves each through `whatsapp_target_for_profile()` so opt-outs and missing numbers are skipped; allows at most 10 people per message and 1000 characters; enforces a rolling 24-hour cap across all admins (default 30, `WHATSAPP_DIRECT_DAILY_CAP` secret) counted from `whatsapp_outbound_log` rows with source `admin_direct`; sends one at a time 2.5s apart; and writes `whatsapp.direct_sent` to `audit_logs`. Unlike `whatsapp-reply` it may start a new chat, which is what gets a linked number banned when overused, hence the caps. Bulk messages belong in announcements.
- **Phone fixes**: the WhatsApp button sits above the pinned step footer on `/register` and `/complete-profile`. Switches have an invisible 48 × 44 px tap area.

## Portal navigation

- **Student portal** (`src/components/StudentLayout.tsx`): sections are Dashboard, Learn (courses, materials, tasks, study, project, discussions, course feedback), Exams, Live, My Record (attendance, assessments, transcript, certificate, service log, fees), Community and Account. On phones the bottom bar has one tab per section (Dashboard, Learn, Exams, Live, Record, More), and the pages of the current section sit in a tab strip above the content. URLs are unchanged. The sidebar (and the phone menu drawer) runs the full height of the screen with one button pinned at the bottom: "Switch to admin" for staff, "Sign out" for students.
- **Make-up window for one student** (`src/pages/admin/exams/ExamMonitor.tsx`, "Did not sit this paper"): click a name to set that student's own opening and closing time for the paper (stored in `exam_window_overrides`). Nobody else's window changes. Both times are saved because exam-start counts the late-entry cutoff from the student's opening time; an override with only a closing time would still refuse them with "Entry closed" on a paper that has a cutoff. The student Exams page and the dashboard's Up next read the student's own windows too (`applyWindowOverrides` in `src/lib/exam-windows.ts`), so a make-up paper shows as open with a Start button rather than as a past paper.
- **Student exams** (`src/pages/student/exams/ExamsList.tsx`): papers that share a window (same start and end) are grouped under one heading with "x of n done", live windows first. While a window is open the heading compares the time left with the time the unsubmitted papers need. Grouping logic: `src/lib/exam-windows.ts` (tested in `src/test/exam-windows.test.ts`).
- **Admin portal** (`src/components/AdminLayout.tsx`): sections are People (students, admissions, alumni), Teaching (courses, attendance, tasks, practice questions, materials, calendar, projects, discussions, course feedback, service log), Exams, Money, Reach (announcements, email history), Insights and System.
- **Admin dashboard, "Needs your attention"**: besides admissions, receipts and requests it now counts unverified check-ins, exam attempts submitted but not yet graded, and WhatsApp chats handed to a person and still open.
- **Student dashboard layout**: on a computer, "what to do" (Up next, today's timetable, tasks due) sits beside a narrow record column. When there is nothing to do, that first column hides and the record (tiles four across, Barnabas' summary, Ask Barnabas) takes the full width instead of leaving the narrow column blank.
- **Up next on the dashboard** (`src/components/student/UpNext.tsx`): the first card on the student dashboard. An open exam window wins (papers done, time left versus time needed), then the soonest window in the next 14 days, then the next class that counts for attendance (with a Check in link on the day). It renders nothing when none of those exist.
- **Page transitions** (`src/components/motion/PageTransition.tsx`): pages inside the student and admin shells fade and lift in on navigation (Framer Motion, `LazyMotion` + `domAnimation`, only in the portal chunks). No exit animation, because lazy pages behind Suspense would flash blank. Off when the device asks for reduced motion.
- **Attendance heatmap** (admin Attendance, `src/components/charts/AttendanceHeatmap.tsx`): students × the last 20 classes that count, lowest attendance first, following the statistics' cohort filter. Cells: present (blue), late (amber), checked in but not verified (hatched), absent (dark orange), excused (lilac); colours differ in lightness, not hue alone. Data shaping in `src/lib/attendance-heatmap.ts` (tested). The verification queue's rows slide out when verified or declined.
- **Cohort funnel** (admin Analytics, Records tab, `src/components/charts/CohortFunnel.tsx`): Applied → Admitted (admitted + graduates) → Graduated, with conversion, using a d3 scale for bar widths. Counting in `src/lib/cohort-funnel.ts` (tested).
- **Barnabas' page map** (`src/lib/portal-map.ts`) uses the same section names, so "where is…" answers match the sidebar.

## Home page

`src/pages/Home.tsx`, laid out phone first and adapting at the `md` (tablet) and `lg` (desktop) breakpoints. It links to the other public pages but never repeats their content.

- **Top bar** (sticky, dark ink): logo, Log in and a Menu button that opens a bottom sheet with About, Courses, Faculty, Contact, Verify a certificate, and Log in / Register side by side. Log in is an outlined button so it stands apart from the page links. On desktop the links and a purple Register button sit in the bar instead.
- **Hero** (`src/components/home/HeroCarousel.tsx`): full-screen photos (the screen height under the top bar) that cross-fade every 4 seconds, with the school's purple wash, a dark fade from the bottom and a slow zoom on the current photo. On top, bottom left: "Welcome to Spirit Life School of Ministry", the headline (any "saints" in it is picked out in light purple italic), the scripture reference, and the buttons: "Ask about the next intake" (WhatsApp) while admissions are closed, "Apply now" while they are open (`system_settings.accepting_applications`), and "See the courses". Dots sit bottom right on phones and bottom centre from tablet up (clear of the WhatsApp button). Swipe sideways on a phone to change photo. The slideshow waits for the first photo, pauses while something in it has keyboard focus or the tab is hidden, and doesn't advance for people who ask for reduced motion. Only the first photo is in the page at first (it is the largest paint); the next one joins once it has loaded (tested in `src/test/home-hero.test.tsx`).
- **All wording is editable** in Admin › Settings › Site content › `home`, and every row there is used by the page (nothing else is left in that tab): `hero_welcome`, `hero_headline`, `hero_reference`, `intake_button` and `intake_message` (the WhatsApp button while admissions are closed), `study_title`, `physical_points` and `online_points` (one item per line; the editor shows any row with line breaks as a multi-line box), `journey_title`, `step1_title` … `step3_desc`, `footer_text`, and `fees_note`. Migrations `20261115090000_home_hero_headline.sql` and `20261116090000_home_site_content_cleanup.sql` (which also deleted the ten old home rows the redesigned page no longer showed) set this up. `src/test/home-content.test.tsx` checks that each of these keys really drives the page. Navigation labels (About, Courses, Register, Student portal, See the courses) are fixed, like the rest of the site's menus.
- **Four big actions**: Ask about the next intake, See the courses, Register, Student portal.
- **How you can study**: a Physical / Online switch with the price and what is included (see "Fees on the home page"), next to the three joining steps (Site content `journey_title`, `step1_title` … `step3_desc`). Sections fade up as they scroll in (`Reveal`).
- **Footer**: copyright and social links only.
- **Phones only**: a purple "Ask about the next intake" (or "Apply now") button pinned to the bottom, which slides in once the hero has scrolled away. The floating WhatsApp button is hidden there on phones, and the back-to-top button sits above the bar.
- **Colour**: buttons use the same purple as "Apply now" on the other public pages (`bg-primary`); purple text on the dark bar and photos uses a light tint of it (`#C4B5FD`), since the button purple is too dark to read there. No gold on the home page (or anywhere else now; see "Visual design").
- **Font**: headings use Fraunces from `@fontsource/fraunces` (^5.3, self-hosted, only the Latin 500, 700 and 500-italic files, imported by `Home.tsx`), available as Tailwind's `font-display`.

## Fees on the home page

The "How you can study" card on `/` shows what the programme costs. Physical is always "Free". The Online price comes from one of two sources:

1. **An admin's note.** Admin › Settings › Site content › `home` › "Fees line on the home page". Whatever is written there is shown as is under Online (for example "₦50,000, payable in two instalments").
2. **Live fees**, when that note is empty. The `public_fee_summary()` database function returns the fee structures of the active cohort (the one Register uses): fee name, amount and learning modes, and nothing about any student. The page totals the Online fees (counting `All`) and shows that total with the cohort, for example "₦30,000 school fees, 2026/2027". Studying in person is free, and Physical-only rows are course handouts, not school fees. `summarisePublicFees` also returns a one-line text ("₦30,000 online · free for physical students", or "Free for physical students" with no Online fees) and `onlineTotal`. Hybrid is assigned by admins, so it isn't quoted.

`fee_structures` itself stays closed to visitors. The function is the only public way in. It ships in `supabase/migrations/20261113100000_public_fee_summary.sql`, which also adds the empty site-content row. If neither source has anything, Online shows "school fees" without a price. The logic is in `src/lib/public-fees.ts` (tested in `src/test/public-fees.test.ts`) and `src/hooks/use-public-fees.ts`.

## Messages (sermons from Seraphmedia)

Students listen to sermons by Prophet Cherub Obadare and Pastor Folakemi Obadare at **Community › Messages** (`/student/messages`), with search and a preacher filter. They are extras for personal growth and edification, not class recordings, and the page says so. Applicants awaiting admission can open it too.

- **Source.** The free [Seraphmedia API](https://www.seraphmedia.com.ng/developers), v1, called from the browser. No key, dependency, database table or environment variable.
- **Loading.** The API has no artist filter, so `src/lib/seraphmedia.ts` loads every message matching "obadare" (about nine requests) and filters by preacher. React Query keeps the list for an hour. Uncached requests are limited to about 60 a minute per visitor.
- **Playing.** Audio plays in Seraphmedia's embedded player, one at a time. Keep the Seraphmedia credit links; the API asks for them.
- **Adding a preacher.** Add them to `PREACHERS`. If their name doesn't contain "Obadare", the `q` search in `fetchPage` must change too.
- **If Seraphmedia is down**, the page shows a "Try again" card and the rest of the portal is unaffected.
- **Code.** `src/pages/student/Messages.tsx`; tested in `src/test/seraphmedia.test.tsx`.

## Live (the school's Seraphmedia channel)

**Live** (`/student/live`, its own sidebar section and phone tab) shows the school's [Seraphmedia channel](https://www.seraphmedia.com.ng/u/spiritlifesom/live): Seraphmedia's embedded live player (an iframe, `liveEmbedUrl` in `src/lib/seraphmedia.ts`; it updates its own on-air badge), the chat and replays. The player's button and badge are Seraphmedia's code, so fixes to them are made there.

- **Channel.** `LIVE_CHANNEL` in `src/lib/seraphmedia.ts` holds the slug, `p-30c873a5e5`. No key, dependency, database table or environment variable.
- **Alerts.** Going on air rings the bell (and push) of every admitted student in an active cohort and posts to the WhatsApp group (switch: Admin › WhatsApp settings › We're live). A ready replay rings the bell only. The WhatsApp post has both links, portal and Seraphmedia; a bell or push alert opens the portal's Live page and gives the Seraphmedia address in its text (`20261225200000_live_alert_both_links.sql`). A broadcast that starts within 5 minutes of another ending is treated as a reconnection and not announced (`20261225160000_live_alert_cooldown.sql`).
- **Going live.** Admin › Reach › Go Live (`/admin/live`, admins only, not teachers). Name the broadcast, open the studio (Seraphmedia's, in an iframe that uses this device's microphone), then Start, Mute and Stop there. The name goes in the alerts and on the replay. Keep the page open while on air: the microphone is in it, and leaving cuts the broadcast off after 5 minutes. "Stop the broadcast" on the page also ends one started elsewhere. It needs https, and each studio link works once, for 15 minutes, and counts towards the channel's daily limit.
- **Going live, setup.** In Seraphmedia, Live studio › Your website, create a control key and tick starting, ending and deleting replays. Save it as the edge function secret `SERAPHMEDIA_CONTROL_KEY` and deploy `live-control`. It is not the chat key. Each use is in the audit log.
- **Test broadcasts.** A broadcast titled "Test", "Testing" or "Test 2" is never announced, copied or listed. The title it **starts** with decides, so renaming halfway does not count: to go from a test to a real service, stop, change the title and go live again.
- **Chat.** One conversation shared with Seraphmedia. It is open only while on air (status checked every 20 seconds) and shows only the current broadcast's messages. The page reads it from Seraphmedia's public API every 6 seconds; admitted students, graduates and staff send through the `live-chat-send` edge function. The chat is public, so people appear as first name and last initial ("Ada L."). Limits: 500 characters, one message every 3 seconds, ten a minute. The host moderates on Seraphmedia. `live_chat_sends` (`20261225170000_live_chat_sends.sql`) records who sent which message id for 90 days, never the text.
- **Chat setup.** Create the channel's chat key in Seraphmedia, Live studio › Your website, and save it as the edge function secret `SERAPHMEDIA_CHAT_KEY`. Until then sending answers "The chat is not set up yet."
- **Replays are kept.** Seraphmedia deletes this channel's replays after 3 days (14 for church channels), so each is copied to R2 at `live-replays/<broadcast id>.mp3` (about 29 MB an hour) and played from there. Copies are public files, like course materials, and nothing deletes them automatically.
- **Deleting a replay.** Admin › Reach › Live Replays (`/admin/replays`, admins only, not teachers). It disappears for students at once and the R2 file is removed straight after, or by the next 30-minute run if that fails. There is no undo. Someone with the file's direct link may still reach Cloudflare's cached copy for up to 4 hours. `live-control` then deletes it from Seraphmedia, with that broadcast's chat; if that fails the page says so, and the copy there goes by itself after 3 days. Tests and deleted replays are rows with `live_broadcasts.hidden_at` set (`20261225190000_live_replay_hide_rename.sql`), and each deletion is in the audit log.
- **Naming a replay.** A replay keeps the title the stream had on Seraphmedia, so set that before going live. A broadcast with no title shows as "Live broadcast", or under Seraphmedia's automatic title (channel and date). Admins can rename any replay on the same page (`live_broadcasts.custom_title`); this changes the portal only.
- **How it works.** `seraphmedia-webhook` checks Seraphmedia's signature, saves the broadcast in `live_broadcasts` and sends the alerts. `live-replays-sync` runs every 30 minutes (cron job of the same name) and after each replay: it finds replays whose webhook was missed, and copies in 10 MB parts, resuming where the last run stopped. After 20 failures it gives up; the reason is in `live_broadcasts.copy_error`.
- **Setup, in this order.** Apply migration `20261225090000_live_broadcasts.sql`. Deploy `seraphmedia-webhook`, `live-replays-sync`, `whatsapp-group-post` and `migrate-storage`. In Seraphmedia, Live studio › Your website › Webhooks, add `https://siirpzuflcimkhnzvass.supabase.co/functions/v1/seraphmedia-webhook`. Save the signing secret it gives as the edge function secret `SERAPHMEDIA_WEBHOOK_SECRET`, then press "Send test" there. It uses the existing `R2_*` secrets.
- **Changing channel** means changing the slug in both `src/lib/seraphmedia.ts` and `supabase/functions/_shared/seraphmedia.ts`.
- **Code.** `src/pages/student/Live.tsx`, `src/pages/admin/GoLive.tsx`, `src/pages/admin/Replays.tsx`, `src/lib/live-replays.ts`, `src/lib/live-control.ts`, `supabase/functions/_shared/seraphmedia.ts` and `replay-copy.ts`; tested in `src/test/seraphmedia.test.tsx`, `seraphmedia-webhook.test.ts`, `replay-copy.test.ts`, `admin-replays.test.tsx` and `live-control.test.tsx`.

## Push notifications, course feedback, discussions, service log, alumni and projects

Added November 2026. Migrations `supabase/migrations/20261117090000` to `20261117094000`, `20261118090000_projects.sql`, `20261119090000_project_groups_and_rubric.sql`, `20261120090000_project_staff_groups.sql`, `20261121090000_project_settings_scoring_delete_archive.sql` and `20261122100000_project_purge_files.sql`. No new npm packages; the `push-send` edge function imports `npm:web-push@3.6.7` in Deno.

### Push notifications

Everything that lands in the bell (`notifications` table) is also sent to the devices a person has switched on.

- **Switching it on.** "Notify me on this device" at the bottom of the bell (both portals) and on the student Profile page (`src/components/PushToggle.tsx`, `src/lib/push.ts`). It is per browser. Signing out switches it off for that browser.
- **Invitation.** Students who can turn push on but haven't see a "Turn on alerts" card on the Dashboard and Live pages (`src/components/student/PushPrompt.tsx`). Closing it hides it on that device for 30 days.
- **How it is sent.** The trigger `on_notification_push` on `notifications` posts the new row's id to the `push-send` edge function, which claims the row (`notifications.pushed_at`), reads the person's rows in `push_subscriptions` and sends a Web Push message. Subscriptions the browser has dropped (404/410) are deleted. Only notifications less than an hour old and not yet pushed are sent, so replaying a call does nothing.
- **Service worker.** `public/push-sw.js` shows the notification and opens its link on click. `vite.config.ts` adds it to the generated worker with `workbox.importScripts`.
- **Keys.** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` are Supabase function secrets. The public key is also the constant `VAPID_PUBLIC_KEY` in `src/lib/push.ts`; the two must match. Replacing the pair means everyone switches push on again.
- **Where it works.** Chrome, Edge and Firefox on Android and desktop, Safari on macOS, and iPhone/iPad only after the portal is added to the Home Screen (iOS 16.4+). It does **not** work inside the Capacitor Android app: a WebView has no Web Push, and that needs Firebase Cloud Messaging (`@capacitor/push-notifications`), which is not set up.

### Course feedback

- **Staff** (Admin › Teaching › Course Feedback, `src/pages/admin/CourseFeedback.tsx`): switch feedback open for a course, which notifies that cohort's students. See the response rate, average ratings and comments per course. Opening is manual (`courses.feedback_open`), not tied to "completed".
- **Students** (Learn › Course Feedback, `src/pages/student/Feedback.tsx`): four ratings from 1 to 5 and two optional comments, once per course, not editable afterwards.
- **Names.** `course_feedback` stores the student so each answers once, but staff screens read the view `course_feedback_responses`, which has no student and only the day of sending. Someone with direct database access can still see who answered.
- Summary logic: `src/lib/course-feedback.ts`.

### Course discussions

- Students ask a question under one of their cohort's courses and anyone on the course, or staff, answers (Learn › Discussions; Admin › Teaching › Discussions). Both pages use `src/components/discussions/DiscussionBoard.tsx`.
- The asker or staff can mark a question resolved or delete it; authors and staff can delete answers. Staff answers are labelled "Staff".
- Access is the database function `can_access_course_discussion(course_id)`: staff, or an admitted student whose cohort is the course's cohort (`courses.cohort_id`). Names come from the views `course_question_feed` and `course_answer_feed`, because students cannot read each other's profiles.
- Notifications: a new question goes to staff, a new answer goes to the asker. Each opens the question (`?q=<id>`).
- Status and filter logic: `src/lib/discussions.ts`.

### Ministry service log

- **Students** (My Record › Service Log, `src/pages/student/ServiceLog.tsx`): log a date, hours, kind of service, what they did and who can confirm it. An entry can be deleted until it is reviewed. The page shows approved hours against the cohort's requirement.
- **Staff** (Admin › Teaching › Service Log, `src/pages/admin/ServiceLogs.tsx`): approve or reject (a reason is required and the student sees it), totals by student, and the hours a cohort must serve (`cohorts.service_hours_required`; only the `admin` role can save it).
- Row policies stop a student writing anything but a pending entry or dating one in the future. The requirement is shown only: issuing a certificate does not check it.
- Totals and validation: `src/lib/service-log.ts`.

### Alumni

- The student **Graduates** page (`src/pages/student/Graduates.tsx`) now has a Testimonies tab, and directory cards show where a graduate serves. Graduates (admission status "Graduate") also get a panel to edit those details and send a testimony (`src/components/student/AlumniCorner.tsx`).
- **Staff** (Admin › People › Alumni, `src/pages/admin/Alumni.tsx`): approve a testimony, take it off the wall, or delete it. Nothing shows until approved.
- Tables `alumni_profiles` and `alumni_testimonies`; views `graduate_directory` (three new columns) and `alumni_testimony_wall`.

Tests for the logic of these five: `src/test/community-features.test.ts`.

### Academic project and defence

A project is individual or a group project. A student can be in one project only.

- **Topic.** Either the student proposes it (Learn › Project, `src/pages/student/Project.tsx`) and staff approve it, ask for changes or reject it with a note; or the supervisor gives it (**Give a topic** on Admin › Teaching › Projects, or "Give this topic instead" on a project), which is approved at once and shown to the student as "Given by your supervisor". Students write a topic only through the database function `submit_project_topic`; they have no direct access to `projects`.
- **Group projects.** A student proposing a topic chooses "Just me" or "A group" and ticks coursemates; staff giving a topic tick one student or several; staff can add or remove members on the project page. Members are rows in `project_members`; the student who proposed it (or was ticked first) is the lead and is the only one who can resend the topic. Every member can hand in work and all share the feedback, defence, score and result. Members must be admitted students on the lead's cohort, up to the cohort's largest group (see Settings below).
- **Groups formed by staff.** **Create a group** on the Projects page puts ticked students into a group with no topic yet (status `awaiting_topic`, shown as "No topic yet"). The first student ticked is the lead and sends the group's topic for approval from their Project page; staff can instead write one on the project and choose "Give this topic instead". A group staff formed has `projects.members_locked` set, so the students cannot change who is in it when they send the topic; staff still can. Giving a topic to several students at once locks the group the same way.
- **Supervisor.** Any staff account (admin or teacher). Make a lecturer a teacher under Admin › Settings to let them supervise or sit on a panel. All staff can open every project; "I supervise" filters the list.
- **Stages and drafts.** Staff set the stages per cohort on the Projects page ("Add the usual four" gives Proposal, Chapters 1 to 3, Full draft, Final copy). A student hands in a PDF or Word file (up to 25 MB, stored in R2 under `projects/`) for each stage; staff approve it or ask for changes with feedback; the student can then hand in a revised draft. The newest draft of a stage is the one that counts.
- **Defence.** Date, time, venue or link, and a panel chosen from staff (`src/pages/admin/ProjectDetail.tsx`). The student and panel are notified when it is set or moved and reminded within 24 hours of it (pg_cron job `project-defence-reminders`, hourly).
- **Scores and the rubric.** Each cohort has its own rubric, edited on the Projects page ("Defence rubric for this cohort": criteria and the marks each carries; a common five-criterion rubric can be added as a start). It is stored in `project_rubric_criteria`, not in code, and need not add up to 100. Each panel member enters their own marks; an admin can enter a member's marks for them. The database works out each score's total and what it is out of (`project_scores_apply_rubric`) and refuses a blank or over-the-maximum mark. The project's score is the panel's average as a percentage. Changing the rubric later does not alter scores already entered.
- **Scoring modes.** Each project is scored one of three ways, chosen on its page (new projects take the cohort's default):
  - *Group score*: the panel scores the project once and every member gets it.
  - *Individual scores*: the panel scores each member separately.
  - *Group and individual*: both, combined by "Individual score counts for (%)" on the project (default 50).

  A score row in `project_scores` is for the group (`student_id` null) or for one member. Scores are saved through `save_project_score`. `project_refresh_scores()` works out each member's result into `project_members.final_score` and the project's overall figure into `projects.final_score` (the group score in group mode, otherwise the average of the members). A student sees only their own result; `combineScores` in `src/lib/projects.ts` mirrors the sum to explain it on screen.
- **Settings per cohort** ("Project settings for this cohort" on the Projects page, admin only), stored on `cohorts`:
  - `project_weight`: how many courses the project counts as in the Transcript's overall grade (1 = one course, 2 = double, 0 = shown but not counted).
  - `project_group_max`: the most students in one group, enforced by the database.
  - `project_scoring_mode`: the scoring mode new projects start with.
- **Deleting a project.** An admin's **Delete project** (on the project page) is a soft delete: `delete_project` sets `projects.deleted_at`, marks its members inactive and tells them. The students can start a new project at once (uniqueness is "one *active* membership per student"). The project sits in the **Bin** on the Projects page for 30 days, where **Restore** (`restore_project`) brings it back unless a member has joined another project since. After 30 days it is removed for good, files included, by the `project-purge` edge function (`supabase/functions/project-purge/index.ts`), which the pg_cron job `project-purge` calls nightly at 02:20 UTC. It runs two passes: (1) for each project 30 days in the bin it deletes the project's files from R2 and deletes the project only once every file is confirmed gone, so a storage failure leaves the project for the next night; (2) it deletes any file under `projects/` in the bucket that no record points at and that is over a day old, which covers withdrawn drafts and removed archive entries. To see what a run would do without deleting anything: `curl -X POST https://<project>.supabase.co/functions/v1/project-purge -H 'Content-Type: application/json' -d '{"dry_run":true}'` (it returns counts only).
- **Storage audit.** `migrate-storage` (the Admin › Storage "unused files" audit) lists `project_submissions.file_path` and `project_archive_entries.file_path` in `KEY_REF_COLUMNS`, so live project files are not reported as unused. Any new table that stores a bare R2 key must be added there.
- **Result.** Passed, Passed with corrections, or To defend again, with a note. The student sees the score only once a result is saved. After "Passed with corrections" the student uploads a corrected copy and the project is complete when staff approve it. After "To defend again" the student can hand in revised drafts.
- **Project archive.** One list, searchable and filterable by year, of every completed project plus past projects staff add by hand (title, authors, year, cohort, description, optional file; table `project_archive_entries`). Students read it on the Project page ("Project archive" tab); staff use Admin › Teaching › Projects › **Archive** (`/admin/projects/archive`), where **Add a past project** is. Both use `src/components/projects/ProjectArchiveList.tsx` and the view `project_archive`, whose `source` column is `portal` or `added`. Only added entries can be removed there; removing one deletes its file.
- **On the record, counted on its own.** The project is not under any course. On **Assessments** it is one item of type "Project" out of 100 (pending from topic approval, graded when the result is recorded). On the **Transcript** it has its own "Project" section, and the overall grade is the average of the course averages plus the project percentage weighted by the cohort's `project_weight` (`overallWithProject` in `src/lib/project-result.ts`). The score shown is the student's own result. The admin's student record (Admin › Students › a student › Academic) has a Project card with the topic, group, supervisor, defence, stage and score, and a link to the project. **Analytics** (Records tab) has a "Final Projects" block for the chosen cohort (counts by stage, average of students' own results, the 15 most recently updated projects) and a "Project Results" export with one row per student (`summariseProjects` and `projectResultRows` in `src/lib/projects.ts`).
- **On the calendars.** A scheduled defence appears on the student Calendar for each member ("Your project defence") and on the admin Calendar for every project ("Defence: names"), in a "Defence" colour. These are not `school_events` rows: clicking one on the admin Calendar opens the project, where the date is changed.
- Rules and labels: `src/lib/projects.ts` and `src/lib/project-result.ts`, tested in `src/test/projects.test.ts`.

## Official school mailboxes

Admins can issue, reset and delete `@spiritlifesom.org` mailboxes from the portal. The mail itself runs on the school's own Stalwart server at **mail.spiritlifesom.org** — the portal never stores a message, a folder or a password, only the record of who has been given an address.

**Where it lives**

- **`/admin/mailboxes`** (strict admin) — two tabs, because issuing and reviewing want opposite shapes:
  - **Issue a mailbox** — a worklist over *people*. Everyone is listed up front (no search required), filterable by role (students / staff), cohort — including "No cohort", the group that gets forgotten — and whether they already have an address. Search narrows further. This is the only place a **staff** mailbox can be issued, since staff have no student record anywhere else in the portal.
  - **Active mailboxes** — a list of *mailboxes*, which is what you want when someone says they cannot get in. Deleted addresses are listed below it.

  KPI tiles above the tabs double as shortcuts: "Without one" jumps to the issue list filtered to exactly those people. Everything loads in one pass and filters in memory, which is deliberate at ~100 profiles; past a few thousand it should become a server-side query.
- **The admin student record** (Personal tab, strict admin only) — the same card beside everything else about that student. Teachers reach that page but never see the card: they cannot read the `mailboxes` table either, so there is nothing to show them.
- **The student's own profile** — read-only: their address, how to read it, and the IMAP/SMTP settings. The card renders nothing when they have no mailbox.

> **Reading the mail: `webmail.spiritlifesom.org`.** Stalwart is a mail server and ships no mail-reading interface — `mail.spiritlifesom.org` is a settings portal with no inbox in it. **SnappyMail** fills that gap and runs on the same VPS; students and staff sign in there with their address and password, or add the account to any mail app over IMAP. `mail.spiritlifesom.org` remains the place to change a password. See [docs/WEBMAIL_SNAPPYMAIL.md](docs/WEBMAIL_SNAPPYMAIL.md) for what was installed, the four decisions worth not undoing, how to update it, and how to roll it back.

**How a mailbox is issued**

1. The portal suggests `firstname.lastname` from the person's profile, folding accents (`Adébáyò Olúwáségun` → `adebayo.oluwasegun`) and closing up spaces and apostrophes (`O'Brien de Souza` → `obrien.desouza`). Numbered variants are offered when the name is taken. The admin can type a different address instead.
2. A 16-character password is generated, sent to Stalwart, and **shown to the admin exactly once**. It is never stored — `mailboxes` has no column for one — so a lost password means another reset, by design. The alphabet omits `0/O` and `1/l/I`, because these get read aloud.
3. Deleting a mailbox deletes the account and all its mail on the server. The row is kept with `status = 'removed'`, as the record of who held what.
4. **A deleted address can be issued again, but not carelessly.** The database only guarantees that two *live* mailboxes never share an address; whether a deleted one may be reused is a judgement, so it sits in the edge function. Giving someone back their own address — after a mistake, a rename, or a student who left and returned — just works. Handing it to *somebody else* is refused until the admin confirms, in a dialog naming who held it and when it was deleted: mail keeps arriving at old addresses for years, and a graduate's correspondence must not start landing in a new student's inbox.

**Server administration.** Stalwart has two roles: `User`, an ordinary mailbox, and `Admin`, which can read, change and delete **every** account on the server — every student's mail, every member of staff's, and the school's own `admin@`. There is no middle setting.

A mailbox is created `User` unless somebody ticks **Server administrator**, on the create form or afterwards via **Make server admin**. It is never inferred from `profiles.role`: administering the school is not the same as administering its mail, and conflating the two would hand the mail server to every future admin account by accident. The checkbox always starts unticked, so each grant is a fresh decision rather than a leftover from the last one.

Granting and withdrawing is its own action (`set_role`), deliberately not a field on the password reset: one returns somebody to their own mailbox, the other hands them everybody's, and neither should happen while meaning to do the other. Both are written to `audit_logs` as `mailbox.server_admin_granted` / `mailbox.server_admin_revoked`. `mailboxes.is_server_admin` records what the portal set and is written only *after* the mail server agrees, so the column cannot claim a power the server has not granted. Stalwart remains the authority; a disagreement means somebody changed the role in its own console.

`admin@spiritlifesom.org` is refused outright — withdrawing its role by accident would leave nobody but the provisioning service account able to administer the server.

**People with no portal account.** A mailbox may belong to a *profile* or name its holder directly — a visiting lecturer, a board member, a bursar who only ever uses email. The alternative, creating empty portal accounts for them, would put people who cannot log in into every student list, count and mail-merge in the app. A CHECK constraint enforces exactly one of the two: a row naming both would leave two answers to "whose address is this".

Their contact details live on the mailbox row (`holder_name`, `holder_email`, `holder_phone`), and `holder_whatsapp_jid` is generated by the database from the phone exactly as `profiles.whatsapp_jid` is, so correcting a number corrects where the credentials go in the same statement. Both contact fields are optional: somebody handed an address in person needs neither, and requiring one would mean inventing a fake address to get past the form. These rows are visible to admins only — `mailboxes_select_own` compares `profile_id` to `auth.uid()`, which is NULL rather than true for them, and their holder has no account to read them with anyway.

**Signing in to the portal with a school address.** On `/login`, a `name@spiritlifesom.org` address works as an alias for the portal account its **active** mailbox belongs to, with the person's **portal** password (the login page says so as soon as a school address is typed); the mailbox password is a different secret and is not accepted. "Email me a login code" works too, and sends the code to the school mailbox itself. Google sign-in and personal-email login are unchanged; password resets still go to the personal email.

- It runs through the `mailbox-login` edge function (`verify_jwt = false`, since nobody is signed in yet), not the browser: school addresses are guessable, so a public lookup would expose every holder's personal email. The function reads the auth email server-side, signs in there, and returns only the session tokens.
- Every refusal reads "Invalid login credentials" — unknown address, removed mailbox, off-portal mailbox and wrong password look the same — and a code request always answers the same, so neither can be used to test which addresses exist.
- **Its own rate limit**, because sign-ins from the function reach Auth from Supabase's servers and Auth's per-visitor limit can no longer tell visitors apart: 5 failures per address and 20 per visitor IP in 15 minutes, and 3 code requests per address. Attempts are recorded in `mailbox_login_attempts` (no passwords, codes or personal emails; RLS on with no policies, so only the function reads it).
- Removing a mailbox ends its use as a login immediately.

**When an off-portal holder joins the portal.** An off-portal mailbox does not sign anyone in. Once its holder has a portal account, **Active mailboxes → Link to portal account** moves the mailbox onto that account (`mailbox-admin` action `link`): mail and password are untouched, the `holder_*` fields are cleared (the CHECK constraint allows a profile or a holder, not both) and kept in the `mailbox.linked` audit entry, and the school address starts working as a login. An off-portal row is flagged **"Has a portal account?"** when an account without a mailbox shares its personal email or phone (last ten digits); the dialog lists those first as "Likely match", but nothing links without an admin choosing. Refused if the account already has an active mailbox.

**Getting the credentials to the person**

Reading a 16-character password down the phone to a hundred students was never going to happen, so the portal delivers them on **both** channels the school already uses:

- **Email** to the personal address on `profiles.email`, sent through Resend from `noreply@spiritlifesom.org`, which is verified for sending (Resend's "partially verified" label refers only to the optional tracking records). It matters here more than on other mail: a message telling someone their password, arriving from `onboarding@resend.dev`, is indistinguishable from phishing.
- **WhatsApp** through the existing gateway, resolved via `whatsapp_target_for_profile()` so the opt-out is honoured. That function is the profile-level twin of `whatsapp_target_for_student()`, and exists because staff have no student row — the student-keyed one would have silently skipped WhatsApp for exactly the people who run the school.

A checkbox on the card controls it, **ticked by default**, and names where the details will go before you click. Resetting a password sends the new one the same way — and a reset is the *only* way to send credentials again, since the old password was never kept. `mailboxes.credentials_emailed_at` / `credentials_whatsapp_at` record **that** a delivery happened, never what was delivered. The send is logged to `email_send_history`, which is only safe because that table has no body column.

> **The honest cost:** a password sent this way sits in an inbox and a chat history indefinitely. Both messages therefore lead with "change this password now" rather than burying it. Replacing this with a one-time set-your-own-password link would remove the cost entirely, and is the obvious next step if the school wants it.

**Secrets (server-side only — never in the browser bundle)**

Set these on the `mailbox-admin` edge function. The API key belongs to a Stalwart service account with the Admin role, which is the only role Stalwart 1.1 offers: it can create or delete *any* account on the server, including the school's own `admin@`.

| Secret | Value | Notes |
|---|---|---|
| `STALWART_URL` | `https://mail.spiritlifesom.org` | |
| `STALWART_API_KEY` | from the service account `app-provisioning@spiritlifesom.org` | |
| `STALWART_MAIL_DOMAIN_ID` | `c` | the domain id for `spiritlifesom.org` |
| `STALWART_API_PATH` | optional, defaults to `/jmap/` | the JMAP `apiUrl` |
| `STALWART_API_URN` | optional, defaults to `urn:stalwart:jmap` | the management capability |
| `MAILBOX_FROM` | optional, defaults to `Spirit Life SOM <noreply@spiritlifesom.org>` | sender for the credentials email |

**How the Stalwart API actually works** (read off the live server, since 1.1's management API is undocumented):

- The endpoint is the **JMAP `apiUrl`** — `https://mail.spiritlifesom.org/jmap/`. There is no separate REST API: `/api/principal`, `/api/accounts` and similar all 404 on 1.1.
- Management objects are JMAP types under the `urn:stalwart:jmap` capability, prefixed `x:` — **`x:Account/query`**, `x:Account/get`, `x:Account/set`. Plain `Account/get` is an `unknownMethod`.
- `x:` types address the session's **primary account id**, which the server assigns, so `stalwart.ts` reads it from `/.well-known/jmap` rather than hardcoding it.
- **List-valued properties are maps keyed `"0"`, `"1"`, … — not JSON arrays.** `credentials` and `aliases` come back that way and must go back that way; this is why the handover's CLI examples read `credentials={"0":{…}}`. Sending an array is the easiest way to break the integration.
- A new account is created with `roles: {"@type":"User"}`, set **explicitly**. Both accounts that pre-dated the portal carry `{"@type":"Admin"}`, and a student account inheriting that could read and delete every other mailbox on the server.
- The disk quota lives at `quotas.maxDiskQuota` (bytes).

The full object schema is served at `/api/schema` — the admin console is generated from it, and it is the best reference for any field this integration does not yet set.

> **Verified against the live server.** The whole lifecycle was exercised end to end with a throwaway account: `x:Account/set` create returned `created.new.id`, the credential update returned `updated`, `x:Account/get` confirmed `roles: {"@type":"User"}`, `quotas.maxDiskQuota` and the formed `emailAddress`, and the destroy returned `destroyed`. The test account was deleted and the server is back to its original two accounts. **Check connection** on `/admin/mailboxes` re-runs the read half of this at any time.

**Reserved names.** `admin`, `info`, `contact`, `hello` and `postmaster` already deliver to the school's mailbox; those plus the RFC 2142 names (`abuse`, `webmaster`, `noreply`, …) are refused. Giving one away would silently divert the school's own incoming mail.

**Quotas and limits.** 2 GB per mailbox by default (the VPS has ~90 GB, shared with another project). Outgoing mail relays through Resend, so that plan's daily limit is shared across every mailbox at once.

**Audit.** Creating, resetting and deleting all write to `audit_logs` under `mailbox.created` / `mailbox.password_reset` / `mailbox.removed`, with the actor taken from the verified token — the edge function runs as the service role, so `auth.uid()` would find nobody.

## Expenses per cohort

Admins record what the school spends under **Money › Expenses** (`/admin/expenses`), alongside the fees it collects.

- **Record expense** — pick a cohort (or **General** for costs that serve the whole school, like rent), a category, amount, date and an optional note. Rows can be edited or deleted.
- **Collected / Spent / Surplus-or-Deficit** tiles follow the cohort filter. "Collected" is the same figure as on the Fees page (sum of `fees.amount_paid`, waived fees excluded).
- **By cohort** table (all-cohorts view) shows collected, spent and net for each cohort; click a row to filter to it. **By category** shows where the money went.
- Data lives in the `expenses` table (migration `20261211090000_cohort_expenses.sql`). Only admins can read or write it (RLS on `get_my_role() = 'admin'`). Run the migration before using the page.

## Dashboard figures follow the filters

Every headline figure describes **the rows the page is currently showing**, not the whole school. Filter a page to one cohort and the tiles above it recount for that cohort.

Two rules make this work, and both are easy to undo by accident:

- **A figure that switches a filter does not count through its own filter.** The student stat cards are buttons — clicking "Pending" filters the table. If they counted through the status filter, picking Pending would drive Approved and Graduates to nought and there would be no way back. So each facet's figure is computed with every *other* filter applied. The same holds for "Low attendance" on Attendance, the mailbox tiles on Mailboxes, and Sent/Failed/Manual on Email History.
- **A narrowed figure says so.** Tiles carry the scope in their note ("in 2026/2027"), and Fees — whose figures sit above the tabs while its filters live on the records tab — states it in a line of its own. A money figure is the one that matters most: "collected" for a single cohort, read as the school's total, is a number somebody repeats in a meeting.

Pages covered: **Students**, **Attendance**, **Fees**, **Mailboxes**, **Email History**. **Analytics** already refetched per cohort and **Projects** was already cohort-scoped. **Admin home** has no filters, so there is nothing for its figures to follow.

Where a figure cannot be narrowed client-side it is narrowed at the query instead — Attendance scopes its two queue counts by passing the cohort's student ids, because `attendance` rows carry no cohort of their own.

## Suggested marks use the course material

On the marking screen, the AI's suggested marks for essay and short-answer questions (`supabase/functions/ai-mark`) are made against the exam course's own material, not the model's own views. Most questions have no rubric, so the material is the standard the model marks against. Where a rubric exists, the rubric comes first and the material supports it. Suggestions are still only suggestions: the examiner copies each one across by hand.

- **Full text, not the opening.** `course_materials.ai_text` (migration `20261127120000_material_full_text.sql`) holds the whole extracted text of a PDF, with a `[page N]` marker before each page, capped at 2,000,000 characters. It is read in the browser at upload, alongside the 12,000-character `ai_excerpt` that describing, tagging, question drafting and the study assistant still use (`extractMaterialText` in `src/lib/pdf-excerpt.ts`). For a material uploaded before this, press the book button on **Admin › Teaching › Materials**. It shows on any material that has no full text yet. All seven materials were filled in on 27 November 2026.
- **Which passages.** Materials link to a course, not a cohort, so a shared course marks against the same notes. For each question, `selectPassages` (`supabase/functions/_shared/material-passages.ts`, tested in `src/test/material-passages.test.ts`) cuts the course's material into passages, one page or less each. It scores them by the question's words (rarer words count for more), keeps the best ones up to the budget and puts them back in reading order, labelled with title and page. A material shorter than the budget is sent whole. If a course has no material, marking falls back to the old generous, no-rubric behaviour.
- **Budget setting.** **Admin › AI settings › Course material for marking** (`ai_marking_material_chars` in `system_settings`) sets how many characters of material go with each answer: 24,000 by default (about 6,000 tokens), from 4,000 to 200,000. Free models limit each request to a few thousand tokens and each day to a few hundred thousand, so raise this only when the provider chain starts with a model that can take it. The function also accepts answers of up to 20,000 characters and gives the model 1,500 output tokens, which leaves room for reasoning models.
- **Marking guides (rubrics)** drafted by `ai-guide` may now run to 6,000 characters (`MAX_GUIDE_CHARS` in `supabase/functions/_shared/guide-shapes.ts`, up from 2,600), with 2,500 output tokens. Guides drafted before 16 September 2026 were cut at 1,200 characters. The five rubrics on the SLM 105 and SLM 106 tests are cut short in this way: redraft them from the exam's **Marking guide** button when the AI quota allows.

## Exam integrity

Changes made after the first-semester integrity review (December 2026).

- **Students can't write exam records.** Students can read their own sittings (`exam_attempts`), but can no longer insert, update or delete them. Before this they could change their own score, tab-switch count or deadline through the database API. They can read their own answers (`exam_answers`) only while the paper is open, so marks and the AI's suggested marks stay hidden until results are released through `exam_result_answers`. Only the server writes to `exam_events`. The edge functions `exam-start`, `exam-autosave`, `exam-submit` and `exam-close-attempts` write with the service role after checking that the student owns the sitting. Migration: `20261128090000_exam_student_write_lockdown.sql`.
- **Scores stay hidden until release.** Students read their sittings through the view `my_exam_attempts`, which leaves `score`, `manual_score_override` and `graded_at` empty until the exam's results are released. It also leaves out regrade history, network addresses, device details and proctoring counters. Students can no longer read `exam_attempts` at all, and `exam-submit` no longer returns the score. Policies that need to know whether a sitting belongs to the student (answers, events, proctoring uploads, exam visibility) check it with the SECURITY DEFINER functions `student_owns_attempt()` and `student_attempted_exam()`. The Exams, Grades and Transcript pages and the dashboard plan read the view. Migrations: `20261203090000_hide_scores_until_release.sql`, `20261203100000_students_read_attempts_via_view.sql`.
- **Camera and microphone are compulsory.** If either stops, the questions are covered (as they are outside fullscreen) and the paper is submitted after 60 seconds unless it comes back. Recording failures that used to pass silently now count as the device being lost: a camera giving no picture, uploads failing, or a recorder that can't start or a browser that can't record audio. The exam page treats 90 seconds without a saved snapshot, or two clip-lengths plus 30 seconds without a saved clip, as loss. On the server, `exam-autosave` ends the sitting (`camera_blocked` / `microphone_blocked`, logged as `recording_stopped`) if the newest saved snapshot is more than 3 minutes old or the newest clip more than two clip-lengths plus 2 minutes old. The "worth checking" list adds `camera_gap` (3 minutes or more without a picture) and `missing_audio` (sound for under half the sitting).
- **Exam lobby device checks and extra proctoring signals.** Before Start, the lobby now shows: a live camera preview and microphone level meter with a 5-second record-and-play-back test (`src/components/exam/DeviceTest.tsx`); a download speed and response-time test (times a no-cache download of the app's own script; upload is not measured; under 1 Mbps shows a warning); the browser name and version (warns on anything other than Chrome/Edge 110+, Firefox 115+ or Safari 16+); a single-monitor check that **blocks Start** while a second monitor is connected; a warning naming any known AI/writing-helper extensions (Grammarly, Monica, Sider, MaxAI, Merlin, HARPA, QuillBot, Wordtune and others) found injecting into the page; and a "no talking" rule. Helpers live in `src/lib/exam-precheck.ts`, tested in `src/test/exam-precheck.test.ts`. During the exam, webcam snapshots are taken at random times (the configured interval ±40%, never under 10s) instead of on a fixed beat, and three new events are logged through `exam-autosave` for staff review (none count towards a limit): `second_screen` (monitor plugged in), `extension_detected` (names, each reported once, scanned every 30s) and `talking_detected` (sound above an RMS of 0.06 for about 4 seconds, at most once a minute; thresholds in `AudioProctor.tsx`). Limits: the monitor check only works in Chrome and Edge (`screen.isExtended`), so in other browsers it is on trust; extension detection only sees extensions that inject visible elements and goes stale when they rename them, so a clean result proves nothing. **Requires redeploying `exam-autosave`**, otherwise the three new events are silently dropped.
- **Storage access is checked per file.** `r2-storage` used to let any signed-in user list the bucket, download any file and upload to any path. The rules now live in `supabase/functions/_shared/storage-access.ts`, tested in `src/test/storage-access.test.ts`:
  - staff and the service role may do anything;
  - students may download only their own receipts, assignments and project files (or files of a project they belong to), plus the project archive, materials, avatars and faculty photos;
  - students may upload only to their own receipts, avatar, assignments and project folders, and add proctoring recordings only to their own sitting while it is in progress, with R2 refusing to overwrite an existing recording;
  - only staff may list files.
- **Missed papers stay closed.** Once a paper closes, `exam_question_paper` shows it only to students who sat it. A student who missed it sees the questions again only when their make-up window opens.
- **Pasting is blocked and recorded.** The exam page refuses paste and drag-and-drop events. It also refuses any edit that adds more than 60 characters at once (`MAX_SINGLE_INSERT` in `ExamRunner.tsx`), which catches phone clipboard chips and autofill. Each refusal is logged as `paste_blocked` or `large_insert`. When the exam loses focus without the tab being hidden (split screen, floating apps), it is logged as `focus_lost` with the time away. This does not count towards the tab-switch limit. The lobby tells students all of this before they start.
- **Answer growth is recorded on the server.** On every autosave, `exam-autosave` logs how long each answer is now (`answer_progress`). An answer that grows by 200 or more characters at 600 or more characters a minute since its last save is logged as `answer_burst`. A student can't bypass this, even by calling the endpoint directly. Only the event types the page sends (`tab_switch`, `fullscreen_exit`, `paste_blocked`, `large_insert`, `focus_lost`) are accepted. Tab-switch and fullscreen counters are now counted from the event log, which fixes a race that lost switches made close together.
- **More signals in "worth checking".** The admin "worth checking" list (`ai-proctor`, ranking in `supabase/functions/_shared/integrity.ts`, tested in `src/test/integrity-copying.test.ts`) now also reports:
  - copying from the course notes: runs of 8 or more identical words, with Bible verses and words that repeat the question left out;
  - writing speed at 2.5 times this paper's median or more (and at least 200 characters a minute);
  - formatting that typing doesn't produce: tabs, bullet symbols, markdown, and "per the handout" phrasing;
  - refused pastes, answer bursts, attempts to use the portal's AI, and time spent out of the app.
- **Durations fixed.** Durations now come from each sitting's start and submit times. `duration_used_seconds` was never written, so the "unusually quick" check never fired.

## Dependency notes

- **Vendor chunks use Rolldown `codeSplitting.groups`.** Vite 8 builds with Rolldown, which rejects Rollup's object-form `manualChunks`. `vite.config.ts` turns the `VENDOR_CHUNKS` table into groups under `build.rolldownOptions.output.codeSplitting`, and earlier entries get higher priority. The priorities matter: a group also takes the dependencies of the modules it captures, so without them `vendor-radix` swallowed React. React Router 7's code lives in `react-router`, not `react-router-dom`, so both are listed under `vendor-react`.
- **Zod 4 error messages** use `{ error: "..." }`. The Zod 3 options `errorMap`, `invalid_type_error` and `required_error` no longer exist.
- **`overrides` in `package.json`** force patched versions of `minimatch`, `glob` and `postcss-selector-parser`, which typescript-eslint, workbox and Tailwind typography would otherwise pull in at vulnerable versions.
- **PostHog loads after first paint.** `src/main.tsx` imports `posthog-js` dynamically once the page has loaded and the browser is idle, keeping ~160 KB gzipped out of the entry chunk. Don't import it statically.
- **Supabase CLI 3** (`supabase` dev dependency, `^3.6.0`; was 2.x). Run it as `npx supabase …`. Deploys and remote SQL to production now ask for confirmation, which non-interactive runs give with `--yes`; read-only queries use `supabase db query --remote --read-only`. `--project-ref` and `--linked` still work but are deprecated in favour of `--remote[=<ref>]`. No npm script or CI job calls the CLI. `bun.lockb` was not refreshed, so install with npm.
- **Known, accepted:** `deepmerge` (low severity, used by `vite-plugin-pwa` at build time only) has no patched release yet.

## Keeping this README current

Each new feature or dependency gets documented here in the same change that adds it.

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
