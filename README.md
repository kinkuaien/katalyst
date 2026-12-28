# katalyst

[下载安装包和完整离线版](https://github.com/kinkuaien/katalyst/releases/latest) · [项目方案](docs/策划/katalyst%20项目方案.md) · [开发与验收](docs/策划/开发与验收.md) · [手机截图](docs/验收) · [更新日志](CHANGELOG.md)

Android 可直接安装 APK。iPhone 和 iPad 共用未签名 IPA，需自行签名。完整压缩包解压后可直接打开 HTML，也可用其中的 web 目录部署网站。

当前版本为 **katalyst v0.3.0**。打开即见糖酵解十步图，默认选中第 3 步 PFK-1。可独立重建糖酵解、丙酮酸氧化和三羧酸循环。点「全程地图」查看 19 个反应如何衔接。

## 手机和平板安装

- Android 9 及以上可安装已签名的 `katalyst v0.3.0.apk`。建议先更新 Android System WebView。应用未申请联网权限。
- iPhone 和 iPad 共用 `katalyst v0.3.0.ipa`，需 iOS 或 iPadOS 16 及以上。此包未签名，须用适用于设备的证书和描述文件签名后安装。
- 安装后可直接从桌面打开，三段练习均可离线使用。各端进度独立。在设置中确认「已保存」后，点「导出记录」，把 JSON 传到新设备，点「恢复备份」并核对预览。恢复会覆盖目标设备进度，先备份已有记录。

## 其他使用方式

[打开公网版 v0.2.1](https://katalyst-3ff.pages.dev/)。用 Safari 添加到主屏幕，从图标联网打开一次，确认显示「可离线启动」。从局域网版迁移请先导出备份。

1. **离线练习**　把 `katalyst v0.3.0.swiftpm.zip` 传到 iPad，在「文件」中轻点解压，用 Apple 的 Swift Playground 打开里面的 `.swiftpm`，点运行。横屏使用，先确认设置中写着本机离线可用。应用和知识库均在包内。每次从同一份项目进入，可保留本机进度。可参考 [Apple 的运行说明](https://support.apple.com/guide/playgrounds-ipad/itc650868b1f/ipados)。
2. **局域网试用**　在 Mac 双击版本目录中的 `.command`，保持终端打开。在同一可信网络上，用 iPad 扫描终端二维码，或在 Safari 打开显示的网址，点「设置 → 下载 iPad 离线包」或访问路径 `/ipad` 可下载离线包。需要 Mac 安装 Node.js 22.18 以上版本。用 Control + C 停止服务。该服务只读取应用文件和离线包，不提供学习记录、源码或目录浏览。普通 HTTP 地址需要 Mac 在线才能重新打开。
3. **主屏幕网页**　将 `web` 内全部文件放到自己管理的 HTTPS 静态站点，在 Safari 打开后添加到主屏幕。用新图标联网启动一次，等待设置中显示「可离线启动」。未显示前不要依赖离线冷启动。本次手机更新未重新部署网站。
4. **Mac 单文件**　直接用浏览器打开同名 HTML。浏览器的站点或文件存储规则可能不同。文件位置、新版本、设备或入口改变前，先从设置导出记录。

## 第一次练习

点选第 3 步，打开「开始重建」，选择「单项遮挡」。故意填入己糖激酶，查看局部线索、展开解析。用「清空本步」清掉输入后改为 PFK-1，观察提示记录和换问法复测。再从第 1 步进入「只留起终点」，按每分子葡萄糖完成整轮。

- 每一步可用中英文或缩写，主产物只写名称。两个产物用 + 分隔，顺序不限。方向按图中通路的主方向计，基本不可逆选正向，可逆选双向。
- 键盘打开时，回车会移到下一个名称框，在最后一个名称框回车可核对本步。还没选方向或收支时，按提示补完漏项再核对。退出前等输入内容显示完整，确认顶栏为「已保存」。
- 同一物质的碳点只表示主链碳数。G04 的 GAP 直接汇合，G05 只处理 DHAP。单次模式改变本步反应次数，糖酵解累计收支始终按一分子葡萄糖计算。
- 点箭头编号可跳步。用词库可先点后放，也可拖放。首次全部正确，且全程未借助提示、原图或词库，才算独立重建。错因和最高提示级别会保留。
- 首次答错或借助提示后，隔两题换问法复测，题量不足时放到本轮末尾。首次独立正确的知识点次日再练，连续独立答对后间隔三天。可在设置中修改考试日。
- 页面存储在 IndexedDB，本地应用将快照原子写入应用沙盒。学习记录不会上传。等「已保存」后退出。设置中的恢复会预览并整体替换进度，恢复前请备份。清理网站数据、移除应用、删除项目或更换入口都有可能丢失本地记录。

## 从糖酵解接到三羧酸循环

1. 在图上点丙酮酸，选「消耗它的反应」中的 P01。虚线表示从胞质转运到线粒体基质，转运不占反应步数。点五种辅助因子查看分工，打开「练习分工」自测。点「开始重建」可独立核对连接反应。
2. 点「进入 TCA」，在第 1 步开始「从锚点闭环」。补出环外底物，再补齐八步的主产物、催化酶、方向和收支。完全无变化的步骤可点「均无变化」。第 8 步要接回草酰乙酸，再核对总账。草酰乙酸的生成量与净变化不同。
3. 在探索图点中央「对比收支」，依次看一轮、两轮、连接加两轮及葡萄糖全程。第 6 步的电子交给泛醌，按课件只记一次 FADH₂ 当量。GTP 单列，统计截至三羧酸循环。
4. 每条通路保留自己的视口和练习。跨通路查阅资料后继续作答，本轮保留成绩，独立重建请另开一轮。「今日复习」可按通路和知识点筛选。

## 更新与恢复

首版记录可直接升级。使用原来的浏览器和网址时，等「已保存」再刷新。有离线缓存时，看到「有可用更新」后重新打开。若换了网址、浏览器、Playground 项目或设备，先从旧入口导出，再从新版「设置 → 恢复备份」选择 JSON 并核对预览。恢复会整体替换当前进度。新版记录不能导回首版，回退前请保留原始备份。首版的部分专项题会受标点与上下标影响，原始历史按当时的结果保留。

## 开发与复核

从源码目录执行以下命令。开发模式仅监听本机。项目不依赖付费 API。浏览器验收需要本机 Chrome 和 Playwright WebKit。

```sh
npm ci
npx playwright install webkit
npm run dev
npm run test:all
npm run pack:ios
npm run pack:ipa
npm run pack:android
npm run preview -- --lan
```

- `src/data/knowledge.json` 是反应、别名、通路和自编题的数据源。`src/map/layout.ts` 保存图形坐标。`src/domain` 包含计量、判题、复习和迁移规则。
- `npm run test:all` 会运行判题、WebKit、Chrome 离线重启、异常恢复与跨版本检查。跨版本测试需要同级发行树中留有 `releases/katalyst v0.1.0/web`，也可通过 `OLD_SITE` 指定首版 web 文件夹。发行验收设置 `REQUIRE_UPGRADE=1` 可阻止跳过这项检查。
- `tests/answers.mjs` 与单元测试使用独立答案。检查脚本会拒绝来源不完整、系数错误或断开的主链。课程反应式省略部分质子，计量范围只含直接收支。
- `npm run build` 将运行时依赖、字体、许可与知识打入单文件，并为 PWA 生成可核验的缓存清单。缓存校验与学习记录分开。先用 Xcode 构建 Apple 包，用 JDK 21 和 Android SDK 36（Build Tools 36.0.0）构建 APK。首次构建 APK 时会生成签名密钥，请将 `~/.android/katalyst-signing/` 整个目录加密备份，后续覆盖升级须使用同一密钥。发行前检查两个安装包，然后运行 `npm run release` 留下不可覆盖的版本目录和源码快照。
- `ipad` 中的 SwiftUI 容器只加载内置页面。`tests/ipad` 是独立 XCUITest。只对干净的测试模拟器安装和运行，测试会故意产生错题。开发机可在 SwiftPM 项目目录内运行 `xcodebuild -scheme katalyst -destination 'platform=iOS Simulator,id=<设备编号>' -derivedDataPath <临时目录> build`，再用 `xcrun simctl install` 安装，回到源码目录运行 `xcodebuild test -project tests/ipad/KatalystChecks.xcodeproj -scheme KatalystChecks -parallel-testing-enabled NO -destination 'platform=iOS Simulator,id=<设备编号>'`。
- 实测覆盖 WebKit、Chrome、13 英寸 iPad Air 模拟器。真机上的 Apple Pencil、Swift Playground 解压运行、Safari 添加主屏幕和跨版本保留应用沙盒仍需真机验证。
