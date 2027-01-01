// Meme clip pack specification: real meme videos with their ORIGINAL sound, cut from YouTube uploads.
// Consumed by scripts/build-memes.mjs (asset preparation is a dev-time step; the encoded clips are committed to public/memes).
//
// These are well-known internet memes (copyright remains with their creators). They are bundled here for
// personal, local use only — no commercial redistribution. Each entry records the YouTube upload it was cut
// from so the in-game credits screen and public/memes/CREDITS.md can link back to the source.
//
// start  = seconds into the source video where the clip begins
// duration = seconds of the clip (1.5–2.8s for normal events, up to 3.6s for checkmate / to-be-continued)

export const PACK_NOTE =
  'Real meme videos with their original sound, cut from YouTube uploads (linked per clip). ' +
  'Bundled for personal, local use only — copyright remains with the original creators.'

export const CLIPS = [
  // ---------------------------------------------------------------- capture
  {
    id: 'cap-emotional-damage', deck: 'capture', sourceId: 'miD_TWmdGIY', channel: 'Steven He',
    start: 67.6, duration: 2.6,
    title: 'Emotional Damage', caption: 'EMOTIONAL DAMAGE!',
    note: 'Steven He — “When Asian Is a Difficulty Mode”: the “emotional damage” line.',
  },
  {
    id: 'cap-bruh', deck: 'capture', sourceId: 'C7tDw34pkYM', channel: 'Suhail786Hafeez',
    start: 3.3, duration: 2.6,
    title: 'Bruh (Tony Farmer hears his sentence)', caption: 'BRUH',
    note: 'The original “bruh” Vine moment — the camera swings round as Tony Farmer collapses in court.',
  },
  {
    id: 'cap-damn-son', deck: 'capture', sourceId: 'wv5AbmwWYgk', channel: 'JohnDoe42',
    start: 11.7, duration: 2.6,
    title: "Damn Son, where'd you find this?", caption: 'DAMN SON',
    note: '“Damn, son. Where’d you find this?”',
  },
  {
    id: 'cap-oh-hell-nah', deck: 'capture', sourceId: 'wP6SVgzTL40', channel: 'YashuVids',
    start: 1.1, duration: 2.6,
    title: 'OH HELL NAH!', caption: 'OH HELL NAH!',
    note: 'The kid in the red shirt — “OH HELL NAH!” Vine.',
  },
  {
    id: 'cap-wasted', deck: 'capture', sourceId: 'INWeeTHkWBo', channel: 'JMadHD',
    start: 3.6, duration: 2.6,
    title: 'GTA V — Wasted', caption: 'WASTED',
    note: 'Grand Theft Auto V crash slow-mo into the red “Wasted” screen and sound.',
  },
  {
    id: 'cap-free-real-estate', deck: 'capture', sourceId: 'CCSE6x8T0jc', channel: 'SLMZ',
    start: 4.8, duration: 2.0,
    title: "It's free real estate", caption: 'FREE REAL ESTATE',
    note: 'The smiling “It’s free real estate” punchline.',
  },
  {
    id: 'cap-yeet', deck: 'capture', sourceId: 'RW6WOA8VcWI', channel: 'Vine 60fps',
    start: 1.4, duration: 2.4,
    title: 'THIS BITCH EMPTY — YEET', caption: 'YEET!',
    note: '“This bitch empty — YEET!” Vine: the can goes flying and the camera whips round.',
  },
  // ---------------------------------------------------------------- check
  {
    id: 'check-huh-cat', deck: 'check', sourceId: 'bjAIdRf475w', channel: 'Blucas',
    start: 1.9, duration: 2.6,
    title: 'Huh? Cat', caption: 'HUH?',
    note: 'The head-tilting “huh?” cat with its confused “huh?” sound.',
  },
  {
    id: 'check-oh-no-no', deck: 'check', sourceId: 'CBEj5Ehg8Q4', channel: 'NonaBona',
    start: 3.9, duration: 2.4,
    title: 'Oh no no no (laugh)', caption: 'OH NO NO NO',
    note: 'The original “oh no no no” laugh.',
  },
  {
    id: 'check-its-a-trap', deck: 'check', sourceId: '4F4qzPbcFiA', channel: 'Eric Geller',
    start: 0.0, duration: 2.0,
    title: "It's a trap! (Admiral Ackbar)", caption: "IT'S A TRAP!",
    note: 'Admiral Ackbar — “It’s a trap!”',
  },
  {
    id: 'check-no-god-no', deck: 'check', sourceId: '31g0YE61PLQ', channel: 'ragnorak7',
    start: 7.5, duration: 2.4,
    title: 'No God, please no! (Michael Scott)', caption: 'NO GOD! PLEASE NO!',
    note: 'The Office — Michael Scott’s “No God, please no! NOOOOO!”',
  },
  // ---------------------------------------------------------------- castle
  {
    id: 'castle-two-bros', deck: 'castle', sourceId: 'esTugKSH-og', channel: 'The Mystery Kids Return',
    start: 0.2, duration: 2.6,
    title: "Two bros chillin' in a hot tub", caption: 'TWO BROS',
    note: '“Two bros, chillin’ in a hot tub, five feet apart ’cause they’re not gay.”',
  },
  {
    id: 'castle-morphin', deck: 'castle', sourceId: 'T8rHH4kfQ4M', channel: 'Movie Show',
    start: 1.9, duration: 2.6,
    title: "It's morphin' time! (Power Rangers)", caption: "IT'S MORPHIN' TIME!",
    note: 'Mighty Morphin Power Rangers — the morph sequence.',
  },
  // ---------------------------------------------------------------- en passant
  {
    id: 'ep-rko', deck: 'enPassant', sourceId: '6HNSo1NSW2A', channel: 'FRDS Highlights',
    start: 9.9, duration: 2.6,
    title: 'RKO outta nowhere', caption: 'RKO OUTTA NOWHERE!',
    note: 'Randy Orton stalking, running and hitting the RKO.',
  },
  {
    id: 'ep-gnomed', deck: 'enPassant', sourceId: 'qcbGyRwkiZo', channel: 'USHKA',
    start: 12.0, duration: 2.8,
    title: "You've been gnomed", caption: "YOU'VE BEEN GNOMED",
    note: '“I’m a gnome and you’ve been gnomed!”',
  },
  // ---------------------------------------------------------------- promotion
  {
    id: 'promo-unlimited-power', deck: 'promotion', sourceId: 'Sg14jNbBb-8', channel: 'Video Memes',
    start: 0.3, duration: 2.6,
    title: 'UNLIMITED POWER! (Palpatine)', caption: 'UNLIMITED POWER!',
    note: 'Palpatine — “Power! Unlimited power!” with the lightning.',
  },
  {
    id: 'promo-over-9000', deck: 'promotion', sourceId: 'SiMHTK15Pik', channel: 'chowderrockz',
    start: 11.6, duration: 2.6,
    title: "IT'S OVER 9000!", caption: "IT'S OVER 9000!",
    note: 'Dragon Ball Z — Vegeta crushes the scouter: “It’s over 9000!”',
  },
  {
    id: 'promo-i-am-the-danger', deck: 'promotion', sourceId: 'MFNvDY6Lo5I', channel: 'yo chill bruh',
    start: 14.8, duration: 2.8,
    title: 'I am the danger (Breaking Bad)', caption: 'I AM THE DANGER',
    note: 'Breaking Bad — “I am not in danger, Skyler. I am the danger.”',
  },
  // ---------------------------------------------------------------- checkmate
  {
    id: 'mate-zeus', deck: 'checkmate', sourceId: 'fP9qkHLF5bk', channel: 'nihonium',
    start: 2.1, duration: 3.2,
    title: 'And then along came Zeus', caption: 'AND THEN ALONG CAME ZEUS!',
    note: 'Hercules — “And then along came Zeus, he hurled his thunderbolt!”',
  },
  {
    id: 'mate-coffin-dance', deck: 'checkmate', sourceId: 'LV6AHWLIsqo', channel: 'Kaitagon',
    start: 6.4, duration: 3.6,
    title: 'Coffin Dance (Astronomia)', caption: 'COFFIN DANCE',
    note: 'The Ghanaian pallbearers dance with the coffin as the beat drops.',
  },
  {
    id: 'mate-to-be-continued', deck: 'checkmate', sourceId: 'GODTzPnVSeM', channel: 'Mike K',
    start: 18.4, duration: 3.5,
    title: 'To be continued (lion opens car door)', caption: 'TO BE CONTINUED',
    note: 'Lion at the safari car window with the “To be continued” arrow and Roundabout.',
  },
  {
    id: 'mate-knocked-out', deck: 'checkmate', sourceId: 'a9z8F4fgj6Q', channel: 'THEZincpony',
    start: 1.9, duration: 2.6,
    title: 'You got knocked the f*** out (Friday)', caption: 'KNOCKED OUT!',
    note: 'Friday — Smokey: “You got knocked the f*** out!”',
  },
  // ---------------------------------------------------------------- result (draw)
  {
    id: 'draw-sad-hamster', deck: 'result', sourceId: 'b3rNUhDqciM', channel: 'FunStuff',
    start: 4.0, duration: 2.4,
    title: 'Sad Hamster violin', caption: 'SAD HAMSTER',
    note: 'The staring hamster with the sad violin.',
  },
  {
    id: 'draw-hello-darkness', deck: 'result', sourceId: 'L58lDForIqM', channel: 'Noob Yoshida',
    start: 11.5, duration: 2.4,
    title: 'Hello darkness, my old friend (Sad Affleck)', caption: 'HELLO DARKNESS',
    note: '“Sad Affleck” — “Hello darkness, my old friend.”',
  },
  {
    id: 'draw-curb', deck: 'result', sourceId: 'CdqMZ_s7Y6k', channel: 'Meme Fountain',
    start: 0.4, duration: 2.6,
    title: 'Curb Your Enthusiasm credits', caption: 'CURB YOUR ENTHUSIASM',
    note: 'The Curb Your Enthusiasm end credits with the theme tune.',
  },
]

export const deckOrder = ['capture', 'check', 'castle', 'enPassant', 'promotion', 'checkmate', 'result']
