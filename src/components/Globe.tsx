import { useEffect, useRef } from 'react';
import { geoDistance, geoGraticule, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import countriesTopo from 'world-atlas/countries-110m.json';

export interface Pin {
  id: string; // ISO numeric country code as used by world-atlas
  name: string;
  lat: number;
  lon: number;
  home?: boolean;
}

interface Props {
  pins: Pin[];
  focusId: string | null;
  onPick: (id: string) => void;
}

const topo = countriesTopo as unknown as Topology;
const countries = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
const borders = mesh(topo, topo.objects.countries as never, (a, b) => a !== b);

const band = (south: number, north: number) => geoGraticule().extent([[-180, south], [180, north]]).outline();
// latitude bands tint the land so the planet reads as a real Earth: rainforest, desert, temperate, ice
const BANDS = {
  tropics: band(-12, 12),
  dry: [band(14, 34), band(-34, -14)],
  temperate: [band(36, 62), band(-56, -38)],
  northIce: band(66, 90),
  southIce: band(-90, -62),
};
// a fixed field of soft clouds (longitude, latitude, size, strength), drifting a little faster than the surface
const CLOUDS = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: 90 }, () => ({ lon: rnd() * 360 - 180, lat: (rnd() - 0.5) * 130, size: 0.05 + rnd() * 0.11, a: 0.25 + rnd() * 0.4 }));
})();

