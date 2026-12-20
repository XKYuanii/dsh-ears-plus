import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type { RemoteTextResult } from '../remote-contract.js'
import { effectiveRecordingSeconds, type EarsSettings } from '../config.js'
import { createSpeechPreview } from './speech-preview.js'
import { RealtimeAudioCaptureSession } from './realtime-audio-capture.js'
import { playClick } from './sounds.js'
import { settleWithin } from './voice-capture.js'
import { applyVoiceFailure, classifyVoiceFailure } from './voice-error.js'
import { commitTranscript, updateDraft, type CommitTranscriptOptions } from './voice-flow.js'
import type { VoiceInputSession } from './voice-session.js'

export type LiveRecording = {
  stop(): Promise<void>
  abort(): void
  edited(): void
}

interface LiveOptions extends Pick<CommitTranscriptOptions, 'latestDraftRef' | 'actionsRef' | 'polishAbortRef' | 'remote' | 'setState'> {
  liveRef: { current: LiveRecording | null }
  voiceSession: VoiceInputSession
  mountedRef: { current: boolean }
  settingsRef: { current: EarsSettings }
  autoSendAfterStopRef: { current: number | null }
  uiLocale: string
  buttonRef: { current: HTMLButtonElement | null }
}

export function startLiveDictation({
  liveRef, voiceSession, mountedRef, settingsRef, autoSendAfterStopRef,
  latestDraftRef, actionsRef, polishAbortRef, remote, setState, uiLocale, buttonRef
}: LiveOptions) {
  if (liveRef.current) return
  const en = /^en/i.test(uiLocale)
  const msg = (zh: string, english: string) => en ? english : zh
  const epoch = voiceSession.captureEpoch()
  const baseDraft = latestDraftRef.current
  const preview = createSpeechPreview(buttonRef)
  let expected = baseDraft
  const controller = new AbortController()
  const {signal} = controller
  let capture: RealtimeAudioCaptureSession | undefined
  let id: string | undefined
  let openTimer: ReturnType<typeof setTimeout>
  let tick: ReturnType<typeof setInterval>
  let limitTimer: ReturnType<typeof setTimeout>
  let noticeTimer: ReturnType<typeof setTimeout>
  let stopping = false, lastFrameAt = 0, meterAt = 0, soundAt = 0
  let startedAt = 0, waitingSince = 0, lastText = '', lastAck = 0
  const live = {stop, abort, edited}
  const current = () => mountedRef.current && voiceSession.isCurrentEpoch(epoch)
    && liveRef.current === live && !signal.aborted
  const hint = (text: string, compact = false) => voiceSession.setLiveHint(text, compact)
  const clearTimers = () => {
    clearInterval(tick)
    clearTimeout(openTimer)
    clearTimeout(limitTimer)
    clearTimeout(noticeTimer)
    preview?.dispose()
  }
  function cancelRemote(sessionId?: string) {
    if (sessionId != null) Promise.resolve(remote.cancelRealtime(sessionId)).catch(() => {})
  }
  function abort() {
    if (liveRef.current !== live) return
    liveRef.current = null
    autoSendAfterStopRef.current = null
    clearTimers()
    controller.abort()
    capture?.abort()
    cancelRemote(id)
  }
  function edited() {
    fail(msg('已停止听写，保留手动编辑的内容', 'Dictation stopped. Your edits are preserved.'))
  }
  function fail(reason: unknown) {
    if (!current()) return
    abort()
    if (typeof reason === 'string') return setState('error', reason)
    const message = reason && typeof reason === 'object' && 'message' in reason ? String(reason.message) : ''
    const code = reason && typeof reason === 'object' && 'code' in reason ? String(reason.code) : undefined
    if (message === 'Realtime audio chunk delivery timed out')
      return setState('error', msg('音频上传超时，已保留草稿，请重试', 'Audio upload timed out. Draft kept. Try again.'))
    if (classifyVoiceFailure(message, code) === 'empty')
      return noSpeech()
    applyVoiceFailure(voiceSession, 'asr', reason)
  }
  function noSpeech() {
    setState('error', msg('没识别到语音，未发送。请检查麦克风', 'No speech recognized. Nothing sent. Check your microphone.'))
  }
  // Calculate the meter on the exact channel being transcribed. A human
  // pause is not a lost device: the audio callback should still be firing.
  function onSamples(samples: Float32Array) {
    if (!current() || stopping) return
    const now = Date.now()
    lastFrameAt = now
    let sum = 0
    for (const s of samples) sum += s*s
    const rms = Math.sqrt(sum / Math.max(1, samples.length))
    if (rms >= 0.008) {
      soundAt = now
      if (!waitingSince) waitingSince = now
    }
    if (now - meterAt >= 50) {
      meterAt = now
      voiceSession.pushAudioLevel(Math.min(1, Math.sqrt(rms * 6)))
    }
  }
  function progress() {
    if (!current() || stopping) return
    const now = Date.now()
    if (now - lastFrameAt > 3500 || !capture?.microphoneActive) {
      return fail(msg('麦克风采音中断，已保留草稿，请重新录音', 'Microphone interrupted. Draft kept. Record again.'))
    }
    if (id == null) return hint(msg('正在录音，连接识别服务中', 'Recording · connecting'), now-startedAt < 1500)
    if (now - lastAck > 1500) return hint(msg('正在录音，上传较慢', 'Recording · slow upload'))
    if (waitingSince && now - waitingSince > 3500 && (now - soundAt < 1800 || !lastText))
      return hint(msg('已收到声音，等待识别返回', 'Sound detected · waiting for text'))
    if (!soundAt && now - startedAt > 2500)
      return hint(msg('音量较低，请检查麦克风', 'Low input · check microphone'))
    if (soundAt && now - soundAt > 2500) return hint(msg('正在听，可继续说', 'Listening · keep speaking'), true)
    hint(lastText ? msg('实时听写中', 'Dictating') : msg('正在听', 'Listening'), true)
  }
  function display(transcript: string) {
    if (latestDraftRef.current !== expected) {
      edited()
      return false
    }
    if (transcript && transcript !== lastText) {
      waitingSince = 0
      lastText = transcript
      expected = updateDraft(baseDraft, transcript, latestDraftRef, actionsRef)
      if (current()) preview?.update(baseDraft, transcript)
    }
    return current()
  }
  async function send(audio: string) {
    if (!current()) return
    if (!id) throw new Error('Missing recording session')
    const result = await remote.sendRealtimeAudio(id, audio, signal)
    if (!current()) return
    if (!result.ok) throw result.error
    lastAck = Date.now()
    display(result.value.text.trim())
  }
  async function connect() {
    const started = await remote.startRealtime(signal)
    if (!started.ok) throw started.error
    if (!current()) return cancelRemote(started.value.sessionId)
    id = started.value.sessionId
    clearTimeout(openTimer)
    lastAck = Date.now()
    progress()
  }
  async function begin() {
    setState('starting')
    hint('', true)
    noticeTimer = setTimeout(() => {
      if (current() && !capture) hint(msg('正在等待麦克风权限', 'Waiting for microphone access'))
    }, 1200)
    openTimer = setTimeout(() => fail(msg('麦克风未就绪，请检查权限', 'Microphone not ready. Check permissions.')), 12000)
    const mic = await RealtimeAudioCaptureSession.create(signal)
    if (!current()) return mic.abort()
    capture = mic
    clearTimeout(noticeTimer)
    clearTimeout(openTimer)
    openTimer = setTimeout(() => fail(msg('连接识别服务超时，请重试', 'Recognition connection timed out. Try again.')), 10000)
    startedAt = lastFrameAt = Date.now()
    // Opening the socket does not block capture. Only the first delivery
    // waits for the handshake, outside its per-packet RPC timeout.
    const ready = connect().catch(fail)
    capture.start(send, {ready, onSamples, fail})
    setState('recording')
    progress()
    tick = setInterval(progress, 400)
    limitTimer = setTimeout(stop, Math.max(1, effectiveRecordingSeconds(settingsRef.current)) * 1000)
  }
  async function stop() {
    if (!current() || stopping) return
    stopping = true
    clearInterval(tick)
    clearTimeout(limitTimer)
    if (!capture) {
      abort()
      setState('idle')
      return
    }
    setState('transcribing')
    const confirming = msg('正在确认最后一句', 'Finishing last phrase')
    hint(confirming, true)
    noticeTimer = setTimeout(() => { if (current()) hint(confirming); }, 550)
    try {
      const drained = await settleWithin(capture.stop(), 12000)
      if (!current()) return
      if (!drained.settled) return fail(msg('尾段上传超时，保留草稿，未发送', 'Final upload timed out. Draft kept. Nothing sent.'))
      if (!id) throw new Error('Missing recording session')
      if (settingsRef.current.voiceSoundsEnabled !== false) playClick(.4)
      const finished = await settleWithin<RemoteResult<RemoteTextResult>>(remote.finishRealtime(id, signal), 15000)
      if (!current()) return
      if (!finished.settled) return fail(msg('识别超时，保留草稿，未发送', 'Recognition timed out. Draft kept. Nothing sent.'))
      const result = finished.value
      if (!result.ok) return fail(result.error)
      if (result.value.status === 'error') return fail(result.value)
      const transcript = result.value.text.trim()
      if (!transcript) {
        abort()
        return noSpeech()
      }
      if (!display(transcript)) return
      clearTimers()
      commitTranscript({
        transcript, baseDraft, expectedDraft: expected, requireUnchanged: true,
        transcriptAlreadyApplied: true, settings: settingsRef.current, remote,
        setState, latestDraftRef, actionsRef, polishAbortRef,
        isCurrent: () => mountedRef.current && voiceSession.isCurrentEpoch(epoch)
      })
      if (liveRef.current === live) liveRef.current = null
    } catch (error) {
      fail(error)
    }
  }
  liveRef.current = live
  begin().catch(fail)
}
