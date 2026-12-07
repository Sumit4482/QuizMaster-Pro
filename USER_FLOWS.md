# QuizMaster Pro — User Flows

Pages: `/` landing · `/auth/login` · `/auth/register` · `/dashboard` (tabs: Play, Multiplayer, My stats, Admin) · `/quiz` (solo) · `/room/[code]` (multiplayer) · `/admin/categories` · `/admin/questions`

Roles: `PLAYER` (default), `HOST`, `ADMIN`. HOST/ADMIN see the Admin tab; admin pages are ADMIN only.

---

## 1. Login
1. `/` → "Sign in" (or go to `/auth/login`).
2. Enter email + password → submit.
3. Success → `/dashboard`. Tokens: access JWT (15 min), refresh JWT (7 days), auto-refreshed on 401.
4. Wrong credentials → inline error, stay on the page (no reload/redirect).
5. Already logged in and visit `/auth/*` → sent to dashboard.
6. Logout (dashboard header) ends this session; "logout all" ends every device session.

## 2. Create account
1. `/` → "Get started" (or `/auth/register`).
2. Fill email, username (letters/digits only, max 30), password, first/last name.
3. Server validation errors show on the matching field; duplicate email/username → field error.
4. Success → logged in → `/dashboard`.
5. (API only, no UI page yet: forgot-password, reset-password, change-password, profile update, list/revoke sessions.)

## 3. Solo quiz
1. Dashboard → **Play** tab → "Start new quiz" → `/quiz`.
2. **Setup**: categories, question types (multiple choice / true-false / text), difficulty, number of questions, time per question, optional hints → Start.
3. **Play** (one question at a time):
   - Pick an answer → **Lock in** (or press `a`–`d`, `Enter`).
   - **Skip** a question, **Pause** (overlay) → **Resume**.
   - Timer runs out → auto-submits (selected answer, or counted as skipped) and moves to next question.
   - Hints optional; feedback shown after each answer.
4. Last question → **Results** (score, accuracy, per-question review). Session stays in history.
5. Resume later: a PAUSED / IN_PROGRESS session opens from dashboard history (`/quiz?session=<id>`); finished ones open as results (`&action=results`).

## 4. Room creation (multiplayer host)
1. Dashboard → **Multiplayer** tab → "Create room".
2. Set name, max players (2–50), optional private + password.
3. Success → `/room/<6-char code>` (lobby / "The lineup"). Share code or invite link (copy buttons).
4. Host waits for players, each presses **I'm ready**.
5. Host opens **Start game** modal: category, difficulty, question types, number of questions, time per question → Start. Only the host can start.

## 5. Room join
Two ways, both land on `/room/<code>`:
- **Quick join**: Multiplayer tab → enter 6-character code. Private rooms with a password show a "Private room" password form (wrong password → inline error).
- **Room list**: pick a public room from the list → Join.
- Direct link `/room/<code>` also works when logged in (login first otherwise).
In the lobby press **I'm ready**. Refreshing the page (lobby or mid-question) restores your seat, the running timer and your locked answer; the room creator is never asked for the password.

## 6. In-game (all players)
1. Host starts → **5…1 countdown** → first question.
2. Each question: pick answer → **Lock in**. After locking, options are disabled until the next question. "x of y answered" updates live. Timer is server-driven.
3. Question ends when everyone answered or time is up → short reveal → next question.
4. **Scoring**: wrong answer = 0. Correct = base points + time bonus (faster = more).
5. Live standings sheet available any time ("Standings").
6. After last question → **Final ranking**: points, answered, accuracy, average time, question-by-question stats.
7. Buttons: **Leave room**, **Play next quiz**.
Host extras (socket `game:host_action`): skip question, pause/resume, extend time, end game.

## 7. Dashboard extras
- **My stats** tab: totals, accuracy, recent quizzes.
- **Admin** tab (HOST/ADMIN) → categories + questions management.

## 8. Admin (ADMIN)
- `/admin/categories`: create / edit / delete categories.
- `/admin/questions`: create / edit / delete questions; AI question generation.
- Non-admin visiting these pages is redirected.

---

## Backend endpoints behind the flows
| Flow | API |
| --- | --- |
| Auth | `POST /auth/register, /login, /refresh, /logout, /logout-all, /forgot-password, /reset-password, /change-password` · `GET/PUT /auth/profile` · `GET /auth/sessions` |
| Solo | `POST/GET /quiz/sessions` · session start / pause / resume / submit-answer / complete · `GET /quiz/history, /quiz/statistics` |
| Rooms/game | Socket.IO: `room:create, room:join, room:leave, room:ready`, `game:start, game:answer, game:get_state, game:host_action, game:leave` |
