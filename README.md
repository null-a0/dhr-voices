# Voices of the Himalayan Railway

AI-powered audio stories from the people, places and history of the Darjeeling Himalayan Railway (DHR).
Built for the **Himalayan AI Innovation Showcase · GDG Siliguri**.

Visitors scan a QR code at any of the 14 DHR stations or 11 Darjeeling sights and **listen** to that place's story in
**English, Hindi, Nepali or Bengali**. Locals can **record their own voice**. Gemini writes out the recording and translates it,
an admin approves it, and then everyone can hear it in their language.

**Live app:** https://dhr-voices.web.app

## Quick start

You need [Node.js](https://nodejs.org) (the LTS version), [pnpm](https://pnpm.io) (`corepack enable`) and [Git](https://git-scm.com).

```
git clone https://github.com/null-a0/dhr-voices.git
cd dhr-voices
pnpm install
cp .env.example .env.local   # then fill in the Firebase keys
pnpm dev
```

Open **http://localhost:3000**. With the keys in `.env.local` the app connects to the Firebase project set in
`src/config/app.ts`; without them it runs in demo mode on your machine only
(see [Part 1](#part-1-run-it-on-your-laptop-10-minutes-no-firebase-needed)).

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the app at http://localhost:3000 and reloads as you edit |
| `pnpm build` | Makes the static production site in `out/` |
| `pnpm run deploy` | Builds, then uploads the website and database rules to Firebase (needs `firebase login`) |
| `pnpm lint` / `pnpm typecheck` | Checks the code |
| `pnpm format` | Formats the code with Prettier |

Old links such as `https://dhr-voices.web.app/#/p/ghum?qr` (printed QR codes) still work: they redirect to the new
addresses (`/p/ghum/?qr`).

---

## What the app does

**Visitors never need to log in.** Google sign-in is only for adding or liking community stories.

| Area | Features | If there's no internet |
|---|---|---|
| **Discovery** | QR codes for 25 places · in-app QR scanner (camera or photo) · route/altitude map · "You are here" (GPS → nearest places) · Explore next + nearby with distances · Story of the day | Works (GPS needs location permission) |
| **AI stories** | 4 styles (Documentary, Emotional, Cinematic, Local perspective) × 4 narrators (Loco driver, Tea garden elder, Historian, Child) × 3 lengths (1 min, 2 min, 5 min immersive) × 3 audiences (Tourists, Children, History lovers) · "What happened next?" continuation · cached so each story is generated once | Shows the heritage story |
| **Audio** | Natural AI voice (Gemini) with phone-voice backup · play/pause/resume/replay · speed 0.75–1.5× · **sentence-by-sentence highlighting**, tap a sentence to jump · download audio | Phone voice works offline; natural audio already played is cached |
| **AI guide** | Knows the story you're listening to · follow-up questions with memory · "Explain this simply", "Tell me more", suggested questions · **Ask the narrator** (talk to the character) · ask by voice (mic) · asking pauses the story, then **Resume** | Built-in answers |
| **Languages** | English, Hindi, Nepali, Bengali for text and narration · **switch language mid-story and it continues from the same point** | Heritage translations prepared by admin work offline |
| **Trust** | Every place has "Sources & verified facts": verified facts, **local traditions labelled separately**, timeline, source links · AI is told to use only those facts · AI stories labelled | Works |
| **Journey** | Places explored, badges (8), saved places and AI stories, recently explored · no login, stored on the device | Works |
| **Community** | Record your voice or write a story · add a photo · AI writes out and translates it · admin approval · likes · Play all | Viewed stories cached |
| **Accessibility** | Text size button (A A), keyboard focus, screen-reader labels, skip link | Works |

AI stories are always labelled *"AI narration · imagined voice based on verified history"*. Recordings are labelled *"Real voice"*.

### About the natural AI voice
The app first tries Gemini's natural text-to-speech voice. Each narrator has a different voice. If it fails
(no internet, free limit hit, or the TTS model needs billing on your account), it **automatically uses the phone's voice**,
so the demo never breaks. To always use the phone voice, set `NATURAL_VOICE = false` in `src/config/app.ts`.
Visitors can also switch with the **Voice** menu on each place. Generated audio is cached, so it only costs one request per story.

---

## Part 1: Run it on your laptop (10 minutes, no Firebase needed)

The app has a **demo mode**. Without a Firebase project, everything works on your computer only: fake login, stories saved
in the browser, and offline backups instead of AI. Use it to see the app straight away.

1. **Install Node.js:** go to https://nodejs.org, download the **LTS** version for Windows, and install it with all the default options.
   Then turn on pnpm once: `corepack enable`.
2. **Install Git:** https://git-scm.com/downloads (default options are fine).
3. **Install VS Code** (recommended): https://code.visualstudio.com
4. **Get the code.** In a terminal, in the folder where you keep projects:
   ```
   git clone https://github.com/null-a0/dhr-voices.git
   ```
   (No Git? On the GitHub page click **Code → Download ZIP** and unzip it.)
5. In VS Code: **File → Open Folder** → choose `dhr-voices`. Then **Terminal → New Terminal**.
6. **For demo mode**, don't create `.env.local` (or leave `NEXT_PUBLIC_FIREBASE_API_KEY` empty in it).
7. Type:
   ```
   pnpm install
   pnpm dev
   ```
8. Open **http://localhost:3000** in Chrome. In demo mode you'll see the yellow "Demo mode" bar.

> **Windows error "running scripts is disabled on this system"?** Run this once in the terminal, then try again:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (type `Y` to confirm).
> Or switch the VS Code terminal to **Command Prompt** using the ˅ next to the + button.

---

## Part 2: Connect Firebase + Gemini (about 30 minutes, free)

### Step 1: Create the Firebase project
1. Go to https://console.firebase.google.com and sign in with your Google account.
2. **Create a project** → name it, for example `dhr-voices` → you can **turn off Google Analytics** → Create.
3. Your **project ID** appears under the name (e.g. `dhr-voices-1a2b3`). Write it down.

### Step 2: Add a web app and copy the config
1. On the project home page click the **`</>`** (Web) icon.
2. Nickname: `dhr-voices`. **Tick "Also set up Firebase Hosting".** Click Register.
3. You'll see `const firebaseConfig = { apiKey: "...", ... }`. Copy `apiKey` and `appId` into **`.env.local`** (copy `.env.example` to make it),
   and the other four values into `firebaseConfig` in **`src/config/app.ts`**.
4. Click through the remaining screens. You don't need to run their commands; this project already has everything.

### Step 3: Turn on Google sign-in
1. Left menu: **Security → Authentication** (older consoles: Build → Authentication) → **Get started**.
2. **Sign-in method** tab → **Google** → **Enable** → choose your support email → **Save**.

### Step 4: Create the database
1. Left menu: **Databases → Firestore** (older consoles: Build → Firestore Database) → **Create database**.
2. Choose **Standard edition** if asked, location **asia-south1 (Mumbai)** (closest to Darjeeling), and **Start in production mode**.
3. You don't need to type any rules: the deploy in Step 8 uploads `firestore.rules` for you.

### Step 5: Set yourself as admin
Put your Gmail in **two** places (they must match):
- `src/config/app.ts` → `ADMIN_EMAILS = ['you@gmail.com']`
- `firestore.rules` → `request.auth.token.email in ['you@gmail.com']`

### Step 6: Turn on Gemini (Firebase AI Logic) + App Check
1. Left menu: **AI Services → AI Logic** → **Get started**.
2. Choose **Gemini Developer API** (free tier, no credit card) and follow the steps.
3. The setup asks you to protect the API with **App Check** (it's required now). The app uses **reCAPTCHA Enterprise**
   (the older reCAPTCHA v3 keys no longer work with App Check). Do this:
   1. In Firebase: **Security → App Check → Apps** → your web app → **reCAPTCHA Enterprise**.
   2. Create a key (or follow the link to Google Cloud's reCAPTCHA page) of type **Website**. Domains: `YOUR-PROJECT-ID.web.app`
      and `YOUR-PROJECT-ID.firebaseapp.com`. **Do not add `localhost`** (that would let anyone use your AI).
   3. Copy the key's **ID (site key)** into the App Check form and save.
   4. Put the same site key in `.env.local` → `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`.
4. **To test the AI on localhost:** run `pnpm dev`, open the site, press **F12 → Console**. You'll see
   `AppCheck debug token: "1234-…"`. Copy it, then in Firebase **App Check → Apps → ⋮ (three dots) → Manage debug tokens → Add**, and paste it.

### Step 7: Install the Firebase command-line tool
```
npm install -g firebase-tools
firebase login
```
Then open **`.firebaserc`** and replace `PASTE_YOUR_PROJECT_ID` with your project ID.

### Step 8: Deploy 🚀
```
pnpm run deploy
```
This builds the app and uploads both the website and the database rules. At the end you'll see
**Hosting URL: https://YOUR-PROJECT-ID.web.app**. That's your live link for the judges.

Run `pnpm run deploy` again every time you change something.

---

## Part 3: Prepare for the demo (do this the day before!)

1. **Open your live link**, click **Sign in**, and use your admin Gmail. An **Admin** tab appears.
2. **Admin → Heritage story translations → Prepare missing translations.** This takes about 4 minutes
   (it pauses between places to stay within the free AI limit). Afterwards, every place plays in all 4 languages for everyone.
3. Click **Download JSON**, put the file in `public/data/heritage-translations.json`, and run `pnpm run deploy` again.
   Now the translations are **built into the app** and work fully offline.
4. **Warm up the AI cache:** open 3–4 places you'll demo, create one AI story each and press play once with the Natural AI voice.
   They're saved on that phone, so during the demo they load instantly, even if the venue Wi-Fi is bad.
5. **Record 2–3 real stories** (yourself, friends, family, a shopkeeper) on **Add story**. Try one in Hindi or Nepali.
   Then **Admin → Pending** → check the text and translations → **Approve & publish**.
6. **QR codes** tab → check the address is your live link → **Print**. Stick a few on your booth table.
7. **On the demo phone (Android):** Settings → search **"Text-to-speech"** → Preferred engine **Google** →
   ⚙ → **Install voice data** → download **Hindi, Bengali** and **Nepali** (if listed). Without these the voice may sound wrong.
8. Open the live link once on the demo phone **with internet**, browse a few places, and listen once.
   Then tap ⋮ → **Add to Home screen**. Now it works like an app, even offline.

---

## Part 4: Keep the code on GitHub

The code lives at **https://github.com/null-a0/dhr-voices**. `node_modules`, `.next`, `out`, `.env.local` and `.firebase` are left out
by `.gitignore`: anyone can rebuild them with `pnpm install` and `pnpm build`.

### Save and upload your changes
After you change something and check it with `pnpm dev`:
```
git add .
git commit -m "Say what you changed"
git push
```
Then run `pnpm run deploy` if the live site should change too. GitHub and Firebase are separate: pushing doesn't update the site.

### Setting it up on a new computer
```
git clone https://github.com/null-a0/dhr-voices.git
cd dhr-voices
pnpm install
npm install -g firebase-tools
firebase login
```
`firebase login` must use a Google account that has access to the Firebase project, or `pnpm run deploy` will fail.

### Putting a copy of this project in a new GitHub repo
With the [GitHub CLI](https://cli.github.com) (`gh auth login` once):
```
git init
git add .
git commit -m "First version"
gh repo create YOUR-REPO-NAME --public --source . --push
```
Without it: create an **empty** repo on github.com (no README), then:
```
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO-NAME.git
git branch -M main
git push -u origin main
```

> **Keys:** the Firebase API key, app id and reCAPTCHA site key live in `.env.local`, which is not committed.
> They end up in the built site (every visitor's browser downloads them); the project is protected by
> `firestore.rules` and App Check. Never commit `.env.local`, a service account file or a reCAPTCHA **secret** key.
> When you set the repo up on a new computer, recreate `.env.local` from `.env.example`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Running scripts is disabled" | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Sign-in popup closes / "unauthorized domain" | Authentication → Settings → **Authorized domains** → add your domain (web.app and localhost are usually there already) |
| AI buttons always fall back ("AI is busy") | App Check isn't set up, or (on localhost) the debug token isn't added. See Step 6. Press F12 and check the Console for the error. |
| AI says model not found | Google renamed the model. Edit `MODELS` in `src/config/app.ts` to a current name from https://ai.google.dev/gemini-api/docs/models |
| "Missing or insufficient permissions" | The admin email in `firestore.rules` doesn't match the one you signed in with, or you forgot `pnpm run deploy` after editing rules |
| Voice reads Nepali with a Hindi accent | Normal: most phones have no Nepali voice, so the app falls back to Hindi. Install Nepali voice data if your phone offers it. |
| Scan QR: camera doesn't open | The camera only works on the https live link (or localhost). Allow camera permission, or tap "Use a photo instead". |
| No sound on iPhone | Turn off silent mode (the switch on the side). |
| Recording "too large" | Safari records bigger files. Keep stories under about 1 minute on iPhone. |
| Changes not showing on the phone | The app caches itself for offline use. Close and reopen the app, or pull to refresh twice. |
| Free AI limit hit during the demo | Wait a minute. Everything else still works from the saved stories. |
| "Natural AI voice is busy: using phone voice" | The TTS model hit a limit or needs billing. The phone voice takes over automatically. Set `NATURAL_VOICE = false` to hide it. |
| "Find places near me" says you're far away | Correct if you're not in Darjeeling! At the event it shows the nearest places. Positions are approximate. |

---

## How it's built

- **Next.js (App Router) + TypeScript**, exported as a static site (`output: "export"`): every place page is
  pre-rendered, so it opens fast on mobile data and Firebase Hosting stays on the free plan.
- **Tailwind CSS** and small UI components (Base UI) for the interface; **TanStack Query** for stories, likes and admin lists.
- **Firebase Hosting** for the live link; **Firestore** for stories, likes, translations and recordings (with offline cache);
  **Firebase Auth** for Google login; **App Check** to protect the AI.
- **Firebase AI Logic → Gemini** for story writing, translation, speech-to-text and the guide.
- **Web Speech API** (the phone's own voice) to read text aloud. Free and works offline.
- **Service worker + web manifest:** installable and works offline.
- Recordings are stored in Firestore (max ~2 min), so you **don't need the paid Blaze plan**.

```
src/app/                 ← pages: home, /p/[id] (built-in places), /place?id= (community places), stories,
                           journey, scan, add, admin, qr
src/config/app.ts        ← Firebase project, admin email, AI model names, narrators, styles
src/config/env.ts        ← the keys read from .env.local
src/data/places.ts       ← all 25 places: heritage stories + facts the AI may use  ⚠ check facts with a local guide
src/data/places-extra.ts ← map positions, timelines, local traditions, sources for each place
src/components/          ← UI: layout, home, place page (story studio, transcript, guide chat), railway drawings,
                           admin, shared pieces and ui/ building blocks
src/hooks/               ← React hooks for the app's stores and for queries
src/providers/           ← app start-up (auth, Firebase, service worker) and the query client
src/services/ai/         ← every Gemini call (stories, chat, translation, voice-to-text, natural voice) + backups
src/services/audio/      ← audio player, phone voice, microphone recording
src/services/stories/    ← narration, AI story texts, community stories, submitting a story
src/services/repositories/ ← database access (Firestore, or the browser in demo mode)
src/services/shared-cache/ ← shared online cache of AI stories, answers and audio
src/services/qr/         ← QR links and the in-app scanner
src/services/journey.ts  ← My journey: explored places, badges, saved stories (on the device)
public/sw.js             ← offline support
firestore.rules          ← who can read/write what
```

**Heritage stories** are original texts written for this app from public historical records (IRCTC station data,
Wikipedia, UNESCO listing). Please check the facts with a local guide or the DHR museum at Ghum before the event.

## Ideas after the hackathon
- Flutter Android app using the same Firebase backend (`firebase_ai`, `cloud_firestore`)
- Map view, artisans and homestay listings per station, visit analytics
