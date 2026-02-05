<template>
  <div
    ref="axisHolder"
    aria-label="Time Conductor Axis"
    class="c-conductor-axis"
    @mousedown="dragStart($event)"
  >
    <div class="c-conductor-axis__zoom-indicator" :style="zoomStyle"></div>

    <div v-if="currentTick" class="c-conductor-axis__seeker" :style="seekerStyle"></div>
  </div>
</template>

<script>
import { axisTop } from 'd3-axis';
import { scaleLinear, scaleUtc } from 'd3-scale';
import { select } from 'd3-selection';
import { onMounted, ref } from 'vue';

import { useResizeObserver } from '../../../src/ui/composables/resize.js';
import { TIME_CONTEXT_EVENTS } from '../../api/time/constants.js';
import utcMultiTimeFormat from './utcMultiTimeFormat.js';

const PADDING = 1;
const PIXELS_PER_TICK = 100;
const PIXELS_PER_TICK_WIDE = 200;

export default {
  inject: ['openmct', 'isFixedTimeMode', 'timeMode'],
  props: {
    viewBounds: {
      type: Object,
      required: true
    },
    altPressed: {
      type: Boolean,
      required: true
    }
  },
  emits: ['pan-axis', 'end-pan', 'zoom-axis', 'end-zoom'],
  setup() {
    const axisHolder = ref(null);
    const { size: containerSize, startObserving } = useResizeObserver();

    onMounted(() => {
      startObserving(axisHolder.value);
    });

    return {
      axisHolder,
      containerSize
    };
  },
  data() {
    return {
      inPanMode: false,
      dragStartX: undefined,
      dragX: undefined,
      zoomStyle: {},
      rect: null,
      currentTick: undefined // Track the time position for the needle
    };
  },
  computed: {
    inZoomMode() {
      return !this.inPanMode;
    },
    left() {
      return this.rect ? this.rect.left : 0;
    },
    seekerStyle() {
      if (!this.currentTick || !this.xScale) {
        return { display: 'none' };
      }
      // Calculate X position based on the current D3 scale
      const x = this.xScale(new Date(this.currentTick));
      return {
        transform: `translateX(${x}px)`,
        display: 'block'
      };
    },
    panBounds() {
      const bounds = this.openmct.time.getBounds();
      const deltaTime = bounds.end - bounds.start;
      const deltaX = this.dragX - this.dragStartX;
      const percX = deltaX / this.width;
      const panStart = bounds.start - percX * deltaTime;

      return {
        start: parseInt(panStart, 10),
        end: parseInt(panStart + deltaTime, 10)
      };
    },
    zoomRange() {
      const leftBound = this.left;
      const rightBound = this.left + this.width;
      const zoomStart = this.dragX < leftBound ? leftBound : Math.min(this.dragX, this.dragStartX);
      const zoomEnd = this.dragX > rightBound ? rightBound : Math.max(this.dragX, this.dragStartX);

      return {
        start: zoomStart,
        end: zoomEnd
      };
    },
    isChangingViewBounds() {
      return this.dragStartX && this.dragX && this.dragStartX !== this.dragX;
    }
  },
  watch: {
    containerSize: {
      handler() {
        this.resize();
      },
      deep: true
    },
    viewBounds: {
      handler() {
        this.setScale();
      },
      deep: true
    }
  },
  mounted() {
    const vis = select(this.axisHolder).append('svg:svg');

    this.xAxis = axisTop();
    this.dragging = false;

    // draw x axis with labels. CSS is used to position them.
    this.axisElement = vis.append('g').attr('class', 'axis');

    this.setViewFromTimeSystem(this.openmct.time.getTimeSystem());
    this.setAxisDimensions();
    this.setScale();

    // Respond to changes in conductor
    this.openmct.time.on(TIME_CONTEXT_EVENTS.timeSystemChanged, this.setViewFromTimeSystem);
    const activeClock = this.openmct.time.getClock();
    if (activeClock) {
      this.currentTick = activeClock.currentValue();
    }

    // Listen for the tick event emitted by your PlaybackClock
    this.openmct.time.on(TIME_CONTEXT_EVENTS.tick, this.updateSeeker);
  },
  beforeUnmount() {
    // Cleanup listeners
    this.openmct.time.off(TIME_CONTEXT_EVENTS.tick, this.updateSeeker);
    this.openmct.time.off(TIME_CONTEXT_EVENTS.timeSystemChanged, this.setViewFromTimeSystem);
    document.removeEventListener('mousemove', this.drag);
    document.removeEventListener('mouseup', this.dragEnd);
  },
  methods: {
    updateSeeker(timestamp) {
      // Use performance.now logic or just set the tick
      this.currentTick = timestamp;
      // Trigger a re-render of the D3 scale if it hasn't happened
      this.$forceUpdate();
    },
    setAxisDimensions() {
      this.rect = this.axisHolder.getBoundingClientRect();
      this.width = this.axisHolder.clientWidth;
    },
    setScale() {
      if (!this.width || !this.axisHolder) {
        return;
      }

      // Initialize xScale if it doesn't exist
      if (!this.xScale) {
        let timeSystem = this.openmct.time.getTimeSystem();
        this.xScale = timeSystem.isUTCBased ? scaleUtc() : scaleLinear();
      }

      // FORCE the domain to the current view bounds
      if (this.openmct.time.getTimeSystem().isUTCBased) {
        this.xScale.domain([new Date(this.viewBounds.start), new Date(this.viewBounds.end)]);
      } else {
        this.xScale.domain([this.viewBounds.start, this.viewBounds.end]);
      }

      this.xScale.range([PADDING, this.width - PADDING * 2]);

      // Update the visual axis
      this.xAxis.scale(this.xScale);
      this.xAxis.tickFormat(utcMultiTimeFormat);
      this.axisElement.call(this.xAxis);

      this.msPerPixel = (this.viewBounds.end - this.viewBounds.start) / this.width;
    },
    setViewFromTimeSystem(timeSystem) {
      //The D3 scale used depends on the type of time system as d3
      // supports UTC out of the box.
      if (timeSystem.isUTCBased) {
        this.xScale = scaleUtc();
      } else {
        this.xScale = scaleLinear();
      }

      this.xAxis.scale(this.xScale);
      this.xAxis.tickFormat(utcMultiTimeFormat);
      this.axisElement.call(this.xAxis);
      this.setScale();
    },
    dragStart($event) {
      // Allow dragging if in Fixed mode OR our custom Playback mode
      if (this.isFixedTimeMode || this.timeMode === 'playback') {
        this.dragStartX = $event.clientX;

        if (this.altPressed) {
          this.inPanMode = true;
        }

        document.addEventListener('mousemove', this.drag);
        document.addEventListener('mouseup', this.dragEnd, {
          once: true
        });

        if (this.inZoomMode) {
          this.startZoom();
        }
      }
    },
    drag($event) {
      if (!this.dragging) {
        this.dragging = true;

        requestAnimationFrame(() => {
          this.dragX = $event.clientX;

          if (this.inPanMode) {
            this.pan();
          } else {
            this.zoom();
          }

          this.dragging = false;
        });
      }
    },
    dragEnd() {
      if (this.inPanMode) {
        this.endPan();
      } else {
        this.endZoom();
      }

      document.removeEventListener('mousemove', this.drag);
      this.dragStartX = undefined;
      this.dragX = undefined;
    },
    pan() {
      const panBounds = this.panBounds;
      this.$emit('pan-axis', panBounds);
    },
    endPan() {
      const panBounds = this.isChangingViewBounds ? this.panBounds : undefined;
      this.$emit('end-pan', panBounds);
      this.inPanMode = false;
    },
    startZoom() {
      const x = this.scaleToBounds(this.dragStartX);

      this.zoomStyle = {
        left: `${this.dragStartX - this.left}px`
      };

      this.$emit('zoom-axis', {
        start: x,
        end: x
      });
    },
    zoom() {
      const zoomRange = this.zoomRange;

      this.zoomStyle = {
        left: `${zoomRange.start - this.left}px`,
        width: `${zoomRange.end - zoomRange.start}px`
      };

      this.$emit('zoom-axis', {
        start: this.scaleToBounds(zoomRange.start),
        end: this.scaleToBounds(zoomRange.end)
      });
    },
    endZoom() {
      let zoomBounds;
      if (this.isChangingViewBounds) {
        const zoomRange = this.zoomRange;
        zoomBounds = {
          start: this.scaleToBounds(zoomRange.start),
          end: this.scaleToBounds(zoomRange.end)
        };
      }

      this.zoomStyle = {};
      this.$emit('end-zoom', zoomBounds);
    },
    scaleToBounds(value) {
      const bounds = this.openmct.time.getBounds();
      const timeDelta = bounds.end - bounds.start;
      const valueDelta = value - this.left;
      const offset = (valueDelta / this.width) * timeDelta;

      return parseInt(bounds.start + offset, 10);
    },
    resize() {
      if (this.axisHolder && this.axisHolder.clientWidth !== this.width) {
        this.setAxisDimensions();
        this.setScale();
      }
    }
  }
};
</script>

<style scoped>
/* Visual representation of the seeker needle */
.c-conductor-axis__seeker {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ff0000;
  z-index: 10;
  pointer-events: none; /* Let clicks pass through to the axis for dragging */
  transition: transform 0.1s linear;
}

/* The circular head of the needle */
.c-conductor-axis__seeker:after {
  content: '';
  position: absolute;
  top: -4px;
  left: -4px;
  width: 10px;
  height: 10px;
  background: #ff0000;
  border-radius: 50%;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
}
</style>
