package io.github.yangchengzi920.snowshrine;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Collections;

/** Isolated offline host for the same HTML/JS build as desktop. No network permission. */
public final class SnowActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int IMPORT = 21, EXPORT = 22;
    private WebView game;
    private ValueCallback<Uri[]> importResult;
    private byte[] exportBytes;

    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        game = new WebView(this);
        game.setBackgroundColor(Color.BLACK);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        game.setOnLongClickListener(v -> true);
        WebSettings s = game.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        game.setWebViewClient(new LocalAssets(getAssets()));
        game.setWebChromeClient(new FilePicker());
        game.addJavascriptInterface(new ExportBridge(), "SnowAndroid");
        frame.addView(game, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        if (Build.VERSION.SDK_INT >= 28) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                DisplayCutout cut = insets.getDisplayCutout();
                if (cut == null) v.setPadding(0, 0, 0, 0);
                else v.setPadding(cut.getSafeInsetLeft(), cut.getSafeInsetTop(),
                                  cut.getSafeInsetRight(), cut.getSafeInsetBottom());
                return insets;
            });
        }
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::gameBack);
        }
        immersive();
        game.loadUrl(HOME);
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ui = getWindow().getInsetsController();
            if (ui != null) {
                ui.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                ui.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean active) {
        super.onWindowFocusChanged(active);
        if (active) immersive();
    }

    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }

    @Override protected void onDestroy() {
        finishImport(null);
        exportBytes = null;
        if (game != null) {
            game.removeJavascriptInterface("SnowAndroid");
            ((FrameLayout) game.getParent()).removeView(game);
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { gameBack(); }

    private void gameBack() {
        if (game == null || !HOME.equals(game.getUrl())) { finish(); return; }
        game.evaluateJavascript(
            "(()=>{const shown=id=>document.getElementById(id)?.hidden===false;"
            + "if(!shown('sheet')&&(shown('home')||shown('over')||shown('error'))) return true;"
            + "for(const t of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(t,"
            + "{code:'Escape',key:'Escape',bubbles:true,cancelable:true})); return false})()",
            result -> { if ("true".equals(result)) finish(); });
    }

    /** Only signed assets can be loaded. Reject top-level navigation, subframes and path escapes. */
    private static final class LocalAssets extends WebViewClient {
        private final AssetManager assets;

        LocalAssets(AssetManager assets) { this.assets = assets; }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !req.isForMainFrame() || !HOME.equals(req.getUrl().toString());
        }

        private static WebResourceResponse reject() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            String path = uri.getPath();
            if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getEncodedAuthority())
                    || !"GET".equals(req.getMethod()) || path == null || !path.startsWith("/")
                    || path.contains("..") || path.contains("\\") || path.indexOf(0) >= 0
                    || (req.isForMainFrame() && !HOME.equals(uri.toString()))) return reject();

            String mime;
            if ("/index.html".equals(path)) mime = "text/html";
            else if (path.endsWith(".js")) mime = "text/javascript";
            else if (path.endsWith(".css")) mime = "text/css";
            else if (path.endsWith(".png")) mime = "image/png";
            else if (path.endsWith(".ico")) mime = "image/x-icon";
            else if (path.endsWith(".jpg") || path.endsWith(".jpeg")) mime = "image/jpeg";
            else if (path.endsWith(".webp")) mime = "image/webp";
            else if (path.endsWith(".woff2")) mime = "font/woff2";
            else if (path.endsWith(".mp3")) mime = "audio/mpeg";
            else if (path.endsWith(".ogg")) mime = "audio/ogg";
            else if (path.endsWith(".wav")) mime = "audio/wav";
            else if (path.endsWith(".json")) mime = "application/json";
            else return reject();
            try {
                InputStream data = assets.open(path.substring(1), AssetManager.ACCESS_STREAMING);
                String encoding = mime.startsWith("text/") || mime.equals("application/json") ? "UTF-8" : null;
                return new WebResourceResponse(mime, encoding, 200, "OK",
                    Collections.singletonMap("Content-Security-Policy",
                        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';"
                        + "img-src 'self' blob: data:; media-src 'self' blob:; frame-src 'none'; object-src 'none';"
                        + "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"), data);
            } catch (IOException missing) { return reject(); }
        }
    }

    private void message(String text) {
        Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show();
    }

    private void finishImport(Uri uri) {
        if (importResult == null) return;
        ValueCallback<Uri[]> callback = importResult;
        importResult = null;
        callback.onReceiveValue(uri == null ? null : new Uri[] {uri});
    }

    /** The page can only request a single document, chosen by the player via Android SAF. */
    private final class FilePicker extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> callback,
                                                   FileChooserParams params) {
            if (!HOME.equals(web.getUrl()) || exportBytes != null
                    || params.getMode() != FileChooserParams.MODE_OPEN) return false;
            finishImport(null);
            importResult = callback;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,
                    new String[]{"application/json", "text/plain", "application/octet-stream"});
            try { startActivityForResult(i, IMPORT); }
            catch (ActivityNotFoundException e) { finishImport(null); message("未找到系统文件选择器"); }
            return true;
        }
    }

    /** No arbitrary files, paths, commands or network methods are exposed to JavaScript. */
    private final class ExportBridge {
        @JavascriptInterface public void exportSave(String text) {
            if (text == null || text.length() >= 16384) return;
            final byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
            if (bytes.length >= 16384) return;
            try {
                if (!"snow-chapter-1".equals(new JSONObject(text).optString("format"))) return;
            } catch (JSONException invalid) { return; }
            runOnUiThread(() -> {
                if (game == null || !HOME.equals(game.getUrl()) || !hasWindowFocus()
                        || importResult != null || exportBytes != null) return;
                exportBytes = bytes;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, "风雪山神庙_存档_" + LocalDate.now() + ".json");
                try { startActivityForResult(i, EXPORT); }
                catch (ActivityNotFoundException e) { exportBytes = null; message("未找到系统文件选择器"); }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        final Uri target = uri != null && "content".equals(uri.getScheme()) ? uri : null;
        if (request == IMPORT) finishImport(target);
        if (request == EXPORT) {
            final byte[] bytes = exportBytes;
            exportBytes = null;
            if (bytes == null || target == null) return;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(bytes);
                } catch (IOException | SecurityException failure) {
                    runOnUiThread(() -> message("导出未完成，请选择可写入的目录"));
                    return;
                }
                runOnUiThread(() -> message("存档已导出"));
            }, "SnowSave").start();
        }
    }
}

