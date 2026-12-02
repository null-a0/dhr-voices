# 3-minute demo script

**Before you start:** live link open on your phone (added to home screen) and laptop. Signed in as admin on the laptop.
One pending story waiting in Admin. Volume up. Phone voice data installed (README Part 3).

---

**0:00 · The problem (20 s)**
"The Darjeeling Himalayan Railway is a UNESCO World Heritage Site, 87 km of track climbing to Ghum, India's highest station.
But the stories of the people who built it, drive it and live beside it are disappearing, and most visitors can't read
plaques in four languages. We built **Voices of the Himalayan Railway**."

**0:20 · Scan a QR (30 s)**
In the app, tap **Scan QR** and point at the printed **Ghum** QR. The story starts playing by itself.
"Visitors can also scan with their normal phone camera, with no app install and no login. Every station and sight has a QR code."

**0:50 · AI storyteller (35 s)**
Tap **AI storyteller** → Style **Emotional**, Narrator **Tea garden elder**, **1 min**, For **Tourists** → **Create story**.
The text streams in, then plays in a natural voice, **highlighting each sentence as it's spoken**.
"Gemini writes it only from the verified facts for Ghum: tap **Sources & verified facts** and you see exactly what it may use.
Local traditions are labelled separately, and it's clearly marked as AI narration."

**1:25 · Talk to the story (30 s)**
While it plays, tap **Explain this simply**. The story pauses, the guide answers about *this* story, then tap **Resume the story**.
Switch to **Ask the narrator** and ask "What was your hardest day?" to show the character answering in persona.

**1:55 · Language (15 s)**
Switch **Listen in → नेपाली** while it plays. "It continues from the same sentence, now in Nepali."

**2:10 · Real voices (30 s)**
**Add story** → record one sentence in Hindi → **Write out my recording (AI)** → submit.
On the laptop: **Admin** → the story arrives with 4 translations → **Approve**. "Nothing goes public without review."

**2:40 · Journey + offline (20 s)**
Show **My journey** with badges and the "You are here" card. Turn on airplane mode and play another station: it still works.
"QR, location awareness, grounded AI stories, natural audio and conversation: a visitor doesn't just read railway history, they experience it."

---

**Likely judge questions**
- *How do you stop the AI making things up?* Each place has a verified fact list with cited sources. The AI receives only that list and is told to use nothing else. Traditions are labelled, every AI story is marked, and visitors can open the sources.
- *Is it RAG?* It's grounding on a curated knowledge base per location: the right facts are retrieved for the place and story being viewed. The next step is adding archival documents to that base.
- *Cost?* Firebase free plan + Gemini free tier. Audio is cached, so each story is generated once.
- *No internet in the hills?* Heritage stories, translations, phone voice, journey and saved stories work offline.
- *Privacy?* A consent checkbox is required before submitting a recording or photo, and the admin reviews everything.
