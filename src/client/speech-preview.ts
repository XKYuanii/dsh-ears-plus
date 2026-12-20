import styles from './MicrophoneButton.module.css'

// Style the pending suffix without touching Lexical's DOM or selection.
export function createSpeechPreview(buttonRef: { current: HTMLButtonElement | null }) {
  const card = buttonRef?.current?.closest?.("[data-composer-card]")
  if (!card) return null
  const doc = card.ownerDocument
  const win = doc?.defaultView
  const registry = win?.CSS?.highlights
  if (!win || !registry || !win.Highlight) return null
  const name = styles['dsh-ears-preview']
  let active: Highlight | undefined, pending = "", previous = ""
  const clear = () => {
    if (active && registry.get(name) === active) registry.delete(name)
    active = undefined
  }
  // Soft wraps require no special handling. Lexical can represent hard
  // breaks with <br> or separate paragraphs instead of text characters.
  const normalize = (text: string) => text.replace(/[\r\n\u200b]/g, "").replace(/\u00a0/g, " ")
  const paint = () => {
    clear()
    if (!pending) return
    const editor = card.querySelector("[data-composer-input]")
    if (!editor) return
    const walk = doc.createTreeWalker(editor, win.NodeFilter.SHOW_TEXT)
    let all = ""
    const nodes: [Text, number][] = []
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (node.parentElement?.closest('[contenteditable="false"], [data-lexical-decorator]')) continue
      if (!(node instanceof Text)) continue
      const data = normalize(node.data)
      if (!data) continue
      nodes.push([node, all.length])
      all += data
    }
    if (all === previous || !all.endsWith(pending)) return
    const from = all.length - pending.length
    const [start, offset] = nodes.reverse().find(([,at]) => at <= from)!
    let index = 0, chars = from - offset
    while (chars && index < start.length) {
      if (normalize(start.data[index])) --chars
      ++index
    }
    const end = nodes[0][0]
    const range = doc.createRange()
    range.setStart(start, index)
    range.setEnd(end, end.length)
    active = new win.Highlight(range)
    registry.set(name, active)
  }
  const observer = new win.MutationObserver(records => {
    const editor = card.querySelector("[data-composer-input]")
    if (!editor || records.some(r => editor.contains(r.target) ||
      Array.from(r.addedNodes).some(node => node.contains(editor)))) paint()
  })
  observer.observe(card, {subtree:true, childList:true, characterData:true})
  return {
    update(base: string, text: string) {
      previous = normalize(base)
      pending = normalize(text)
      paint()
    },
    dispose() {
      observer.disconnect()
      clear()
    }
  }
}
