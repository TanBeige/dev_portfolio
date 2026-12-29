import { names } from "./field/orders.mjs";

const formats = ["video/mp4;codecs=avc1.42E02A", "video/webm;codecs=vp9", "video/webm", "video/mp4"];
export function clipFormat() {
  return (
    typeof MediaRecorder !== "undefined" &&
    MediaRecorder.isTypeSupported &&
    HTMLCanvasElement.prototype.captureStream &&
    formats.find((type) => MediaRecorder.isTypeSupported(type))
  );
}

// Record only the battlefield and score. Never capture speech or order text.
export async function recordClip(format, game, signal) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d", { alpha: false });
  const stream = canvas.captureStream(30);
  const session = game.capture();
  let frame;
  try {
    const recorder = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 5500000 });
    return await new Promise((resolve, reject) => {
      const chunks = [];
      const start = performance.now();
      function paint(now) {
        if (signal.aborted) return;
        const time = (now - start) / 1000;
        // Keep drawing the last fall under the score without running combat.
        const { canvas: source, sim } = session.draw(Math.min(1, time / 9), Math.max(0, time - 9));
        ctx.drawImage(source, 0, 0);
        ctx.fillStyle = "#faf7ef";
        ctx.fillRect(0, 0, 1280, 62);
        ctx.font = "600 25px Geist, sans-serif";
        ctx.textAlign = "left";
        ctx.fillStyle = "#1446a4";
        ctx.fillText(names[sim.blue] + "   " + sim.counts[0], 32, 40);
        ctx.fillStyle = "#a33419";
        ctx.textAlign = "right";
        ctx.fillText(sim.counts[1] + "   " + names[sim.red], 1248, 40);
        ctx.textAlign = "center";
        ctx.fillStyle = "#101e35";
        ctx.fillText(
          sim.over
            ? sim.winner === 0
              ? "Draw"
              : sim.winner > 0
                ? "Blue wins"
                : "Red wins"
            : "Hold the Line",
          640,
          40,
        );
        ctx.fillStyle = "#faf7ef";
        ctx.fillRect(528, 677, 224, 43);
        ctx.fillStyle = "#101e35";
        ctx.font = "550 21px Geist, sans-serif";
        ctx.fillText("tanarin.dev/play", 640, 706);
        if (time < 10.5) frame = requestAnimationFrame(paint);
        else recorder.stop();
      }
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () =>
        chunks.length
          ? resolve(new Blob(chunks, { type: recorder.mimeType }))
          : reject(new Error("Empty capture"));
      recorder.onerror = reject;
      signal.addEventListener(
        "abort",
        () => {
          if (recorder.state !== "inactive") recorder.stop();
          resolve(null);
        },
        { once: true },
      );
      recorder.start();
      paint(start);
    });
  } finally {
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((track) => track.stop());
    session.finish();
  }
}
