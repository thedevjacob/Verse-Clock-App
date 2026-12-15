package app.verseclock;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;

/**
 * Shows the clock page from the app's assets (the repository's web/ folder)
 * full screen, in landscape, with the screen kept on. The app has no INTERNET
 * permission and refuses any URL outside its own assets.
 */
public class MainActivity extends Activity {

    private static final String START_URL = "file:///android_asset/index.html";
    private static final String ASSET_PREFIX = "file:///android_asset/";
    private static final int PICK_FILE = 1;

    private static final long READY_TIMEOUT_MS = 30_000;
    private static final int MAX_RETRIES = 3;

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private long lastBackPress;
    private int retries;

    // The room's brightness. The page decides what to do with it; the app only reports it.
    private static final long LUX_REPORT_MS = 2000;
    private SensorManager sensors;
    private Sensor lightSensor;
    private volatile float lastLux = -1f;

    private final SensorEventListener lightListener = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) { lastLux = e.values[0]; }
        @Override public void onAccuracyChanged(Sensor s, int accuracy) { }
    };

    private final Runnable reportLux = new Runnable() {
        @Override public void run() {
            if (web != null && lastLux >= 0) {
                web.evaluateJavascript("window.verseClockLux && window.verseClockLux(" + lastLux + ")", null);
            }
            main.postDelayed(this, LUX_REPORT_MS);
        }
    };

    /** If the page has not said it is ready in time (a blank screen), start it again. */
    private final Runnable readyWatchdog = () -> {
        if (retries++ < MAX_RETRIES) recreateWebView();
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        lightSensor = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_LIGHT);
        createWebView();
    }

    /**
     * The clock runs for weeks at a time. If Android ever stops the page's
     * renderer, or the page fails to start, a fresh WebView replaces the old one
     * instead of leaving the screen blank.
     */
    private void recreateWebView() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        createWebView();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void createWebView() {
        web = new WebView(this);
        web.setBackgroundColor(0xFFF3E6CC);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // settings and an imported NKJV are kept in localStorage
        s.setAllowFileAccess(false);           // assets still load; other files do not
        s.setGeolocationEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);                    // the page sizes its own text
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.addJavascriptInterface(new Bridge(), "VerseClockAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(ASSET_PREFIX);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ASSET_PREFIX) || url.startsWith("data:") || url.startsWith("blob:")) {
                    return null;
                }
                // Anything else would need the network: answer with nothing.
                return new WebResourceResponse("text/plain", "utf-8", 403, "Offline", null,
                        new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == web) main.post(MainActivity.this::recreateWebView);
                return true;   // handled: keep the app running
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(pick, getString(R.string.choose_file)), PICK_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        main.removeCallbacks(readyWatchdog);
        main.postDelayed(readyWatchdog, READY_TIMEOUT_MS);
        web.loadUrl(START_URL);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemBars();
        web.onResume();
        web.evaluateJavascript("window.verseClockOnResume && window.verseClockOnResume()", null);
        if (lightSensor != null) {
            sensors.registerListener(lightListener, lightSensor, SensorManager.SENSOR_DELAY_NORMAL);
            main.removeCallbacks(reportLux);
            main.postDelayed(reportLux, LUX_REPORT_MS);
        }
    }

    @Override
    protected void onPause() {
        if (lightSensor != null) {
            sensors.unregisterListener(lightListener);
            main.removeCallbacks(reportLux);
        }
        // Music stops when the clock is not on screen.
        web.evaluateJavascript("window.verseClockOnPause && window.verseClockOnPause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Back closes the settings panel if open; otherwise it must be pressed twice to leave. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.verseClockBack ? window.verseClockBack() : false", result -> {
            if ("true".equals(result)) return;   // the page closed its settings panel
            long now = System.currentTimeMillis();
            if (now - lastBackPress < 2500) {
                finish();
            } else {
                lastBackPress = now;
                Toast.makeText(this, R.string.back_again, Toast.LENGTH_SHORT).show();
            }
        });
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (web != null) web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    /** Called from the page as window.VerseClockAndroid. */
    private class Bridge {
        @JavascriptInterface
        public boolean isApp() {
            return true;
        }

        /** The page calls this once the clock is on screen. */
        @JavascriptInterface
        public void ready() {
            main.post(() -> {
                main.removeCallbacks(readyWatchdog);
                retries = 0;
            });
        }
    }
}
