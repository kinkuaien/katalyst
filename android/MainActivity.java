package app.katalyst.biology;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private WebView web;
    private boolean mapFullscreen;
    private ValueCallback<Uri[]> picker;
    private String pending;

    private void notice(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT < 35) {
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(params);
        }
        web = new WebView(this);
        applyAppearance(getPreferences(MODE_PRIVATE).getBoolean("night", false));
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                int types = mapFullscreen ? WindowInsets.Type.ime() : WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime();
                android.graphics.Insets p = insets.getInsets(types);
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

    @SuppressWarnings("deprecation")
    private void applyAppearance(boolean night) {
        int surface = night ? 0xff142530 : 0xffffffff;
        web.setBackgroundColor(night ? 0xff0e1b25 : 0xfff5faf9);
        getWindow().getDecorView().setBackgroundColor(surface);
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(surface);
            getWindow().setNavigationBarColor(surface);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) controller.setSystemBarsAppearance(night ? 0 : flags, flags);
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            View decor = getWindow().getDecorView();
            int current = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(night ? current & ~flags : current | flags);
        }
    }

    // Transient UI state only. Swiping from an edge still reveals system controls.
    @SuppressWarnings("deprecation")
    private void showMapFullscreen(boolean full) {
        if (isFinishing() || isDestroyed() || mapFullscreen == full) return;
        mapFullscreen = full;
        if (Build.VERSION.SDK_INT >= 30) {
            // The hidden status bar can still reserve the height of the cutout.
            if (Build.VERSION.SDK_INT >= 35) web.getRootView().requestApplyInsets();
            else getWindow().setDecorFitsSystemWindows(!full);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            if (full) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            } else {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_DEFAULT);
                controller.show(WindowInsets.Type.systemBars());
            }
        } else {
            View decor = getWindow().getDecorView();
            int mask = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            int flags = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(full ? flags | mask : flags & ~mask);
        }
    }

    public final class Exporter {
        @JavascriptInterface public void setMapFullscreen(boolean full) {
            runOnUiThread(() -> showMapFullscreen(full));
        }
        @JavascriptInterface public boolean nightMode() {
            return getPreferences(MODE_PRIVATE).getBoolean("night", false);
        }
        @JavascriptInterface public void setNightMode(boolean night) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("night", night).apply();
            runOnUiThread(() -> {
                if (!isFinishing() && !isDestroyed()) applyAppearance(night);
            });
        }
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
