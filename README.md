# Course Cram

Course Cram turns the materials from your actual class into a study path:
see how a concept works (Watch), practice it with a live tutor that checks
every step (Practice), then prove you can do it on your own (Test).

CUNY AI Innovation Challenge entry. The full product and hackathon plan is in
[`docs/course-cram-plan.md`](docs/course-cram-plan.md).

> Status: project outline. Pages, data schemas, the tutor's Response Gate and
> content files are in place; most features are marked `TODO(A|B|C|D)` with
> the owner role from the plan.

## Two rules everything follows

1. **The checker decides, the AI explains.** Calculus steps are verified by
   differentiating and comparing at random points; code is verified by
   running tests. No model ever decides whether work is correct.
2. **The app decides when the tutor speaks.** The Response Gate
   (`src/lib/tutor/gate.ts`) keeps the tutor silent while the student writes,
   types or talks, and fully closed during the Test.

## Demo scope

- **Calc II:** full loop for integration by parts (map, lesson, handwriting
  practice with voice tutor, Test, Replay that step).
- **Algorithms and Data Structures:** heapsort Practice only, started after
  the Calc II topic works end to end.
- **Languages:** English, Spanish, French. Math notation is never translated.

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then add your keys and model names
npm run dev                  # http://localhost:3000
```

| Script | Does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run typecheck` | Generate route types, then `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (`tests/unit`) |
| `npm run release:check` | Settings, key scan, then typecheck, lint, test and build (see `docs/release.md`) |
| `npm run eval:classifier` | Turn-classifier accuracy on 30 labelled messages (needs the dev server and a key) |

## Project map

```
docs/course-cram-plan.md       Product and hackathon plan
src/app/                       Pages and API routes
  page.tsx                     Upload + sample courses
  courses/[courseId]/          Course map
  courses/[courseId]/[topicId]/{watch,practice,test}/
  dashboard/                   Study plan: coverage apart from performance
  api/{ingest,map,lesson,links,evaluate}/   Server routes (stubs)
  api/voice/token, api/ink/token            Short-lived credentials
  api/transcribe               Student speech -> text (the tutor never hears the mic)
  api/tutor, api/classify      Chat tutor reply; intent of each student turn
  dev/session, dev/voice, dev/tutor, dev/code-tutor   Dev-only checks: event log, voice spike,
                               tutor (chat, voice, Practice flow, languages), heapsort code tutor
src/components/                map, lesson, pad, editor, tutor, test, dashboard
src/lib/contracts/             Zod schemas: course, skills, lines, verdicts, events
src/lib/tutor/                 Response Gate, tutor context, classifier, observer,
                               leak check, voice client
src/lib/checker/calculus/      Integration-by-parts checker + reason codes
src/lib/checker/code/          Heapsort checker + reason codes
src/lib/generator/             New problems with known, verified answers
src/lib/ingest/                PDF/link reading and the map builder
src/lib/session/               Event bus and append-only session log (IndexedDB)
src/lib/i18n/languages.ts      English, Spanish, French (Live API codes)
src/content/                   Sample courses, skills, mistakes, hints, lesson beats
tests/unit/                    Gate rules, skill-ID consistency, leak check
tests/fixtures/                Labelled checker cases (expand to 20+)
```

## Main libraries

| Need | Library |
| --- | --- |
| App framework | Next.js 16, React 19, Tailwind CSS 4 |
| Voice tutor and AI calls | `@google/genai` (Gemini, Gemini Live) |
| Math checking | `@cortex-js/compute-engine` |
| Math input and display | `mathlive`, `katex` |
| Handwriting strokes | `perfect-freehand` (+ Mathpix digital ink API) |
| Lesson animation | `motion` |
| Schemas | `zod` |
| Course map reordering | `@dnd-kit/*` |
| PDF text | `unpdf` |
| Browser storage | `idb-keyval` |
| Python sandbox (heapsort) | Pyodide, loaded from its CDN in a web worker (to add) |

## Reused work

If the challenge rules allow it, the tutor's gate, voice client and code
editor follow [Master Leeter](https://github.com/ATMmonitor667/Master_Leeter),
and the checker-first design follows the Office Hours Live plan in this repo.
List anything reused here before submitting.

## Privacy

Demo uses invented course materials only. Audio is never stored. Uploaded
materials stay private to the student who uploaded them.
