import { useEffect, useRef } from "react";
import { depths, swim, trench } from "../lib/deepSea.mjs";
import { giantSquid, lanternfish, silt } from "../lib/deepSeaArt";

export default function DeepSeaLife({ paused, deep = false }) {
  const canvas = useRef(null);
  const time = useRef(0);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const animals = deep ? depths : trench;
    const fish = new Image();
    let frame, last, visible, width, height;

    function tick(now) {
      if (!paused) frame = requestAnimationFrame(tick);
      if (last && now - last < 15) return;
      if (last) time.current += Math.min(now - last, 64) / 1000;
      last = now;
      ctx.clearRect(0, 0, width, height);
      const t = time.current;
      for (const animal of animals) {
        const pose = swim(animal, t, width, height);
        ctx.save();
        ctx.translate(pose.x, pose.y);
        ctx.scale(Math.sign(animal.speed), 1);
        ctx.rotate(pose.pitch);
        if (animal.squid) {
          ctx.globalAlpha = .94 - .22 * pose.x / width;
          giantSquid(ctx, t, pose);
        } else if (fish.naturalWidth) {
          ctx.scale(-1, 1);
          ctx.globalAlpha = animal.length / 130;
          lanternfish(ctx, fish, t + animal.phase, pose);
        }
        ctx.restore();
      }
      if (!deep) silt(ctx, t, width, height);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden) return;
      width = node.clientWidth;
      height = node.clientHeight;
      if (!width || !height) return;
      if (!fish.src) fish.src = "/assets/images/lanternfish.webp";
      const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(1500000 / (width * height)));
      if (node.width !== Math.round(width * dpr) || node.height !== Math.round(height * dpr)) {
        node.width = Math.round(width * dpr);
        node.height = Math.round(height * dpr);
      }
      ctx.setTransform(node.width / width, 0, 0, node.height / height, 0, 0);
      last = null;
      frame = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const resize = new ResizeObserver(sync);
    observer.observe(node);
    resize.observe(node);
    fish.onload = sync;
    document.addEventListener("visibilitychange", sync);
    return () => {
      fish.onload = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused, deep]);

  return <canvas className="deep-sea" width="0" height="0" ref={canvas} aria-hidden="true" />;
}
