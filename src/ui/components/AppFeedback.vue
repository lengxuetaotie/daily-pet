<script setup lang="ts">
import { useFeedback } from '@/ui/composables/useFeedback'

const { message } = useFeedback()
</script>

<template>
  <Transition name="app-feedback">
    <div
      v-if="message"
      :key="message.id"
      class="app-feedback"
      :class="`app-feedback--${message.type}`"
      role="status"
    >
      {{ message.text }}
    </div>
  </Transition>
</template>

<style scoped>
.app-feedback {
  position: fixed;
  top: calc(18px + env(safe-area-inset-top));
  left: 50%;
  z-index: 3000;
  max-width: min(88vw, 420px);
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(50, 50, 51, 0.92);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  text-align: center;
  transform: translateX(-50%);
  backdrop-filter: blur(6px);
}

.app-feedback--success {
  /* 白字在品牌绿上只有 3.0:1，深绿保留成功语义并达到 6.6:1 */
  background: rgba(5, 108, 55, 0.95);
}

.app-feedback--error {
  background: rgba(198, 0, 26, 0.95);
}

.app-feedback-enter-active,
.app-feedback-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.app-feedback-enter-from,
.app-feedback-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}
</style>
