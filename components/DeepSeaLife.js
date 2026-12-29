import { useEffect, useRef } from "react";
import { depths, swim, trench } from "../lib/deepSea.mjs";
import { creatures, silt } from "../lib/deepSeaArt";

export default function DeepSeaLife({ paused, deep = false }) {
  const canvas = useRef(null);
  const time = useRef(0);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const animals = deep ? depths : trench;
    const textures = {};
    let frame, last, visible, width, height;

    function tick(now) {
      if (!paused) frame = requestAnimationFrame(tick);
      if (last && now - last < 15) return;
      if (last) time.current += Math.min(now - last, 64) / 1000;
      last = now;
      ctx.clearRect(0, 0, width, height);
      const t = time.current;
      for (const animal of animals) {
        const { species, speed, phase, opacity } = animal;
        const image = textures[species];
        if (image && !image.naturalWidth) continue;
        const pose = swim(animal, t, width, height);
        // Don't trace fins and tentacles while the whole animal is hidden
        // behind a ledge. Allow room for the halo around the lure.
        if (!deep && Math.abs(pose.x - width / 2) > width * .35 + pose.length * .9) continue;
        ctx.save();
        ctx.translate(pose.x, pose.y);
        ctx.scale(Math.sign(speed), 1);
        ctx.rotate(pose.pitch);
        ctx.globalAlpha = species === "squid" ? opacity - .22 * pose.x / width : opacity;
        creatures[species](ctx, t + phase, pose, image);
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
      for (const { species } of animals) {
        if (species !== "anglerfish" && species !== "viperfish") continue;
        if (textures[species]) continue;
        const image = new Image();
        textures[species] = image;
        if (paused) image.onload = sync;
        image.src = `/assets/images/${species}.webp`;
      }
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
    document.addEventListener("visibilitychange", sync);
    return () => {
      for (const image of Object.values(textures)) image.onload = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused, deep]);

  return <canvas className="deep-sea" width="0" height="0" ref={canvas} aria-hidden="true" />;
}
