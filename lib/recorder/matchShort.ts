import { VideoRecorder } from "./videoRecorder";

export interface GoalMoment {
  time: number;
  margin: number;
}

// Prefer a tying or go-ahead goal. Break ties in favor of the later moment.
export function selectOpening(goals: GoalMoment[], kickoff: number, duration: number) {
  const eligible = goals.filter(g => g.time >= kickoff + 0.9 && g.time < duration);
  const close = eligible.filter(g => g.margin === 0 || g.margin === 1);
  const goal = (close.length ? close : eligible).slice(-1)[0];
  if (!goal) return null;
  const end = goal.time - 0.30;
  return { start: Math.max(kickoff, end - 1.65), end };
}

function ready(video: HTMLVideoElement, event: string, action: () => void) {
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      video.removeEventListener(event, success);
      video.removeEventListener("error", failure);
      if (error) reject(error);
      else resolve();
    };
    const success = () => finish();
    const failure = () => finish(new Error("Video okunamadı."));
    const timer = window.setTimeout(failure, 15000);
    video.addEventListener(event, success);
    video.addEventListener("error", failure);
    try { action(); } catch { failure(); }
  });
}

export async function createMatchShort(blob: Blob, goals: GoalMoment[], kickoff: number, duration: number) {
  const url = URL.createObjectURL(blob);
  const audio = new AudioContext();
  const destination = audio.createMediaStreamDestination();
  const recorder = new VideoRecorder();
  const players: HTMLVideoElement[] = [];
  const canvas = document.createElement("canvas");
  try {
    await audio.resume();
    const opening = selectOpening(goals, kickoff, duration);
    const load = async (start: number) => {
      const video = document.createElement("video");
      players.push(video);
      video.playsInline = true;
      video.preload = "auto";
      audio.createMediaElementSource(video).connect(destination);
      await ready(video, "loadeddata", () => { video.src = url; });
      if (start > 0) await ready(video, "seeked", () => { video.currentTime = start; });
      return video;
    };
    const full = await load(kickoff);
    const teaser = opening && await load(opening.start);
    canvas.width = full.videoWidth;
    canvas.height = full.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Tuval açılamadı.");
    const w = canvas.width, h = canvas.height;
    function draw(video: HTMLVideoElement, caption: string) {
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      if (!caption) return;
      ctx.fillStyle = "#111421";
      ctx.fillRect(0, h * .84, w, h * .16);
      ctx.textAlign = "center";
      ctx.font = "bold " + Math.round(w * .05) + "px sans-serif";
      ctx.fillStyle = "#fff";
      ctx.fillText(caption, w * .5, h * .90, w * .84);
    }
    const question = opening ? "Bu top girer mi?" : "İlk golü kim bulacak?";
    draw(teaser || full, question);
    recorder.start(canvas, destination.stream, 30);
    const play = async (video: HTMLVideoElement, end: number, preview: boolean) => {
      await video.play();
      let previous = video.currentTime;
      let lastProgress = performance.now();
      while (!video.ended && video.currentTime < end) {
        if (video.error || performance.now() - lastProgress > 10000)
          throw new Error("Video oynatılamadı. Sekmeyi önde tutup tekrar deneyin.");
        if (video.currentTime !== previous) {
          previous = video.currentTime;
          lastProgress = performance.now();
        }
        const early = video.currentTime < kickoff + 1.8;
        draw(video, preview ? question : early ? (opening ? "Maç simülasyonu" : question) : "");
        await new Promise<void>(resolve => window.setTimeout(resolve, 1000 / 30));
      }
      video.pause();
    };
    if (teaser && opening) await play(teaser, opening.end, true);
    await play(full, Infinity, false);
    const result = await recorder.stop();
    if (!result?.size) throw new Error("Shorts kaydı boş.");
    return { blob: result, extension: recorder.extension };
  } finally {
    for (const video of players) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    if (recorder.isRecording) await recorder.stop();
    destination.stream.getTracks().forEach(track => track.stop());
    await audio.close();
    URL.revokeObjectURL(url);
  }
}
