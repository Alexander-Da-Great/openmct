import DefaultClock from '../../utils/clock/DefaultClock.js';

export default class PlaybackClock extends DefaultClock {
  constructor(openmct) {
    super(); // Provides .on, .off, and .emit

    this.openmct = openmct;
    this.key = 'playback.clock';
    this.name = 'Playback Clock';
    this.description = 'A clock that advances time based on a manual speed multiplier.';

    this.isPlaying = false;
    this.speed = 1;
    this.lastSystemTimestamp = 0;

    // Internal state for the simulated time (the red needle position)
    this.simulatedTime = Date.now();

    this._processStateChange = this._processStateChange.bind(this);
    this._syncToBounds = this._syncToBounds.bind(this);
    this._runLoop = this._runLoop.bind(this);
  }

  /**
   * Called by Open MCT when this clock is selected.
   */
  start() {
    this.openmct.time.on('playback:state', this._processStateChange);
    this.openmct.time.on('bounds', this._syncToBounds);

    // Sync simulatedTime to wherever the seeker currently is
    const currentBounds = this.openmct.time.getBounds();
    this.simulatedTime = currentBounds.end;
  }

  /**
   * Called by Open MCT when switching to a different clock.
   */
  stop() {
    this.openmct.time.off('playback:state', this._processStateChange);
    this.openmct.time.off('bounds', this._syncToBounds);
    this.isPlaying = false;
  }

  /**
   * Allows the UI component to hydrate its state when the popup opens
   */
  getPlaybackState() {
    return {
      isPlaying: this.isPlaying,
      speed: this.speed
    };
  }

  _processStateChange(state) {
    console.log('PlaybackClock received state change:', state);
    this.isPlaying = state.isPlaying;
    this.speed = state.speed;

    if (this.isPlaying) {
      this.lastSystemTimestamp = performance.now();
      requestAnimationFrame(this._runLoop);
    }
  }

  _syncToBounds(bounds, isTick) {
    // If the user drags the needle manually (isTick is false),
    // update our internal counter so playback resumes from the new spot.
    if (!isTick) {
      this.simulatedTime = bounds.end;
    }
  }

  _runLoop() {
    if (!this.isPlaying) {
      return;
    }

    const bounds = this.openmct.time.getBounds();
    const now = performance.now();
    const delta = now - this.lastSystemTimestamp;
    this.lastSystemTimestamp = now;

    const nextTime = this.simulatedTime + delta * this.speed;

    // STOP LOGIC: If the needle hits the right-side wall of the current view
    if (nextTime >= bounds.end) {
      this.simulatedTime = bounds.end;
      this.isPlaying = false;

      // Broadcast back to the Conductor UI so the button toggles back to "Play"
      this.openmct.time.emit('playback:state', {
        isPlaying: false,
        speed: this.speed
      });
    } else {
      this.simulatedTime = nextTime;
    }

    // Call the inherited tick method to move the needle and update all telemetry views
    this.tick(Math.round(this.simulatedTime));

    if (this.isPlaying) {
      requestAnimationFrame(this._runLoop);
    }
  }

  /**
   * Required by Open MCT to identify the current "now" for telemetry queries
   */
  currentValue() {
    return Math.round(this.simulatedTime);
  }
}
