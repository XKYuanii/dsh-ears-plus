import { useEffect, type MutableRefObject } from 'react'
import type { InputActions } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { VoiceInputSession } from './voice-session.js'
import type { LiveRecording } from './live-dictation.js'

type Ref<T> = MutableRefObject<T>

export interface SendOptions {
  buttonRef: Ref<HTMLButtonElement | null>
  liveRef: Ref<LiveRecording | null>
  autoSendAfterStopRef: Ref<number | null>
  latestDraftRef: Ref<string>
  actionsRef: Ref<InputActions>
  voiceSession: VoiceInputSession
}

// Intercept a deliberate send only for this composer's live session. Let DSH
// perform the submission and enforce its own admission and attachment checks.
export function useVoiceSend(options: SendOptions) {
  const { buttonRef, liveRef, autoSendAfterStopRef: pending, latestDraftRef, actionsRef, voiceSession } = options
  useEffect(() => {
    const mic = buttonRef.current
    const card = mic?.closest<HTMLElement>('[data-composer-card]')
    if (!mic || !card) return
    let frame = 0
    let styled: HTMLButtonElement | null = null
    let pressed: HTMLButtonElement | null = null
    function primary(): HTMLButtonElement | null {
      if (!mic || !card || card.querySelector('[data-composer-input][aria-disabled=true]')) return null
      for (let node: HTMLElement | null = mic; node && node !== card; node = node.parentElement) {
        const btn = node.nextElementSibling
        if (!(btn instanceof HTMLButtonElement) || !btn.matches('button[aria-busy]')) continue
        // The same position can hold Stop or Retry. Never repurpose those.
        if (btn.matches('[aria-busy=true],[data-sending]') || /stop|停止|retry|重试/i.test(btn.ariaLabel ?? '')) return null
        return btn.querySelector(':scope > svg[viewBox="0 0 16 16"]:not([class]) > path') ? btn : null
      }
      return null
    }
    const sync = () => {
      const ready = liveRef.current && ['starting', 'recording'].includes(voiceSession.getSnapshot().state)
      const next = pending.current !== null || ready ? primary() : null
      if (styled && styled !== next) delete styled.dataset.earsSend
      styled = next
      if (next) next.dataset.earsSend = pending.current === null ? 'ready' : 'waiting'
    }
    const clear = () => {
      cancelAnimationFrame(frame)
      frame = 0
      pending.current = null
      sync()
    }
    function request(event: Event) {
      event.preventDefault()
      event.stopPropagation()
      if (!liveRef.current || pending.current !== null) return
      pending.current = voiceSession.captureEpoch()
      sync()
      void liveRef.current.stop()
    }
    const keydown = (event: KeyboardEvent) => {
      if (!liveRef.current && pending.current === null) return
      if (event.defaultPrevented || event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return
      const target = event.target
      if (!(target instanceof Node) || (target !== document.body && target !== mic && target !== primary() && !card.querySelector('[data-composer-input]')?.contains(target))) return
      if (event.repeat) { event.preventDefault(); return }
      request(event)
    }
    const pointer = (event: MouseEvent) => {
      if (event.button !== 0 || !(event.target instanceof Node)) return
      if (event.type === 'pointerdown') pressed = null
      else if (event.detail && pressed?.contains(event.target)) {
        pressed = null
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (event.defaultPrevented || (!liveRef.current && pending.current === null)) return
      const btn = primary()
      if (!btn?.contains(event.target)) return
      if (event.type === 'pointerdown') {
        if (!btn.disabled) return
        pressed = btn
      }
      request(event)
    }
    const onEdit = (event: Event) => {
      if (!event.isTrusted || !(event.target instanceof Element) || !event.target.closest('[data-composer-input]')) return
      if (liveRef.current || pending.current !== null) {
        clear()
        liveRef.current?.edited()
      }
    }
    let lastState = voiceSession.getSnapshot().state
    const unsubscribe = voiceSession.subscribe(() => {
      const { state } = voiceSession.getSnapshot()
      if (lastState === state) return
      lastState = state
      const epoch = pending.current
      sync()
      if (epoch === null) return
      if (!voiceSession.isCurrentEpoch(epoch) || state === 'starting' || state.endsWith('error')) return clear()
      if (state !== 'idle' || frame) return
      const expected = latestDraftRef.current
      frame = requestAnimationFrame(() => {
        frame = 0
        const valid = pending.current === epoch && voiceSession.isCurrentEpoch(epoch) &&
          latestDraftRef.current === expected && expected.trim() && card.isConnected &&
          voiceSession.getSnapshot().state === 'idle'
        clear()
        if (valid) actionsRef.current.submit()
      })
    })
    const observer = new MutationObserver(sync)
    observer.observe(card, { childList: true, subtree: true, attributeFilter: ['aria-busy', 'aria-label', 'aria-disabled', 'data-sending'] })
    card.addEventListener('input', onEdit, true)
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('pointerdown', pointer, true)
    window.addEventListener('click', pointer, true)
    return () => {
      unsubscribe()
      observer.disconnect()
      clear()
      if (styled) delete styled.dataset.earsSend
      card.removeEventListener('input', onEdit, true)
      window.removeEventListener('keydown', keydown, true)
      window.removeEventListener('pointerdown', pointer, true)
      window.removeEventListener('click', pointer, true)
    }
  }, [voiceSession, buttonRef, liveRef, pending, latestDraftRef, actionsRef])
}
