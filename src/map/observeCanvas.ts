// Flow can call onInit while WebKit is delivering ResizeObserver records.
// Read the initial size now, observe on the next frame, and never mutate
// an observed viewport inside the notification delivery.
export function observeCanvas(element: HTMLElement, fit: () => void) {
  let width = element.clientWidth,
    height = element.clientHeight
  let pending = 0
  fit()
  const observer = new ResizeObserver(() => {
    if (element.clientWidth === width && element.clientHeight === height) return
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => {
      width = element.clientWidth
      height = element.clientHeight
      if (width && height) fit()
    })
  })
  const attach = requestAnimationFrame(() => observer.observe(element))
  return () => {
    cancelAnimationFrame(attach)
    cancelAnimationFrame(pending)
    observer.disconnect()
  }
}
