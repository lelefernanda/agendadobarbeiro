<script setup lang="ts">
// Partículas douradas com movimento contínuo próprio (determinísticas para SSR)
const sparkles = [
  { left: '4%', top: '14%', size: 4, delay: '0s', duration: '9s', drift: 'driftA', star: false },
  { left: '9%', top: '62%', size: 5, delay: '-2.1s', duration: '11s', drift: 'driftB', star: true },
  { left: '14%', top: '34%', size: 3, delay: '-4.4s', duration: '8.5s', drift: 'driftC', star: false },
  { left: '18%', top: '84%', size: 5, delay: '-1.2s', duration: '10.5s', drift: 'driftA', star: false },
  { left: '23%', top: '20%', size: 6, delay: '-5.8s', duration: '12s', drift: 'driftB', star: true },
  { left: '28%', top: '52%', size: 4, delay: '-3.0s', duration: '9.5s', drift: 'driftC', star: false },
  { left: '33%', top: '76%', size: 4, delay: '-6.5s', duration: '11.5s', drift: 'driftA', star: false },
  { left: '38%', top: '12%', size: 5, delay: '-0.7s', duration: '10s', drift: 'driftB', star: false },
  { left: '43%', top: '44%', size: 6, delay: '-4.9s', duration: '13s', drift: 'driftC', star: true },
  { left: '48%', top: '88%', size: 4, delay: '-2.6s', duration: '9.2s', drift: 'driftA', star: false },
  { left: '53%', top: '26%', size: 5, delay: '-7.1s', duration: '11.2s', drift: 'driftB', star: false },
  { left: '58%', top: '66%', size: 4, delay: '-1.5s', duration: '8.8s', drift: 'driftC', star: false },
  { left: '63%', top: '16%', size: 6, delay: '-3.8s', duration: '12.5s', drift: 'driftA', star: true },
  { left: '68%', top: '48%', size: 4, delay: '-5.2s', duration: '9.8s', drift: 'driftB', star: false },
  { left: '73%', top: '80%', size: 5, delay: '-0.4s', duration: '10.8s', drift: 'driftC', star: false },
  { left: '78%', top: '28%', size: 4, delay: '-6.1s', duration: '9.4s', drift: 'driftA', star: false },
  { left: '83%', top: '58%', size: 6, delay: '-2.9s', duration: '12.2s', drift: 'driftB', star: true },
  { left: '88%', top: '18%', size: 4, delay: '-4.2s', duration: '10.2s', drift: 'driftC', star: false },
  { left: '92%', top: '72%', size: 5, delay: '-1.8s', duration: '11.6s', drift: 'driftA', star: false },
  { left: '96%', top: '40%', size: 4, delay: '-5.5s', duration: '9.6s', drift: 'driftB', star: true },
  { left: '7%', top: '90%', size: 4, delay: '-3.4s', duration: '10.4s', drift: 'driftC', star: false },
  { left: '21%', top: '66%', size: 3, delay: '-7.6s', duration: '8.9s', drift: 'driftA', star: false },
  { left: '35%', top: '30%', size: 5, delay: '-1.1s', duration: '11.8s', drift: 'driftB', star: false },
  { left: '49%', top: '60%', size: 4, delay: '-6.8s', duration: '9.3s', drift: 'driftC', star: false },
  { left: '61%', top: '92%', size: 5, delay: '-2.3s', duration: '10.9s', drift: 'driftA', star: true },
  { left: '75%', top: '10%', size: 4, delay: '-4.7s', duration: '9.7s', drift: 'driftB', star: false },
  { left: '86%', top: '86%', size: 5, delay: '-0.9s', duration: '11.4s', drift: 'driftC', star: false },
  { left: '12%', top: '48%', size: 5, delay: '-5.0s', duration: '12.1s', drift: 'driftA', star: true },
  { left: '41%', top: '74%', size: 3, delay: '-3.2s', duration: '8.7s', drift: 'driftB', star: false },
  { left: '66%', top: '36%', size: 5, delay: '-6.3s', duration: '11.1s', drift: 'driftC', star: false },
  { left: '90%', top: '52%', size: 4, delay: '-1.9s', duration: '9.9s', drift: 'driftA', star: false },
  { left: '26%', top: '94%', size: 5, delay: '-4.1s', duration: '10.7s', drift: 'driftB', star: true },
]
</script>

