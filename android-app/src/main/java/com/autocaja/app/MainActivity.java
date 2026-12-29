package com.autocaja.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final String PREFS = "autocaja_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final int FILE_CHOOSER_REQ = 1001;

    private FrameLayout rootLayout;
    private WebView webView;
    private LinearLayout setupOverlay;
    private LinearLayout errorOverlay;
    private TextView errorMsgView;
    private EditText urlInput;
    private SharedPreferences prefs;

    private ValueCallback<Uri[]> filePathCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            getWindow().setStatusBarColor(Color.parseColor("#1d4ed8"));
        }

        rootLayout = new FrameLayout(this);
        rootLayout.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        initWebView();
        initSetupOverlay();
        initErrorOverlay();

        rootLayout.addView(webView);
        rootLayout.addView(errorOverlay);
        rootLayout.addView(setupOverlay);
        setContentView(rootLayout);

        String savedUrl = prefs.getString(KEY_SERVER_URL, "");
        if (savedUrl == null || savedUrl.trim().isEmpty()) {
            savedUrl = "https://autos-rm47.github.io/autocaja/";
            prefs.edit().putString(KEY_SERVER_URL, savedUrl).apply();
        }
        loadAppUrl(savedUrl);
    }

    private void initWebView() {
        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " AutoCajaAndroid/2.0");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        CookieManager.getInstance().setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }

        webView.addJavascriptInterface(new AndroidBridge(), "AutoCajaAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                errorOverlay.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    showErrorScreen("No se pudo conectar con el servidor:\n" + request.getUrl());
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;

                String mime = "*/*";
                boolean allowMultiple = false;
                if (params != null) {
                    allowMultiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                    String[] accepts = params.getAcceptTypes();
                    if (accepts != null && accepts.length > 0 && accepts[0] != null && !accepts[0].isEmpty()) {
                        if (accepts[0].startsWith("image")) mime = "image/*";
                        else if (accepts[0].contains("json")) mime = "application/json";
                    }
                }

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mime);
                if (allowMultiple) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }

                try {
                    startActivityForResult(Intent.createChooser(intent, "Seleccionar archivo"), FILE_CHOOSER_REQ);
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No se pudo abrir el selector de archivos", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                if (url == null || url.startsWith("blob:")) {
                    return;
                }
                try {
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    String filename = URLUtil.guessFileName(url, contentDisposition, mimetype);
                    req.setTitle(filename);
                    req.setDescription("Descargando desde AutoCaja");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                    DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(req);
                        Toast.makeText(MainActivity.this, "Descargando " + filename + " en Descargas", Toast.LENGTH_LONG).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Error al descargar: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    private void initSetupOverlay() {
        setupOverlay = new LinearLayout(this);
        setupOverlay.setOrientation(LinearLayout.VERTICAL);
        setupOverlay.setGravity(Gravity.CENTER);
        setupOverlay.setBackgroundColor(Color.parseColor("#0f172a"));
        int pad = dp(24);
        setupOverlay.setPadding(pad, pad, pad, pad);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundColor(Color.parseColor("#1e293b"));
        card.setPadding(dp(20), dp(22), dp(20), dp(22));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        card.setLayoutParams(cardLp);

        TextView title = new TextView(this);
        title.setText("AutoCaja");
        title.setTextColor(Color.WHITE);
        title.setTextSize(24);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Conectate a la base centralizada para compartir stock, gastos, fotos y cajas en tiempo real entre Alfredo Rau y Agustín Moggia.");
        sub.setTextColor(Color.parseColor("#cbd5e1"));
        sub.setTextSize(14);
        sub.setPadding(0, dp(6), 0, dp(16));
        card.addView(sub);

        TextView lbl = new TextView(this);
        lbl.setText("URL del servidor AutoCaja (HTTPS)");
        lbl.setTextColor(Color.parseColor("#94a3b8"));
        lbl.setTextSize(12);
        lbl.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(lbl);

        urlInput = new EditText(this);
        urlInput.setHint("https://tu-autocaja.onrender.com");
        urlInput.setHintTextColor(Color.parseColor("#64748b"));
        urlInput.setTextColor(Color.WHITE);
        urlInput.setBackgroundColor(Color.parseColor("#0f172a"));
        urlInput.setPadding(dp(12), dp(12), dp(12), dp(12));
        urlInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        urlInput.setSingleLine(true);
        LinearLayout.LayoutParams inpLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        inpLp.topMargin = dp(6);
        inpLp.bottomMargin = dp(16);
        urlInput.setLayoutParams(inpLp);
        card.addView(urlInput);

        Button btnConnect = new Button(this);
        btnConnect.setText("Conectar al servidor");
        btnConnect.setTextColor(Color.WHITE);
        btnConnect.setBackgroundColor(Color.parseColor("#1d4ed8"));
        btnConnect.setAllCaps(false);
        btnConnect.setTextSize(15);
        btnConnect.setTypeface(Typeface.DEFAULT_BOLD);
        btnConnect.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String raw = urlInput.getText().toString().trim();
                if (raw.isEmpty()) {
                    Toast.makeText(MainActivity.this, "Ingresá la dirección URL del servidor", Toast.LENGTH_SHORT).show();
                    return;
                }
                if (!raw.startsWith("http://") && !raw.startsWith("https://")) {
                    raw = "https://" + raw;
                }
                while (raw.endsWith("/")) {
                    raw = raw.substring(0, raw.length() - 1);
                }
                prefs.edit().putString(KEY_SERVER_URL, raw).apply();
                loadAppUrl(raw);
            }
        });
        card.addView(btnConnect);

        setupOverlay.addView(card);
        setupOverlay.setVisibility(View.GONE);
    }

    private void initErrorOverlay() {
        errorOverlay = new LinearLayout(this);
        errorOverlay.setOrientation(LinearLayout.VERTICAL);
        errorOverlay.setGravity(Gravity.CENTER);
        errorOverlay.setBackgroundColor(Color.parseColor("#0f172a"));
        errorOverlay.setPadding(dp(24), dp(24), dp(24), dp(24));

        TextView title = new TextView(this);
        title.setText("Sin conexión con el servidor");
        title.setTextColor(Color.WHITE);
        title.setTextSize(20);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        errorOverlay.addView(title);

        errorMsgView = new TextView(this);
        errorMsgView.setTextColor(Color.parseColor("#cbd5e1"));
        errorMsgView.setTextSize(14);
        errorMsgView.setGravity(Gravity.CENTER);
        errorMsgView.setPadding(0, dp(10), 0, dp(20));
        errorOverlay.addView(errorMsgView);

        Button retryBtn = new Button(this);
        retryBtn.setText("Reintentar conexión");
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setBackgroundColor(Color.parseColor("#1d4ed8"));
        retryBtn.setAllCaps(false);
        LinearLayout.LayoutParams lp1 = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp1.bottomMargin = dp(10);
        retryBtn.setLayoutParams(lp1);
        retryBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                errorOverlay.setVisibility(View.GONE);
                webView.reload();
            }
        });
        errorOverlay.addView(retryBtn);

        Button changeBtn = new Button(this);
        changeBtn.setText("Cambiar URL del servidor");
        changeBtn.setTextColor(Color.WHITE);
        changeBtn.setBackgroundColor(Color.parseColor("#334155"));
        changeBtn.setAllCaps(false);
        changeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showSetupScreen(prefs.getString(KEY_SERVER_URL, ""));
            }
        });
        errorOverlay.addView(changeBtn);
        errorOverlay.setVisibility(View.GONE);
    }

    private void showSetupScreen(String prefill) {
        urlInput.setText(prefill);
        setupOverlay.setVisibility(View.VISIBLE);
        errorOverlay.setVisibility(View.GONE);
    }

    private void showErrorScreen(String msg) {
        errorMsgView.setText(msg);
        errorOverlay.setVisibility(View.VISIBLE);
    }

    private void loadAppUrl(String url) {
        setupOverlay.setVisibility(View.GONE);
        errorOverlay.setVisibility(View.GONE);
        webView.loadUrl(url);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    ArrayList<Uri> list = new ArrayList<>();
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        list.add(clip.getItemAt(i).getUri());
                    }
                    results = list.toArray(new Uri[0]);
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (setupOverlay.getVisibility() == View.VISIBLE && !prefs.getString(KEY_SERVER_URL, "").isEmpty()) {
            setupOverlay.setVisibility(View.GONE);
            return;
        }
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    public class AndroidBridge {
        @JavascriptInterface
        public void openServerSettings() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    showSetupScreen(prefs.getString(KEY_SERVER_URL, ""));
                }
            });
        }

        @JavascriptInterface
        public String getServerUrl() {
            return prefs.getString(KEY_SERVER_URL, "");
        }

        @JavascriptInterface
        public void saveTextFile(final String filename, final String mimeType, final String content) {
            try {
                byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                            if (os != null) os.write(bytes);
                        }
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    File out = new File(dir, filename);
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        fos.write(bytes);
                    }
                }
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(MainActivity.this, "Guardado en Descargas: " + filename, Toast.LENGTH_LONG).show();
                    }
                });
            } catch (final Exception e) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(MainActivity.this, "Error al guardar: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                    }
                });
            }
        }
    }
}
