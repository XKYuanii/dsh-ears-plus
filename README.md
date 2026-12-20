# dsh-ears-plus

**简体中文** · [English](README.en.md) · [版本发布](https://github.com/XKYuanii/dsh-ears-plus/releases/tag/v0.4.5) · [Remote 可选补丁](extras/remote/README.md)

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的语音输入插件。边说边看转写，停下来可以改字，也可以直接按回车，等最后一句识别完再发送。

## 下载

| 你想做什么 | 下载哪个文件 |
| --- | --- |
| 在 DSH 里用语音输入 | [语音插件 v0.4.5（TGZ）](https://github.com/XKYuanii/dsh-ears-plus/releases/download/v0.4.5/dsh-ears-plus-0.4.5.tgz) |
| 在电脑上用 DS Remote，需要本机语音、图片预览或跨工作区 Markdown 预览 | [Remote 0.6.11 可选补丁（ZIP）](https://github.com/XKYuanii/dsh-ears-plus/releases/download/v0.4.5/dsh-ears-plus-remote-0.6.11.zip) |

只用语音输入，下载第一项就够了。主插件不会改动 DS Remote。GitHub 自动生成的 **Source code** 是源码包，需要自行构建。

## 桌面端安装

需要 DSH `0.2.0-rc.1` 或更高版本。

1. 如果已安装原版 `dsh-ears`，先在当前配置中停用它。两个版本共用语音服务和麦克风位置，同时启用会冲突。
2. 下载上面的 `.tgz` 文件，**不用解压**。打开 DSH 的「插件」页面，选择手动安装，在安装来源中填入文件的完整路径。
3. 核对包名为 `dsh-ears-plus`，安装并启用。如果 DSH 提示审核构建脚本，请核对依赖名 `@fugood/whisper.node`，这是本地 Whisper 识别组件。
4. 打开插件设置。若输入框旁还没出现麦克风，完全退出并重新打开 DSH。

## 配置实时听写

Plus 单独保存设置。从原版切换过来，需要重新填写服务配置。

| 设置项 | 如何填写 |
| --- | --- |
| 识别后端 | 选择云端识别，服务商选「火山引擎」 |
| 服务类型 | 选择「豆包实时听写」 |
| API Key | 填写自己在火山引擎开通的 API Key |
| 流式模型版本 | 选择账号已开通的流式语音识别资源 |
| 语言 | 中英文听写留空即可。指定 `zh-CN` 也支持实时修正，其他指定语种按句识别 |

第一次使用时，请允许 DSH 或浏览器访问麦克风。实时出字和二次校正使用火山引擎，其他识别后端沿用原有的转写方式。

## 怎么用

| 操作 | 效果 |
| --- | --- |
| 点麦克风或按 `Ctrl + Shift + Space` | 开始听写。红色按钮里的三根白条随音量变化，连接识别服务时会先缓存开头的声音 |
| 继续说话 | 新识别的文字呈灰色，服务返回修正结果后原位更新。之前手打的字保持原色 |
| 再点麦克风或再按快捷键 | 停止听写。确认后的文字恢复正常颜色，留在输入框里供你编辑 |
| 听写时按回车或点发送 | 等最后一句确认后发送一次。若识别失败、超时或中途手动改字，会取消这次发送 |

可以先输入「明天的安排」，再口述一段话试试。只有新口述的部分显示为灰色。灰字预览需要浏览器支持 CSS 自定义高亮，出字速度取决于网络和识别服务。

## 常见问题

- **音量条不动**，检查麦克风权限、当前输入设备和输入音量。
- **提示已收到声音，但迟迟没出字**，检查网络和火山引擎服务，确认选中了「豆包实时听写」。
- **提示密钥或资源错误**，确认 API Key 与流式资源属于同一账号，并核对开通的模型版本。
- **想用回原版**，先停用 Plus，再启用 `dsh-ears`。两个版本的设置互相独立。

## DS Remote 可选补丁

仅适配 Windows 桌面端的原版 DS Harness Remote `0.6.11`。补丁装在发起远程控制的电脑上，三项功能可以分开安装和撤销。

- `voice` 在控制端使用本机的语音插件和识别配置。
- `images` 在远程对话里预览和放大图片。
- `markdown` 预览指定父目录下其他已登记工作区里的 Markdown 文件。

[查看补丁的中文安装、使用和卸载说明](extras/remote/README.md)

## Web 端安装

在下载目录中运行以下命令。命令会允许 Whisper 依赖执行安装脚本。

```sh
dsh plugin --profile web add --allow-build=@fugood/whisper.node ./dsh-ears-plus-0.4.5.tgz
```

安装后重启 Web 服务并刷新浏览器。桌面版使用独立配置，安装桌面版时请按上面的桌面端步骤操作。

## 从源码构建

需要 Node.js `^22.19.0 || >=24.0.0` 和 pnpm。

```sh
git clone https://github.com/XKYuanii/dsh-ears-plus.git
cd dsh-ears-plus
pnpm install --frozen-lockfile
pnpm check
pnpm test tests/live-dictation.test.ts tests/realtime-audio-capture.test.ts tests/volcengine-asr.test.ts
pnpm build
pnpm verify:package
pnpm pack
```

## 隐私与许可

使用云端识别时，DSH 主机会把语音发给所选服务商，费用按服务商规则计算。请在插件设置中填写密钥，提交问题时不要附上密钥、录音或私人对话。

本项目基于 [JUNZE 的 dsh-ears 0.4.4](https://github.com/WizisCool/dsh-ears/tree/v0.4.4)，由 [XKYuanii](https://github.com/XKYuanii) 独立维护，沿用 [MIT 许可证](LICENSE) 并保留原作者版权声明。
