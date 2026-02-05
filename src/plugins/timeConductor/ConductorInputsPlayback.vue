<template>
  <div class="c-playback-settings">
    <div class="c-section-header">Playback Controls</div>

    <div
      class="c-tc-input-popup__input-grid"
      style="grid-template-columns: auto 1fr; align-items: center; margin-bottom: 10px"
    >
      <div class="pr-time-label">Transport</div>
      <div class="l-btn-set">
        <button
          class="c-button icon-play"
          :class="{ 'is-active': isPlaying, 'icon-pause': isPlaying }"
          :title="isPlaying ? 'Pause Playback' : 'Start Playback'"
          @click="togglePlayback"
        >
          <span class="c-button__label">{{ isPlaying ? 'Pause' : 'Play' }}</span>
        </button>
      </div>

      <div class="pr-time-label">Rate</div>
      <div class="pr-time-input">
        <select v-model="playbackSpeed" class="c-playback-speed-select" @change="updateSpeed">
          <option value="1">1x (Real-time speed)</option>
          <option value="2">2x</option>
          <option value="4">4x</option>
          <option value="16">16x</option>
          <option value="60">1 min / sec</option>
          <option value="3600">1 hr / sec</option>
        </select>
      </div>
    </div>

    <div class="c-menu__section-separator" style="margin: 10px 0"></div>

    <DateTimePopupFixed
      v-if="shouldUseSplitDateTimeInputs && !readOnly"
      @focus="$event.target.select()"
      @dismiss="dismiss"
    />
    <TimePopupFixed v-else-if="!readOnly" @focus="$event.target.select()" @dismiss="dismiss" />

    <div v-else class="c-compact-tc__setting-wrapper">
      <div class="c-compact-tc__setting-value u-fade-truncate--lg --no-sep">
        {{ formattedBounds.start }}
      </div>
      <div class="c-compact-tc__bounds__start-end-sep icon-arrows-right-left"></div>
      <div class="c-compact-tc__setting-value u-fade-truncate--lg --no-sep">
        {{ formattedBounds.end }}
      </div>
    </div>
  </div>
</template>

<script>
import DateTimePopupFixed from './DateTimePopupFixed.vue';
import TimePopupFixed from './TimePopupFixed.vue';

export default {
  components: {
    TimePopupFixed,
    DateTimePopupFixed
  },
  inject: ['openmct', 'timeContext', 'bounds', 'timeSystemFormatter', 'clock'], // Inject 'clock'
  props: {
    readOnly: { type: Boolean, default: false }
  },
  emits: ['dismiss-inputs-fixed'],
  data() {
    // 1. Initialize from the actual clock state if available
    const activeClock = this.openmct.time.getClock();
    const clockState =
      activeClock && activeClock.getPlaybackState
        ? activeClock.getPlaybackState()
        : { isPlaying: false, speed: 1 };

    return {
      isPlaying: clockState.isPlaying,
      playbackSpeed: clockState.speed
    };
  },
  computed: {
    shouldUseSplitDateTimeInputs() {
      return Boolean(this.timeSystemFormatter.formatDate);
    },
    formattedBounds() {
      return {
        start: this.timeSystemFormatter.format(this.bounds.start),
        end: this.timeSystemFormatter.format(this.bounds.end)
      };
    }
  },
  methods: {
    togglePlayback() {
      this.isPlaying = !this.isPlaying;
      this.broadcastState();
    },
    updateSpeed() {
      this.broadcastState();
    },
    broadcastState() {
      console.log('UI Broadcasting:', this.isPlaying, this.playbackSpeed);
      // 2. This event is heard by PlaybackClock.js which updates its internal state
      this.openmct.time.emit('playback:state', {
        isPlaying: this.isPlaying,
        speed: parseFloat(this.playbackSpeed)
      });
    },
    dismiss() {
      this.$emit('dismiss-inputs-fixed');
    }
  }
};
</script>

<style scoped>
.c-section-header {
  font-weight: bold;
  text-transform: uppercase;
  opacity: 0.7;
  font-size: 0.85em;
  margin-bottom: 8px;
}
.c-playback-speed-select {
  background: #fff;
  color: #666;
  border: 1px solid #ccc;
  box-shadow: inset rgba(0, 0, 0, 0.1) 0 1px 2px;
}
</style>
