import { onBeforeUnmount, onMounted } from 'vue'

/** Near-real-time updates: how often a visible screen re-reads its data. */
export const LIVE_REFRESH_MS = 3_000

/**
 * Calls `refresh` now, then every few seconds while the page is visible, and
 * again as soon as it becomes visible. Amplify Gen 3 has no realtime
 * subscriptions, so screens poll; a hidden tab costs nothing.
 */
export function useLiveRefresh(refresh: () => Promise<unknown>, intervalMs = LIVE_REFRESH_MS) {
  let timer: ReturnType<typeof setInterval> | undefined
  let running = false

  async function tick() {
    if (running) return
    running = true
    try {
      await refresh()
    } finally {
      running = false
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') tick()
  }

  onMounted(() => {
    tick()
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') tick()
    }, intervalMs)
    document.addEventListener('visibilitychange', onVisibility)
  })

  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  })

  return { refreshNow: tick }
}
