const canvas = document.getElementById('art');
const ctx = canvas.getContext('2d');
const breathHint = document.getElementById('breathHint');
const threadSound = document.getElementById('threadSound');
const soundToggle = document.getElementById('soundToggle');
let soundOn = true;


function playThreadSound(speed) {
  if (!soundOn) return;
  threadSound.currentTime = 0;
  threadSound.volume = 0.45;
  threadSound.playbackRate = speed;
  threadSound.play().catch(function(error) {
    console.log('Audio could not play:', error);
  });
}

function toggleSound() {
  soundOn = !soundOn;
  if (soundOn) {
    soundToggle.textContent = 'Sound on';
    soundToggle.setAttribute('aria-pressed', 'true');
  } else {
    soundToggle.textContent = 'Sound off';
    soundToggle.setAttribute('aria-pressed', 'false');
    threadSound.pause();
    threadSound.currentTime = 0;
  }
}
soundToggle.addEventListener('click', toggleSound);

const knots = [];
const threads = [];
const redColors = ['#963b34aa', '#b9534496', '#842a28af', '#c37b6199'];
const threadCount = 17;
let width, height, size;
let activeKnot = null;
let pressStart = 0;
let holding = false;
let inputType = '';
let time = 0;
let previousTime = 0;
let slack = 1;


for (let i = 0; i < threadCount; i++) {
  threads.push({
    phase: Math.random() * Math.PI * 2,
    speed: 0.18 + Math.random() * 0.35,
    wave: 4 + Math.random() * 4,
    color: redColors[i % redColors.length]
  });
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  size = Math.min(width, height);
  canvas.width = width;
  canvas.height = height;
}
resize();
window.addEventListener('resize', resize);


function threadY(i, u) {
  const thread = threads[i];
  return height * (0.13 + 0.74 * i / (threadCount - 1))
    + size * slack * 0.13 * Math.sin(u * thread.wave + time * thread.speed + thread.phase)
    + size * slack * 0.055 * Math.sin(u * 9 - time * 0.3 + thread.phase);
}


function closestThread(x, y) {
  let closest = 0;
  for (let i = 1; i < threadCount; i++) {
    if (Math.abs(threadY(i, x / width) - y) < Math.abs(threadY(closest, x / width) - y)) {
      closest = i;
    }
  }
  return closest;
}

function startPress(x, y, type) {
  if (holding) return;
  const now = Date.now();
  activeKnot = null;

  for (let i = knots.length - 1; i >= 0; i--) {
    const knot = knots[i];
    const dx = x - knot.x * width;
    const dy = y - knot.y * height;
    if (dx * dx + dy * dy < size * size * 0.0289 && !knot.releasing) {
      activeKnot = knot;
      break;
    }
  }

  if (activeKnot === null) {
    activeKnot = {
      x: x / width,
      y: y / height,
      thread: closestThread(x, y),
      phase: Math.random() * Math.PI * 2,
      tilt: (Math.random() - 0.5) * 0.7,
      strength: 0,
      tension: 0.12,
      target: 0.12,
      taps: 0,
      lastTap: now,
      air: 0,
      releasing: false
    };
    knots.push(activeKnot);
    playThreadSound(1.65);
  }
  pressStart = now;
  holding = true;
  inputType = type;
}

function endPress() {
  if (!holding) return;
  const now = Date.now();
  const knot = activeKnot;
  if (now - pressStart >= 350) {
    knot.releasing = true;
    playThreadSound(0.62);
  } else {

    knot.taps++;
    if (knot.taps > 1) {
      playThreadSound(1.65);
      if (now - knot.lastTap < 450) knot.target += 0.18;
      else knot.target += 0.07;
      if (knot.target > 1) knot.target = 1;
    }
    knot.lastTap = now;
  }
  holding = false;
  activeKnot = null;
  inputType = '';
}

function cancelPress() {
  if (holding) activeKnot.air = 0;
  holding = false;
  activeKnot = null;
  inputType = '';
}

canvas.addEventListener('pointerdown', function(event) {
  if (event.button === 0 && event.isPrimary) {
    if (event.pointerType === 'touch') event.preventDefault();
    startPress(event.clientX, event.clientY, 'pointer');
  }
});
canvas.addEventListener('contextmenu', function(event) {
  event.preventDefault();
});
window.addEventListener('pointerup', function(event) {
  if (event.isPrimary && inputType === 'pointer') endPress();
});
window.addEventListener('pointercancel', function() {
  if (inputType === 'pointer') cancelPress();
});
window.addEventListener('blur', cancelPress);

canvas.addEventListener('keydown', function(event) {
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) startPress(width / 2, height / 2, 'keyboard');
  }
});
canvas.addEventListener('keyup', function(event) {
  if (event.code === 'Space' && inputType === 'keyboard') endPress();
});
canvas.addEventListener('blur', function() {
  if (inputType === 'keyboard') cancelPress();
});

