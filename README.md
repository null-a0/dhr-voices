# Voices of the Himalayan Railway

AI-powered audio stories from the people, places and history of the Darjeeling Himalayan Railway (DHR).
Built for the **Himalayan AI Innovation Showcase · GDG Siliguri**.

Visitors scan a QR code at any of the 13 DHR stations or 12 Darjeeling sites and **listen** to that place's story in
**English, Hindi, Nepali or Bengali**. Locals can **record their own voice**. Gemini writes out the recording and translates it,
an admin approves it, and then everyone can hear it in their language.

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
so the demo never breaks. To always use the phone voice, set `NATURAL_VOICE = false` in `src/config.js`.
Visitors can also switch with the **Voice** menu on each place. Generated audio is cached, so it only costs one request per story.

---

## Part 1: Run it on your laptop (10 minutes, no Firebase needed)

The app has a **demo mode**. Until you connect Firebase, everything works on your computer only: fake login, stories saved
in the browser, and offline backups instead of AI. Use it to see the app straight away.

1. **Install Node.js:** go to https://nodejs.org, download the **LTS** version for Windows, and install it with all the default options.
2. **Install VS Code** (recommended): https://code.visualstudio.com
3. **Unzip** `dhr-voices.zip`, for example to `C:\projects\dhr-voices`.
4. In VS Code: **File → Open Folder** → choose `dhr-voices`. Then **Terminal → New Terminal**.
5. Type:
   ```
   npm install
   npm run dev
   ```
6. Open **http://localhost:5173** in Chrome. You should see the yellow "Demo mode" bar.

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
3. You'll see `const firebaseConfig = { apiKey: "...", ... }`. Copy the six values into **`src/config.js`**, replacing each `PASTE_HERE`.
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
- `src/config.js` → `ADMIN_EMAILS = ['you@gmail.com']`
- `firestore.rules` → `request.auth.token.email in ['you@gmail.com']`

### Step 6: Turn on Gemini (Firebase AI Logic) + App Check
1. Left menu: **AI Services → AI Logic** → **Get started**.
2. Choose **Gemini Developer API** (free tier, no credit card) and follow the steps.
3. The setup asks you to protect the API with **App Check** (it's required now). Do this:
   1. Open https://www.google.com/recaptcha/admin/create
   2. Label `dhr-voices`, type **Score based (v3)**. Domains: `YOUR-PROJECT-ID.web.app` and `YOUR-PROJECT-ID.firebaseapp.com`.
      **Do not add `localhost`** (that would let anyone use your AI).
   3. Submit. You get a **Site key** and a **Secret key**.
   4. Put the **Site key** in `src/config.js` → `RECAPTCHA_SITE_KEY`.
   5. In Firebase: **Security → App Check → Apps** → your web app → **reCAPTCHA** → paste the **Secret key** → Save.
4. **To test the AI on localhost:** run `npm run dev`, open the site, press **F12 → Console**. You'll see
   `AppCheck debug token: "1234-…"`. Copy it, then in Firebase **App Check → Apps → ⋮ (three dots) → Manage debug tokens → Add**, and paste it.

### Step 7: Install the Firebase command-line tool
```
npm install -g firebase-tools
firebase login
```
Then open **`.firebaserc`** and replace `PASTE_YOUR_PROJECT_ID` with your project ID.

### Step 8: Deploy 🚀
```
npm run deploy
```
This builds the app and uploads both the website and the database rules. At the end you'll see
**Hosting URL: https://YOUR-PROJECT-ID.web.app**. That's your live link for the judges.

Run `npm run deploy` again every time you change something.

---

## Part 3: Prepare for the demo (do this the day before!)

1. **Open your live link**, click **Sign in**, and use your admin Gmail. An **Admin** tab appears.
2. **Admin → Heritage story translations → Prepare missing translations.** This takes about 4 minutes
   (it pauses between places to stay within the free AI limit). Afterwards, every place plays in all 4 languages for everyone.
3. Click **Download JSON**, put the file in `public/data/heritage-translations.json`, and run `npm run deploy` again.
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

## Troubleshooting

| Problem | Fix |
|---|---|
| "Running scripts is disabled" | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Sign-in popup closes / "unauthorized domain" | Authentication → Settings → **Authorized domains** → add your domain (web.app and localhost are usually there already) |
| AI buttons always fall back ("AI is busy") | App Check isn't set up, or (on localhost) the debug token isn't added. See Step 6. Press F12 and check the Console for the error. |
| AI says model not found | Google renamed the model. Edit `MODELS` in `src/config.js` to a current name from https://ai.google.dev/gemini-api/docs/models |
| "Missing or insufficient permissions" | The admin email in `firestore.rules` doesn't match the one you signed in with, or you forgot `npm run deploy` after editing rules |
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

- **Vite + plain JavaScript:** no framework, fast to load on mobile data.
- **Firebase Hosting** for the live link; **Firestore** for stories, likes, translations and recordings (with offline cache);
  **Firebase Auth** for Google login; **App Check** to protect the AI.
- **Firebase AI Logic → Gemini** for story writing, translation, speech-to-text and the guide.
- **Web Speech API** (the phone's own voice) to read text aloud. Free and works offline.
- **Service worker + web manifest:** installable and works offline.
- Recordings are stored in Firestore (max ~2 min), so you **don't need the paid Blaze plan**.

```
src/places.js    ← all 25 places: heritage stories + facts the AI may use  ⚠ check facts with a local guide
src/config.js    ← your Firebase keys, admin email, AI model names
src/ai.js        ← every Gemini call (stories, chat, translation, voice-to-text, natural voice) + backups
src/place.js     ← the place page: story studio, synced transcript, guide chat, sources, explore next
src/places-extra.js ← map positions, timelines, local traditions, sources for each place
src/journey.js   ← My journey: explored places, badges, saved stories (on the device)
src/community.js ← community story cards and playback
src/ui.js        ← shared helpers and icons
src/player.js    ← audio player (real recordings + computer voice, Play all)
src/recorder.js  ← microphone recording
src/scanner.js   ← in-app QR scanner (camera or photo)
src/store.js     ← database (Firestore, or the browser in demo mode)
src/main.js      ← all screens
firestore.rules  ← who can read/write what
```

**Heritage stories** are original texts written for this app from public historical records (IRCTC station data,
Wikipedia, UNESCO listing). Please check the facts with a local guide or the DHR museum at Ghum before the event.

## Ideas after the hackathon
- Flutter Android app using the same Firebase backend (`firebase_ai`, `cloud_firestore`)
- Gemini TTS for more natural voices
- Map view, artisans and homestay listings per station, visit analytics
