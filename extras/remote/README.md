# DS Remote 可选补丁

**简体中文** · [English](README.en.md) · [返回语音插件首页](../../README.md)

[下载 Remote 0.6.11 可选补丁（ZIP）](https://github.com/XKYuanii/dsh-ears-plus/releases/download/v0.4.5/dsh-ears-plus-remote-0.6.11.zip)

**装在你用来控制另一台电脑的 Windows 电脑上。** 例如，用笔记本远程操作台式机，就把补丁装在笔记本上。被控电脑和手机都不用安装。

## 选哪些功能

| 选项 | 作用 | 使用条件 |
| --- | --- | --- |
| `voice` | 远程对话使用控制端的语音识别、设置、密钥及可选润色服务 | 控制端已启用 `dsh-ears-plus` 或原版 `dsh-ears`，二选一 |
| `images` | 在远程对话中直接预览图片，点击可放大 | 被控端支持工作区文件的二进制下载 |
| `markdown` | 当前会话链接到另一个工作区的 Markdown 文件时，尝试从文件所属工作区读取 | 两个工作区都已登记、可见，并且直接位于你指定的远端父目录下 |

这三项可以分别安装。如果只需要看图片，单独安装 `images` 即可，无需安装语音插件。

## 安装前检查

- 适用于 Windows 版 DSH Desktop，需安装 Node.js，建议使用 22.19 及以上的 22 系列或 24 及以上版本。
- 仅支持默认桌面配置中未经修改的 `ds-harness-remote 0.6.11`。如已用其他工具修改过，请先用原工具还原。
- 完全退出控制端的 DSH，解压 ZIP，在包含 `manage.mjs` 的目录中打开 PowerShell。

先查看当前状态。此命令只检查，不写入文件。

```powershell
node .\manage.mjs status
```

## 按需安装

每条命令只启用对应的功能，已安装的其他选项会保留。执行完需要的命令后，重新打开 DSH 并连接远端。

### 使用本机语音输入

```powershell
node .\manage.mjs apply voice
```

语音相关的请求会交给控制端的插件处理。识别服务和 API Key 也以控制端的配置为准。

### 预览远程图片

```powershell
node .\manage.mjs apply images
```

图片通过当前连接设备的下载凭据读取。远程读取失败时，不会尝试打开控制端的同名文件。

### 跨工作区预览 Markdown

```powershell
node .\manage.mjs apply markdown --parent "E:/Projects"
```

**把 `E:/Projects` 换成被控电脑上的实际父目录。** 假设被控电脑登记了以下两个工作区。

```text
E:/Projects/
├── Notes/
└── Docs/
    └── report.md
```

在 `Notes` 的对话中点击指向 `E:/Projects/Docs/report.md` 的链接，如果原请求因超出当前工作区而被拒绝，补丁会尝试通过 `Docs` 中未归档的会话读取。远端仍会执行该工作区的权限检查。

只选择你愿意相互预览文档的工作区共同所在的父目录。不能选择盘符根目录。补丁只处理 `.md` 和 `.markdown` 的文件信息与读取请求，不处理写入。指定的目录会保存在本机打过补丁的插件文件里，请勿直接分享这些文件。

### 一次安装多项

只装语音和图片时运行下面这条命令。

```powershell
node .\manage.mjs apply voice images
```

三项都需要时，替换父目录后运行下面这条命令。

```powershell
node .\manage.mjs apply voice images markdown --parent "E:/Projects"
```

## 卸载与恢复

先完全退出控制端的 DSH。在同一目录的 PowerShell 中选择对应命令，执行后重新打开 DSH。

| 操作 | 命令 |
| --- | --- |
| 只移除语音补丁 | `node .\manage.mjs remove voice` |
| 只移除图片补丁 | `node .\manage.mjs remove images` |
| 只移除 Markdown 补丁 | `node .\manage.mjs remove markdown` |
| 移除本工具安装的全部补丁 | `node .\manage.mjs remove all` |
| 查看状态 | `node .\manage.mjs status` |

安装器会校验原始文件和修改后的内容。备份保存在 `%LOCALAPPDATA%\DSH-Ears-Plus\remote-0.6.11`。在移除补丁之前，请保留备份和安装器。

更新 DS Remote 可能覆盖补丁。本工具不会驻留后台，也不会自动重新安装。遇到不支持的版本或无法识别的改动，安装器会停止写入。

## 许可

补丁脚本采用 [MIT 许可证](LICENSE)。涉及 [DS Remote](https://github.com/liguobao/ds-harness-remote) 的原始代码保留[上游版权与许可声明](LICENSE-Remote)。
