import { SoundEngine } from "../audio/soundEngine";
import { MatchEngine, type EngineStatus } from "./engine";
import { H, W } from "./constants";
import { drawBroadcast, roundOf, rounds, shootout, type Fixture } from "./cup";
import type { MatchResult, Team } from "./types";
import { drawWatermark, loadWatermark } from "./watermark";

export async function runCup(canvas: HTMLCanvasElement, sound: SoundEngine, name: string,
  teams: Team[], signal: AbortSignal, announce: (message: string) => void, beginRecording: () => void) {
  const ctx = canvas.getContext("2d")!;
  const watermark = await loadWatermark();
  signal.throwIfAborted();
  const pitch = document.createElement("canvas");
  pitch.width = W; pitch.height = H;
  const matches: Fixture[] = [];
  function add(a: Team, b: Team) { matches.push({ teams: [a, b], score: [0, 0] }); }
  for (let i = 0; i < 8; i += 2) add(teams[i], teams[i + 1]);
  const start = performance.now();
  let scene: Parameters<typeof drawBroadcast>[4] = "intro";
  let status: EngineStatus | undefined, engine: MatchEngine | undefined, index = 0;
  function draw(now: number) {
    drawBroadcast(ctx, name, matches, index, scene, pitch, status, (now - start) / 1000);
    drawWatermark(ctx, watermark);
  }
  function playUntil(done: (seconds: number) => boolean) {
    return new Promise<void>((resolve, reject) => {
      const from = performance.now();
      let frame = 0, last = -Infinity;
      function abort() { cancelAnimationFrame(frame); reject(signal.reason); }
      signal.throwIfAborted();
      signal.addEventListener("abort", abort, { once: true });
      function tick(now: number) {
        if (now - last >= 30) { draw(now); last = now; }
        if (done((now - from) / 1000)) {
          signal.removeEventListener("abort", abort); resolve();
        } else frame = requestAnimationFrame(tick);
      }
      tick(from);
    });
  }
  try {
    draw(start);
    beginRecording();
    announce("Açılış kurası");
    await playUntil(t => t >= 5);
    for (index = 0; index < 7; index++) {
      const match = matches[index], round = roundOf(index);
      announce(rounds[round] + " · " + match.teams.map(t => t.name).join(" – "));
      scene = "match"; status = undefined;
      let result: MatchResult | undefined;
      engine = new MatchEngine(pitch, sound, {
        title: name, caption: "", teams: match.teams, extraTime: false, goldenGoal: false,
        goalSpeed: 1, regulationSeconds: [64, 76, 100][round],
      }, {
        onStatus(s) { status = s; match.score = s.score; },
        onFinished(r) { result = r; },
      });
      engine.start();
      await playUntil(() => !!result);
      engine.destroy();
      const ended = result!;
      match.score = ended.score;
      let winner = ended.winner;
      if (winner === null) {
        const kicks = shootout();
        await playUntil(t => {
          const n = Math.floor(t / 0.65);
          match.penalties = n ? kicks[Math.min(n, kicks.length) - 1] : [0, 0];
          return n > kicks.length;
        });
        winner = match.penalties![0] > match.penalties![1] ? 0 : 1;
      }
      match.winner = match.teams[winner];
      if (index % 2 === 1) add(matches[index - 1].winner!, match.winner);
      scene = index === 6 ? "champion" : "result";
      if (index === 6) announce("Şampiyon · " + match.winner.name);
      await playUntil(t => t >= (index === 6 ? 12 : 4));
    }
    return matches[6].winner!.name;
  } finally { engine?.destroy(); }
}
