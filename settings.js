// The numbers and files you are most likely to change. Distances are in metres.
export const settings = {
  // The sounds. To swap one, put the new file in the sounds folder and change its name here.
  // Each one loops. `loudness` goes from 0 to 1. Long recordings are marked `stream`, to save memory on phones.
  // If you replace a file by hand, also delete its line from sounds/loops.json.
  sounds: {
    song:    { file: 'sounds/wall_song.mp3',    loudness: 0.8 },    // the wall from a distance
    voices:  { file: 'sounds/wall_voices.mp3',  loudness: 0.9, stream: true },    // the wall up close: left channel = left voice, right = right
    horn:    { file: 'sounds/horn.mp3',         loudness: 0.8, stream: true },
    whisper: { file: 'sounds/bunker_whisper.mp3', loudness: 0.8 },  // only inside the bunker
    air:     { file: 'sounds/bunker_air.mp3',   loudness: 0.8 },   // the hiss of compressed air
  },
  fadeInDecibels: 28,       // how much quieter the horn is at the wall
  songFadeInDecibels: 18,   // how much quieter the song is at the horn; less, so it draws you across
  songEnds: [14, 6],        // metres from the wall's face: the song starts to fade, and has finished fading
  songUnderVoices: -20,     // decibels, how quietly the song carries on beneath the voices
  voicesApart: 3,           // metres from the middle of the wall to each voice
  hornInsideBunker: -12,    // decibels, so the whisper can be heard
  footstepLoudness: 0.55,

  walkingSpeed: 2.8,      // metres per second
  stepLength: 1.25,       // between footsteps
  stepRise: 0.04,         // how far the view rises and falls; 0 turns it off
  eyeHeight: 1.65,        // on a computer or phone; a headset uses your real height

  hornMouth: 0.6,         // the horn's mouth is near the centre of the world
  gap: 40,                // from the horn's mouth to the loudspeaker wall
};
