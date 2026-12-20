import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_EARS_SETTINGS } from '../src/config.js'
import { startLiveDictation, type LiveRecording } from '../src/client/live-dictation.js'
import { RealtimeAudioCaptureSession, type LiveCaptureOptions } from '../src/client/realtime-audio-capture.js'
import { createVoiceStateSetter, VoiceInputSession } from '../src/client/voice-session.js'
import type { EarsRemote } from '../src/remote.js'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function record() {
  vi.useFakeTimers()
  const voiceSession = new VoiceInputSession()
  const latestDraftRef = { current: '草稿' }
  const autoSendAfterStopRef = { current: null as number | null }
  const liveRef = { current: null as LiveRecording | null }
  const setDraft = vi.fn()
  let send!: (audio: string) => Promise<void>
  let options!: LiveCaptureOptions
  const mic = {
    start: (fn: typeof send, config: LiveCaptureOptions) => { send = fn; options = config },
    microphoneActive: true,
    stop: vi.fn(async () => { await options.ready }),
    abort: vi.fn()
  }
  vi.spyOn(RealtimeAudioCaptureSession, 'create').mockResolvedValue(mic as unknown as RealtimeAudioCaptureSession)
  const finish = Promise.withResolvers<{ ok: true; value: { status: 'ok'; text: string } }>()
  const remote = {
    startRealtime: async () => ({ ok: true, value: { sessionId: 'test' } }),
    sendRealtimeAudio: async (_id: string, text: string) => ({ ok: true, value: { text } }),
    finishRealtime: () => finish.promise,
    cancelRealtime: vi.fn()
  }
  startLiveDictation({
    voiceSession, liveRef, autoSendAfterStopRef, mountedRef: { current: true },
    settingsRef: { current: { ...DEFAULT_EARS_SETTINGS, maxRecordingSeconds: 30, voiceSoundsEnabled: false, polishingEnabled: false } },
    latestDraftRef, actionsRef: { current: { setDraft } }, polishAbortRef: { current: null },
    remote: remote as unknown as EarsRemote, setState: createVoiceStateSetter(voiceSession),
    uiLocale: 'zh', buttonRef: { current: null }
  })
  await vi.advanceTimersByTimeAsync(0)
  await options.ready
  const confirm = (text: string) => finish.resolve({ ok: true, value: { status: 'ok', text } })
  return { mic, options, setDraft, send, liveRef, latestDraftRef, voiceSession, confirm, autoSendAfterStopRef, remote }
}

describe('live dictation', () => {
  it('revises only the suffix and waits for the last phrase before returning to idle', async () => {
    const r = await record()
    expect(r.voiceSession.getSnapshot().compact).toBe(true)
    await r.send('明天')
    await r.send('明天')
    await r.send('明天见')
    const done = r.liveRef.current!.stop()
    expect(r.voiceSession.getSnapshot().state).toBe('transcribing')
    r.confirm('明天见。')
    await done
    expect(r.setDraft.mock.calls.flat()).toEqual(['草稿明天', '草稿明天见', '草稿明天见。'])
    expect(r.voiceSession.getSnapshot().state).toBe('idle')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('preserves manual edits when a late final result arrives', async () => {
    const r = await record()
    await r.send('识别')
    r.autoSendAfterStopRef.current = 0
    const done = r.liveRef.current!.stop()
    r.latestDraftRef.current = '手动编辑'
    r.confirm('识别结果')
    await done
    expect(r.latestDraftRef.current).toBe('手动编辑')
    expect(r.autoSendAfterStopRef.current).toBeNull()
    expect(r.setDraft).toHaveBeenCalledTimes(1)
  })

  it('cancels a pending send when the final response times out', async () => {
    const r = await record()
    await r.send('保留')
    r.autoSendAfterStopRef.current = 0
    const done = r.liveRef.current!.stop()
    await vi.advanceTimersByTimeAsync(15050)
    await done
    expect(r.liveRef.current).toBeNull()
    expect(r.autoSendAfterStopRef.current).toBeNull()
    expect(r.voiceSession.getSnapshot().state).toBe('error')
    expect(r.remote.cancelRealtime).toHaveBeenCalledWith('test')
    expect(r.latestDraftRef.current).toBe('草稿保留')
  })

  it('shows a warning and releases the microphone on a stalled input', async () => {
    const r = await record()
    await vi.advanceTimersByTimeAsync(3700)
    expect(r.mic.abort).toHaveBeenCalledOnce()
    expect(r.voiceSession.getSnapshot().state).toBe('error')
  })
})
