# katalyst 开发交接

## 交接与任务

2027-01-02 · main · 基线 2e19519 · katalyst v0.18.0。U05 由 Codex 接手，初始工作区和暂存区均干净。全套通路图、题库相关名称、旧存档兼容、UI、测试和说明一同交付。课堂知识依据为中文授课课件。58 讲网络合集只作画法参考，旧页码作为检索别名保留。两套材料均不随项目分发。

- `src/data/lessons.ts` 和 `src/map/FlowStops.tsx` 连接 55 条通路、240 个阶段与 669 道原有步骤题。讲次沿用课程文件编号。43 条可定位课堂主线，10 条只定位相关章节，另两条标为补充。旧答案在 `src/domain/backup.ts` 中按原题处理。第 16 讲第 97–98 页采用核苷水解，第 103 页按碳酸氢根判分。
- `src/map/plans/carbohydrate.ts` 安排戊糖途径的三列分流，`RouteDrawing.tsx` 在两种地图上共用两份木酮糖的答案，`PentoseReturn.tsx` 绘制再生示意。主图、分步图、总图和离线 SVG 共用标记。设计依据、短屏取景、键盘和纠错回归见[维护说明](CONTRIBUTING.md) ADR-005、F-011 至 F-014。
- Node 26.7.0 下 `REQUIRE_UPGRADE=1 npm run test:all` 通过，41 项单测无跳过。含首版及 v0.9.0 至 v0.17.0 的升级，55 张 SVG 详图、总图、专用图、画布、离线存档、键盘、全屏与纠错。另用 `npm run test:pair`、`npm run test:choices` 及 `tests/mapPractice.mjs` 各参数组合，在两张地图以选卡和手填分别走完全部 669 步。完整重建同时核对每条通路的收支。
- 比对 55 行索引、75 处页码区间和本地课件的实际页序。Chrome 与 WebKit 共检查手机及平板的 1,155 个打开、适配与全屏视图，覆盖中文、双语和英文。Android 14 模拟器从 v0.17.0 覆盖升级，保留 HK 草稿和夜间模式，重试戊糖第 3 步并冷启动。iOS 27.2 的 iPhone 17 与 iPad Air 11 英寸模拟器通过 `testPentoseFlow` 及原有分端场景。已核对 APK 签名连续、IPA 为未签名 arm64。实机安装与 iOS 签名未测。见[界面验收](docs/验收/README.md)。
- 交付入口为 [README](README.md) 与 [更新日志](CHANGELOG.md)。只从经核对的提交构建，公开前检查附件、元数据和校验值。接手时核对 `main`、`v0.18.0` 的指向及线上缓存，按[维护说明](CONTRIBUTING.md)复验。若收到新的授课材料，先看索引中的「相关」和「补充」再调整知识内容，保持题号兼容。

2027-01-02 · main · 基线 0283e64 · katalyst v0.17.0。接手时工作区与暂存区干净。U03 和 U04 同版交付，改动限重建交互、全屏、原生容器、测试、版本与发布资料。通路内容、旧进度键和考试规则不变。上一版的专注读图与选卡布局见 [v0.16.1 更新日志](CHANGELOG.md)。

