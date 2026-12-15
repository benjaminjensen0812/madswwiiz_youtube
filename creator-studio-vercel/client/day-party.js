function showDayParty(period) {
  if (document.querySelector('.dayParty')) return;
  const party = document.createElement('dialog');
  party.className = 'dayParty';
  party.setAttribute('aria-label', period === 'week' ? '100 % · Ugens opgaver er klaret!' : '100 % · Dagens opgaver er klaret!');
  party.innerHTML = `
    <canvas class="dayPartySky" aria-hidden="true"></canvas>
    <div class="dayPartyCharacter">
      <div class="dayPartyPercent" aria-hidden="true"><span>1</span><span>0</span><span>0</span><span>%</span></div>
      <canvas class="dayPartyCapy" width="360" height="640" role="img" aria-label="En dansende capybara"></canvas>
    </div>
    <video class="dayPartyVideo" src="/day-victory-cutout.mp4" playsinline preload="auto" aria-hidden="true"></video>
    <button type="button" class="dayPartyClose" aria-label="Luk fejring" autofocus>×</button>
    <button type="button" class="dayPartyPlay" hidden>Afspil fejring</button>
    <p class="dayPartyError" role="status" hidden>Videoen kunne ikke indlæses.</p>`;
  const video = party.querySelector('video');
  const replay = party.querySelector('.dayPartyPlay');
  const volume = StudioAudio.getVolume();
  video.muted = volume === 0;
  video.volume = volume;

  async function play() {
    replay.hidden = true;
    try {
      await video.play();
    } catch {
      if (party.open && !video.error) replay.hidden = false;
    }
  }
  party.querySelector('.dayPartyClose').onclick = () => party.close();
  replay.onclick = play;
  video.addEventListener('ended', () => party.close());
  video.addEventListener('error', () => {
    replay.hidden = true;
    party.querySelector('.dayPartyError').hidden = false;
  });
  party.addEventListener('close', () => {
    video.pause();
    stopEffects();
    stopCapy();
    party.remove();
  }, {once: true});

  document.body.append(party);
  party.showModal();
  const stopEffects = startDayPartyEffects(party.querySelector('.dayPartySky'));
  const stopCapy = drawPartyCapy(video, party.querySelector('.dayPartyCapy'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) replay.hidden = false;
  else play();
}

function drawPartyCapy(video, canvas) {
  const ctx = canvas.getContext('2d');
  const packed = document.createElement('canvas');
  const {width, height} = canvas;
  packed.width = width * 2;
  packed.height = height;
  const source = packed.getContext('2d', {willReadFrequently: true});
  if (!ctx || !source) return () => {};
  let frame;
  let lastTime = -1;
  const videoFrames = typeof video.requestVideoFrameCallback === 'function';
  const schedule = () => videoFrames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  function draw() {
    if (video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      source.drawImage(video, 0, 0, packed.width, height);
      const colors = source.getImageData(0, 0, width, height);
      const mask = source.getImageData(width, 0, width, height).data;
      for (let i = 0; i < mask.length; i += 4) {
        colors.data[i + 3] = Math.max(0, Math.min(255, (mask[i] - 8) * 255 / 239));
      }
      ctx.putImageData(colors, 0, 0);
    }
    frame = schedule();
  }
  frame = schedule();
  return () => {
    if (videoFrames) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
  };
}

function startDayPartyEffects(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const palette = ['#ff436c', '#ffd569', '#6ff7db', '#b891ff', '#ff9d49', '#ffefff'];
  let width, height, frame;
  const particles = [];
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  };
  const burst = (x, y) => {
    const color = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 42; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 230;
      particles.push({x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.65 + Math.random() * 0.65, color});
    }
  };
  const fireworks = [[0, .18, .30], [.18, .81, .25], [.46, .32, .58], [.72, .68, .48], [1.15, .1, .66], [1.4, .9, .65], [1.7, .44, .18], [2.1, .75, .22], [2.6, .21, .24]];
  let index = 0;
  const confetti = Array.from({length: 175}, (_, i) => ({
    x: Math.random(), y: Math.random() * 1.45 - .38, speed: .09 + Math.random() * .29,
    turn: Math.random() * 7, color: palette[i % palette.length],
  }));
  const start = performance.now();
  let last = start;
  function animate(now) {
    const elapsed = (now - start) / 1000;
    const dt = Math.min((now - last) / 1000, .035);
    last = now;
    ctx.clearRect(0, 0, width, height);
    while (index < fireworks.length && elapsed >= fireworks[index][0]) {
      const [, x, y] = fireworks[index++];
      burst(x * width, y * height);
    }
    for (const bit of confetti) {
      ctx.save();
      ctx.translate(bit.x * width + Math.sin(elapsed * 3 + bit.turn) * 32, ((bit.y + elapsed * bit.speed) % 1.18) * height);
      ctx.rotate(bit.turn + elapsed * 3);
      ctx.fillStyle = bit.color;
      ctx.fillRect(-3, -5, 5, 10);
      ctx.restore();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const spark = particles[i];
      spark.life -= dt;
      if (spark.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = spark.color;
      ctx.globalAlpha = Math.min(1, spark.life * 2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * .045, spark.y - spark.vy * .045);
      ctx.stroke();
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 120 * dt;
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(animate);
  }
  resize();
  window.addEventListener('resize', resize);
  frame = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  };
}
