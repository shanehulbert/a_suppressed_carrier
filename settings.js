// The numbers and files you are most likely to change. Distances are in metres.
export const settings = {
  // The two sounds. To swap one, put the new file in the sounds folder and change its name here.
  // Any length works; each one loops. WAV loops without a gap, MP3 can leave a tiny one.
  hornSound: 'sounds/horn.wav',
  wallSound: 'sounds/wall.wav',
  loudness: 0.8,          // of each sound at its own end, 0 to 1
  fadeInDecibels: 28,     // how much quieter each sound is at the other end
  footstepLoudness: 0.55,

  walkingSpeed: 2.8,      // metres per second
  stepLength: 1.25,       // between footsteps
  stepRise: 0.04,         // how far the view rises and falls; 0 turns it off
  eyeHeight: 1.65,        // on a computer or phone; a headset uses your real height

  hornMouth: 0.6,         // the horn's mouth is near the centre of the world
  gap: 40,                // from the horn's mouth to the loudspeaker wall
};
