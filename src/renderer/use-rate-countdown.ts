import { ref, watch, type Ref } from 'vue';
import type { PriceCheckView } from '../shared/ipc';

export function useRateCountdown(price: Ref<PriceCheckView | null>) {
  const seconds = ref(0);
  watch(() => {
    const view = price.value;
    return view?.state === 'rate' ? view.ranAt + (view.retryAfterMs ?? 0) : 0;
  }, (deadline, _, onCleanup) => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const remaining = Math.max(0, deadline - Date.now());
      seconds.value = Math.ceil(remaining / 1000);
      if (remaining > 0) timer = setTimeout(tick, remaining % 1000 || 1000);
    }
    tick();
    onCleanup(() => clearTimeout(timer));
  }, { immediate: true });
  return seconds;
}
