package app.focusladder.offline;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int OPEN = 1, SAVE = 2;
    private WebView page;
    private ValueCallback<Uri[]> pendingOpen;
    private String pendingSave;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout container = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 35) {
            container.setOnApplyWindowInsetsListener((view, window) -> {
                Insets safe = window.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        page = new WebView(this);
        container.addView(page);
        setContentView(container);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        page.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                        FileChooserParams params) {
                if (pendingOpen != null || pendingSave != null) {
                    result.onReceiveValue(null);
                    return true;
                }
                pendingOpen = result;
                // Older document providers may identify JSON as plain text or binary.
                Intent pick = document(Intent.ACTION_OPEN_DOCUMENT, "*/*");
                if (!launch(pick, OPEN)) finishOpen(null);
                return true;
            }
        });
        page.addJavascriptInterface(new BackupFiles(), "FocusLadderFiles");
        // A stable origin for localStorage. All HTML, styling and scripts are in this asset.
        try (InputStream input = getAssets().open("index.html")) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] block = new byte[8192];
            int count;
            while ((count = input.read(block)) != -1) bytes.write(block, 0, count);
            page.loadDataWithBaseURL("https://appassets.androidplatform.net/",
                bytes.toString("UTF-8"), "text/html", "UTF-8", null);
        } catch (IOException error) {
            notifyUser("无法读取应用内容，请重新安装。");
            finish();
        }
    }

    private Intent document(String action, String type) {
        return new Intent(action).addCategory(Intent.CATEGORY_OPENABLE).setType(type)
            .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
    }

    private boolean launch(Intent intent, int request) {
        try {
            startActivityForResult(intent, request);
            return true;
        } catch (ActivityNotFoundException | SecurityException error) {
            notifyUser("无法打开系统文件选择器。");
            return false;
        }
    }

    public final class BackupFiles {
        @JavascriptInterface public void saveJson(String name, String contents) {
            runOnUiThread(() -> {
                if (isDestroyed() || isFinishing() || pendingOpen != null || pendingSave != null) return;
                pendingSave = contents;
                Intent save = document(Intent.ACTION_CREATE_DOCUMENT, "application/json")
                    .putExtra(Intent.EXTRA_TITLE, name);
                if (!launch(save, SAVE)) pendingSave = null;
            });
        }
    }

    private void finishOpen(Uri uri) {
        ValueCallback<Uri[]> callback = pendingOpen;
        pendingOpen = null;
        if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[]{uri});
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (result == RESULT_OK && (uri == null || !"content".equals(uri.getScheme())
                || (request == OPEN ? pendingOpen == null : pendingSave == null))) {
            notifyUser("文件选择已中断，请重新操作。");
            uri = null;
        }
        if (request == OPEN) {
            finishOpen(uri);
        } else if (request == SAVE) {
            String contents = pendingSave;
            pendingSave = null;
            Uri target = uri;
            if (target != null) new Thread(() -> writeBackup(target, contents)).start();
        }
    }

    private void writeBackup(Uri target, String contents) {
        try (OutputStream output = getContentResolver().openOutputStream(target, "wt")) {
            if (output == null) throw new IOException();
            output.write(contents.getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException error) {
            notifyUser("备份未保存，请检查存储空间或更换目录。");
            return;
        }
        notifyUser("备份已保存");
    }

    private void notifyUser(String text) {
        runOnUiThread(() -> Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show());
    }

    @Override protected void onPause() {
        page.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        page.onResume();
    }

    @Override protected void onDestroy() {
        finishOpen(null);
        ((FrameLayout) page.getParent()).removeView(page);
        page.destroy();
        super.onDestroy();
    }
}
