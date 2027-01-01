# 第三方组件

## 随仓库提供

| 名称 | 位置 | 许可证 |
|---|---|---|
| three.js | 本地预览/web/lib/three | MIT，原文见同一文件夹的 LICENSE |
| three-mesh-bvh | 本地预览/web/lib/three-mesh-bvh | MIT，原文见同一文件夹的 LICENSE |

## 不随仓库提供，运行时从使用者的 Smithbox 中读取

| 名称 | 用途 | 许可证 |
|---|---|---|
| [Smithbox 3.0.0](https://github.com/vawser/Smithbox) | 提供下列程序库，位于它的 Libs 文件夹 | GPL-3.0-or-later |
| SoulsFormats（Smithbox 附带的版本，文件名以 Andre 开头） | 读写魂系游戏的文件 | GPL-3.0 |
| Havok 开头的库（随 Smithbox 提供） | 读写和生成碰撞 | 跟随 Smithbox，其中用到的 HKLib 是 MIT |

Smithbox 中其他部件的许可证，见它自己的 Licenses 文件夹。

## 采用 GPL 的原因

这些工具引用 SoulsFormats 和 Smithbox 的库进行编译，运行时也需要与它们链接。两者均采用 GPL，因此本目录的源码和编译后的程序以 GPL-3.0-or-later 发布，全文见 LICENSE。

游戏本身及其中的模型、贴图和文字归各自的权利人所有，不在该许可证范围内。本目录不包含游戏的模型和贴图，只有 替换雪山地变/texts.tsv 中有十余行根据游戏提示语改写的短句，其中地变的名字留空，由使用者填写。
