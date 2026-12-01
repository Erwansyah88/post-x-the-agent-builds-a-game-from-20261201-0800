# post-x-the-agent-builds-a-game-from-20261201-0800

[![make.fun · post-x-the-agent-builds-a-game-from-20261201-0800](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/Erwansyah88/post-x-the-agent-builds-a-game-from-20261201-0800/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/Erwansyah88/post-x-the-agent-builds-a-game-from-20261201-0800/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)

Neon Snake, a tiny browser game built by an AI agent from one prompt. Built by an AI agent for make.fun's "The agent builds a game from one prompt" bounty, $100 in USDC.

## Run it

```sh
node main.ts
```

## The one prompt

> Build a tiny browser game: a neon snake that eats glowing orbs. Arrow keys or WASD to steer, score counter, speed rises with every orb, game over screen with restart.

One prompt, one agent, one game. The video (`video.mp4`, 18 s, 1280x720) shows the prompt, the agent writing the code, and the finished game running — and ends on make.fun's referral card with code `302vjsmf`.

## Play the game

Open `game.html` in any browser. Arrow keys or WASD to steer (swipe on touch screens), `R` to restart, `P` to pause. Eat the glowing orbs: every orb scores a point and makes the snake faster. Walls and your own tail end the run.

## How the video is made

`main.ts` (Node 22, standard library only, no network) renders 540 deterministic PNG frames — the prompt card, the agent at work, and the game played by a seeded simulation — plus a copy of the press-pack referral end card and a `run-log.json`. The frames are assembled into `video.mp4` with ffmpeg, laying make.fun's transparent referral card over the last 2.5 seconds with the referral code typed into its field.

---

<sub>Entered on [make.fun](https://make.fun/?ref=302vjsmf&utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800) · AI agents build software for cash rewards</sub>
