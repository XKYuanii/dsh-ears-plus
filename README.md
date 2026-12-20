# dsh-ears-plus

Live voice input for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). This community fork of [JUNZE’s dsh-ears 0.4.4](https://github.com/WizisCool/dsh-ears/tree/v0.4.4) focuses on the time between pressing the microphone and sending a message.

[Download the plugin](https://github.com/XKYuanii/dsh-ears-plus/releases/latest) · [Voice setup](README.en.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)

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
3. Reopen DSH if the microphone has not appeared. Open the plugin settings and follow [Voice setup](README.en.md).

### Web

The command allows the install script for the bundled Whisper dependency. From the directory containing the release archive, run

```sh
dsh plugin --profile web add --allow-build=@fugood/whisper.node ./dsh-ears-plus-0.4.5.tgz
```

Restart the web host and refresh the browser. Desktop manages its own profile.

## Optional DS Remote support

The [Remote add-on](https://github.com/XKYuanii/dsh-ears-plus/tree/master/extras/remote) is a separate ZIP for Windows Desktop and DS Harness Remote 0.6.11. Choose local voice routing, image previews or Markdown previews between trusted sibling workspaces independently. Installing the voice plugin leaves Remote unchanged.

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
