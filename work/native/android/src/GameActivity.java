package cn.sakuratown.xiaoluo;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** No network, storage or device permissions. All assets live inside this package. */
@SuppressWarnings("deprecation")
public final class GameActivity extends Activity {
    private static final String GAME = "https://appassets.androidplatform.net/assets/index.html";
    private static final int CREAM = 0xffffedf1;
    private FrameLayout root;
    private WebView game;
    private boolean paused = true;
    private boolean leaving = false;
    private boolean retried = false;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Window w = getWindow();
        root = new FrameLayout(this);
        root.setBackgroundColor(CREAM);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            SystemBars.configure(w, root);
        } else {
            w.setStatusBarColor(CREAM);
            w.setNavigationBarColor(CREAM);
            w.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        if (Build.VERSION.SDK_INT >= 33) BackGesture.install(this);
        startGame();
    }

    private static final class SystemBars {
        static void configure(Window window, View root) {
            window.setDecorFitsSystemWindows(false);
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            window.setNavigationBarContrastEnforced(false);
            android.view.WindowInsetsController bars = window.getInsetsController();
            if (bars != null) {
                int light = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                bars.setSystemBarsAppearance(light, light);
            }
            root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets s = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(s.left, s.top, s.right, s.bottom);
                    return WindowInsets.CONSUMED;
                }
            });
            root.requestApplyInsets();
        }
    }

    private static final class BackGesture {
        static void install(final GameActivity a) {
            a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                new android.window.OnBackInvokedCallback() {
                    @Override public void onBackInvoked() { a.back(); }
                });
        }
    }

    private void startGame() {
        try {
            game = new WebView(this);
            final WebView view = game;
            view.setSaveEnabled(false);
            view.setBackgroundColor(CREAM);
            view.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY);
            view.setOverScrollMode(View.OVER_SCROLL_NEVER);
            view.setVerticalScrollBarEnabled(false);
            view.setHorizontalScrollBarEnabled(false);
            view.setLongClickable(false);
            view.setOnLongClickListener(new View.OnLongClickListener(){
                @Override public boolean onLongClick(View v) { return true; }
            });
            WebSettings s = view.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowContentAccess(false);
            s.setAllowFileAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setBlockNetworkLoads(true);
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            s.setSupportZoom(false);
            s.setDisplayZoomControls(false);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setTextZoom(100);
            if (Build.VERSION.SDK_INT >= 29 && Build.VERSION.SDK_INT < 33)
                s.setForceDark(WebSettings.FORCE_DARK_OFF);
            view.setWebViewClient(new WebViewClient() {
                @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                    if (GAME.equals(req.getUrl().toString()) && "GET".equals(req.getMethod())) {
                        try {
                            return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                        } catch (IOException ignored) {}
                    }
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                        null, new ByteArrayInputStream(new byte[0]));
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                    return !GAME.equals(req.getUrl().toString());
                }
                @Override public void onPageFinished(final WebView v, String url) {
                    if (game != v || !GAME.equals(url)) return;
                    setPaused(paused);
                    v.postDelayed(new Runnable() {
                        @Override public void run() {
                            if (game != v) return;
                            v.evaluateJavascript("typeof window.sakuraBack === 'function'", new ValueCallback<String>() {
                                @Override public void onReceiveValue(String ready) {
                                    if (game == v && !"true".equals(ready)) showError();
                                }
                            });
                        }
                    }, 2000);
                }
                @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                    if (req.isForMainFrame() && game == v) showError();
                }
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                    if (v == game) {
                        release();
                        if (!retried && !isFinishing() && !isDestroyed()) {
                            retried = true;
                            root.post(new Runnable() {
                                @Override public void run() {
                                    if (!isDestroyed() && !isFinishing()) startGame();
                                }
                            });
                        } else showError();
                    }
                    return true;
                }
            });
            root.addView(view, new FrameLayout.LayoutParams(-1, -1));
            view.loadUrl(GAME);
        } catch (RuntimeException unavailable) {
            showError();
        }
    }

    private void showError() {
        if (isFinishing() || isDestroyed()) return;
        release();
        root.removeAllViews();
        TextView msg = new TextView(this);
        msg.setText("樱花消消乐\n\n请更新或启用 Android 系统 WebView\n再重新打开游戏。");
        msg.setTextSize(18);
        msg.setTextColor(0xff683044);
        msg.setGravity(Gravity.CENTER);
        root.addView(msg, new FrameLayout.LayoutParams(-1,-1));
    }

    private void setPaused(boolean value) {
        paused = value;
        WebView v = game;
        if (v == null) return;
        if (!value) v.onResume();
        v.evaluateJavascript("window.sakuraPause && window.sakuraPause(" + value + ")", null);
        if (value) v.onPause();
    }

    private void back() {
        if (leaving) return;
        if (game == null) { finish(); return; }
        leaving = true;
        game.evaluateJavascript("window.sakuraBack && window.sakuraBack()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String result) {
                leaving = false;
                if (!"true".equals(result) && !isFinishing() && !isDestroyed()) {
                    if (!moveTaskToBack(true)) finish();
                }
            }
        });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() {
        setPaused(true);
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        leaving = false;
        setPaused(false);
    }
    private void release() {
        WebView v = game;
        game = null;
        if (v != null) {
            root.removeView(v);
            v.destroy();
        }
    }
    @Override protected void onDestroy() {
        release();
        super.onDestroy();
    }
}
