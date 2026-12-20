# dsh-ears-plus

[简体中文](README.md) · **English**

Live voice input for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). This community fork of [JUNZE’s dsh-ears 0.4.4](https://github.com/WizisCool/dsh-ears/tree/v0.4.4) focuses on the time between pressing the microphone and sending a message.

[Download the plugin](https://github.com/XKYuanii/dsh-ears-plus/releases/latest) · [Voice setup](#voice-setup) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)

## What changes while you speak

- **Start talking as soon as the microphone is ready.** The client buffers audio while the recognition service connects. Three white bars in the red button show the input level.
- **See words as they arrive.** Volcengine's default bilingual streaming model can revise the gray text. Earlier typed text keeps its color. The preview clears when recognition finishes.
- **Choose when to send.** Press the microphone again to keep an editable draft. Press Enter or click Send during live dictation to wait for the final phrase and submit once. A manual edit, recognition failure or timeout cancels that pending send.

The live path uses Volcengine. Other backends keep their existing recognition behavior. The first result depends on microphone readiness, the network and the provider.

## Install

Use DSH `>=0.2.0-rc.1`. A source checkout also needs Node.js `^22.19.0 || >=24.0.0` and pnpm.

**Disable the original dsh-ears in this profile first.** The two plugins share the voice service and microphone slot. Plus stores its configuration separately. Set up the provider again in Plus.

### Desktop

1. Download **dsh-ears-plus-0.4.5.tgz** from the [release](https://github.com/XKYuanii/dsh-ears-plus/releases/tag/v0.4.5). The GitHub source archives require a build.
2. In **Plugins**, use the install-from-spec option. Enter the absolute path to the downloaded archive. Review the resolved package name. If DSH asks about the bundled Whisper dependency, review the build request for `@fugood/whisper.node`. Enable `dsh-ears-plus`.
3. Reopen DSH if the microphone has not appeared. Open the plugin settings and follow [Voice setup](#voice-setup).

### Web

The command allows the install script for the bundled Whisper dependency. From the directory containing the release archive, run

```sh
dsh plugin --profile web add --allow-build=@fugood/whisper.node ./dsh-ears-plus-0.4.5.tgz
```

Restart the web host and refresh the browser. Desktop manages its own profile.

## Voice setup

### Live dictation

1. Open **dsh-ears-plus** in the plugin settings. Select cloud recognition, **Volcengine**, then **Doubao live dictation**.
2. Enter your own Volcengine API key and choose the streaming resource enabled for your account. Leave the language field blank for Chinese and English. A specific language other than `zh-CN` uses sentence recognition.
3. Allow microphone access. Press the microphone or use the default **Ctrl+Shift+Space** shortcut. Press it again to finish without sending.

For a first test, type a short prefix and dictate a sentence with a pause. The new words should appear in gray on browsers with CSS Custom Highlight support. The final correction can change punctuation or wording. Your typed prefix should remain intact.

### When recognition is slow

| What you see | What to check |
| --- | --- |
| No input level | Microphone permissions, selected device and input volume |
| Sound detected, waiting for text | Network connection and the streaming service |
| Connection or upload timeout | Keep the draft, verify connectivity, then start another recording |
| API or resource error | Confirm the streaming resource and API key belong to the same provider account |

Editing while live dictation is running stops the recording. If you send during dictation, wait for the last phrase to settle before switching conversations.

### Updates and removal

The About panel checks GitHub Releases when requested. Download the newer plugin archive and install it in the same profile. To return to the original plugin, disable Plus before re-enabling dsh-ears. The two plugins have separate settings.

## Optional DS Remote support

The [Remote add-on](https://github.com/XKYuanii/dsh-ears-plus/blob/master/extras/remote/README.en.md) is a separate ZIP for Windows Desktop and DS Harness Remote 0.6.11. Choose local voice routing, image previews or Markdown previews between trusted sibling workspaces independently. Installing the voice plugin leaves Remote unchanged.

## Build from source

```sh
git clone https://github.com/XKYuanii/dsh-ears-plus.git
cd dsh-ears-plus
pnpm install --frozen-lockfile
pnpm check
pnpm test tests/live-dictation.test.ts tests/realtime-audio-capture.test.ts tests/volcengine-asr.test.ts
pnpm build
pnpm verify:package
```

Use `pnpm pack` to make an installable archive. Updates are distributed on GitHub Releases. This fork does not publish to npm.

## Data and licensing

With cloud recognition, microphone audio goes through the DSH host to the selected provider. Provider terms and usage charges apply. Credentials belong in the host settings. Keep API keys, recordings and conversation logs out of issue reports.

The original code and its copyright notice remain under the [MIT license](LICENSE). Plus is maintained independently by [XKYuanii](https://github.com/XKYuanii).
