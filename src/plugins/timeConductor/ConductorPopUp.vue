<template>
  <div ref="conductorPopupElement" class="c-tc-input-popup" :class="popupClasses" :style="position">
    <div class="c-tc-input-popup__options" aria-label="Time Conductor Options">
      <IndependentMode
        v-if="isIndependent"
        class="c-conductor__mode-select"
        title="Sets the Time Conductor's mode."
      />
      <ConductorMode
        v-else
        class="c-conductor__mode-select"
        title="Sets the Time Conductor's mode."
      />
      <IndependentClock
        v-if="isIndependent"
        class="c-conductor__mode-select"
        title="Sets the Time Conductor's clock."
      />
      <ConductorClock
        v-else
        class="c-conductor__mode-select"
        title="Sets the Time Conductor's clock."
      />
      <ConductorTimeSystem
        v-if="!isIndependent"
        class="c-conductor__time-system-select"
        title="Sets the Time Conductor's time system."
      />
    </div>
    <ConductorInputsFixed v-if="isFixedTimeMode" @dismiss-inputs-fixed="dismiss" />
    <ConductorInputsRealtime v-else-if="isRealTimeMode" @dismiss-inputs-realtime="dismiss" />
    <ConductorInputsPlayback v-else-if="timeMode === 'playback'" @dismiss-inputs-fixed="dismiss" />
  </div>
</template>

<script>
import { ref } from 'vue';

import ConductorClock from './ConductorClock.vue';
import ConductorInputsFixed from './ConductorInputsFixed.vue';
import ConductorInputsPlayback from './ConductorInputsPlayback.vue';
import ConductorInputsRealtime from './ConductorInputsRealtime.vue';
import ConductorMode from './ConductorMode.vue';
import ConductorTimeSystem from './ConductorTimeSystem.vue';
import IndependentClock from './independent/IndependentClock.vue';
import IndependentMode from './independent/IndependentMode.vue';

export default {
  components: {
    ConductorMode,
    ConductorClock,
    IndependentMode,
    IndependentClock,
    ConductorTimeSystem,
    ConductorInputsFixed,
    ConductorInputsRealtime,
    ConductorInputsPlayback
  },
  inject: ['openmct', 'isFixedTimeMode', 'isRealTimeMode', 'timeMode'],
  props: {
    positionX: {
      type: Number,
      required: true
    },
    positionY: {
      type: Number,
      required: true
    },
    isIndependent: {
      type: Boolean,
      default() {
        return false;
      }
    },
    bottom: {
      type: Boolean,
      default() {
        return false;
      }
    }
  },
  emits: ['popup-loaded', 'dismiss'],
  setup(props) {
    const conductorPopupElement = ref(null);
    return {
      conductorPopupElement
    };
  },
  computed: {
    position() {
      const position = {
        left: `${this.positionX}px`
      };

      if (this.isIndependent) {
        position.top = `${this.positionY}px`;
      }

      return position;
    },
    popupClasses() {
      const value = this.bottom ? 'c-tc-input-popup--bottom ' : '';

      // Ensure Playback mode uses 'fixed-mode' styling for the layout
      const mode =
        this.isFixedTimeMode || this.timeMode === 'playback' ? 'fixed-mode' : 'realtime-mode';

      const independentClass = this.isIndependent ? 'itc-popout ' : '';

      return `${independentClass}${value}c-tc-input-popup--${mode}`;
    }
  },
  mounted() {
    this.$emit('popup-loaded');
  },
  methods: {
    dismiss() {
      this.$emit('dismiss');
    }
  }
};
</script>
