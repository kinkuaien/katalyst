// This is a preference of the device, not part of a learner's backups.
// The iOS web view intentionally uses an ephemeral website data store.
const key = 'katalyst.appearance'
const apple = window.webkit?.messageHandlers?.katalyst
const android = window.KatalystAndroid
function paint(night: boolean) {
  document.documentElement.toggleAttribute('data-night', night)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#142530' : '#ffffff')
}
export async function loadTheme() {
  let night = document.documentElement.hasAttribute('data-night')
  try {
    if (apple) night = (await apple.postMessage({ task: 'appearance', payload: '' })) === 'night'
  } catch {
    // Display settings must not block reading study records.
  }
  paint(night)
  return night
}
export function saveTheme(night: boolean) {
  paint(night)
  const value = night ? 'night' : 'day'
  try {
    if (apple) void apple.postMessage({ task: 'appearance', payload: value }).catch(() => {})
    else if (android?.setNightMode) android.setNightMode(night)
    else localStorage.setItem(key, value)
  } catch {
    // Restricted web views may only allow changing the current page.
  }
}
