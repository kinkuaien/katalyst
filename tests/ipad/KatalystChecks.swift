import XCTest
import UIKit

/// Only use a disposable simulator. The test creates a deliberately wrong answer.
final class KatalystChecks: XCTestCase {
    @MainActor
    func testAppearance() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        func themeButton(_ title: String) -> XCUIElement {
            let predicate = NSPredicate(format: "label BEGINSWITH %@", title)
            let control = app.descendants(matching: .any).matching(predicate).firstMatch
            XCTAssertTrue(control.waitForExistence(timeout: 60), title)
            return control
        }
        // The accessibility tree can switch before the rendered WebView.
        // Check the whole surface, away from the contrast of individual labels.
        func painted(_ shot: XCUIScreenshot, night: Bool) -> Bool {
            let size = 24
            guard let image = shot.image.cgImage,
                  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8,
                                      bytesPerRow: size, space: CGColorSpaceCreateDeviceGray(),
                                      bitmapInfo: CGImageAlphaInfo.none.rawValue),
                  let bytes = ctx.data else { return false }
            ctx.draw(image, in: CGRect(x: 0, y: 0, width: size, height: size))
            let pixels = bytes.assumingMemoryBound(to: UInt8.self)
            let total = (0..<(size * size)).reduce(0) { $0 + Int(pixels[$1]) }
            let brightness = total / (size * size)
            return night ? brightness < 110 : brightness > 150
        }
        func screen(_ name: String, night: Bool) {
            // A restored exercise can expose its toolbar before the diagram is ready.
            if app.buttons["缩小总图"].exists && app.webViews.textFields.firstMatch.exists {
                let step = NSPredicate(format: "label CONTAINS '待重建' OR label CONTAINS '已揭示'")
                XCTAssertTrue(app.buttons.matching(step).firstMatch.waitForExistence(timeout: 30))
            }
            let deadline = Date().addingTimeInterval(12)
            var capture = XCUIScreen.main.screenshot()
            while !painted(capture, night: night) && Date() < deadline {
                RunLoop.current.run(until: Date().addingTimeInterval(0.2))
                capture = XCUIScreen.main.screenshot()
            }
            let shot = XCTAttachment(screenshot: capture)
            shot.lifetime = .keepAlways
            shot.name = name
            add(shot)
            XCTAssertTrue(painted(capture, night: night), name + " 配色尚未绘制")
        }

        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let moon = themeButton("切换到夜间模式")
        screen("Day", night: false)
        moon.tap()
        _ = themeButton("切换到日间模式")
        screen("Night", night: true)
        app.terminate()
        app.launch()
        let sun = themeButton("切换到日间模式")
        screen("NightAgain", night: true)
        sun.tap()
        _ = themeButton("切换到夜间模式")
        screen("DayAgain", night: false)
        app.terminate()
    }

    /// Start on the default map of a clean simulator. Verify the actual WKWebView
    /// controls and capture the extra drawing space before starting an exercise.
    @MainActor
    func testAtlasFocus() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        app.launch()
        defer { app.terminate() }

        func button(_ name: String) -> XCUIElement {
            let predicate = NSPredicate(format: "label BEGINSWITH %@", name)
            // WKWebView can expose aria-pressed controls as toggles.
            return app.descendants(matching: .any).matching(predicate).firstMatch
        }
        let start = button("开始重建")
        XCTAssertTrue(start.waitForExistence(timeout: 40), "开始重建")
        let focus = button("专注读图")
        XCTAssertTrue(focus.waitForExistence(timeout: 10), "专注读图")
        let before = focus.frame.midY
        focus.tap()
        let exit = button("退出专注")
        XCTAssertTrue(exit.waitForExistence(timeout: 10), "退出专注")
        XCTAssertFalse(start.exists)
        XCTAssertLessThan(exit.frame.midY, before - 40)
        if UIDevice.current.userInterfaceIdiom == .phone {
            let layers = button("图层")
            XCTAssertTrue(layers.waitForExistence(timeout: 10), "图层")
            layers.tap()
            XCTAssertTrue(button("还原当量").waitForExistence(timeout: 10), "还原当量")
            layers.tap()
        }
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.lifetime = .keepAlways
        shot.name = "专注读图"
        add(shot)
        let expand = button("全屏看图")
        XCTAssertTrue(expand.waitForExistence(timeout: 10))
        expand.tap()
        let leave = button("退出全屏")
        XCTAssertTrue(leave.waitForExistence(timeout: 10))
        XCTAssertFalse(exit.exists)
        XCTAssertFalse(start.exists)
        XCTAssertLessThan(leave.frame.midY, 130)
        let full = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        full.name = "全屏看图"
        full.lifetime = .keepAlways
        add(full)
        leave.tap()
        XCTAssertTrue(exit.waitForExistence(timeout: 10))
        exit.tap()
        XCTAssertTrue(start.waitForExistence(timeout: 10), "恢复开始重建")
        XCTAssertEqual(focus.frame.midY, before, accuracy: 2)
    }

    /// Use a fresh installation so the course opens on the default map.
    @MainActor
    func testPentoseFlow() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        app.launch()
        defer { app.terminate() }

        func item(_ label: String) -> XCUIElement {
            app.descendants(matching: .any)
                .matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
        }
        func tap(_ label: String) {
            let node = item(label)
            XCTAssertTrue(node.waitForExistence(timeout: 15), label)
            node.tap()
        }
        func capture(_ label: String) {
            let photo = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            photo.name = label
            photo.lifetime = .keepAlways
            add(photo)
        }
        XCTAssertTrue(item("开始重建").waitForExistence(timeout: 40))
        let field = item("搜索通路")
        if !field.exists { tap("通路导航") }
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        field.tap()
        field.typeText("11:55")
        tap("磷酸戊糖途径 · 非氧化阶段")
        func verifyStep(_ index: Int) {
            // WKWebView exposes the inspector's number in separate text runs.
            // The selector carries the complete number and the substrate.
            let expected = NSPredicate(format: "value BEGINSWITH %@", "\(index) / 5")
            let match = XCTNSPredicateExpectation(predicate: expected, object: item("选择步骤"))
            XCTAssertEqual(XCTWaiter.wait(for: [match], timeout: 10), .completed)
        }
        let second = item("第 2 步的另一份")
        XCTAssertTrue(second.waitForExistence(timeout: 15))
        let available = XCTNSPredicateExpectation(predicate: NSPredicate(format: "hittable == true"), object: second)
        XCTAssertEqual(XCTWaiter.wait(for: [available], timeout: 10), .completed)
        capture("三份五碳糖")
        second.tap()
        verifyStep(2)
        tap("下一步")
        verifyStep(3)
        capture("两份木酮糖")
        tap("地图图层")
        tap("碳数图")
        XCTAssertTrue(item("5C × 3").waitForExistence(timeout: 10))
        tap("全屏看图")
        XCTAssertTrue(item("退出全屏").waitForExistence(timeout: 10))
        XCTAssertTrue(second.isHittable)
        capture("碳数图")
        tap("退出全屏")
        verifyStep(3)
        XCTAssertTrue(item("5C × 3").exists)
    }

    /// Run on a fresh iPhone simulator. A correct accessibility label can still
    /// leave the previous text painted outside the small numbered button.
    @MainActor
    func testCardPaint() throws {
        try XCTSkipIf(UIDevice.current.userInterfaceIdiom != .phone, "Portrait iPhone regression test")
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        app.launch()
        defer { app.terminate() }

        func item(_ name: String) -> XCUIElement {
            let query = NSPredicate(format: "label BEGINSWITH %@", name)
            let button = app.descendants(matching: .any).matching(query).firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 40), name)
            return button
        }
        func enzymeImage(_ gate: XCUIElement, _ name: String) throws -> Data {
            // Sample the center of the enzyme box to the right of reaction 01.
            // Exclude the numbered circle, border, product, status bar and rack.
            let circle = gate.frame
            let region = CGRect(x: circle.maxX + 12, y: circle.midY - circle.height * 0.3,
                                width: circle.width * 3.5, height: circle.height * 0.6)
            let shot = XCUIScreen.main.screenshot()
            let attachment = XCTAttachment(screenshot: shot)
            attachment.name = name
            attachment.lifetime = .keepAlways
            add(attachment)
            let pixels = try XCTUnwrap(shot.image.cgImage)
            let scale = CGFloat(pixels.width) / app.frame.width
            let rect = region.applying(CGAffineTransform(scaleX: scale, y: scale)).integral
            let cropped = try XCTUnwrap(pixels.cropping(to: rect))
            return try XCTUnwrap(UIImage(cgImage: cropped).pngData())
        }

        item("查看代谢关系总图").tap()
        item("定位当前步骤").tap()
        item("原位重建").tap()
        let slot = item("01 待填")
        let blank = try enzymeImage(slot, "空位")
        let enzyme = NSPredicate(format: "label BEGINSWITH %@", "己糖激酶")
        if !app.descendants(matching: .any).matching(enzyme).firstMatch.exists {
            item("下一页卡片").tap()
        }
        item("己糖激酶").tap()
        slot.tap()
        let filled = item("01 HK")
        _ = item("已放入第 1 步")
        let answer = try enzymeImage(filled, "点选后")
        XCTAssertNotEqual(answer, blank, "酶框仍停在待填状态")
        item("全屏看图").tap()
        _ = item("01 HK")
        item("退出全屏").tap()
        _ = item("01 HK")
        app.terminate()
        app.launch()
        let resumed = try enzymeImage(item("01 HK"), "冷启动后")
        XCTAssertNotEqual(resumed, blank, "重开后应显示 HK")
    }

    @MainActor
    func testLocalRestart() throws {
        try XCTSkipIf(UIDevice.current.userInterfaceIdiom != .pad, "The landscape sidebar test uses iPad layout.")
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        app.launch()
        XCUIDevice.shared.orientation = .landscapeLeft
        let buttons = app.descendants(matching: .any)
        func button(_ name: String) -> XCUIElement {
            buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch
        }
        func screen(_ name: String) {
            let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            shot.lifetime = .keepAlways
            shot.name = name
            add(shot)
        }
        func tap(_ name: String) {
            let item = button(name)
            XCTAssertTrue(item.waitForExistence(timeout: 25), name)
            item.tap()
        }
        XCTAssertTrue(button("开始重建").waitForExistence(timeout: 40))
        screen("糖酵解横屏")
        tap("开始重建")
        tap("单项遮挡")
        tap("进入重建")
        let field = app.webViews.textFields.firstMatch
        func enterAndSave(_ value: String) {
            field.tap()
            field.typeText(value)
            let entered = NSPredicate(format: "value == %@", value)
            let confirmed = XCTNSPredicateExpectation(predicate: entered, object: field)
            XCTAssertEqual(XCTWaiter.wait(for: [confirmed], timeout: 20), .completed)
            XCTAssertTrue(button("数据与备份 · 已保存").waitForExistence(timeout: 20))
        }
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        enterAndSave("HK")
        tap("核对答案")
        XCTAssertTrue(button("查看局部线索").waitForExistence(timeout: 15))
        tap("查看局部线索")
        XCTAssertTrue(button("展开完整解析").waitForExistence(timeout: 15))
        XCTAssertTrue(button("数据与备份 · 已保存").waitForExistence(timeout: 20))
        screen("酶名纠错")
        app.terminate()
        app.launch()
        XCTAssertTrue(button("展开完整解析").waitForExistence(timeout: 40))
        XCTAssertEqual(field.value as? String, "HK")
        screen("冷启动续练")
        tap("清空本步")
        enterAndSave("PFK1")
        screen("键盘纠正")
        field.typeText("\n")
        XCTAssertTrue(button("换问法复测").waitForExistence(timeout: 15))
        screen("提示后完成")
        tap("换问法复测")
        XCTAssertTrue(field.waitForExistence(timeout: 15))
        enterAndSave("PFK1")
        let submit = button("核对答案")
        XCTAssertTrue(submit.waitForExistence(timeout: 15))
        XCTAssertLessThanOrEqual(field.frame.maxY, submit.frame.minY, "软键盘上方的按钮遮住了输入框")
        screen("键盘与复测提交")
        submit.tap()
        XCTAssertTrue(button("查看今日复习").waitForExistence(timeout: 15))
        screen("复测完成")
        tap("返回地图")
        tap("丙酮酸氧化")
        XCTAssertTrue(button("进入 TCA").waitForExistence(timeout: 15))
        screen("连接反应")
        tap("进入 TCA")
        XCTAssertTrue(button("对比收支").waitForExistence(timeout: 15))
        screen("三羧酸循环")
        tap("开始重建")
        tap("进入重建")
        XCTAssertTrue(button("环外底物").waitForExistence(timeout: 15))
        XCTAssertTrue(field.waitForExistence(timeout: 15))
        screen("锚点重建")
        enterAndSave("CS")
        screen("键盘输入")
        app.terminate()
        app.launch()
        XCTAssertTrue(field.waitForExistence(timeout: 30))
        XCTAssertEqual(field.value as? String, "CS")
        screen("闭环草稿恢复")
    }
}
