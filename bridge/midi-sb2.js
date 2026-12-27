// Pioneer DDJ-SB2 through Web MIDI. Uses the page's own post(), press(), setAnalog(), turnTicks() and onPanel.
// MIDI numbers as in Mixxx's DDJ-SB2 mapping. Decks 1 and 2 only: the RX3 has two. Controller LEDs are not driven.
(() => {
  if (!navigator.requestMIDIAccess) return console.warn("SB2: this window has no Web MIDI");
  const TEMPO_SIGN = 1;                  // set to -1 if the tempo slider works backwards
  const TICKS_PER_SEC = 720 / 1.8;       // jog ticks per second at normal speed (720 a turn, 33 1/3 rpm)
  const DECK = { 0x0b: 0x4101, 0x47: 0x4101, 0x0c: 0x4102, 0x48: 0x4102, 0x58: 0x4112, 0x5c: 0x4112,
    0x3f: 0x4103, 0x17: 0x4104, 0x4e: 0x4110, 0x1a: 0x4108, 0x60: 0x4107, 0x54: 0x5020, 0x36: 0x4306, 0x35: 0x4306 };
  const PER_CH = { 0x04: 0x5019, 0x07: 0x501a, 0x0b: 0x501b, 0x0f: 0x501c, 0x13: 0x501e };
  const MODES = { 0x00: 0x4113, 0x10: 0x4114, 0x50: 0x4115, 0x30: 0x4116 };   // hot cue, beat loop, slip loop, beat jump
  const LOOP = [0x410c, 0x410d, 0x410e, null, null, null, null, null];          // manual loop: in, out, exit
  const msb = {}, mode = {}, ticks = [0, 0], moving = [false, false];

  const hold = (key, ch, down) => press([[key, ch]], down ? 0 : 2);
  const tap = (key, ch) => { hold(key, ch, true); setTimeout(() => hold(key, ch, false), 100); };
  const move = (key, ch, v) => { setAnalog([[key, ch]], v); onPanel[`${key}.${ch}`]?.([0, v]); };

  function pad(ch, note, down) {
    const bank = note & 0x70, n = note & 7;
    if (bank === 0x20) { if (LOOP[n]) hold(LOOP[n], ch, down); return; }
    if (bank === 0x40) return pad(ch, n, down);                        // shifted hot cue: SHIFT is already held
    if (!MODES[bank]) return;
    if (down && mode[ch] !== bank) { mode[ch] = bank; tap(MODES[bank], ch); }
    hold(0x4117 + n, ch, down);
  }

  // 14-bit controls send the coarse half first (cc), then the fine half (cc + 0x20)
  function analog(status, cc, value) {
    if (cc < 0x20) { msb[status << 8 | cc] = value; return; }
    const coarse = cc - 0x20, hi = msb[status << 8 | coarse];
    if (hi === undefined) return;
    const v = (hi << 7 | value) / 16383, deck = (status & 15) + 1;
    if (status === 0xb6) {
      if (coarse === 0x1f) move(0x6017, 0, v);
      else if (coarse === 0x05) move(0x4405, 0, v);
      else if (coarse === 0x17 || coarse === 0x18) move(0x509d, coarse - 0x16, v);
    } else if (deck <= 2) {
      if (coarse === 0x00) move(0x4109, deck, TEMPO_SIGN * (v * 2 - 1));
      else if (PER_CH[coarse]) move(PER_CH[coarse], deck, v);
    }
  }

  function message({ data: [status, d1, d2] }) {
    const type = status & 0xf0, chan = status & 15, down = type === 0x90 && d2 > 0;
    if (type === 0x90 || type === 0x80) {
      if (chan < 2 && DECK[d1]) hold(DECK[d1], chan + 1, down);
      else if (chan === 7 || chan === 8) pad(chan - 6, d1, down);
      else if (chan === 6) {
        if (d1 === 0x46 || d1 === 0x47) hold(0x4311, d1 - 0x45, down);      // LOAD
        else if (d1 === 0x41) hold(0x420c, 0, down);                        // selector press
        else if (d1 === 0x42) hold(0x420d, 0, down);                        // SHIFT + press = BACK
      }
    } else if (type === 0xb0) {
      if (chan === 6 && (d1 === 0x40 || d1 === 0x64)) return turnTicks(0x420c, 0, d2 < 64 ? d2 : d2 - 128);
      if (chan < 2 && [0x21, 0x22, 0x23, 0x1f, 0x26].includes(d1)) { ticks[chan] += d2 - 64; return; }
      analog(status, d1, d2);
    }
  }

  let last = performance.now();
  setInterval(() => {
    const t = performance.now(), dt = Math.max(.005, (t - last) / 1000); last = t;
    for (const i of [0, 1]) {
      if (!ticks[i] && !moving[i]) continue;
      const speed = Math.max(-20, Math.min(20, ticks[i] / (TICKS_PER_SEC * dt)));
      post("/api/jog", { ch: i + 1, speed }, "j" + (i + 1));
      moving[i] = ticks[i] !== 0; ticks[i] = 0;
    }
  }, 20);

  navigator.requestMIDIAccess().then(access => {
    const attach = () => access.inputs.forEach(p => { if (/DDJ-SB2/i.test(p.name)) { p.onmidimessage = message; console.log("SB2 connected:", p.name); } });
    access.onstatechange = attach; attach();
  }).catch(e => console.warn("SB2: MIDI not allowed", e));
})();
