import { getCustomSound } from "./customSoundsDb";

export async function playAlarmSound(
  ctx: AudioContext,
  soundId: string,
  onSourceCreated?: (source: AudioBufferSourceNode) => void
) {
  const now = ctx.currentTime;
  
  // If it's a custom imported sound
  if (soundId && soundId.startsWith("custom_")) {
    try {
      const record = await getCustomSound(soundId);
      if (record && record.data) {
        // Decode the stored audio ArrayBuffer
        const bufferCopy = record.data.slice(0); // slice to avoid mutating stored buffer
        const audioBuffer = await ctx.decodeAudioData(bufferCopy);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        
        const gainNode = ctx.createGain();
        // BOOST VOLUME: Set gain to 1.0 (Full volume) for custom uploaded audio as requested!
        gainNode.gain.setValueAtTime(1.0, ctx.currentTime);
        
        source.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        source.start(0);
        
        if (onSourceCreated) {
          onSourceCreated(source);
        }
        return source;
      }
    } catch (err) {
      console.error("Failed to decode and play custom sound from IndexedDB:", err);
    }
  }

  // Helper to play simple pluck
  const pluck = (freq: number, delay: number, dur: number, type: OscillatorType = "sine", volume = 0.2) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    gain.gain.setValueAtTime(0, now + delay);
    // BOOST VOLUME: Boost original volume parameter to maximum safe level (up to 1.0)
    const boostedVolume = Math.min(1.0, volume * 3.5);
    gain.gain.linearRampToValueAtTime(boostedVolume, now + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.05);
  };

  // Helper to play pitch sweep
  const sweep = (startFreq: number, endFreq: number, delay: number, dur: number, type: OscillatorType = "sine", volume = 0.2) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now + delay);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + dur);
    gain.gain.setValueAtTime(0, now + delay);
    // BOOST VOLUME: Boost original volume parameter to maximum safe level (up to 1.0)
    const boostedVolume = Math.min(1.0, volume * 3.5);
    gain.gain.linearRampToValueAtTime(boostedVolume, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.05);
  };


  switch (soundId) {
    case "tutu": {
      pluck(980, 0, 0.15, "square", 0.3);
      pluck(980, 0.22, 0.15, "square", 0.3);
      break;
    }
    case "digital_blip": {
      pluck(1800, 0, 0.08, "sine", 0.35);
      break;
    }
    case "fire_alarm": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.linearRampToValueAtTime(1200, now + 0.15);
      osc.frequency.linearRampToValueAtTime(800, now + 0.3);
      osc.frequency.linearRampToValueAtTime(1200, now + 0.45);
      osc.frequency.linearRampToValueAtTime(800, now + 0.6);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.8, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.7);
      break;
    }
    case "dial_tone": {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.frequency.setValueAtTime(350, now);
      osc2.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.75, now + 0.02);
      gain.gain.setValueAtTime(0.75, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.65);
      osc2.stop(now + 0.65);
      break;
    }
    case "clock_tick": {
      pluck(3000, 0, 0.02, "triangle", 0.4);
      break;
    }
    case "morse_sos": {
      pluck(1000, 0.00, 0.06, "sine", 0.3);
      pluck(1000, 0.12, 0.06, "sine", 0.3);
      pluck(1000, 0.24, 0.06, "sine", 0.3);
      pluck(1000, 0.40, 0.18, "sine", 0.3);
      pluck(1000, 0.64, 0.18, "sine", 0.3);
      pluck(1000, 0.88, 0.18, "sine", 0.3);
      pluck(1000, 1.12, 0.06, "sine", 0.3);
      pluck(1000, 1.24, 0.06, "sine", 0.3);
      pluck(1000, 1.36, 0.06, "sine", 0.3);
      break;
    }
    case "fast_panic": {
      pluck(1200, 0.00, 0.08, "square", 0.35);
      pluck(1200, 0.12, 0.08, "square", 0.35);
      pluck(1200, 0.24, 0.08, "square", 0.35);
      pluck(1200, 0.36, 0.08, "square", 0.35);
      break;
    }
    case "electric_buzz": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(60, now);
      filter.type = "highpass";
      filter.frequency.setValueAtTime(400, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.9, now + 0.02);
      gain.gain.setValueAtTime(0.9, now + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.55);
      break;
    }
    case "heartbeat": {
      pluck(70, 0.00, 0.2, "sine", 0.6);
      pluck(70, 0.25, 0.2, "sine", 0.6);
      break;
    }
    case "metallic_clang": {
      pluck(320, 0.0, 0.6, "triangle", 0.3);
      pluck(495, 0.0, 0.5, "sine", 0.25);
      pluck(712, 0.0, 0.4, "sine", 0.2);
      pluck(1205, 0.0, 0.25, "sine", 0.15);
      break;
    }
    case "chime": {
      pluck(523.25, 0, 0.6, "sine", 0.25);
      pluck(659.25, 0.12, 0.6, "sine", 0.25);
      pluck(783.99, 0.24, 0.6, "sine", 0.25);
      pluck(1046.50, 0.36, 0.8, "sine", 0.25);
      break;
    }
    case "resonance": {
      pluck(220, 0, 1.8, "sine", 0.4);
      pluck(110, 0, 1.8, "sine", 0.25);
      pluck(330, 0, 1.8, "sine", 0.15);
      pluck(440, 0, 1.8, "sine", 0.1);
      break;
    }
    case "sub_gong": {
      pluck(110, 0.0, 2.5, "sine", 0.5);
      pluck(165, 0.02, 2.2, "sine", 0.25);
      break;
    }
    case "zen_ting": {
      pluck(1500, 0.0, 3.0, "sine", 0.35);
      pluck(2200, 0.01, 2.5, "sine", 0.15);
      break;
    }
    case "morning": {
      sweep(600, 900, 0.0, 0.4, "sine", 0.25);
      sweep(700, 1000, 0.15, 0.4, "sine", 0.2);
      break;
    }
    case "water_drop": {
      sweep(300, 1600, 0.0, 0.18, "sine", 0.3);
      break;
    }
    case "breeze": {
      try {
        const bufferSize = ctx.sampleRate * 1.5;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(200, now + 1.2);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.85, now + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 1.5);
      } catch (err) {
        pluck(440, 0, 1.2, "sine", 0.2);
      }
      break;
    }
    case "woodblock": {
      pluck(880, 0.0, 0.08, "triangle", 0.35);
      pluck(1200, 0.0, 0.05, "sine", 0.15);
      break;
    }
    case "harmonic_bell": {
      pluck(880, 0.0, 1.6, "sine", 0.3);
      pluck(1320, 0.0, 1.2, "sine", 0.2);
      pluck(1760, 0.0, 0.9, "sine", 0.1);
      break;
    }
    case "wind_chime": {
      pluck(783.99, 0.0, 0.8, "sine", 0.15);
      pluck(987.77, 0.15, 0.8, "sine", 0.15);
      pluck(1174.66, 0.3, 0.8, "sine", 0.15);
      pluck(1567.98, 0.45, 0.8, "sine", 0.15);
      break;
    }
    case "radar": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.linearRampToValueAtTime(1000, now + 0.3);
      osc.frequency.linearRampToValueAtTime(600, now + 0.6);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.75, now + 0.05);
      gain.gain.linearRampToValueAtTime(0.75, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
      break;
    }
    case "pulsar": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.7, now + 0.05);
      gain.gain.setValueAtTime(0.7, now + 0.15);
      gain.gain.setValueAtTime(0.01, now + 0.2);
      gain.gain.linearRampToValueAtTime(0.7, now + 0.25);
      gain.gain.setValueAtTime(0.7, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.55);
      break;
    }
    case "space_sweep": {
      sweep(150, 1800, 0, 0.9, "sawtooth", 0.12);
      break;
    }
    case "laser_zap": {
      sweep(2000, 100, 0, 0.22, "sawtooth", 0.25);
      break;
    }
    case "sonar": {
      pluck(1200, 0, 1.2, "sine", 0.35);
      pluck(1200, 0.4, 0.8, "sine", 0.15);
      break;
    }
    case "computer_glitch": {
      pluck(800, 0.0, 0.05, "square", 0.2);
      pluck(1200, 0.06, 0.05, "square", 0.2);
      pluck(400, 0.12, 0.05, "square", 0.2);
      pluck(1600, 0.18, 0.05, "square", 0.2);
      pluck(1000, 0.24, 0.1, "square", 0.2);
      break;
    }
    case "cosmic_whistle": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.setValueAtTime(800, now + 0.1);
      osc.frequency.linearRampToValueAtTime(1100, now + 0.3);
      osc.frequency.linearRampToValueAtTime(800, now + 0.5);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.75, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
      break;
    }
    case "supernova": {
      sweep(100, 1200, 0.0, 1.2, "sawtooth", 0.15);
      sweep(50, 400, 0.0, 1.2, "triangle", 0.3);
      break;
    }
    case "echo_ping": {
      pluck(1500, 0.0, 0.8, "sine", 0.3);
      pluck(1500, 0.2, 0.6, "sine", 0.15);
      pluck(1500, 0.4, 0.4, "sine", 0.08);
      pluck(1500, 0.6, 0.2, "sine", 0.04);
      break;
    }
    case "sub_bass_drop": {
      sweep(150, 25, 0.0, 1.2, "sine", 0.6);
      break;
    }
    case "vibrato_whine": {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, now);
        for (let i = 0; i < 20; i++) {
          const time = now + i * 0.05;
          const offset = Math.sin(i * 1.5) * 35;
          osc.frequency.setValueAtTime(440 + offset, time);
        }
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.85, now + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.05);
      } catch (err) {
        pluck(440, 0, 1.0, "sine", 0.2);
      }
      break;
    }
    case "ufo_beam": {
      sweep(400, 800, 0.0, 0.3, "triangle", 0.2);
      sweep(800, 400, 0.3, 0.3, "triangle", 0.2);
      sweep(400, 800, 0.6, 0.3, "triangle", 0.2);
      break;
    }
    case "frequency_scanner": {
      sweep(200, 3000, 0, 1.1, "sine", 0.25);
      break;
    }
    case "retro": {
      const playPluck = (freq: number, delay: number) => {
        pluck(freq, delay, 0.12, "triangle", 0.25);
      };
      const notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63];
      notes.forEach((freq, idx) => playPluck(freq, idx * 0.08));
      break;
    }
    case "game_jump": {
      sweep(150, 900, 0, 0.15, "triangle", 0.3);
      break;
    }
    case "game_over": {
      pluck(392.00, 0.0, 0.2, "triangle", 0.25);
      pluck(349.23, 0.2, 0.2, "triangle", 0.25);
      pluck(311.13, 0.4, 0.2, "triangle", 0.25);
      pluck(246.94, 0.6, 0.5, "triangle", 0.25);
      break;
    }
    case "synthesizer_wave": {
      pluck(293.66, 0, 1.0, "sawtooth", 0.12);
      pluck(440.00, 0, 1.0, "sawtooth", 0.12);
      pluck(587.33, 0, 1.0, "sine", 0.15);
      break;
    }
    case "electro_shimmer": {
      pluck(1200, 0.0, 0.05, "sine", 0.15);
      pluck(1500, 0.05, 0.05, "sine", 0.15);
      pluck(1800, 0.10, 0.05, "sine", 0.15);
      pluck(2200, 0.15, 0.05, "sine", 0.15);
      break;
    }
    case "sparkle": {
      pluck(1046.50, 0.0, 0.15, "triangle", 0.2);
      pluck(1318.51, 0.04, 0.15, "triangle", 0.18);
      pluck(1567.98, 0.08, 0.15, "triangle", 0.15);
      pluck(2093.00, 0.12, 0.25, "triangle", 0.12);
      break;
    }
    case "harpsichord": {
      pluck(261.63, 0, 0.3, "triangle", 0.25);
      pluck(392.00, 0.02, 0.28, "triangle", 0.2);
      pluck(523.25, 0.04, 0.25, "triangle", 0.15);
      break;
    }
    case "laser_bounce": {
      sweep(800, 200, 0.0, 0.1, "sawtooth", 0.2);
      sweep(800, 200, 0.15, 0.1, "sawtooth", 0.2);
      sweep(800, 200, 0.3, 0.15, "sawtooth", 0.2);
      break;
    }
    case "power_up": {
      pluck(261.63, 0.0, 0.1, "triangle", 0.2);
      pluck(329.63, 0.06, 0.1, "triangle", 0.2);
      pluck(392.00, 0.12, 0.1, "triangle", 0.2);
      pluck(523.25, 0.18, 0.3, "triangle", 0.25);
      break;
    }
    case "coin_shower": {
      pluck(987.77, 0.0, 0.08, "sine", 0.25);
      pluck(1318.51, 0.05, 0.2, "sine", 0.25);
      pluck(987.77, 0.15, 0.08, "sine", 0.2);
      pluck(1318.51, 0.2, 0.2, "sine", 0.2);
      break;
    }
    case "melody_triad": {
      pluck(261.63, 0.0, 0.5, "sine", 0.2);
      pluck(329.63, 0.1, 0.5, "sine", 0.2);
      pluck(392.00, 0.2, 0.5, "sine", 0.2);
      pluck(523.25, 0.3, 0.7, "sine", 0.25);
      break;
    }
    case "sad_chord": {
      pluck(220.00, 0.0, 0.6, "sine", 0.2);
      pluck(261.63, 0.1, 0.6, "sine", 0.2);
      pluck(329.63, 0.2, 0.6, "sine", 0.2);
      pluck(440.00, 0.3, 0.8, "sine", 0.2);
      break;
    }
    case "birds": {
      sweep(800, 1400, 0.0, 0.15, "sine", 0.2);
      sweep(1000, 1600, 0.18, 0.15, "sine", 0.2);
      break;
    }
    case "marimba": {
      pluck(440, 0.0, 0.25, "triangle", 0.35);
      pluck(554.37, 0.05, 0.2, "triangle", 0.3);
      pluck(659.25, 0.1, 0.2, "triangle", 0.25);
      break;
    }
    case "xylophone": {
      pluck(880, 0.0, 0.18, "sine", 0.35);
      pluck(1109.73, 0.04, 0.15, "sine", 0.3);
      pluck(1318.51, 0.08, 0.15, "sine", 0.25);
      break;
    }
    case "ascending_scale": {
      const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50];
      notes.forEach((freq, i) => pluck(freq, i * 0.08, 0.2, "sine", 0.15));
      break;
    }
    case "descending_scale": {
      const notes = [1046.50, 987.77, 880.00, 783.99, 698.46, 659.25, 587.33, 523.25];
      notes.forEach((freq, i) => pluck(freq, i * 0.08, 0.2, "sine", 0.15));
      break;
    }
    case "organ_chord": {
      pluck(130.81, 0, 1.2, "triangle", 0.15);
      pluck(261.63, 0, 1.2, "sawtooth", 0.08);
      pluck(329.63, 0, 1.2, "sine", 0.15);
      pluck(392.00, 0, 1.2, "sine", 0.15);
      break;
    }
    case "bell_tower": {
      pluck(164.81, 0.0, 1.8, "sine", 0.4);
      pluck(220.00, 0.2, 1.6, "sine", 0.3);
      pluck(277.18, 0.4, 1.4, "sine", 0.2);
      break;
    }
    default: {
      pluck(980, 0, 0.15, "sine", 0.3);
      break;
    }
  }
}