function update(seconds) {
  let load = 0;
  for (let i = knots.length - 1; i >= 0; i--) {
    const knot = knots[i];
    if (knot.releasing) {
      knot.strength = Math.max(0, knot.strength - seconds * 0.40);
      knot.tension = Math.max(0, knot.tension - seconds * 0.38);
      knot.air = Math.max(0, knot.air - seconds * 0.45);
      if (knot.strength === 0) {
        knots.splice(i, 1);
        continue;
      }
    } else {
      knot.strength = Math.min(1, knot.strength + seconds * 2.2);
      knot.tension += (knot.target - knot.tension) * seconds * 8;
      if (holding && activeKnot === knot && Date.now() - pressStart >= 350) {
        knot.air = Math.min(1, knot.air + seconds * 0.48);
      }
    }
    load += knot.strength;
  }

  const targetSlack = 1 / (1 + load * 0.6);
  slack += (targetSlack - slack) * seconds * 3;
  time += seconds * (0.25 + 0.75 * slack);
}

function drawThread(i) {
  const thread = threads[i];
  const steps = Math.ceil(width / 0.75) + 100;
  ctx.beginPath();
  for (let step = 0; step <= steps; step++) {
   
    const u = -0.12 + 1.24 * step / steps;
    let x = u * width + size * slack * 0.065 * Math.sin(u * 13 + thread.phase + time * thread.speed);
    let y = threadY(i, u);

    for (let j = 0; j < knots.length; j++) {
      const knot = knots[j];
      const rank = i - knot.thread;
      const reach = size * 0.23;
      const d = (u * width - knot.x * width) / reach;
      if (Math.abs(rank) > 2 || Math.abs(d) >= 2) continue;


      let pull = 1;
      if (Math.abs(d) > 1) {
        pull = (1 + Math.cos((Math.abs(d) - 1) * Math.PI)) / 2;
      }
      pull *= knot.strength;
      const radius = size * (0.150 - 0.088 * knot.tension);
      const cx = knot.x * width;
      const cy = knot.y * height;

      if (rank === 0) {
      
        const inside = Math.max(-1, Math.min(1, d));
        const progress = (inside + 1) / 2;
        const envelope = Math.sin(progress * Math.PI);
        const turn = (1 - Math.cos(progress * Math.PI)) / 2;
        const angle = Math.PI + turn * 19 * Math.PI;

    
        const loopRadius = radius * (0.63
          + envelope * (0.30 * Math.sin(angle * 0.37 + knot.phase)
          + 0.16 * Math.cos(angle * 0.21 - knot.phase)));
        const centreX = radius * (0.24 * inside
          + 0.70 * envelope * Math.sin(angle * 0.29 + knot.phase));
        const centreY = radius * 0.63 * envelope * Math.cos(angle * 0.23 + knot.phase);
        const loopX = centreX + loopRadius * Math.cos(angle);
        const loopY = centreY + loopRadius * (0.82 * Math.sin(angle)
          + 0.22 * envelope * Math.sin(angle * 1.7 + knot.phase));

      
        const tail = (d - inside) * reach;
        const targetX = cx + loopX + tail;
        const targetY = cy + loopY + loopX * knot.tilt;
        x += (targetX - x) * pull;
        y += (targetY - y) * pull;
      } else {
      
        const bend = (1 + Math.cos(d * Math.PI / 2)) / 2;
        const targetY = cy + rank * radius * 0.48
          + radius * 0.24 * Math.sin(d * 3 + thread.phase + rank) * bend;
        y += (targetY - y) * bend * knot.strength * 0.90;
        x += radius * 0.12 * Math.sin(d * 3 + thread.phase) * bend * knot.strength;
      }
    }
    if (step === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = thread.color;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawBubble(knot) {
  if (knot.air <= 0) return;
  const cx = knot.x * width;
  const cy = knot.y * height;
  const radius = size * (0.025 + 0.25 * knot.air);
  const opacity = Math.min(1, knot.air * 3);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.globalAlpha = opacity * 0.16;
  ctx.fillStyle = '#f8f5ed';
  ctx.fill();

  ctx.restore();


  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#a6b5a9';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.96, 3.65, 4.65);
  ctx.strokeStyle = '#fffdf7';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function updateBreathHint() {
  let message = '';
  if (knots.length > 0) message = 'Your breath is always there for you.';
  for (let i = 0; i < knots.length; i++) {
    if (knots[i].releasing) message = 'Let go.';
  }
  if (holding && Date.now() - pressStart >= 350) {
    message = 'Breathe in.';
  }
  if (message !== '') {
    if (breathHint.textContent !== message) breathHint.textContent = message;
    breathHint.style.opacity = '1';
  } else {
    breathHint.style.opacity = '0';
  }
}

function animate(timestamp) {
  if (previousTime === 0) previousTime = timestamp;
  const seconds = Math.min(0.05, (timestamp - previousTime) / 1000);
  previousTime = timestamp;
  update(seconds);
  updateBreathHint();
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < threadCount; i++) drawThread(i);
  for (let i = 0; i < knots.length; i++) drawBubble(knots[i]);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