- U03 在 `src/domain/rebuild.ts` 管理两项练习和分项核对。经典图经 `Diagram.tsx` 标记，分步图与总图共用 `RouteDrawing.tsx`。类型和备份验证在 `src/domain/types.ts` 与 `backup.ts`。U04 用 `src/map/MapFullscreen.tsx` 扩展现有画布，`ipad/KatalystApp.swift` 与 `android/MainActivity.java` 控制系统栏。取舍、失败复现和回退见[维护说明](CONTRIBUTING.md)的 ADR-003、ADR-004、F-009 和 F-010。
- Node 26.7.0 下 `REQUIRE_UPGRADE=1 npm run test:all` 通过，33 项单测无跳过，覆盖首版及 v0.9.0 至 v0.16.1 存档。全屏共检查 24 个场景，含浏览器全屏拒绝、旋转、返回、拖动及恢复原视野。错项检查含分支、共享产物、循环起点、跨图改错、撤回、备份和屏外定位。见[界面验收与截图](docs/验收/README.md)。
- 两种地图均分别以手填和卡片点选完成 55 条通路的 669 步。完整重建每轮另核对 55 份收支，「酶和产物」不显示额外必答项。额外跑 `npm run test:pair` 和 `npm run test:choices`。另用 `node --import tsx tests/mapPractice.mjs` 分别追加 `--choices`、`--pair --choices` 与 `--pair --network`。拖动与触摸中断由 `tests/choiceDrag.mjs` 复核。
- Android 14 模拟器从 v0.16.1 覆盖升级保留 HK，复测沉浸显示、横竖屏、返回键、日夜模式和分项改错。iPhone 17 与 11 英寸 iPad Air 模拟器各通过 3 项 XCUITest，含全屏进出、点选、冷启动与横屏键盘。多个模拟器同时运行一度造成内存压力，后续用独立设备串行复核。
- 发行核对从[使用与构建](README.md)进入，对照 [v0.17.0 发布包和校验值](https://github.com/kinkuaien/katalyst/releases/tag/v0.17.0) 与[线上版本](https://katalyst-3ff.pages.dev/)。核对版本时打开「设置」，缓存升级后离线重开检查旧草稿。IPA 未签名，真机签名安装、Apple Pencil、Swift Playground 导入和 Safari 添加主屏幕未验证。

| 状态 | 编号 | 负责人 | 工作与证据 |
| --- | --- | --- | --- |
| 已完成 | U05 | Codex | 依赖 U03、U04。按中文授课课件核对并更新 55 张图、原位练习、总图及导出，重绘两个戊糖阶段。已验分支、循环、手机和平板显示、原生容器及原有进度。见 v0.18.0 和 ADR-005。 |
| 已完成 | U04 | Codex | 同版追加全屏看图。复用 U01 的读图层，范围含经典图、分步图、代谢关系总图、自由画布和相应练习。检查四边无栏、缩放与视野、退出还原、触屏和浏览器降级。 |
| 已完成 | U03 | Codex | 依赖 U02。修改重建判分展示、练习模式、存档校验与相关测试、发布资料。验收图上错项、酶和产物组合、切换续答与旧进度，核对移动端及离线包。 |
| 已完成 | U02 | Codex | 依赖 U01。核对选卡、搜索、翻页、旋转、触屏命中及答错反馈，复测总图、专用图、平板与旧存档。 |
| 已完成 | M01 | 维护者 | 建立工程入口和交接，核对项目索引与验收入口。仅文档。 |
| 已完成 | U01 | Codex | 优化通路导航、读图和重建界面，范围限展示、交互及对应测试和资料。依赖 Q01。验收日夜及触屏布局、缩放拖选和旧进度。 |
| 已完成 | Q01 | Codex | network.ts 手工概览经 key 关联目录。NetworkSurface 与 DedicatedMap 共用 sugars 步骤，courseStudy 和 choiceBank 据此评分。三张经典图沿用 catalog。maps、choiceBank、networkReading 共 12 项通过，覆盖 55 条 669 步。 |
| 已完成 | D01 | 项目负责人 | 已确认寻找可用设计技能，优化现有界面。沿用网页入口、离线应用和教学功能。 |

**接手第一步**　核对 git status -sb、git diff 和 git diff --cached，区分已有改动与本人工作。对照最新需求与交接。若分支或文件已变，先重查受影响模块，再决定是否认领。

每项任务只占一行，沿用编号移动状态。认领时补依赖、允许修改的文件和完成条件。阶段完成、测试失败、交棒或上下文将满时，替换顶部快照，写日期、分支与基线、未提交范围、已做与未做、验证命令及结果、阻塞和下一步。保留最近结论，历史转入变更记录或关联提交，不复制对话、原始数据或凭据。

[需求、架构、验收与决策](CONTRIBUTING.md)