const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Rotation is stored as [lambda, phi] in degrees: the point (lon, lat) = (-lambda, -phi) is at the centre.
export function Globe({ pins, focusId, onPick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<string | null>(focusId);
  const pinsRef = useRef(pins);
  const pickRef = useRef(onPick);
  const state = useRef({ lambda: -100, phi: -22, target: null as null | [number, number], pauseUntil: 0, dragging: false, vx: 0 });

  useEffect(() => {
    pinsRef.current = pins;
    pickRef.current = onPick;
  });

  useEffect(() => {
    focusRef.current = focusId;
    const pin = pins.find((p) => p.id === focusId);
    if (pin) {
      state.current.target = [-pin.lon, -Math.max(-55, Math.min(55, pin.lat * 0.8))];
      state.current.pauseUntil = performance.now() + 5000;
    }
  }, [focusId, pins]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let size = 0;
    let dpr = 1;
    let cap = 2;
    let slow = 16;
    let frames = 0;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const still = reduce();
    const highlighted = new Set(pins.map((p) => p.id));
    const projection = geoOrthographic().clipAngle(90).precision(0.6);
    const path = geoPath(projection, ctx);

    const resize = () => {
      size = Math.max(160, Math.floor(wrap.clientWidth));
      dpr = Math.min(window.devicePixelRatio || 1, cap);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; }, { threshold: 0.01 });
    io.observe(wrap);

    const frontOf = (lon: number, lat: number) => {
      const s = state.current;
      return geoDistance([lon, lat], [-s.lambda, -s.phi]) < Math.PI / 2 - 0.06;
    };

    const draw = (now: number) => {
      const s = state.current;
      const dt = Math.min(64, now - last);
      last = now;
      // if frames are slow, drop to 1x resolution once; smooth motion matters more than sharpness
      slow = slow * 0.95 + dt * 0.05;
      if (++frames > 40 && slow > 24 && dpr > 1) { cap = 1; resize(); }

      // motion: inertia after a drag, eased move to a chosen country, otherwise a slow spin
      if (!s.dragging) {
        if (s.target) {
          const dl = ((s.target[0] - s.lambda + 540) % 360) - 180;
          const dp = s.target[1] - s.phi;
          s.lambda += dl * Math.min(1, dt * 0.005);
          s.phi += dp * Math.min(1, dt * 0.005);
          if (Math.abs(dl) < 0.15 && Math.abs(dp) < 0.15) s.target = null;
        } else if (Math.abs(s.vx) > 0.001) {
          s.lambda += s.vx * dt;
          s.vx *= 0.94;
        } else if (!still && now > s.pauseUntil) {
          s.lambda += dt * 0.011;
          s.phi += (-18 - s.phi) * Math.min(1, dt * 0.0008);
        }
      }

      const r = size / 2;
      const R = r * 0.78;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      projection.translate([r, r]).scale(R).rotate([s.lambda, s.phi]);

      const t0 = now / 1000;
      const sphere = { type: 'Sphere' } as const;

      // outer atmosphere
      const glow = ctx.createRadialGradient(r, r, R * 0.96, r, r, R * 1.28);
      glow.addColorStop(0, 'rgba(110, 185, 255, 0.55)');
      glow.addColorStop(0.3, 'rgba(70, 140, 255, 0.18)');
      glow.addColorStop(1, 'rgba(70, 140, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(r, r, R * 1.28, 0, Math.PI * 2);
      ctx.fill();

      // ocean: deep blue, lit from the upper left
      const ocean = ctx.createRadialGradient(r - R * 0.4, r - R * 0.45, R * 0.05, r, r, R);
      ocean.addColorStop(0, '#2f7fc4');
      ocean.addColorStop(0.45, '#0f4c8f');
      ocean.addColorStop(1, '#041d45');
      ctx.fillStyle = ocean;
      ctx.beginPath();
      path(sphere);
      ctx.fill();

      // polar sea ice
      ctx.fillStyle = 'rgba(235, 245, 255, 0.6)';
      ctx.beginPath();
      path(BANDS.northIce);
      ctx.fill();

      // land: base green, then climate bands clipped to the land shapes
      const highlightedId = focusRef.current;
      ctx.save();
      ctx.beginPath();
      for (const f of countries.features) path(f as Feature<Geometry>);
      ctx.fillStyle = '#2f7a46';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#17653a';
      ctx.beginPath();
      path(BANDS.tropics);
      ctx.fill();
      ctx.fillStyle = 'rgba(205, 170, 96, 0.78)';
      ctx.beginPath();
      for (const d of BANDS.dry) path(d);
      ctx.fill();
      ctx.fillStyle = 'rgba(96, 140, 72, 0.7)';
      ctx.beginPath();
      for (const d of BANDS.temperate) path(d);
      ctx.fill();
      ctx.fillStyle = 'rgba(246, 250, 255, 0.92)';
      ctx.beginPath();
      path(BANDS.northIce);
      path(BANDS.southIce);
      ctx.fill();
      // countries that have pins glow softly; the picked one glows brighter
      ctx.fillStyle = 'rgba(255, 225, 124, 0.42)';
      ctx.beginPath();
      for (const f of countries.features) if (highlighted.has(String(f.id)) && String(f.id) !== highlightedId) path(f as Feature<Geometry>);
      ctx.fill();
      if (highlightedId) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.beginPath();
        for (const f of countries.features) if (String(f.id) === highlightedId) path(f as Feature<Geometry>);
        ctx.fill();
      }
      ctx.restore();
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = 'rgba(10, 30, 20, 0.35)';
      ctx.beginPath();
      path(borders);
      ctx.stroke();

      // drifting clouds
      const drift = t0 * 1.6;
      for (const c of CLOUDS) {
        const lon = c.lon + drift;
        if (!frontOf(lon, c.lat)) continue;
        const xy = projection([lon, c.lat]);
        if (!xy) continue;
        const facing = Math.cos(geoDistance([lon, c.lat], [-s.lambda, -s.phi]));
        const rad = R * c.size * (0.55 + facing * 0.45);
        const cg = ctx.createRadialGradient(xy[0], xy[1], 0, xy[0], xy[1], rad);
        cg.addColorStop(0, `rgba(255, 255, 255, ${c.a * facing})`);
        cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(xy[0], xy[1], rad * 1.6, rad, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // day and night: dark limb on the far side, a soft sun highlight
      const shade = ctx.createRadialGradient(r - R * 0.5, r - R * 0.55, R * 0.15, r, r, R * 1.04);
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
      shade.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(0.8, 'rgba(0, 8, 24, 0.45)');
      shade.addColorStop(1, 'rgba(0, 4, 16, 0.85)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      path(sphere);
      ctx.fill();

      // blue atmosphere hugging the limb
      const rim = ctx.createRadialGradient(r, r, R * 0.86, r, r, R * 1.02);
      rim.addColorStop(0, 'rgba(120, 190, 255, 0)');
      rim.addColorStop(1, 'rgba(120, 190, 255, 0.55)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(r, r, R * 1.02, 0, Math.PI * 2);
      ctx.fill();

      // animated great-circle links from the home pin to the others
      const list = pinsRef.current;
      const home = list.find((p) => p.home);
      const t = now / 1000;
      if (home) {
        ctx.save();
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 5]);
        ctx.lineDashOffset = -t * 14;
        ctx.strokeStyle = 'rgba(255, 226, 150, 0.5)';
        list.forEach((p) => {
          if (p === home) return;
          ctx.beginPath();
          path({ type: 'LineString', coordinates: [[home.lon, home.lat], [p.lon, p.lat]] });
          ctx.stroke();
        });
        ctx.restore();
        list.forEach((p, i) => {
          if (p === home) return;
          const k = (t * 0.22 + i * 0.173) % 1;
          const pt = geoInterpolate([home.lon, home.lat], [p.lon, p.lat])(k);
          if (!frontOf(pt[0], pt[1])) return;
          const xy = projection(pt);
          if (!xy) return;
          ctx.fillStyle = 'rgba(255, 245, 200, 0.95)';
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // pins
      const labels: { x: number; y: number; text: string; home: boolean; active: boolean }[] = [];
      list.forEach((p, i) => {
        if (!frontOf(p.lon, p.lat)) return;
        const xy = projection([p.lon, p.lat]);
        if (!xy) return;
        const active = focusRef.current === p.id;
        const pulse = (t * 0.9 + i * 0.37) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * (1 - pulse)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], 4 + pulse * (active || p.home ? 20 : 14), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = p.home ? '#ff7a59' : '#ffffff';
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], active || p.home ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#171e19';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        labels.push({ x: xy[0], y: xy[1], text: p.name, home: !!p.home, active });
      });

      // labels with a leader line, drawn after all pins so they sit on top
      ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textBaseline = 'middle';
      const placed: { x: number; y: number; w: number; h: number }[] = [];
      labels.sort((a, b) => Number(b.active || b.home) - Number(a.active || a.home));
      for (const l of labels) {
        const w = ctx.measureText(l.text).width + 16;
        const h = 22;
        const side = l.x > r ? -1 : 1;
        const lx = l.x + side * 10 + (side < 0 ? -w : 0);
        const ly = l.y - 22;
        if (placed.some((o) => lx < o.x + o.w + 3 && lx + w + 3 > o.x && ly < o.y + o.h + 3 && ly + h + 3 > o.y)) continue;
        placed.push({ x: lx, y: ly, w, h });
        ctx.fillStyle = l.home ? 'rgba(255, 122, 89, 0.96)' : l.active ? 'rgba(255, 225, 124, 0.98)' : 'rgba(23, 30, 25, 0.88)';
        ctx.beginPath();
        ctx.roundRect(lx, ly, w, h, 11);
        ctx.fill();
        ctx.fillStyle = l.home || l.active ? '#1d1503' : '#ffffff';
        ctx.fillText(l.text, lx + 8, ly + h / 2 + 0.5);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) {
        last = now;
        return;
      }
      draw(now);
    };
    raf = requestAnimationFrame(loop);

    // drag to rotate, tap a pin to pick a country
    let sx = 0;
    let sy = 0;
    let sl = 0;
    let sp = 0;
    let moved = 0;
    let lastX = 0;
    let lastT = 0;
    const down = (e: PointerEvent) => {
      const s = state.current;
      s.dragging = true;
      s.target = null;
      s.vx = 0;
      sx = lastX = e.clientX;
      sy = e.clientY;
      sl = s.lambda;
      sp = s.phi;
      moved = 0;
      lastT = performance.now();
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const s = state.current;
      if (!s.dragging) return;
      const k = 180 / (size * 0.78 * Math.PI);
      moved = Math.max(moved, Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy));
      s.lambda = sl + (e.clientX - sx) * k * 1.1;
      s.phi = Math.max(-70, Math.min(70, sp - (e.clientY - sy) * k * 1.1));
      const nt = performance.now();
      if (nt > lastT) s.vx = ((e.clientX - lastX) * k * 1.1) / (nt - lastT);
      lastX = e.clientX;
      lastT = nt;
    };
    const up = (e: PointerEvent) => {
      const s = state.current;
      s.dragging = false;
      s.pauseUntil = performance.now() + 2500;
      if (moved < 6) {
        s.vx = 0;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        let best: string | null = null;
        let bestD = 22;
        for (const p of pinsRef.current) {
          if (!frontOf(p.lon, p.lat)) continue;
          const xy = projection([p.lon, p.lat]);
          if (!xy) continue;
          const d = Math.hypot(xy[0] - x, xy[1] - y);
          if (d < bestD) { bestD = d; best = p.id; }
        }
        if (best) pickRef.current(best);
      }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
    // the pins list is constant for the page, so the scene is built once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="globe-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} className="globe-canvas" role="img" aria-label="A rotating globe. Drag it to turn it. Highlighted countries are marked with pins." />
    </div>
  );
}
