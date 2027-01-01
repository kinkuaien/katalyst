# katalyst 开发交接

## 交接与任务

2027-01-02 · main · 基线 2c65463 · katalyst v0.16.1。U01 已发布并核对线上升级。U02 从干净基线继续优化分步详图和总图的选卡与核对区域，未改课程数据、判分规则或存档格式。

- `src/map/ChoiceRack.tsx` 根据按钮实测位置调整分页，`src/map/choices.css`、`dedicated.css` 和 `src/ui/shell.css` 控制搜索、步骤栏和小屏导航。见 [ADR-002 与 F-008](CONTRIBUTING.md)。`npm run test:ui` 包含 `tests/compactChoices.mjs`。Chrome 与 WebKit 下 14 组尺寸、2 张图和 4 种选卡状态共 224 次核验通过。另在 Chrome 的 375 × 667、402 × 778 和 390 × 844 窗口切换 55 条通路的首步与三类卡片，495 次观察中核对按钮均在可视区。
- [界面与实测尺寸](docs/验收/README.md)记录专注读图、窄屏图层和重建。专注状态由 `src/map/MapFocus.tsx` 管理，边缘入口见 `RouteDrawing.tsx`，软键盘提交见 `src/ui/Exercise.tsx` 和 `src/style.css`。取舍、问题与复现见[维护说明](CONTRIBUTING.md)的 ADR-001 和 F-001 至 F-007。
- Node 26.7.0，`REQUIRE_UPGRADE=1 npm run test:all` 通过，27 项单元测试无跳过，覆盖首版和 v0.9.0 至 v0.16.0 的进度恢复。专用图和总图的手填各检查 669 步与 55 次收支。点选使用 `npm run test:choices` 和 `node --import tsx tests/mapPractice.mjs --choices`。鼠标拖动和触屏交互由 `tests/choiceDrag.mjs` 单独验证。
- Chrome 与 WebKit 各检查 69 组尺寸、6 个场景，未发现越界。桌面与手机日夜共 38 个场景未检出 axe 违规。Android 14 模拟器从 v0.16.0 覆盖升级保留 HK，WebView 113 在窄屏搜索 HK、点选、放入和核对时显示正确反馈。iPhone 17 和 11 英寸 iPad Air 模拟器分别通过 3 项 XCUITest，含横屏键盘复测、冷启动和专注切换。
- [构建与使用](README.md)列出安装入口。核对发布时比较 [v0.16.1 标签、安装包及校验值](https://github.com/kinkuaien/katalyst/releases/tag/v0.16.1) 和[线上版本](https://katalyst-3ff.pages.dev/)。IPA 未签名。真机签名安装、Apple Pencil、Swift Playground 导入和 Safari 添加主屏幕仍需设备验证。

| 状态 | 编号 | 负责人 | 工作与证据 |
| --- | --- | --- | --- |
| 已完成 | U02 | Codex | 依赖 U01。核对选卡、搜索、翻页、旋转、触屏命中及答错反馈，复测总图、专用图、平板与旧存档。 |
| 已完成 | M01 | 维护者 | 建立工程入口和交接，核对项目索引与验收入口。仅文档。 |
| 已完成 | U01 | Codex | 优化通路导航、读图和重建界面，范围限展示、交互及对应测试和资料。依赖 Q01。验收日夜及触屏布局、缩放拖选和旧进度。 |
| 已完成 | Q01 | Codex | network.ts 手工概览经 key 关联目录。NetworkSurface 与 DedicatedMap 共用 sugars 步骤，courseStudy 和 choiceBank 据此评分。三张经典图沿用 catalog。maps、choiceBank、networkReading 共 12 项通过，覆盖 55 条 669 步。 |
| 已完成 | D01 | 项目负责人 | 已确认寻找可用设计技能，优化现有界面。沿用网页入口、离线应用和教学功能。 |

**接手第一步**　核对 git status -sb、git diff 和 git diff --cached，区分已有改动与本人工作。对照最新需求与交接。若分支或文件已变，先重查受影响模块，再决定是否认领。

每项任务只占一行，沿用编号移动状态。认领时补依赖、允许修改的文件和完成条件。阶段完成、测试失败、交棒或上下文将满时，替换顶部快照，写日期、分支与基线、未提交范围、已做与未做、验证命令及结果、阻塞和下一步。保留最近结论，历史转入变更记录或关联提交，不复制对话、原始数据或凭据。

[需求、架构、验收与决策](CONTRIBUTING.md)
