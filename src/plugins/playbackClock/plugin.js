import PlaybackClock from './PlaybackClock.js';

export default function PlaybackClockPlugin() {
  return function install(openmct) {
    const clock = new PlaybackClock(openmct);
    openmct.time.addClock(clock);
  };
}
