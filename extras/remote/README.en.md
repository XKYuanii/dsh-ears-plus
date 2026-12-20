# Optional DS Remote patches

[简体中文](README.md) · **English**

These are independent patches for **DS Harness Remote 0.6.11 on Windows DSH Desktop**. They are never run by the dsh-ears-plus plugin. The standard voice plugin works without this download.

Use the archive on the **controlling desktop**. The remote computer and mobile clients need no install. You need Node.js 22.19+ or 24+ and an unmodified copy of the published [DS Remote](https://github.com/liguobao/ds-harness-remote) package in your default desktop profile. Older custom patches are left untouched. Do not install over another patched copy.

| Option | Behavior |
| --- | --- |
| `voice` | Runs the entire `dshEars` namespace on the controlling desktop during Remote sessions. Recognition, settings, credentials and optional polishing use that desktop's plugin and provider. Enable one local voice plugin, either Plus or the original. |
| `images` | Previews session images and opens a lightbox through the connected device's download tickets. The peer must support binary workspace downloads. No local path fallback. |
| `markdown` | Retries an out-of-workspace Markdown preview in the file's own visible workspace. Only Windows workspaces directly under the parent you select are eligible. This affects reads and metadata lookups for Markdown files only. |

## Install the options you want

1. Fully quit DSH Desktop. Extract **dsh-ears-plus-remote-0.6.11.zip** from the [release](https://github.com/XKYuanii/dsh-ears-plus/releases/tag/v0.4.5).
2. Open PowerShell in the extracted folder containing `manage.mjs`. Check the installed Remote version and current options with `node .\manage.mjs status`.
3. Run any of the following commands. Each adds only the selected option. Restart DSH Desktop when finished.

```powershell
node .\manage.mjs apply voice
node .\manage.mjs apply images
node .\manage.mjs apply markdown --parent "E:/Projects"
```

Replace `E:/Projects` with the **remote** parent directory of your trusted workspaces. For example, `E:/Projects/Notes` may link to `E:/Projects/Docs/report.md`. Both folders must be registered and visible on the connected device. The destination needs a non-archived session. A drive root is rejected.

You can also combine options in a single command.

```powershell
node .\manage.mjs apply voice images markdown --parent "E:/Projects"
```

The Markdown option allows a link to read a document from a different workspace within the selected folder. Only select a parent containing workspaces you trust together. The parent is recorded in your local patched plugin. Do not share the patched files.

## Remove or check options

```powershell
node .\manage.mjs remove markdown
node .\manage.mjs remove voice images
node .\manage.mjs remove all
node .\manage.mjs status
```

Quit and reopen DSH after any change. Removal preserves unselected options. The installer checks the original SHA-256 digests and the complete generated output. Clean backups are stored under `%LOCALAPPDATA%\DSH-Ears-Plus\remote-0.6.11`. Keep the backups and installer until you have removed the patches.

An upstream update can replace these changes. There is no background service or automatic patching. This installer refuses to change other versions or unknown edits.

## Licensing

The optional scripts are distributed under the [MIT license](LICENSE). The original DS Remote contributors' [MIT notice](LICENSE-Remote) covers the upstream code referenced in the patch. The archive contains no DS Remote binaries, profiles, voice credentials, conversation records or private rename maps.
