import { drawBadge } from "./renderer";
import type { Team } from "./types";
import type { EngineStatus } from "./engine";

export const rounds = ["Çeyrek final", "Yarı final", "Final"];
export function roundOf(index: number) { return index < 4 ? 0 : index < 6 ? 1 : 2; }

export interface Fixture {
  teams: [Team, Team];
  score: [number, number];
  penalties?: [number, number];
  winner?: Team;
}

export function shootout(): [number, number][] {
  let a = 0, b = 0;
  const kicks: [number, number][] = [];
  for (let pair = 1; ; pair++) {
    a += Number(Math.random() < 0.75);
    kicks.push([a, b]);
    if (pair <= 5 && (a > b + 6 - pair || b > a + 5 - pair)) break;
    b += Number(Math.random() < 0.75);
    kicks.push([a, b]);
    if (pair < 5 ? Math.abs(a - b) > 5 - pair : a !== b) break;
  }
  return kicks;
}

export function drawBroadcast(ctx: CanvasRenderingContext2D, name: string, matches: Fixture[],
  index: number, scene: "intro" | "match" | "result" | "champion", pitch: HTMLCanvasElement,
  status: EngineStatus | undefined, elapsed: number) {
  const current = matches[index];
  const { teams, score, penalties, winner } = current;
  const gold = "#f3ca75", dim = "#9eadc1", white = "#f4f6fa";
  function label(value: string, x: number, y: number, size: number, color = white, width = 650, weight = 700) {
    ctx.font = weight + " " + size + "px system-ui";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, width);
  }
  const bg = ctx.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, "#14283a"); bg.addColorStop(0.64, "#0a1725"); bg.addColorStop(1, "#142030");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = "left";
  label(name.toLocaleUpperCase("tr"), 38, 49, 28, gold);
  label("TURNUVA TABLOSU", 824, 49, 22, dim);
  ctx.fillStyle = "#324457"; ctx.fillRect(38, 66, 1204, 2);
  ctx.fillRect(795, 90, 2, 570);
  let y = 94;
  for (let i = 0; i < 7; i++) {
    if (i === 0 || i === 4 || i === 6) {
      label(rounds[roundOf(i)].toLocaleUpperCase("tr"), 824, y + 22, 16, gold);
      y += 36;
    }
    const m = matches[i];
    ctx.fillStyle = i === index ? "#264153" : "#182939";
    ctx.fillRect(820, y, 420, 55);
    if (m) {
      m.teams.forEach((t, side) => {
        const line = y + 21 + side * 23;
        drawBadge(ctx, t, 840, line - 6, 9);
        label(t.name, 860, line, 17, m.winner === t ? gold : white, 275);
        if (m.winner || (scene !== "intro" && index === i)) {
          label(String(m.score[side]) + (m.penalties ? " (" + m.penalties[side] + ")" : ""), 1165, line, 17);
        }
      });
    } else label("Kazananlar bekleniyor", 840, y + 34, 17, dim);
    y += 62;
  }
  ctx.textAlign = "center";
  if (scene === "match") {
    teams.forEach((t, side) => {
      const x = side ? 628 : 181;
      drawBadge(ctx, t, x, 117, 23);
      label(t.name, x, 170, 24, white, 246);
    });
    label(score.join(" – "), 405, 137, 52, gold);
    label(penalties ? "PENALTILAR  " + penalties.join(" – ") : (status?.clockLabel ?? "0′") + "  ·  " + rounds[roundOf(index)], 405, 171, 20, dim);
    ctx.drawImage(pitch, 0, 610, 1080, 1080, 160, 179, 490, 490);
  } else {
    const final = scene === "champion";
    label(scene === "intro" ? "AÇILIŞ KURASI" : final ? "KUPANIN SAHİBİ" : rounds[roundOf(index)].toLocaleUpperCase("tr"), 402, 205, 24, gold);
    if (scene === "intro") {
      teams.forEach((t, side) => drawBadge(ctx, t, 310 + side * 186, 330, 60));
      label("Avrupa gecesi", 402, 475, 62);
      label("8 takım  ·  7 maç  ·  Tek şampiyon", 402, 534, 26, dim);
    } else if (winner) {
      drawBadge(ctx, winner, 402, 327, 77);
      label(winner.name, 402, 467, 54, white, 720);
      label(final ? "Turnuva şampiyonu" : "Kazandı  ·  " + score.join(" – ") + (penalties ? "  (pen. " + penalties.join(" – ") + ")" : ""), 402, 525, 28, gold);
    }
  }
  ctx.textAlign = "left";
  label("DÖNEN KALE  /  TURNUVA STÜDYOSU", 38, 693, 15, dim);
  ctx.textAlign = "right";
  label(Math.floor(elapsed / 60) + ":" + String(Math.floor(elapsed % 60)).padStart(2, "0"), 1240, 693, 19, dim);
  ctx.textAlign = "left";
}
