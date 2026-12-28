package app.katalyst.biology;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pending;

    private void notice(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff10171f);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets p = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(p.left,p.top,p.right,p.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (r.isForMainFrame() && HOME.equals(r.getUrl().toString())) {
                    try {
                        return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
                    } catch (IOException e) { runOnUiThread(() -> notice("安装包不完整，请重新安装。")); }
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 1);
                } catch (RuntimeException e) {
                    cb.onReceiveValue(null);
                    picker = null;
                    notice("无法打开文件选择器");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Exporter(), "KatalystAndroid");
        web.loadUrl(HOME);
    }

    public final class Exporter {
        @JavascriptInterface public void exportJSON(String json) {
            runOnUiThread(() -> {
                if (pending != null || isFinishing() || isDestroyed()) return;
                pending = json;
                try {
                    String version = getPackageManager().getPackageInfo(getPackageName(),0).versionName;
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE,"katalyst v"+version+".json"),2);
                } catch (Exception e) {
                    pending = null;
                    notice("无法创建备份文件");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri = result==RESULT_OK && data!=null ? data.getData() : null;
        if (uri!=null && !"content".equals(uri.getScheme())) uri=null;
        if (request==1 && picker!=null) {
            picker.onReceiveValue(uri==null ? null : new Uri[]{uri});
            picker=null;
        } else if (request==2) {
            String json=pending;
            pending=null;
            if (uri==null) return;
            if (json==null) { notice("导出中断，请重试"); return; }
            final Uri file=uri;
            new Thread(() -> {
                try (OutputStream out=getContentResolver().openOutputStream(file,"wt")) {
                    out.write(json.getBytes(StandardCharsets.UTF_8));
                } catch(Exception e) {
                    runOnUiThread(() -> notice("导出失败，请检查可用空间"));
                    return;
                }
                runOnUiThread(() -> notice("已导出记录"));
            }).start();
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.dispatchEvent(new Event('katalyst-back',{cancelable:true}))",
            unhandled -> { if (!"false".equals(unhandled)) moveTaskToBack(true); });
    }
    @Override protected void onDestroy() {
        if (picker!=null) picker.onReceiveValue(null);
        web.removeJavascriptInterface("KatalystAndroid");
        web.destroy();
        super.onDestroy();
    }
}
