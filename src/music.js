// 背景音樂：以 Web Audio 即時合成的五聲音階小調，為本專案新編，不含任何現成錄音或曲目
let ctx, master, timer, step = 0;
const SCALE = [220, 246.94, 293.66, 329.63, 392, 440, 493.88];
const TUNE = [2, null, 3, 5, null, 3, 2, null, 0, null, 2, 1, null, null, 0, null, 3, null, 5, 6, null, 5, 3, null, 2, 3, null, 1, 2, null, null, null];

function pluck(freq, level) {
    const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 1.7);
}

export function setMusic(on) {
    clearInterval(timer);
    if (!on) { ctx?.suspend(); return; }
    if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.16;
        master.connect(ctx.destination);
    }
    ctx.resume();
    timer = setInterval(() => {
        const note = TUNE[step % TUNE.length];
        if (note !== null) pluck(SCALE[note], 0.8);
        if (step % 8 === 0) pluck(SCALE[(step / 8) % 2 ? 1 : 0] / 2, 0.55);
        step++;
    }, 420);
}
