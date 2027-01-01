// Final clip pack specification: source window, sound effects, captions and attribution.
// Consumed by scripts/build-clips.mjs (asset preparation is a dev-time step; clips are committed to public/memes).
//
// Sources: Mixkit free stock video (https://mixkit.co/license/#videoFree)
//          Mixkit free sound effects (https://mixkit.co/license/#sfxFree)
// Both licenses allow free use in commercial and non-commercial projects; attribution is not required
// but is recorded here and shown in the in-game credits screen.

export const VIDEO_LICENSE = 'Mixkit Stock Video Free License'
export const SFX_LICENSE = 'Mixkit Sound Effects Free License'

export const SFX = {
  2882: 'Cartoon laugh voice',
  424: 'Crowd laugh',
  2894: 'Boing hit sound',
  2047: 'Martial arts fast punch',
  1770: 'Donkey scream',
  2364: 'Hard pop click',
  2895: 'Metallic boing hit',
  946: 'Wrong answer fail notification',
  744: 'Trombone disappoint',
  391: 'Falling male scream',
  1010: 'Cartoon panic squeak',
  1490: 'Fast whoosh transition',
  2358: 'Long pop',
  2059: 'Game level completed',
  2350: 'Magic sparkle whoosh',
  470: 'Retro arcade game over',
  462: 'Huge crowd cheering victory',
  472: 'Slow sad trombone fail',
  2024: 'Losing piano',
  392: 'Male falling scream',
  2357: 'Bubble pop up alert notification',
  2213: 'Sick man sneeze',
  531: 'Birthday crowd party cheer',
}

/**
 * start/duration in seconds on the source video.
 * sfx: { id, at (seconds into the clip), len (max seconds), gain (optional) }
 */