<template>
  <div class="sparkles-bg" aria-hidden="true">
    <span class="ambient-glow glow-1" />
    <span class="ambient-glow glow-2" />
    <span
      v-for="(s, i) in sparkles"
      :key="i"
      class="sparkle"
      :class="[s.drift, { 'is-star': s.star }]"
      :style="{
        left: s.left,
        top: s.top,
        width: `${s.size}px`,
        height: `${s.size}px`,
        animationDelay: s.delay,
        animationDuration: s.duration,
      }"
    />
  </div>
</template>

<style scoped>
.sparkles-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: #000000;
}

.ambient-glow {
  position: absolute;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(212, 173, 85, 0.07) 0%, rgba(201, 162, 77, 0.02) 45%, transparent 72%);
  will-change: transform, opacity;
}

.glow-1 {
  top: -12%;
  right: -8%;
  width: 52vmax;
  height: 52vmax;
  animation: gentleBreath 14s ease-in-out infinite alternate;
}

.glow-2 {
  bottom: -16%;
  left: -10%;
  width: 48vmax;
  height: 48vmax;
  animation: gentleBreath 18s ease-in-out infinite alternate-reverse;
}

.sparkle {
  position: absolute;
  border-radius: 999px;
  background: #ffeaad;
  box-shadow:
    0 0 10px 2px rgba(235, 195, 96, 0.9),
    0 0 22px 4px rgba(201, 162, 77, 0.45);
  will-change: transform, opacity;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}

.sparkle.is-star::before,
.sparkle.is-star::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  background: linear-gradient(90deg, transparent, #fff1c2, transparent);
  border-radius: 999px;
}

.sparkle.is-star::before {
  width: 24px;
  height: 1.5px;
}

.sparkle.is-star::after {
  width: 1.5px;
  height: 24px;
  background: linear-gradient(180deg, transparent, #fff1c2, transparent);
}

.driftA {
  animation-name: sparkleDriftA;
}

.driftB {
  animation-name: sparkleDriftB;
}

.driftC {
  animation-name: sparkleDriftC;
}

@keyframes sparkleDriftA {
  0% {
    transform: translate3d(0, 24px, 0) scale(0.65);
    opacity: 0.25;
  }
  35% {
    transform: translate3d(26px, -22px, 0) scale(1.25);
    opacity: 1;
  }
  70% {
    transform: translate3d(-14px, -64px, 0) scale(0.95);
    opacity: 0.78;
  }
  100% {
    transform: translate3d(10px, -108px, 0) scale(0.55);
    opacity: 0.2;
  }
}

@keyframes sparkleDriftB {
  0% {
    transform: translate3d(0, 18px, 0) scale(0.7);
    opacity: 0.3;
  }
  45% {
    transform: translate3d(-32px, -36px, 0) scale(1.3);
    opacity: 1;
  }
  100% {
    transform: translate3d(18px, -96px, 0) scale(0.6);
    opacity: 0.22;
  }
}

@keyframes sparkleDriftC {
  0% {
    transform: translate3d(-16px, 28px, 0) scale(0.6);
    opacity: 0.22;
  }
  50% {
    transform: translate3d(28px, -30px, 0) scale(1.2);
    opacity: 0.96;
  }
  100% {
    transform: translate3d(-10px, -90px, 0) scale(0.65);
    opacity: 0.25;
  }
}

@keyframes gentleBreath {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
    opacity: 0.55;
  }
  100% {
    transform: translate3d(-5%, 6%, 0) scale(1.1);
    opacity: 0.92;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sparkle,
  .ambient-glow {
    animation: none;
  }
}
</style>
