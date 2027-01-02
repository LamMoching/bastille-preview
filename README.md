# 遗忘囚笼移植

本项目将《黑暗之魂2》的遗忘囚笼移植到《艾尔登法环 黑夜君临》宁姆韦德（日志中称“岛”）的西南角。提供以下内容：

- 城堡的网页预览：https://lammoching.github.io/bastille-preview/
- `tools/`：移植过程中使用的 Windows 小工具，可用于修改自己的地图
- [《遗忘囚笼移植日志》](移植日志/README.md)：移植经过、心得和可以照着做的步骤
- [遗忘囚笼画册](https://lammoching.github.io/bastille-preview/画册/)：城堡、人物和物件的图，以及改过的设计稿

## 网页预览

用电脑上的 Chrome 或 Edge 打开，首次需要下载一百多 MB。手机只显示几张截图。

点击“进入漫游”后的操作：

| 按键 | 功能 |
|---|---|
| 鼠标、W A S D | 转动视角、移动 |
| F | 切换飞行与行走 |
| 空格 | 飞行时上升，行走时跳跃 |
| C | 飞行时下降（不要用 Ctrl，Ctrl+W 会关闭网页） |
| Shift | 加速 |
| H | 隐藏或显示窗口 |
| Esc | 退出漫游 |

卡顿时可在任务栏右侧调低画质。摆设、宝箱和敌人可以拖动，结果只保存在自己的浏览器里。

## 小工具

不需要写代码，填好几条路径即可运行。

| 文件夹 | 用途 |
|---|---|
| 单件移植 | 从魂2 移植一块模型，连同贴图和碰撞。建议先用它熟悉流程 |
| 整图移植 | 将整座遗忘囚笼移植到黑夜君临西南角，不含敌人和灯光 |
| obj转物件 | 将 Blender 制作的模型转换为游戏物件 |
| 批量摆放 | 按表格将物件一次摆入地图 |
| 替换雪山地变 | 用自己的地图替换雪山，只在抽到雪山的那一局出现，其他局仍为原版 |
| 本地预览 | 在浏览器中查看自己修改的地图 |

### 运行环境

1. 正版《艾尔登法环 黑夜君临》，使用 [Nuxe](https://github.com/JKAnderson/Nuxe) 解包
2. 正版《黑暗之魂2 原罪学者》，使用 [UXM Selective Unpack](https://github.com/Nordgaren/UXM-Selective-Unpack) 解包。仅单件移植和整图移植需要
3. [Smithbox 3.0.0](https://github.com/vawser/Smithbox/releases)
4. [.NET 10 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/10.0)，选择 Windows x64
5. [me3](https://github.com/garyttierney/me3)，进游戏查看时需要

### 使用步骤

1. 下载 [tools.zip](https://github.com/LamMoching/bastille-preview/releases/tag/tools-1.1) 并解压，保持文件夹结构不变
2. 按 `设置.txt` 中的例子填写路径
3. 运行 `检查环境.bat`。标有“不行”的项目后面写有原因
4. 运行“单件移植”中的 `移植单件.bat`，两个问题都直接按回车
5. 打开 Steam，运行 `启动游戏.bat`，进一局没有雪山、火山的普通局，到地图西南角查看

其他工具的步骤和注意事项见各文件夹内的 `说明.txt`。

**请只在离线单人模式下使用，使用修改过的文件联网有封号风险。**

---

非官方爱好者作品，不作商业用途。`tools/` 中的程序采用 [GPL-3.0-or-later](tools/LICENSE) 许可证，日志的文字版权归作者，游戏素材的版权归 FromSoftware 与万代南梦宫娱乐所有。
