import XCTest

/// Only use a disposable simulator. The test saves a practice session.
final class KatalystChecks: XCTestCase {
    @MainActor
    func testLocalRestart() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "app.katalyst.biology")
        app.launch()
        XCUIDevice.shared.orientation = .portrait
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
        screen("糖酵解竖屏")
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
            Thread.sleep(forTimeInterval: 2) // Compact layout hides the save label. Verify persistence after relaunch.
        }
        XCTAssertTrue(field.waitForExistence(timeout: 20))
        enterAndSave("PFK1")
        screen("键盘输入")
        app.terminate()
        app.launch()
        XCTAssertTrue(field.waitForExistence(timeout: 40))
        XCTAssertEqual(field.value as? String, "PFK1")
        screen("冷启动续练")
        tap("核对答案")
        XCTAssertTrue(button("查看今日复习").waitForExistence(timeout: 15))
        screen("完成")
    }
}
