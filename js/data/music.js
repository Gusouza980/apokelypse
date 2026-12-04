/* ============ music.js — partituras de los temas del juego ============
 * Compuestas para el juego (no son temas de Nintendo). Las toca el
 * sintetizador de core/audio.js.
 *
 * melody: compases como "A4:4 C5:2 -:2" — nota:duración en semicorcheas
 *         (16 por compás), "-" = silencio.
 * parts:  generadas desde `chords` con un patrón de 16 caracteres por compás:
 *           R raíz (bajo del acorde con useBass) · F quinta · O octava · T tercera
 *           0-5 notas del acorde (0 raíz, 1 tercera, 2 quinta, 3 octava...)
 *           C acorde entero · "-" alarga la nota anterior · "." silencio
 * drums:  X fuerte · x medio · o suave · . nada
 */
G.MUSIC = {
  // ---------------- Menú: una aldea tranquila ----------------
  village: {
    bpm: 100, swing: 0.18,
    chords: ['F', 'C/E', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C',
             'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'],
    melody: [{ inst: 'flute', vel: 1, bars: [
      'A4:4 C5:2 A4:2 G4:4 F4:4', 'G4:6 A4:2 C5:4 -:4', 'D5:4 C5:2 A4:2 F4:4 A4:4', 'G4:12 -:4',
      'A4:4 C5:2 F5:2 E5:4 D5:4', 'C5:6 A4:2 G4:4 E4:4', 'F4:4 G4:2 A4:2 D5:4 C5:4', 'C5:12 -:4',
      'D5:2 D5:2 F5:4 D5:4 Bb4:4', 'C5:2 C5:2 E5:4 G5:4 E5:4', 'A5:6 G5:2 E5:4 C5:4', 'D5:8 C5:4 A4:4',
      'Bb4:4 D5:4 G5:4 F5:2 D5:2', 'E5:4 G5:2 E5:2 C5:4 Bb4:4', 'A4:4 C5:4 F5:6 E5:2', 'F5:12 -:4'] }],
    parts: [
      { inst: 'bass', octave: 2, useBass: true, vel: 0.9, pattern: 'R--F--O-R--F--T-' },
      { inst: 'bell', octave: 4, vel: 0.5, pattern: '0.1.2.1.3.2.1.2.' },
      { inst: 'pad', octave: 3, vel: 0.9, pattern: 'C---------------' }
    ],
    drums: { kick: 'x.......x.......', snare: '....o.......o...', shaker: 'o.x.o.x.o.x.o.x.' }
  },

  // ---------------- Run: Bosque Umbrío ----------------
  forest: {
    bpm: 122,
    chords: ['Dm', 'C', 'Bb', 'A', 'Dm', 'C', 'Bb', 'A',
             'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'],
    melody: [{ inst: 'flute', vel: 1, bars: [
      'D5:3 E5:1 F5:4 A5:4 G5:2 F5:2', 'E5:6 D5:2 C5:4 E5:4', 'F5:4 D5:4 Bb4:4 D5:4', 'C#5:8 E5:4 A4:4',
      'D5:2 F5:2 A5:4 D6:4 C6:2 A5:2', 'G5:4 E5:4 C5:4 E5:4', 'F5:3 G5:1 F5:4 D5:4 Bb4:4', 'A4:4 C#5:4 E5:4 A5:4',
      'D5:8 F5:8', 'E5:8 G5:8', 'A5:12 F5:4', 'D5:16',
      'F5:4 E5:4 D5:4 C5:4', 'E5:4 D5:4 C5:4 G4:4', 'A4:8 C#5:8', 'E5:16'] }],
    parts: [
      { inst: 'bass', octave: 2, vel: 0.9, pattern: 'R.R.R.R.F.F.O.F.' },
      { inst: 'pluck', octave: 4, vel: 0.6, pattern: '0.2.1.2.3.2.1.2.' },
      { inst: 'pad', octave: 3, vel: 0.6, pattern: 'C-------C-------' }
    ],
    drums: { kick: 'X.....x.X.......', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.o.' }
  },

  // ---------------- Run: Cueva Cristal ----------------
  cave: {
    bpm: 92, swing: 0.1,
    chords: ['Am', 'F', 'G', 'Em', 'Am', 'F', 'Dm', 'E',
             'F', 'G', 'Em', 'Am', 'Dm', 'Em', 'F', 'E'],
    melody: [{ inst: 'flute', vel: 0.85, bars: [
      'E5:6 A5:2 G5:4 E5:4', 'F5:8 C5:4 A4:4', 'D5:6 G5:2 F5:4 D5:4', 'E5:12 -:4',
      'C6:4 B5:2 A5:2 E5:4 C5:4', 'A5:6 G5:2 F5:4 C5:4', 'D5:4 F5:4 A5:4 G5:2 F5:2', 'E5:4 G#5:4 B5:8',
      'A5:4 C6:4 A5:4 F5:4', 'B5:4 D6:4 B5:4 G5:4', 'G5:6 E5:2 B4:8', 'C5:4 E5:4 A5:8',
      'F5:4 A5:4 D6:4 C6:4', 'B5:6 G5:2 E5:8', 'A5:4 G5:4 F5:4 E5:4', 'E5:8 -:8'] }],
    parts: [
      { inst: 'bell', octave: 4, vel: 0.5, pattern: '0.2.4.2.3.2.4.2.' },
      { inst: 'bass', octave: 2, vel: 0.8, pattern: 'R-------F-------' },
      { inst: 'pad', octave: 3, vel: 1, pattern: 'C---------------' }
    ],
    drums: { kick: 'o.......o.......', hat: '..o...o...o...o.' }
  },

  // ---------------- Run: Volcán Ceniza ----------------
  volcano: {
    bpm: 132,
    chords: ['Em', 'F', 'Em', 'D', 'Em', 'F', 'G', 'F'],
    melody: [{ inst: 'lead', vel: 0.9, bars: [
      'E5:2 -:2 E5:2 F5:2 G5:4 F5:2 E5:2', 'F5:2 -:2 F5:2 G5:2 A5:4 G5:2 F5:2',
      'G5:4 B5:4 A5:2 G5:2 F5:2 E5:2', 'D5:8 F#5:4 A5:4',
      'B5:4 A5:2 G5:2 E5:4 G5:4', 'C6:4 B5:2 A5:2 F5:4 A5:4',
      'B5:2 D6:2 B5:2 G5:2 D5:4 G5:4', 'A5:4 G5:4 F5:4 E5:4'] }],
    parts: [
      { inst: 'bass', octave: 2, vel: 1, pattern: 'R.R.R.R.R.R.F.O.' },
      { inst: 'pluck', octave: 3, vel: 0.5, pattern: '0.0.1.0.2.0.1.0.' },
      { inst: 'pad', octave: 3, vel: 0.5, pattern: 'C-------C-------' }
    ],
    drums: { kick: 'X..x..X.X..x..X.', snare: '....X.......X..x', hat: 'xoxoxoxoxoxoxoxo' }
  },

  // ---------------- Combate contra jefe ----------------
  boss: {
    bpm: 150,
    chords: ['Em', 'C', 'D', 'B', 'Em', 'C', 'D', 'B'],
    melody: [{ inst: 'lead', vel: 1, bars: [
      'E5:2 E5:2 G5:2 E5:2 B5:4 A5:2 G5:2', 'E5:2 E5:2 G5:2 E5:2 C6:4 B5:2 A5:2',
      'F#5:4 A5:4 D6:4 C6:2 B5:2', 'D#5:8 F#5:4 B5:4',
      'G5:2 F#5:2 E5:2 F#5:2 G5:4 B5:4', 'A5:2 G5:2 E5:2 G5:2 A5:4 C6:4',
      'B5:4 A5:4 F#5:4 D5:4', 'D#5:4 F#5:4 A5:4 B5:4'] }],
    parts: [
      { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RR.RR.R.RR.RF.' },
      { inst: 'pluck', octave: 4, vel: 0.5, pattern: '0.1.2.1.0.1.2.3.' }
    ],
    drums: { kick: 'X.x.X.x.X.x.X.x.', snare: '....X.......X.X.', hat: 'oooooooooooooooo' }
  }
};

// Se añade fuera del objeto para no tocar los demás temas.
/* ---------------- Grieta: duelo contra el legendario ----------------
 * Más rápido y más tenso que el de jefe: La menor, bajo galopando y la
 * melodía subiendo a la octava alta en la segunda mitad. */
G.MUSIC.rift = {
  bpm: 164,
  chords: ['Am', 'F', 'G', 'E', 'Am', 'F', 'Dm', 'E',
           'F', 'G', 'Am', 'Am', 'Dm', 'E', 'Am', 'E'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:2 C6:2 E6:4 D6:2 C6:2 B5:4', 'A5:2 F5:2 A5:4 C6:4 F6:4',
    'G5:2 B5:2 D6:4 C6:2 B5:2 G5:4', 'G#5:8 B5:4 E6:4',
    'A5:2 A5:2 C6:2 A5:2 E6:4 D6:2 C6:2', 'F6:4 E6:2 D6:2 C6:4 A5:4',
    'D6:4 C6:2 A5:2 F5:4 A5:4', 'G#5:4 B5:4 D6:4 E6:4',
    'F6:2 E6:2 C6:4 A5:4 C6:4', 'G6:2 F6:2 D6:4 B5:4 D6:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'A6:12 -:4',
    'F6:4 D6:2 A5:2 F6:4 E6:2 D6:2', 'E6:2 G#6:2 B6:4 G#6:4 E6:4',
    'A6:4 E6:2 C6:2 A5:4 C6:4', 'B5:4 G#5:4 E5:4 -:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'pluck', octave: 4, vel: 0.5, pattern: '0.2.3.2.1.2.3.4.' },
    { inst: 'pad', octave: 3, vel: 0.55, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X.......X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- La Sentencia de Arceus (minuto 30) ----------------
 * Solemne y sin salida: Re menor con un Mi bemol (frigio) que oscurece,
 * campanas graves en cada compás y la melodía subiendo hasta el final. */
G.MUSIC.judgment = {
  bpm: 140,
  chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Eb', 'C', 'A',
           'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'A'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'D5:4 F5:4 A5:6 G5:2', 'F5:4 D5:4 Bb4:8',
    'G5:4 Bb5:4 D6:4 C6:2 Bb5:2', 'A5:8 C#6:4 E6:4',
    'D6:6 C6:2 A5:4 F5:4', 'G5:4 Eb5:4 G5:4 Bb5:4',
    'C6:4 E5:2 G5:2 C6:4 E6:4', 'C#6:12 -:4',
    'D6:2 D6:2 F6:4 D6:4 Bb5:4', 'C6:2 C6:2 E6:4 C6:4 G5:4',
    'A5:4 D6:4 F6:4 E6:2 D6:2', 'D6:12 -:4',
    'Bb5:4 D6:4 G6:4 F6:2 D6:2', 'E6:4 C#6:4 A5:4 E6:4',
    'F6:4 E6:2 D6:2 A5:4 F5:4', 'E5:4 A5:4 C#6:4 E6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.6, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C---------------' }
  ],
  drums: { kick: 'X..xX..xX..xX.xx', snare: '....X.......X..X', hat: 'x.x.x.x.x.x.x.x.' }
};

/* ---------------- Jefe de Kanto: Mewtwo ---------------- */
G.MUSIC.mewtwo = {
  bpm: 132,
  chords: ['Am', 'F', 'Dm', 'E', 'Am', 'F', 'Dm', 'E',
           'Am', 'F', 'Dm', 'E', 'Am', 'F', 'Dm', 'E'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:4 C6:4 E6:6 D6:2', 'C6:4 A5:4 F5:8',
    'D6:4 F6:4 A6:4 G6:2 F6:2', 'E6:8 G#6:4 B6:4',
    'A6:6 G6:2 E6:4 C6:4', 'F6:4 D6:4 A5:4 C6:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G#6:12 -:4',
    'A5:2 A5:2 C6:4 A5:4 F5:4', 'G5:2 G5:2 B5:4 G5:4 E5:4',
    'A5:4 E6:4 A6:4 G6:2 E6:2', 'E6:12 -:4',
    'F6:4 A6:4 C7:4 B6:2 A6:2', 'B6:4 G#6:4 E6:4 B6:4',
    'C7:4 B6:2 A6:2 E6:4 C6:4', 'B5:4 E6:4 G#6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'bell', octave: 4, vel: 0.55, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C---------------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X.......X..X', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.mewtwoRage = {
  bpm: 156,
  chords: ['Am', 'F', 'Dm', 'E', 'Am', 'F', 'Dm', 'E',
           'Am', 'F', 'Dm', 'E', 'Am', 'F', 'Dm', 'E'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:2 C6:2 E6:4 A6:4 E6:4', 'F6:4 D6:2 A5:2 F6:4 E6:2 D6:2',
    'E6:2 G#6:2 B6:4 E7:4 B6:4', 'A6:8 C7:4 E7:4',
    'A6:4 E6:2 C6:2 A5:4 C6:4', 'F6:2 E6:2 C6:4 A5:4 F5:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G#6:8 B6:4 E7:4',
    'A6:2 A6:2 C7:4 A6:4 E6:4', 'G6:2 G6:2 B6:4 G6:4 D6:4',
    'E6:4 A6:4 C7:4 B6:2 A6:2', 'A6:12 -:4',
    'F6:4 A6:4 D7:4 C7:2 A6:2', 'B6:4 G#6:4 E6:4 B6:4',
    'C7:4 A6:2 E6:2 C6:4 A5:4', 'B5:4 E6:4 G#6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.7, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.75, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- Jefe de Johto: Lugia ---------------- */
G.MUSIC.lugia = {
  bpm: 128,
  chords: ['Am', 'C', 'Em', 'G', 'Am', 'C', 'Em', 'G',
           'Am', 'C', 'Em', 'G', 'Am', 'C', 'Em', 'G'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:4 C6:4 E6:6 D6:2', 'C6:4 A5:4 G5:8',
    'E6:4 G6:4 B6:4 A6:2 G6:2', 'G6:8 B6:4 D6:4',
    'A6:6 G6:2 E6:4 C6:4', 'G6:4 E6:4 C6:4 E6:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:12 -:4',
    'A5:2 A5:2 C6:4 A5:4 E5:4', 'G5:2 G5:2 B5:4 G5:4 D5:4',
    'A5:4 E6:4 A6:4 G6:2 E6:2', 'E6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 B6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 B6:2 A6:2 E6:4 C6:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'bell', octave: 4, vel: 0.55, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C---------------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X.......X..X', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.lugiaRage = {
  bpm: 152,
  chords: ['Am', 'C', 'Em', 'G', 'Am', 'C', 'Em', 'G',
           'Am', 'C', 'Em', 'G', 'Am', 'C', 'Em', 'G'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:2 C6:2 E6:4 A6:4 E6:4', 'G6:4 E6:2 C6:2 G6:4 E6:2 D6:2',
    'E6:2 G6:2 B6:4 E7:4 B6:4', 'A6:8 C7:4 E7:4',
    'A6:4 E6:2 C6:2 A5:4 C6:4', 'G6:2 E6:2 C6:4 A5:4 G5:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:8 B6:4 E7:4',
    'A6:2 A6:2 C7:4 A6:4 E6:4', 'G6:2 G6:2 B6:4 G6:4 D6:4',
    'E6:4 A6:4 C7:4 B6:2 A6:2', 'A6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 A6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 A6:2 E6:2 C6:4 A5:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.7, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.75, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- Jefe de Hoenn: Rayquaza ---------------- */
G.MUSIC.rayquaza = {
  bpm: 136,
  chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D',
           'Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:4 C6:4 E6:6 D6:2', 'C6:4 A5:4 G5:8',
    'E6:4 G6:4 B6:4 A6:2 G6:2', 'G6:8 B6:4 D6:4',
    'A6:6 G6:2 E6:4 C6:4', 'G6:4 E6:4 C6:4 E6:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:12 -:4',
    'A5:2 A5:2 C6:4 A5:4 E5:4', 'G5:2 G5:2 B5:4 G5:4 D5:4',
    'A5:4 E6:4 A6:4 G6:2 E6:2', 'E6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 B6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 B6:2 A6:2 E6:4 C6:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'bell', octave: 4, vel: 0.55, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C---------------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X.......X..X', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.arceus = {
  bpm: 118,
  chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F',
           'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'],
  melody: [{ inst: 'lead', vel: 0.95, bars: [
    'E5:4 G5:4 C6:6 B5:2', 'A5:4 G5:4 E5:8',
    'G5:4 C6:4 E6:4 D6:2 C6:2', 'B5:8 D6:4 G5:4',
    'C6:6 B5:2 G5:4 E5:4', 'A5:4 F5:4 C5:4 E5:4',
    'G5:4 E5:2 C5:2 G5:4 C6:4', 'B5:12 -:4',
    'E5:2 E5:2 G5:4 E5:4 C5:4', 'D5:2 D5:2 G5:4 D5:4 B4:4',
    'E5:4 C6:4 E6:4 D6:2 C6:2', 'C6:12 -:4',
    'G5:4 C6:4 E6:4 D6:2 C6:2', 'D6:4 B5:4 G5:4 D6:4',
    'E6:4 D6:2 C6:2 G5:4 E5:4', 'D5:4 G5:4 B5:4 D6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 0.9, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'bell', octave: 4, vel: 0.65, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C---------------' }
  ],
  drums: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.arceusRage = {
  bpm: 148,
  chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F',
           'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'E5:2 G5:2 C6:4 E6:4 C6:4', 'D6:4 C6:2 G5:2 D6:4 C6:2 B5:2',
    'C6:2 E6:2 G6:4 C7:4 G6:4', 'E6:8 G6:4 C7:4',
    'E6:4 C6:2 G5:2 E5:4 G5:4', 'D6:2 C6:2 G5:4 E5:4 D5:4',
    'C6:4 G5:2 E5:2 C6:4 E6:4', 'D6:8 G6:4 C7:4',
    'E6:2 E6:2 G6:4 E6:4 C6:4', 'D6:2 D6:2 G6:4 D6:4 B5:4',
    'C6:4 E6:4 G6:4 F6:2 E6:2', 'E6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 A6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 B6:2 G6:2 E6:4 C6:4', 'D6:4 G6:4 B6:4 D7:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.75, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

G.MUSIC.rayquazaRage = {
  bpm: 164,
  chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D',
           'Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:2 C6:2 E6:4 A6:4 E6:4', 'G6:4 E6:2 C6:2 G6:4 E6:2 D6:2',
    'E6:2 G6:2 B6:4 E7:4 B6:4', 'A6:8 C7:4 E7:4',
    'A6:4 E6:2 C6:2 A5:4 C6:4', 'G6:2 E6:2 C6:4 A5:4 G5:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:8 B6:4 E7:4',
    'A6:2 A6:2 C7:4 A6:4 E6:4', 'G6:2 G6:2 B6:4 G6:4 D6:4',
    'E6:4 A6:4 C7:4 B6:2 A6:2', 'A6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 A6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 A6:2 E6:2 C6:4 A5:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.7, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.75, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- Jefe de Hoenn, vencedor Deoxys: sintético, grave e frio ---------------- */
G.MUSIC.deoxys = {
  bpm: 148,
  chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'C', 'A',
           'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'A', 'A'],
  melody: [{ inst: 'lead', vel: 0.9, bars: [
    'D5:2 -:2 F5:2 A5:2 D6:4 C6:2 A5:2', 'Bb5:4 A5:2 F5:2 D5:4 F5:4',
    'G5:2 Bb5:2 D6:4 C6:4 Bb5:4', 'A5:6 C#6:2 E6:4 -:4',
    'D6:2 C6:2 A5:2 F5:2 D5:4 E5:2 F5:2', 'Bb5:2 D6:2 F6:4 E6:2 D6:2 C6:4',
    'C6:4 E6:4 G6:4 E6:4', 'E6:4 C#6:4 A5:4 C#6:4',
    'D6:3 D6:1 F6:4 A6:4 F6:4', 'D6:4 Bb5:4 F6:4 D6:4',
    'G6:4 Bb6:4 D7:4 C7:2 Bb6:2', 'A6:8 E6:4 C#6:4',
    'F6:4 D6:4 Bb5:4 D6:4', 'G6:4 E6:4 C6:4 E6:4',
    'E6:4 A6:4 C#7:4 A6:4', 'A6:12 -:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.R.R.R.R.R.R.RF' },
    { inst: 'pluck', octave: 4, vel: 0.5, pattern: '0.1.2.1.0.1.2.3.' },
    { inst: 'pad', octave: 3, vel: 0.6, pattern: 'C---------------' }
  ],
  drums: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.deoxysRage = {
  bpm: 168,
  chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'C', 'A',
           'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'A', 'A'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'D6:2 F6:2 A6:4 D7:4 C7:4', 'Bb6:2 A6:2 F6:4 D6:4 F6:4',
    'G6:2 Bb6:2 D7:4 C7:2 Bb6:2 G6:4', 'A6:4 C#7:2 E7:2 A6:4 E6:4',
    'D7:2 C7:2 A6:2 F6:2 D6:4 F6:2 A6:2', 'Bb6:2 D7:2 F7:4 E7:2 D7:2 C7:4',
    'C7:4 E7:2 G7:2 E7:4 C7:4', 'E7:4 C#7:4 A6:4 C#7:4',
    'D7:2 D7:2 F7:4 A7:4 F7:4', 'D7:4 Bb6:2 D7:2 F7:4 D7:4',
    'G7:2 Bb6:2 D7:4 C7:2 Bb6:2 G6:4', 'A6:8 E7:4 C#7:4',
    'F7:4 D7:2 Bb6:2 D7:4 F7:4', 'G7:4 E7:4 C7:4 E7:4',
    'E7:4 A6:2 C#7:2 E7:4 A7:4', 'A7:12 -:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'RRRRRRRRRRRRRRRF' },
    { inst: 'pluck', octave: 4, vel: 0.6, pattern: '0.1.2.1.0.1.2.3.' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- Jefe de Teselia: Reshiram, Zekrom y Kyurem ---------------- */
G.MUSIC.unova = {
  bpm: 140,
  chords: ['Am', 'F', 'Em', 'G', 'Am', 'F', 'Em', 'G',
           'Am', 'F', 'Em', 'G', 'Am', 'F', 'Em', 'G'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:4 C6:4 E6:6 D6:2', 'C6:4 A5:4 G5:8',
    'E6:4 G6:4 B6:4 A6:2 G6:2', 'G6:8 B6:4 D6:4',
    'A6:6 G6:2 E6:4 C6:4', 'G6:4 E6:4 C6:4 E6:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:12 -:4',
    'A5:2 A5:2 C6:4 A5:4 E5:4', 'G5:2 G5:2 B5:4 G5:4 D5:4',
    'A5:4 E6:4 A6:4 G6:2 E6:2', 'E6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 B6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 B6:2 A6:2 E6:4 C6:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRF.FFO.OF' },
    { inst: 'bell', octave: 4, vel: 0.55, pattern: '0.......2.......' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C---------------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X.......X..X', hat: 'x.x.x.x.x.x.x.x.' }
};

G.MUSIC.unovaRage = {
  bpm: 160,
  chords: ['Am', 'F', 'Em', 'G', 'Am', 'F', 'Em', 'G',
           'Am', 'F', 'Em', 'G', 'Am', 'F', 'Em', 'G'],
  melody: [{ inst: 'lead', vel: 1, bars: [
    'A5:2 C6:2 E6:4 A6:4 E6:4', 'G6:4 E6:2 C6:2 G6:4 E6:2 D6:2',
    'E6:2 G6:2 B6:4 E7:4 B6:4', 'A6:8 C7:4 E7:4',
    'A6:4 E6:2 C6:2 A5:4 C6:4', 'G6:2 E6:2 C6:4 A5:4 G5:4',
    'E6:4 C6:2 A5:2 E6:4 A6:4', 'G6:8 B6:4 E7:4',
    'A6:2 A6:2 C7:4 A6:4 E6:4', 'G6:2 G6:2 B6:4 G6:4 D6:4',
    'E6:4 A6:4 C7:4 B6:2 A6:2', 'A6:12 -:4',
    'G6:4 B6:4 D7:4 C7:2 A6:2', 'C7:4 A6:4 E6:4 G6:4',
    'C7:4 A6:2 E6:2 C6:4 A5:4', 'B5:4 E6:4 G6:4 B6:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'bell', octave: 4, vel: 0.7, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.75, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.x.X.x.X.x.X.xx', snare: '....X...X...X..X', hat: 'xoxoxoxoxoxoxoxo' }
};

/* ---------------- Pueblo fantasma ----------------
 * Original del juego. El ambiente (caja de música, lento, menor, huecos
 * largos) recuerda a un pueblo vacío; la melodía, los acordes y el ritmo
 * son de aquí, no de Lavender Town. Suena en menú y partida
 * mientras G.Season está en halloween (si no, village / biomas de siempre).
 * La menor que no cierra: el bajo camina por el bemol (Bb, Ebm) y la
 * campana deja notas que no son del acorde (Bb sobre Am, Eb sobre C,
 * Re sobre E). El último compás se queda en el dominante. */
G.MUSIC.haunt = {
  bpm: 74,
  chords: ['Am', 'Am/E', 'Dm', 'E', 'F', 'C', 'Dm', 'E',
           'Am', 'Bb', 'Am', 'Ebm', 'Dm', 'Bbm', 'Am', 'E'],
  melody: [
    { inst: 'bell', vel: 0.82, bars: [
      'E5:4 -:2 C5:2 -:2 A4:4 -:2', 'E5:4 -:2 C5:2 -:2 Bb4:4 -:2',
      'F5:4 -:2 D5:2 -:2 A4:4 -:2', 'E5:4 -:2 D5:2 -:2 B4:4 -:2',
      'A5:4 -:2 F5:2 -:2 C5:4 -:2', 'G5:4 -:2 E5:2 -:2 Eb5:4 -:2',
      'A5:4 -:2 F5:2 -:2 D5:4 -:2', 'G#5:4 -:2 E5:2 -:2 B4:4 -:2',
      'C6:6 B5:2 A5:8', 'Bb5:8 -:2 F5:6',
      'A5:4 G5:4 F5:4 E5:4', 'Eb5:8 Gb5:4 Bb5:4',
      'A4:8 -:4 F5:4', 'Db5:6 -:2 Bb4:8',
      'E5:4 -:4 C5:4 A4:4', 'B4:8 -:8'] },
    { inst: 'flute', vel: 0.38, bars: [
      '-:16', '-:16', '-:16', '-:16', '-:16', '-:16', '-:16', '-:16',
      'E4:16', 'D4:8 F4:8',
      'E4:16', 'Eb4:16',
      'D4:8 -:8', 'Db4:16',
      'C4:8 A3:8', '-:16'] }
  ],
  parts: [
    { inst: 'bass', octave: 2, useBass: true, vel: 0.62, pattern: 'R---------------' },
    { inst: 'pad', octave: 3, vel: 0.9, pattern: 'C---------------' },
    { inst: 'pluck', octave: 4, vel: 0.22, pattern: '0.......2.......' }
  ],
  drums: { kick: 'o..o............', hat: '......o.........' }
};

/* ---------------- Navidad ----------------
 * Suenan mientras G.Season está en natal (menú, run por bioma, tienda del Delibird y
 * jefe del evento). Todo sintetizado; campanas, cascabeles de trineo ('sleigh') y pad.
 * Melodías del dominio público: el estribillo de «Jingle Bells» (menú) y el primer verso de
 * «Joy to the World» (tienda). El resto son piezas originales del juego en estilo villancico. */
const NATAL_JINGLE = [
  'E5:4 E5:4 E5:8', 'E5:4 E5:4 E5:8', 'E5:4 G5:4 C5:6 D5:2', 'E5:16',
  'F5:4 F5:4 F5:6 F5:2', 'F5:4 E5:4 E5:4 E5:2 E5:2', 'E5:4 D5:4 D5:4 E5:4', 'D5:8 G5:8',
  'E5:4 E5:4 E5:8', 'E5:4 E5:4 E5:8', 'E5:4 G5:4 C5:6 D5:2', 'E5:16',
  'F5:4 F5:4 F5:6 F5:2', 'F5:4 E5:4 E5:4 E5:2 E5:2', 'G5:4 G5:4 F5:4 D5:4', 'C5:16'];

// Menú: «Jingle Bells» tranquilo, con campanas y cascabeles.
G.MUSIC.natal = {
  bpm: 108, swing: 0.12,
  chords: ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'],
  melody: [
    { inst: 'bell', vel: 0.85, bars: NATAL_JINGLE },
    { inst: 'flute', vel: 0.3, bars: NATAL_JINGLE }],
  parts: [
    { inst: 'bass', octave: 2, vel: 0.8, pattern: 'R.......F.......' },
    { inst: 'pluck', octave: 4, vel: 0.35, pattern: '0.2.1.2.0.2.1.2.' },
    { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C---------------' }
  ],
  drums: { kick: 'x.......x.......', snare: '....o.......o...', sleigh: 'o.x.o.x.o.x.o.x.' }
};

// Run, bioma 0 (Bosque): villancico alegre en Sol mayor.
G.MUSIC['natal-bosque'] = {
  bpm: 126, swing: 0.1,
  chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G'],
  melody: [{ inst: 'bell', vel: 0.8, bars: [
    'B4:4 D5:4 G5:4 D5:4', 'E5:6 D5:2 B4:4 G4:4', 'C5:4 E5:4 G5:4 E5:4', 'D5:6 C5:2 B4:4 A4:4',
    'B4:4 D5:4 G5:4 B5:4', 'A5:6 G5:2 E5:4 G5:4', 'E5:4 G5:4 C6:6 B5:2', 'A5:8 F#5:4 D5:4',
    'C6:4 B5:4 A5:4 G5:4', 'F#5:4 A5:4 D6:8', 'B5:4 G5:4 D5:4 G5:4', 'E5:6 G5:2 B5:8',
    'C6:4 A5:4 E5:4 G5:4', 'F#5:4 A5:4 C6:4 A5:4', 'B5:8 G5:4 D5:4', 'G5:12 -:4'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 0.9, pattern: 'R...R...R...F...' },
    { inst: 'pluck', octave: 4, vel: 0.5, pattern: '0.2.1.2.3.2.1.2.' },
    { inst: 'pad', octave: 3, vel: 0.6, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'x.......x.......', snare: '....o.......o...', sleigh: 'o.x.o.x.o.x.o.x.' }
};

// Run, bioma 1 (Gruta): gruta de hielo, lenta y cristalina, en Mi menor.
G.MUSIC['natal-gruta'] = {
  bpm: 84, swing: 0.08,
  chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B', 'C', 'D', 'Em', 'G', 'Am', 'Em', 'B', 'Em'],
  melody: [{ inst: 'bell', vel: 0.8, bars: [
    'B5:4 -:2 G5:2 E5:4 -:4', 'G5:4 -:2 E5:2 C5:4 -:4', 'D5:4 -:2 G5:2 B5:4 -:4', 'A5:4 -:2 F#5:2 D5:4 -:4',
    'E6:6 D6:2 B5:4 G5:4', 'C6:6 B5:2 G5:4 E5:4', 'A5:4 C6:4 E6:8', 'D#6:6 F#6:2 B5:8',
    'E6:4 -:2 C6:2 G5:8', 'F#6:4 -:2 D6:2 A5:8', 'G6:4 B5:4 E6:8', 'D6:8 B5:4 G5:4',
    'C6:4 E6:4 A5:8', 'B5:4 G5:4 E5:8', 'F#5:8 D#5:4 B4:4', 'E5:16'] }],
  parts: [
    { inst: 'bass', octave: 2, useBass: true, vel: 0.7, pattern: 'R-------F-------' },
    { inst: 'bell', octave: 4, vel: 0.4, pattern: '0.2.1.2.0.2.1.2.' },
    { inst: 'pad', octave: 3, vel: 0.9, pattern: 'C---------------' }
  ],
  drums: { kick: 'o.......o.......', sleigh: '..o...o...o...o.' }
};

// Run, bioma 2 (Volcán): fuego y nieve, La menor con pulso.
G.MUSIC['natal-volcan'] = {
  bpm: 124, swing: 0.06,
  chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'E'],
  melody: [{ inst: 'flute', vel: 0.9, bars: [
    'A4:2 C5:2 E5:4 A5:4 E5:4', 'F5:4 A5:4 C6:4 A5:4', 'G5:4 E5:4 C5:4 E5:4', 'D5:4 G5:4 B5:4 G5:4',
    'A5:4 C6:4 E6:4 C6:4', 'C6:6 A5:2 F5:8', 'D5:4 F5:4 A5:4 D6:4', 'E6:4 G#5:4 B5:8',
    'A5:2 A5:2 C6:4 E6:4 C6:4', 'F6:4 E6:4 C6:8', 'E6:4 G6:4 E6:4 C6:4', 'D6:4 B5:4 G5:8',
    'A5:4 C6:4 F6:8', 'G5:4 B5:4 D6:8', 'C6:8 A5:8', 'B5:4 G#5:4 E5:8'] },
    { inst: 'bell', vel: 0.45, bars: [
    'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'F6:2 -:2 F6:2 -:2 F6:2 -:2 F6:2 -:2', 'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'D6:2 -:2 D6:2 -:2 D6:2 -:2 D6:2 -:2',
    'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'F6:2 -:2 F6:2 -:2 F6:2 -:2 F6:2 -:2', 'D6:2 -:2 D6:2 -:2 D6:2 -:2 D6:2 -:2', 'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2',
    'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'F6:2 -:2 F6:2 -:2 F6:2 -:2 F6:2 -:2', 'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'D6:2 -:2 D6:2 -:2 D6:2 -:2 D6:2 -:2',
    'F6:2 -:2 F6:2 -:2 F6:2 -:2 F6:2 -:2', 'D6:2 -:2 D6:2 -:2 D6:2 -:2 D6:2 -:2', 'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2', 'E6:2 -:2 E6:2 -:2 E6:2 -:2 E6:2 -:2'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 0.95, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'pluck', octave: 4, vel: 0.45, pattern: '0.2.0.2.0.2.0.2.' },
    { inst: 'pad', octave: 3, vel: 0.6, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X.....x.X.......', snare: '....X.......X...', sleigh: 'x.o.x.o.x.o.x.o.' }
};

// Tienda del Delibird: caja de música lenta con «Joy to the World» (dominio público).
const NATAL_JOY = [
  'C6:4 B5:6 A5:2 G5:4', 'F5:6 E5:2 D5:4 C5:4', 'D5:4 G5:4 B5:4 G5:4', 'E5:4 G5:4 C6:8',
  'A5:4 C6:4 E6:4 C6:4', 'F5:4 A5:4 C6:8', 'D5:4 G5:4 B5:4 D6:4', 'C6:12 -:4'];
G.MUSIC['natal-tienda'] = {
  bpm: 76, swing: 0.1,
  chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
  melody: [
    { inst: 'bell', vel: 0.8, bars: NATAL_JOY.concat(NATAL_JOY) },
    { inst: 'flute', vel: 0.28, bars: ['-:16', '-:16', '-:16', '-:16', '-:16', '-:16', '-:16', '-:16'].concat(NATAL_JOY) }],
  parts: [
    { inst: 'bass', octave: 2, useBass: true, vel: 0.6, pattern: 'R-------F-------' },
    { inst: 'bell', octave: 4, vel: 0.3, pattern: '0.1.2.1.0.1.2.1.' },
    { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C---------------' }
  ],
  drums: { sleigh: '..o.....o.......' }
};

// Jefe del evento (Delibird Gigamax, fatia 7): ostinato de campanas en Mi menor con tambores.
G.MUSIC['natal-jefe'] = {
  bpm: 138, swing: 0,
  chords: ['Em', 'Em', 'C', 'D', 'Em', 'C', 'Am', 'B', 'Em', 'Em', 'C', 'D', 'Am', 'B', 'Em', 'B'],
  melody: [
    { inst: 'bell', vel: 0.7, bars: Array(16).fill('E5:2 D5:2 E5:2 B4:2 E5:2 D5:2 E5:2 B4:2') },
    { inst: 'flute', vel: 0.85, bars: [
      '-:16', '-:16', 'G5:4 E5:4 C5:4 E5:4', 'F#5:8 A5:8',
      'B5:6 A5:2 G5:4 E5:4', 'E5:4 G5:4 C6:8', 'C6:4 B5:4 A5:4 E5:4', 'D#5:4 F#5:4 B5:8',
      'E6:8 B5:8', 'G5:4 B5:4 E6:8', 'E6:4 G6:4 E6:4 C6:4', 'F#6:8 D6:8',
      'C6:6 E6:2 A6:8', 'B5:4 D#6:4 F#6:8', 'E6:16', 'F#5:8 D#5:8'] }],
  parts: [
    { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
    { inst: 'pad', octave: 3, vel: 0.7, pattern: 'C-------C-------' }
  ],
  drums: { kick: 'X...X...X...X.x.', snare: '....X.......X...', sleigh: 'xoxoxoxoxoxoxoxo' }
};

// Jefe del evento, fase Gigamax: misma armonía que natal-jefe, bajo una octava más grave, flauta una octava arriba, 146 bpm.
(() => {
  const base = G.MUSIC['natal-jefe'];
  const up = bars => bars.map(b => b.trim().split(/\s+/).map(tok => {
    const [n, l] = tok.split(':');
    if (n === '-') return tok;
    const m = /^([A-G](?:#|b)?)(\d)$/.exec(n);
    return m ? m[1] + (+m[2] + 1) + ':' + l : tok;
  }).join(' '));
  G.MUSIC['natal-jefe-gmax'] = {
    bpm: 146, swing: 0,
    chords: base.chords.slice(),
    melody: [
      base.melody[0],
      { inst: 'flute', vel: 0.9, bars: up(base.melody[1].bars) }],
    parts: [
      { inst: 'bass', octave: 1, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
      { inst: 'pad', octave: 3, vel: 0.8, pattern: 'C---------------' }
    ],
    drums: { kick: 'X.x.X.x.X.x.X.x.', snare: '....X.......X...', sleigh: 'xoxoxoxoxoxoxoxo' }
  };
  // Fúria: la del Gigamax a 156 bpm, cascabeles dobles y caja en todas las corcheas.
  G.MUSIC['natal-jefe-furia'] = Object.assign({}, G.MUSIC['natal-jefe-gmax'], {
    bpm: 156,
    drums: { kick: 'X.x.X.x.X.x.X.x.', snare: 'x.x.X.x.x.x.X.x.', sleigh: 'XxXxXxXxXxXxXxXx', hat: 'oxoxoxoxoxoxoxox' }
  });
})();

// Run de Navidad: villancico a toda velocidad, eufórico y con peligro. 150 bpm, Mi menor que se abre a Sol mayor en la
// parte B y se tensa en la C (Fa natural sobre Mi: frigio, y el dominante Si mayor). Cascabeles sin parar. 32 compases (~51 s).
// Música original del juego (no es ninguna melodía conocida).
(() => {
  const A = [
    'E5:2 G5:2 B5:2 G5:2 E6:4 B5:4', 'D6:2 B5:2 G5:2 B5:2 E5:8', 'C6:2 E6:2 G6:2 E6:2 C6:4 G5:4', 'A5:2 D6:2 F#6:2 D6:2 A5:4 F#5:4',
    'E5:2 G5:2 B5:2 G5:2 E6:4 G6:4', 'F#6:2 E6:2 D6:2 B5:2 G5:4 B5:4', 'C6:4 E6:4 G6:4 E6:2 C6:2', 'D#6:2 F#6:2 B6:4 A6:2 F#6:2 D#6:4',
    'E5:2 G5:2 B5:2 G5:2 E6:4 B5:4', 'G6:4 F#6:2 E6:2 D6:4 B5:4', 'C6:2 E6:2 G6:2 E6:2 C7:4 G6:4', 'A6:4 F#6:4 D6:4 A5:4',
    'A5:2 C6:2 E6:2 C6:2 A6:4 E6:4', 'B5:2 D#6:2 F#6:2 D#6:2 B6:4 F#6:4', 'E6:4 G6:4 B6:4 G6:2 E6:2', 'B5:2 E6:2 G6:2 E6:2 B5:8'];
  const B = [
    'D6:2 D6:2 G6:4 D6:2 B5:2 G5:4', 'F#6:2 F#6:2 A6:4 F#6:2 D6:2 A5:4', 'G6:2 G6:2 B6:4 G6:2 E6:2 B5:4', 'E6:2 E6:2 G6:4 E6:2 C6:2 G5:4',
    'D6:2 D6:2 G6:4 B6:4 D7:4', 'A6:2 A6:2 F#6:4 D6:4 A5:4', 'G6:4 E6:4 C6:4 E6:4', 'F#6:6 A6:2 D7:8'];
  const C = [
    'E5:2 B5:2 E5:2 B5:2 E5:2 B5:2 E5:2 B5:2', 'E5:2 B5:2 F6:2 B5:2 E5:2 B5:2 F6:2 B5:2', 'E6:2 F6:2 E6:2 B5:2 E6:2 F6:2 G6:2 F6:2', 'E6:4 B5:4 G5:4 B5:4',
    'A5:2 C6:2 E6:2 C6:2 A5:2 C6:2 E6:2 A6:2', 'B5:2 D#6:2 F#6:2 B6:2 F#6:2 D#6:2 B5:2 F#5:2', 'E6:2 G6:2 B6:2 G6:2 E6:2 B5:2 G5:2 B5:2', 'F#6:2 D#6:2 B5:2 D#6:2 F#6:2 A6:2 B6:4'];
  const rest = n => Array(n).fill('-:16');
  const LEAD = A.concat(B, C);
  G.MUSIC['natal-run'] = {
    bpm: 150, swing: 0,
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B', 'Em', 'Em', 'C', 'D', 'Am', 'B', 'Em', 'Em',
             'G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D', 'Em', 'Em', 'Em', 'Em', 'Am', 'B', 'Em', 'B'],
    melody: [
      { inst: 'lead', vel: 0.95, bars: LEAD },
      { inst: 'bell', vel: 0.55, bars: LEAD },
      // la parte B suena más llena: flauta con la misma melodía
      { inst: 'flute', vel: 0.55, bars: rest(16).concat(B, rest(8)) }],
    parts: [
      { inst: 'bass', octave: 2, vel: 1, pattern: 'R.RRR.RRR.RRF.OF' },
      { inst: 'pluck', octave: 4, vel: 0.4, pattern: '0.2.0.2.0.2.0.2.' },
      { inst: 'pad', octave: 3, vel: 0.6, pattern: 'C---------------' }
    ],
    drums: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'xoxoxoxoxoxoxoxo', sleigh: 'o.x.o.x.o.x.o.xx' }
  };
})();

/** Pistas de Navidad por bioma de la run (mismo orden que G.BIOME_MUSIC). */
G.NATAL_BIOME_MUSIC = ['natal-bosque', 'natal-gruta', 'natal-volcan'];

/** Tema de cada bioma durante la run. */
G.BIOME_MUSIC = ['forest', 'cave', 'volcano'];
