# Full-Body Workout Coach

**[Try the live demo](https://hobinchoi2.github.io/workout-coach/)**: no sign-up, invented data, best on a phone.

A phone-sized web app that **automatically recommends a full-body routine fitted to me**. It is built on seven training principles and published research. It also logs each set and shows an estimate of how tired each muscle is right now.

| Logging a workout | Muscle fatigue map |
|---|---|
| <img src="docs/workout.jpg" width="300" alt="A table compares last time with today, set by set. Two sets are ticked and the lats are shaded red on a small body figure."> | <img src="docs/fatigue-map.jpg" width="300" alt="Front and back body figures. Darker red means more tired. The lats are the darkest."> |

## Why I built it

My old four-day split was hard to keep up, and a fixed plan did not react to how I felt. I wanted a coach that adjusts to my own records and explains each choice with a real source.

## What it does

- **Plans the day.** It picks exercises, weight, reps and sets from past records, the time available (60, 75 or 90 minutes), sleep and soreness.
- **Logs each set.** Last time and today sit side by side. A rest timer starts when a set is ticked.
- **Shows live fatigue.** Ticking a set darkens the muscles it used. The colour fades as time passes.
- **Learns recovery speed.** Before a workout it asks how up to three muscles feel, then compares the answers and the first-set results with its own prediction.
- **Shows its sources.** Exercise cards link to studies or coaching articles. Values that are only my estimate are meant to be labelled as estimates.

## Seven training principles behind the routine

| Principle | What the app does |
|---|---|
| Overload | Sets are hard but stop 2–3 reps before failure. Main muscles get about 9 or more sets a week in the 90-minute plan. |
| Progression | When I reach the rep target, it adds reps or moves the weight up one step. |
| Specificity | Exercises are chosen and ordered for muscle size first, with upper-body width as the priority. |
| Individuality | The plan changes with my own records, time, sleep and soreness. |
| Balance | Two full-body days cover upper body, legs and core, and the app adds up weekly sets per muscle. |
| Regularity | It plans three lifting days and two cardio days a week, and keeps main lifts for about 8 weeks. |
| Reversibility | After 3 weeks off it restarts at 90% of the last weight, and after 60 days at 80%. |

These are general training principles. The exact numbers are my settings, chosen with the cited research as a guide.

## How the fatigue estimate works

1. Each finished set adds fatigue: 0.7 if it felt easy, 1 if moderate, 1.5 if near the limit. Assisting muscles get a smaller share.
2. Fatigue halves every 20 hours at first. This is a starting assumption, not a population average.
3. If a muscle is sorer than predicted and performance also dropped, its half-life gets 8% longer. If it feels fresher and performance held, it gets 8% shorter. With no clear performance signal, the change is 4%.
4. If soreness and performance disagree, or the user slept badly or felt tired, nothing changes.
5. The half-life stays between 12 and 40 hours. A result is shown only after four checks.

The code is in [`engine.js`](engine.js): see `fatigue` and `learnRates`.

## Rules before AI

Weight and reps come from fixed rules, not from a language model. In the version that runs inside Claude, AI can suggest changes such as swapping an exercise. The rules check each suggestion, and the user must accept a new program before it is used. The rules keep targets at 8 reps or more and limit how much can change at once.

## How it was made

I am not a professional developer, and **the code was written by an AI assistant (Claude) under my direction.**

My part:
- set the goals, limits and safety requirements
- asked for claims to be backed by real sources
- chose between design mockups and rejected the ones that were hard to read
- proposed showing live fatigue instead of weekly set counts
- raised the point that recovery differs by person and by muscle, which led to the learning feature
- asked for vague status messages to be replaced with the next action to take

The AI's part: writing the code and tests, searching for studies, and suggesting the starting values used in the formulas.

## Limits

- **It is built around my home gym.** It only uses equipment available there, so better exercises may exist. For example, one study in the app found more hamstring growth from seated leg curls than lying ones, but the routine uses the lying version because that is the machine I have. To fit another gym, edit the exercise list in `program.js`.
- The fatigue score has not been validated. It is a calculation from a training log, not a measurement of the body.
- The starting values are estimates. The studies support the direction, such as slower recovery after sets to failure, but not these exact numbers.
- Most studies were checked through abstracts or search summaries, not full papers.
- With workouts two days apart, the method is better at finding slow recovery than fast recovery.
- This is a personal project, not medical advice.

## Next step

After four to six weeks of use, compare the predicted recovery with the actual answers and check whether the learned values predict better than the fixed 20 hours.

## Try it

Open the [live demo](https://hobinchoi2.github.io/workout-coach/), or download the files and open `index.html` in a browser. No installation is needed. The demo starts with invented workouts and saves only in your browser. AI coaching and photo comparison are turned off, because they work only inside Claude.

Run the rule tests with Node.js:

```
node test.js
```

## Files

| File | Purpose |
|---|---|
| `index.html` | Page and styles |
| `program.js` | Exercises, stretches and sources |
| `engine.js` | Planning rules, fatigue and recovery learning |
| `app.js` | Screens and saving |
| `demo.js` | Invented data and browser storage for the demo |
| `test.js` | Tests for the rules |

No real workout records, photos or health information are included.
