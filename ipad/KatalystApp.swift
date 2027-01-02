import SwiftUI
import WebKit
import UIKit

@main
struct KatalystApp: App {
    var body: some Scene {
        WindowGroup { StudyWindow() }
    }
}

private struct StudyWindow: View {
    @AppStorage("nightMode") private var night = false
    @State private var opening = true
    @State private var fullMap = false

    var body: some View {
        StudyView(onDocumentReady: { opening = false }, onMapFullscreen: { fullMap = $0 })
            .ignoresSafeArea(.container, edges: fullMap ? .all : [])
            .statusBarHidden(fullMap)
            .persistentSystemOverlays(fullMap ? .hidden : .automatic)
            .background {
                // A transparent WKWebView can take time to start on a cold device.
                // Keep this behind the page so it can never cover a ready map.
                if opening {
                    VStack(spacing: 8) {
                        Text("katalyst")
                            .font(.title.bold())
                            .foregroundStyle(night ? Color(red: 0.47, green: 0.88, blue: 0.78)
                                                   : Color(red: 0, green: 0.42, blue: 0.38))
                        Text("正在打开代谢地图…").font(.subheadline).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(night ? Color(red: 0.055, green: 0.106, blue: 0.145)
                                      : Color(red: 0.961, green: 0.98, blue: 0.976))
                    .accessibilityHidden(true)
                }
            }
            .background((night ? Color(red: 0.078, green: 0.145, blue: 0.188) : .white).ignoresSafeArea())
            .preferredColorScheme(night ? .dark : .light)
    }
}

/// Only the bundled document can reach this view's message handler.
struct StudyView: UIViewRepresentable {
    let onDocumentReady: () -> Void
    let onMapFullscreen: (Bool) -> Void
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "katalyst")
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.allowsLinkPreview = false
        view.navigationDelegate = context.coordinator
        let file = Bundle.module.url(forResource: "index", withExtension: "html")!
        context.coordinator.document = file.standardizedFileURL
        context.coordinator.onDocumentReady = onDocumentReady
        context.coordinator.onMapFullscreen = onMapFullscreen
        view.loadFileURL(file, allowingReadAccessTo: file)
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "katalyst", contentWorld: .page)
        view.navigationDelegate = nil
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
        var document: URL?
        var onDocumentReady: (() -> Void)?
        var onMapFullscreen: ((Bool) -> Void)?

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            onDocumentReady?()
            onDocumentReady = nil
        }

        private var lastWrite: NSNumber?
        private var ready = false
        private lazy var saved: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("katalyst-study.json")

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            let url = navigationAction.request.url
            if url?.isFileURL == true && url?.standardizedFileURL == document {
                decisionHandler(.allow)
            } else if let url, url.scheme == "https", url.host == "reactflow.dev", navigationAction.navigationType == .linkActivated {
                decisionHandler(.cancel)
                UIApplication.shared.open(url)
            } else {
                decisionHandler(.cancel)
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            onMapFullscreen?(false)
            if let document { webView.loadFileURL(document, allowingReadAccessTo: document) }
        }

        func userContentController(_ userContentController: WKUserContentController,
                                   didReceive message: WKScriptMessage,
                                   replyHandler reply: @escaping (Any?, String?) -> Void) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.request.url?.standardizedFileURL == document,
                  let body = message.body as? [String: Any], let task = body["task"] as? String,
                  let payload = body["payload"] as? String, let bytes = payload.data(using: .utf8) else {
                reply(nil, "当前页面无法访问学习记录。"); return
            }
            do {
                let fm = FileManager.default
                switch task {
                case "mapFullscreen":
                    onMapFullscreen?(payload == "on")
                    reply("", nil)
                case "appearance":
                    let prefs = UserDefaults.standard
                    if payload == "night" || payload == "day" {
                        prefs.set(payload == "night", forKey: "nightMode")
                    }
                    reply(prefs.bool(forKey: "nightMode") ? "night" : "day", nil)
                case "load":
                    if !fm.fileExists(atPath: saved.path) { ready = true; lastWrite = 0; reply("null", nil); return }
                    let existing = try Data(contentsOf: saved)
                    let obj = try JSONSerialization.jsonObject(with: existing) as? [String: Any]
                    guard let stamp = obj?["updated"] as? NSNumber, let raw = String(data: existing, encoding: .utf8) else {
                        reply(nil, "记录需复核。已保留原文件。"); return
                    }
                    ready = true
                    lastWrite = stamp
                    reply(raw, nil)
                case "save":
                    let obj = try JSONSerialization.jsonObject(with: bytes) as? [String: Any]
                    guard ready, let stamp = obj?["updated"] as? NSNumber, let expected = body["expected"] as? NSNumber, expected == lastWrite else {
                        reply(nil, "进度冲突。请先导出再重启。"); return
                    }
                    try fm.createDirectory(at: saved.deletingLastPathComponent(), withIntermediateDirectories: true)
                    try bytes.write(to: saved, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                    lastWrite = stamp
                    reply("ok", nil)
                case "export":
                    guard let view = message.webView, var owner = view.window?.rootViewController else {
                        reply(nil, "无法打开分享菜单。"); return
                    }
                    while let next = owner.presentedViewController { owner = next }
                    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
                    let url = fm.temporaryDirectory.appendingPathComponent("katalyst v\(version).json")
                    try bytes.write(to: url, options: .atomic)
                    let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                    share.popoverPresentationController?.sourceView = view
                    share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
                    share.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: url) }
                    owner.present(share, animated: true)
                    reply("ok", nil)
                default:
                    reply(nil, "未知操作。")
                }
            } catch {
                reply(nil, "无法读写本机文件。请检查存储空间并保留备份。")
            }
        }
    }
}
