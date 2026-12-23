// Every sound is made here, no files.
function play(ac, name, t, out = ac.destination) {
  const tone = (f, at, len, vol, type = 'triangle', to = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + len); g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len + 0.02); };
  if (name === 'step') tone(150, 0, 0.06, 0.05, 'sine', 80);
  if (name === 'roll') tone(95, 0, 0.09, 0.05, 'triangle', 120);
  if (name === 'count') tone(660, 0, 0.12, 0.1);
  if (name === 'go') { tone(523, 0, 0.14, 0.13); tone(784, 0.13, 0.3, 0.13); }
  if (name === 'creak') tone(310, 0, 0.2, 0.05, 'sawtooth', 210);
  if (name === 'heart') { tone(70, 0, 0.12, 0.3, 'sine', 45); tone(62, 0.17, 0.14, 0.22, 'sine', 40); }
  if (name === 'found') { tone(988, 0, 0.09, 0.14, 'square'); tone(740, 0.1, 0.09, 0.12, 'square'); tone(1175, 0.2, 0.35, 0.14, 'square', 1190); }
  if (name === 'safe') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.28, 0.12));
  if (name === 'off') { tone(1500, 0, 0.03, 0.12, 'square'); tone(180, 0.03, 0.5, 0.1, 'sine', 60); }
}
