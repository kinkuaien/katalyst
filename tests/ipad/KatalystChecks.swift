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
        func screen(_ name: String) {
            // A restored exercise can expose its toolbar before the diagram is ready.
            if app.buttons["缩小总图"].exists && app.webViews.textFields.firstMatch.exists {
                let step = NSPredicate(format: "label CONTAINS '待重建' OR label CONTAINS '已揭示'")
                XCTAssertTrue(app.buttons.matching(step).firstMatch.waitForExistence(timeout: 30))
            }
            let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            shot.lifetime = .keepAlways
            shot.name = name
            add(shot)
        }

        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let moon = themeButton("切换到夜间模式")
        screen("Day")
        moon.tap()
        _ = themeButton("切换到日间模式")
        screen("Night")
        app.terminate()
        app.launch()
        let sun = themeButton("切换到日间模式")
        screen("NightAgain")
        sun.tap()
        _ = themeButton("切换到夜间模式")
        screen("DayAgain")
        app.terminate()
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
        tap("核对答案")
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
