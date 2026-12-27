// Coordinates in the 1600 × 1066 photograph. Only the spray needs a canvas.
const crop = { x: 940, y: 625 };
const image = document.querySelector<HTMLImageElement>('.cover-scene img')!;
const canvas = document.querySelector<HTMLCanvasElement>('.cover-scene canvas')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function positionSpray() {
  const { width, height } = image.getBoundingClientRect();
  const [x, y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
  const ratio = image.naturalWidth / image.naturalHeight;
  const w = Math.max(width, height * ratio);
  const h = w / ratio;
  const sx = w / 1600, sy = h / 1066;
  canvas.style.left = ((width - w) * x / 100 + crop.x * sx) + 'px';
  canvas.style.top = ((height - h) * y / 100 + crop.y * sy) + 'px';
  canvas.style.width = canvas.width * sx + 'px';
  canvas.style.height = canvas.height * sy + 'px';
}

function animate(ctx: CanvasRenderingContext2D) {
  // Project each nozzle's circular spray onto the tilted surface of the pond.
  // The rear fountain has distinct fans, while the near one forms a continuous ring.
  function spray(x: number, y: number, radius: number, count: number, fans: number) {
    return Array.from({length: count}, (_, i) => {
      const angle = Math.PI * 2 * (i % fans) / fans + (Math.random() - .5) * .34;
      const reach = radius * (.92 + Math.random() * .16);
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach * .385 + dx * .1 + 11;
      return {
        x: x - crop.x, y: y - crop.y, dx, dy,
        lift: radius * (.17 + Math.random() * .13),
        phase: Math.random(), speed: .72 + Math.random() * .28,
        size: .7 + Math.random() * 1.6,
      };
    });
  }
  const drops = [...spray(1170, 811, 183, 2800, 96), ...spray(1348, 744, 154, 1900, 10)];
  // Batch similar droplets so one frame only needs three strokes.
  const layers = [
    { drops: drops.filter(d => d.size < 1.14), color: 'rgba(91,107,100,.18)', width: .58 },
    { drops: drops.filter(d => d.size >= 1.14 && d.size < 1.8), color: 'rgba(255,255,252,.35)', width: .92 },
    { drops: drops.filter(d => d.size >= 1.8), color: 'rgba(255,255,252,.43)', width: 1.26 },
  ];
  ctx.fillStyle = 'rgba(255,255,248,.64)';
  let last = 0, frame = 0;
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 25) return;
    last = now;
    const time = now / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pressure = 1 + .045 * Math.sin(time * 1.7) + .03 * Math.sin(time * 2.9);
    for (const layer of layers) {
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = layer.width;
      ctx.beginPath();
      for (const d of layer.drops) {
        const t = (d.phase + time * d.speed) % 1;
        const height = d.lift * pressure;
        if (t < .84) {
          // Short streaks follow the tangent of each ballistic arc.
          const u = t / .84;
          const x = d.x + d.dx * u;
          const y = d.y + d.dy * u - 4 * height * u * (1 - u);
          ctx.moveTo(x, y);
          ctx.lineTo(x + d.dx * .019, y + (d.dy - 4 * height * (1 - 2 * u)) * .019);
        } else {
          // Each drop scatters briefly where it hits the water.
          const u = (t - .84) / .16;
          const x = d.x + d.dx * (1 + .045 * u);
          const y = d.y + d.dy - 5 * d.size * u * (1 - u);
          ctx.fillRect(x, y, d.size * (1 + u), d.size * (1 - u));
        }
      }
      ctx.stroke();
    }
  }

  let visible = false;
  function update() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !reduced.matches && image.naturalWidth) {
      frame = requestAnimationFrame(draw);
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  new ResizeObserver(() => {
    if (image.naturalWidth) positionSpray();
  }).observe(image);
  image.addEventListener('load', () => { positionSpray(); update(); });
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  if (image.naturalWidth) positionSpray();
}

const context = canvas.getContext('2d');
if (context && 'IntersectionObserver' in window && 'ResizeObserver' in window) animate(context);