export const CLIPS = [
  // ---------------------------------------------------------------- capture
  {
    id: 'cap-cat-glasses', deck: 'capture', sourceId: '49058', start: 9.2, duration: 2.4,
    title: 'Cat with sunglasses turns to camera', caption: 'DEAL WITH IT',
    sfx: [{ id: 2882, at: 0.05, len: 1.6 }, { id: 2364, at: 0, len: 0.4 }],
  },
  {
    id: 'cap-baby-laugh', deck: 'capture', sourceId: '7746', start: 6.3, duration: 2.4,
    title: 'Baby boy laughing', caption: 'HEHEHE',
    sfx: [{ id: 424, at: 0.0, len: 2.3 }],
  },
  {
    id: 'cap-kitten-scrap', deck: 'capture', sourceId: '26383', start: 10.6, duration: 2.4,
    title: 'Kittens fighting in a field', caption: 'SCRAP!',
    sfx: [{ id: 2047, at: 0.0, len: 0.5 }, { id: 2894, at: 0.12, len: 1.2 }],
  },
  {
    id: 'cap-gamer-rage', deck: 'capture', sourceId: '45735', start: 1.4, duration: 2.4,
    title: 'Frustrated gamer yelling at the screen', caption: 'NO WAY!',
    sfx: [{ id: 1770, at: 0.1, len: 2.2 }],
  },
  {
    id: 'cap-smoke-pow', deck: 'capture', sourceId: '4585', start: 3.2, duration: 2.4,
    title: 'Happy girl jumping with a smoke flare', caption: 'POW!',
    sfx: [{ id: 2364, at: 0.3, len: 0.4 }, { id: 2895, at: 0.36, len: 1.4 }],
  },
  {
    id: 'cap-engineer-grimace', deck: 'capture', sourceId: '23496', start: 11.8, duration: 2.4,
    title: 'Grimacing IT engineer in the server room', caption: 'YIKES',
    sfx: [{ id: 946, at: 0.05, len: 1.4 }],
  },
  // ---------------------------------------------------------------- check
  {
    id: 'check-hands-on-head', deck: 'check', sourceId: '4508', start: 0.9, duration: 2.4,
    title: 'Surprised man with hands on head', caption: 'UH OH',
    sfx: [{ id: 744, at: 0.0, len: 2.2 }],
  },
  {
    id: 'check-scream-animation', deck: 'check', sourceId: '32645', start: 4.6, duration: 2.4,
    title: 'Animated screaming man with spiral glasses', caption: 'AHHH!',
    sfx: [{ id: 391, at: 0.15, len: 2.1 }],
  },
  {
    id: 'check-shocked-woman', deck: 'check', sourceId: '46376', start: 3.0, duration: 2.4,
    title: 'Shocked woman in a park', caption: 'RUN!',
    sfx: [{ id: 1010, at: 0.1, len: 1.8 }],
  },
  // ---------------------------------------------------------------- castle
  {
    id: 'castle-puppies-swap', deck: 'castle', sourceId: '1210', start: 12.5, duration: 2.4,
    title: 'Two puppies side by side', caption: 'SWAP!',
    sfx: [{ id: 1490, at: 0.0, len: 1.0 }, { id: 2357, at: 0.35, len: 1.0 }],
  },
  {
    id: 'castle-breakdance', deck: 'castle', sourceId: '452', start: 18.6, duration: 2.4,
    title: 'Man breakdancing', caption: 'SPIN CYCLE',
    sfx: [{ id: 2364, at: 0.1, len: 0.4 }, { id: 1490, at: 0.15, len: 0.9 }],
  },
  // ---------------------------------------------------------------- en passant
  {
    id: 'ep-kitten-hiding', deck: 'enPassant', sourceId: '26381', start: 1.8, duration: 2.4,
    title: 'Kitten hiding outside', caption: 'SNEAK!',
    sfx: [{ id: 2357, at: 0.1, len: 0.8 }, { id: 1010, at: 0.9, len: 1.2 }],
  },
  {
    id: 'ep-sneaky-whisper', deck: 'enPassant', sourceId: '20831', start: 2.0, duration: 2.4,
    title: 'Whispering a funny secret', caption: 'PSST… SNEAK!',
    sfx: [{ id: 1490, at: 0.0, len: 0.8 }, { id: 2882, at: 0.75, len: 1.5 }],
  },
  // ---------------------------------------------------------------- promotion
  {
    id: 'promo-fist-pump', deck: 'promotion', sourceId: '33031', start: 0.5, duration: 2.4,
    title: 'Entrepreneur celebrating with a fist pump', caption: 'GLOW UP!',
    sfx: [{ id: 2059, at: 0.05, len: 2.0 }],
  },
  {
    id: 'promo-champagne', deck: 'promotion', sourceId: '51549', start: 6.4, duration: 2.4,
    title: 'Champagne bottle popping the cork', caption: 'LEVEL UP!',
    sfx: [{ id: 2358, at: 0.25, len: 0.9 }, { id: 531, at: 0.6, len: 1.7 }],
  },
  {
    id: 'promo-smoke-star', deck: 'promotion', sourceId: '4585', start: 5.5, duration: 2.4,
    title: 'Happy girl with smoke flare spinning', caption: 'POWER UP!',
    sfx: [{ id: 2350, at: 0.05, len: 2.2 }],
  },
  // ---------------------------------------------------------------- checkmate
  {
    id: 'mate-knockout', deck: 'checkmate', sourceId: '23926', start: 4.6, duration: 3.6,
    title: 'Boxer knocked out in the ring', caption: 'KNOCKOUT!',
    sfx: [{ id: 2047, at: 0.0, len: 0.5 }, { id: 470, at: 0.35, len: 2.2 }, { id: 462, at: 1.4, len: 2.2 }],
  },
  {
    id: 'mate-laughing-man', deck: 'checkmate', sourceId: '8741', start: 1.2, duration: 3.2,
    title: 'Man laughing out loud at his phone', caption: 'GG EZ',
    sfx: [{ id: 424, at: 0.05, len: 2.6 }, { id: 2358, at: 0.0, len: 0.6 }],
  },
  {
    id: 'mate-screaming-knees', deck: 'checkmate', sourceId: '42242', start: 1.2, duration: 3.4,
    title: 'Man screaming desperately on his knees', caption: 'NOOOO!',
    sfx: [{ id: 392, at: 0.1, len: 2.4 }, { id: 472, at: 1.9, len: 1.4 }],
  },
  {
    id: 'mate-victory-toast', deck: 'checkmate', sourceId: '48636', start: 0.9, duration: 3.4,
    title: 'Friends sharing a toast at a party', caption: 'CHEERS!',
    sfx: [{ id: 462, at: 0.15, len: 3.0 }],
  },
  // ---------------------------------------------------------------- result (draw)
  {
    id: 'draw-trombone-puppy', deck: 'result', sourceId: '48988', start: 7.9, duration: 1.6,
    title: 'Puppy eating grass in the park', caption: 'OK THEN',
    sfx: [{ id: 472, at: 0.05, len: 2.2 }],
  },
  {
    id: 'draw-sleepy-kittens', deck: 'result', sourceId: '32471', start: 10.2, duration: 2.4,
    title: 'Little cats on an armchair', caption: 'A TIE',
    sfx: [{ id: 2024, at: 0.05, len: 2.2 }],
  },
]
