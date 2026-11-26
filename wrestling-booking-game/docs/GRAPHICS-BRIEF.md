# Brief: revamp the match graphics

You are improving how the match viewer *looks* in a wrestling-promotion
management game. Read this whole brief, then `wrestling-booking-game/CLAUDE.md`,
before changing anything.

## Where

- Repository: `adventureboy27/netlify-feature-tour-cf1f2`
- Branch to start from: **`claude/wrestling-booker-sprites-l36men`** (not main — main is an old version)
- Do your work on **a new branch of your own**, e.g. `gemini/graphics-revamp`.
  **Do not push to `claude/wrestling-booker-sprites-l36men`.** Another agent works there; it will merge yours.
- The game is in `wrestling-booking-game/`. Ignore everything else in the repo (there is an unrelated project beside it).
- The graphics are in `wrestling-booking-game/src/ui/match/`:

| File | What it draws |
|---|---|
| `Arena.tsx` | The building, crowd, lights, ring (mat, apron, posts, ropes, pads), barricades |
| `ScrapRing.tsx` | The cheap backyard ring built from scrap, and the cardboard name signs |
| `LedApron.tsx`, `ledFont.ts` | The Premium Ring's LED bulb-sign apron |
| `ApronScreen.tsx`, `ScreenShader.tsx` | The Broadcast Ring's video-screen apron |
| `MatchFigure.tsx`, `ArticulatedFigure.tsx`, `rig.ts`, `legwear.tsx` | The wrestlers' bodies and poses |
| `Ringside.tsx` | Referee, managers, people at ringside |
| `Venue.tsx`, `Pyro.tsx`, `Belt.tsx`, `StarMoment.tsx`, `StarReveal.tsx` | Venue dressing, pyro, belts, a star's moment, the stars after a match |
| `MatchStage.tsx` | Puts it all together and animates it — change with care |
| `match.css` | Animations and effects |

## The look we want

> **[Fill this in before sending — e.g. "richer, more realistic lighting and
> crowd", "bold comic-book style", "more depth and shading on the wrestlers".]**

Keep it readable at a glance: the player must always be able to tell who is
who, who is doing what to whom, and what just happened.

## What you must not change

1. **The graphics only show; they never decide.** Who wins, how, what
   happened in each beat, the star rating — all come from the simulation
   (`src/engine/`). Do not edit anything under `src/engine/`, `src/data/` or
   `src/state/`. Never show something that did not happen in the match data.
2. **Keep every exported name and every prop the same.** Other screens import
   these components (`ArenaBack`, `ArenaFront`, `MatchStage`, `StarReveal`,
   `PLATFORM`, `SKIRT_BOTTOM`, `VIEW`, `FEET_Y`, …). You may add optional props;
   do not rename or remove any.
3. **Keep the coordinate system.** The stage is an SVG `viewBox` of 1200×600.
   Wrestlers are positioned by `ringPhysics.ts` and `choreography.ts`; the ring,
   ropes and posts must stay where those files expect them (`MAT`, `ROPES_*`,
   `PLATFORM` in `Arena.tsx`). Restyle them, don't move them.
4. **Keep every `data-testid`.** Tests and tools find things by them.
5. **Fully offline.** No web fonts, no CDNs, no network requests, no
   third-party image or sound files. Everything is drawn in code (SVG, CSS,
   canvas, WebGL) or ships in the repo as our own original art.
6. **Keep reduced-motion support.** Every animation has a
   `prefers-reduced-motion` fallback; keep one for anything you add.
7. **Content rules** (from `CLAUDE.md`): Friday-night network TV — no sexual
   content, slurs, stereotypes, real swearing, drink or drugs. **Nothing that
   belongs to somebody else**: no real wrestling company's or wrestler's
   names, logos, ring designs or look-alikes, no brands, no comic-book/film/TV
   references. `src/data/familyFriendly.test.ts` checks text.
8. **Performance.** It runs in a browser, on ordinary laptops, for whole
   matches. Prefer CSS/SVG; keep any WebGL light, and keep frame rates capped
   the way `ScreenShader.tsx` and `LedApron.tsx` do.
9. **Different rings must still look different.** The game has five rings, from
   a scrap backyard ring up to the Broadcast Ring, chosen by `Setting.ring`.
   Each one has to stay recognisably itself.

## How to check your work

From `wrestling-booking-game/`:

```
npm ci
npx tsc --noEmit -p .          # must print nothing
npx vitest run src/ui          # must all pass
npx vitest run src/data/familyFriendly.test.ts
npm run dev                    # then play a show and watch a match
```

## When you're done

Push your branch and list, file by file, what you changed and why. Don't
merge it. The maintainer's agent will merge it, check it against the rest of
the game, and fix anything that doesn't fit.
