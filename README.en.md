# Voice setup

[Back to installation](README.md)

## Live dictation

1. Open **dsh-ears-plus** in the plugin settings. Select cloud recognition, **Volcengine**, then **Doubao live dictation**.
2. Enter your own Volcengine API key and choose the streaming resource enabled for your account. Leave the language field blank for Chinese and English. A specific language other than `zh-CN` uses sentence recognition.
3. Allow microphone access. Press the microphone or use the default **Ctrl+Shift+Space** shortcut. Press it again to finish without sending.

For a first test, type a short prefix and dictate a sentence with a pause. The new words should appear in gray on browsers with CSS Custom Highlight support. The final correction can change punctuation or wording. Your typed prefix should remain intact.

## When recognition is slow

| What you see | What to check |
| --- | --- |
| No input level | Microphone permissions, selected device and input volume |
| Sound detected, waiting for text | Network connection and the streaming service |
| Connection or upload timeout | Keep the draft, verify connectivity, then start another recording |
| API or resource error | Confirm the streaming resource and API key belong to the same provider account |

Editing while live dictation is running stops the recording. If you send during dictation, wait for the last phrase to settle before switching conversations.

## Updates and removal

The About panel checks GitHub Releases when requested. Download the newer plugin archive and install it in the same profile. To return to the original plugin, disable Plus before re-enabling dsh-ears. The two plugins have separate settings.
