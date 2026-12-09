# SubTone — Pi Next Hackathon Submission Kit

## Links
- **Live App (Vercel)**: https://subtone-nine.vercel.app
- **PiNet URL**: https://subtone1409.pinet.com
- **Privacy Policy**: https://subtone-nine.vercel.app/privacy
- **Terms of Service**: https://subtone-nine.vercel.app/terms
- **GitHub Repository**: https://github.com/nabitzon-a11y/subtone
- **App Icon (1024×1024)**: `public/icon-1024.jpg`

---

## 1. Short Summary (107 / 140 chars)
AI subtext decoder & reply coach for everyday texts, plus a 1-human-1-vote Mars vs Venus live jury on Pi.

## 2. Ecosystem Listing / Brainstorm Description (3–4 sentences)
SubTone decodes the hidden meaning behind ambiguous everyday messages—from couples and dating to bosses, family, and online communities—in 3 seconds, complete with a Danger Level gauge, 3 copy-ready replies, and an "Avoid sending" warning. Beyond AI, SubTone pairs every dilemma with a Sybil-proof Mars vs. Venus Live Jury powered by Pi Authentication (1 Pioneer UID = 1 Vote with a 90-day locked persona) so users see how real men and women actually split. Built with Privacy-by-Design (zero raw message/screenshot storage, auto PII scrubbing) and a 30-day Pro Pass (1 Pi, PiRC2-compatible ledger) unlocking Relationship Vault memory slots.

## 3. Why Pi Network? (Key Differentiators for Judges)
1. **Sybil-Proof Social Consensus (`1 Pioneer UID = 1 Vote`)**: Public relationship polls on Web2 fail because of sock puppets and brigades. SubTone combines Pi Authentication (`uid`) with a 90-day immutable self-declared persona (`gender` + `ageBand`) enforced by database unique constraints (`unique (poll_id, uid)`).
2. **Sustainable Recurring Utility (`PiRC2`-Compatible 30-Day Pro Pass)**: Features a stateful subscription ledger (`subscriptions` / `proExpiresAt` stacking), `Pi.createPayment` U2A checkout with incomplete-payment recovery, and an inspectable `PiRC2-Compat` receipt modal (`paymentId`, `txid`, `periodEnd`).
3. **Privacy-by-Design**: Screenshots are compressed client-side (`<180KB` WebP), parsed in memory, and immediately discarded. Public jury cards are AI-transcreated into anonymized virtual chat bubbles—never raw screenshots.
4. **Zero-Friction Judge Demo**: Works out-of-the-box in Pi Browser Testnet AND standard Chrome browsers via Demo Sandbox Mode with a dedicated 10-vote live simulator.

---

## 4. 2m 30s Demo Video Script (YouTube)
- **0:00–0:25 | Hook**: Open `https://subtone-nine.vercel.app` (EN mode). Introduce the universal problem of misreading ambiguous texts across couples, dating, work, family, and communities.
- **0:25–1:05 | 3-Second Subtext X-Ray**: Tap sample `Couple · "I'm not mad."` -> show Danger Gauge, Surface vs. `BETWEEN THE LINES` Subtext card, 3 reply tones (`Best fit` badge), `Avoid sending`, and `Save report card`.
- **1:05–1:45 | Mars vs. Venus Live Jury**: Switch to `Jury` tab -> toggle `Unvoted` -> vote on a dilemma -> reveal real-time Men (teal) vs. Women (coral) split bars + tap a quick reaction chip.
- **1:45–2:20 | Pro Pass & Relationship Vault**: Switch to `Pass` tab -> show active 30-day Pro Pass (`1 Pi`), tap payment row to show `PiRC2 Pass Receipt` (`txid`), and show Relationship Vault slots.
- **2:20–2:35 | Privacy & Closing**: Briefly show `/privacy` ("Nothing raw is stored") and close.
