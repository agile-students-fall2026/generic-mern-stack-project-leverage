// navigator.clipboard only exists on https or localhost, so on plain http copy through a hidden text box
export async function copyText(text) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text)
    return
  }
  const box = document.createElement('textarea')
  box.value = text
  document.body.appendChild(box)
  box.select()
  const copied = document.execCommand('copy')
  box.remove()
  if (!copied) {
    throw new Error('Could not copy')
  }
}