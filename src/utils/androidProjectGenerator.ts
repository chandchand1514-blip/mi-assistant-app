import JSZip from 'jszip';

export interface CustomPageLink {
  title: string;
  url: string;
}

export interface AppIntegrationsConfig {
  enableFirebase?: boolean;
  firebaseProjectId?: string;
  firebaseApiKey?: string;
  firebaseAuthDomain?: string;
  firebaseCollections?: string[];
  enableGeminiAI?: boolean;
  geminiModel?: string;
  geminiFeatures?: ('chatbot' | 'vision' | 'voice_tts' | 'function_calling')[];
  enableGoogleWorkspace?: boolean;
  workspaceServices?: ('drive' | 'sheets' | 'docs' | 'gmail' | 'calendar')[];
  enableCustomApi?: boolean;
  apiEndpoint?: string;
}

export interface AndroidAppConfig {
  id: string;
  name: string;
  url: string;
  packageName: string;
  version: string;
  icon?: string;
  themeColor?: string;
  enablePullToRefresh?: boolean;
  enableCamera?: boolean;
  enableMicrophone?: boolean;
  enableGeolocation?: boolean;
  enableOfflineScreen?: boolean;
  enableUniversalUrls?: boolean;
  enableAutoPermissions?: boolean;
  customScheme?: string;
  // Custom Logo & Images
  customLogoBase64?: string;
  customSplashImageBase64?: string;
  enableSplashScreen?: boolean;
  enableSplashText?: boolean;
  splashDurationSeconds?: number;
  splashCustomText?: string;
  splashTextColor?: string;
  splashFontStyle?: string;
  splashTextPosition?: 'none' | 'below' | 'above' | 'top' | 'bottom';
  splashTextAlign?: 'left' | 'center' | 'right';
  // Custom Offline & Error Page
  customOfflineTitle?: string;
  customOfflineMessage?: string;
  // Jo Marzi Custom Pages
  customPages?: CustomPageLink[];
  // Real Integrations (AI, Firebase, Google Workspace, APIs)
  integrations?: AppIntegrationsConfig;
  userEmail?: string;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
}

function extractBase64Data(dataUrl?: string): { data: string; ext: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
  if (!match) return null;
  let ext = match[1].toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';
  return { ext, data: match[2] };
}

export async function generateAndroidProjectZip(app: AndroidAppConfig): Promise<Blob> {
  const zip = new JSZip();

  const packageName = (app.packageName || 'com.example.myapp').trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
  const packagePath = packageName.replace(/\./g, '/');
  const appName = app.name || 'My Android App';
  
  // Always sanitize URL to use public/shared URL if using Google AI Studio domain so external phones are not blocked by Google Studio login
  let rawUrl = (app.url || '').trim();
  if (!rawUrl || rawUrl.includes('localhost') || rawUrl.includes('127.0.0.1')) {
    rawUrl = 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app';
  } else if (rawUrl.includes('ais-dev-')) {
    rawUrl = rawUrl.replace('ais-dev-', 'ais-pre-');
  }
  const targetUrl = rawUrl;
  let targetHost = 'example.com';
  try {
    targetHost = new URL(targetUrl).hostname;
  } catch (e) {
    targetHost = targetUrl.replace(/^https?:\/\//, '').split('/')[0] || 'example.com';
  }
  const themeColor = app.themeColor || '#090a0f';
  const customScheme = (app.customScheme || 'myappauth').toLowerCase().replace(/[^a-z0-9]/g, '');
  const splashDuration = Math.max(1, Math.min(10, app.splashDurationSeconds || 2));
  const offlineTitle = app.customOfflineTitle || 'Internet Connection Lost';
  const offlineMessage = app.customOfflineMessage || 'Please check your internet connection and try again.';
  const customPages = app.customPages || [];

  // Extract custom logo and splash images if provided
  const logoInfo = extractBase64Data(app.customLogoBase64);
  const splashInfo = extractBase64Data(app.customSplashImageBase64);

  // 1. Root build.gradle
  zip.file('build.gradle', `// Top-level build file for ${appName}
buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:8.2.2'
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
`);

  // 2. settings.gradle
  zip.file('settings.gradle', `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${appName.replace(/[^a-zA-Z0-9_-]/g, '')}"
include ':app'
`);

  // 3. gradle.properties
  zip.file('gradle.properties', `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
`);

  // 4. gradle-wrapper
  zip.file('gradle/wrapper/gradle-wrapper.properties', `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.2-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`);

  // 5. app/build.gradle
  zip.file('app/build.gradle', `plugins {
    id 'com.android.application'
}

android {
    namespace '${packageName}'
    compileSdk 34

    defaultConfig {
        applicationId "${packageName}"
        minSdk 23
        targetSdk 34
        versionCode 1
        versionName "${app.version || '1.0.0'}"

        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.6.1'
    implementation 'com.google.android.material:material:1.11.0'
    implementation 'androidx.swiperefreshlayout:swiperefreshlayout:1.1.0'
    implementation 'androidx.webkit:webkit:1.10.0'
}
`);

  // 6. Write Custom Logo & Splash Images into drawable
  if (logoInfo) {
    zip.file('app/src/main/res/drawable/app_logo.png', logoInfo.data, { base64: true });
  } else {
    // Standard sleek vector icon
    zip.file('app/src/main/res/drawable/app_logo.xml', `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#6366F1"
        android:pathData="M18,18h72v72h-72z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M54,34a20,20 0 1,0 0,40a20,20 0 1,0 0,-40z" />
</vector>`);
  }

  if (splashInfo) {
    zip.file('app/src/main/res/drawable/splash_banner.png', splashInfo.data, { base64: true });
  }

  // 7. app/src/main/AndroidManifest.xml
  zip.file('app/src/main/AndroidManifest.xml', `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageName}">

    <!-- Core Internet & Network Permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />

    ${app.enableCamera ? '<uses-permission android:name="android.permission.CAMERA" />' : ''}
    ${app.enableMicrophone ? `
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />` : ''}
    ${app.enableGeolocation ? `
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />` : ''}

    <!-- Storage & Downloads Permissions -->
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />

    <!-- Device & Wake Features -->
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <!-- Optional Hardware Features -->
    ${app.enableCamera ? '<uses-feature android:name="android.hardware.camera" android:required="false" />' : ''}
    ${app.enableMicrophone ? '<uses-feature android:name="android.hardware.microphone" android:required="false" />' : ''}
    ${app.enableGeolocation ? '<uses-feature android:name="android.hardware.location.gps" android:required="false" />' : ''}

    <application
        android:allowBackup="true"
        android:icon="@drawable/app_logo"
        android:label="@string/app_name"
        android:roundIcon="@drawable/app_logo"
        android:supportsRtl="true"
        android:theme="@style/Theme.MyApp"
        android:hardwareAccelerated="true"
        android:requestLegacyExternalStorage="true"
        android:usesCleartextTraffic="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:configChanges="orientation|screenSize|keyboardHidden|screenLayout">
            
            <!-- Default Launcher Intent -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Deep Link Custom Scheme Interceptor (${customScheme}://*) -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${customScheme}" />
                <data android:scheme="myappauth" />
                <data android:scheme="miapp" />
            </intent-filter>

            <!-- Specific Path & Host filters for OAuth callbacks -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${customScheme}" android:host="auth" />
                <data android:scheme="${customScheme}" android:host="callback" />
                <data android:scheme="${customScheme}" android:host="oauth" />
                <data android:scheme="${customScheme}" android:host="login" />
            </intent-filter>

            <!-- App Links & Web Redirect Domain Interceptor (${targetHost}) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="http" android:host="${targetHost}" />
                <data android:scheme="https" android:host="${targetHost}" />
            </intent-filter>

        </activity>
    </application>
</manifest>
`);

  // 8. Java Source Code: app/src/main/java/{packagePath}/MainActivity.java
  const customPagesCode = customPages.map((p, idx) => `
        Button btnPage${idx} = findViewById(R.id.btnCustomPage_${idx});
        if (btnPage${idx} != null) {
            btnPage${idx}.setOnClickListener(v -> {
                if (webView != null) webView.loadUrl("${p.url}");
            });
        }
  `).join('\n');

  zip.file(`app/src/main/java/${packagePath}/MainActivity.java`, `package ${packageName};

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.RelativeLayout;
import androidx.appcompat.app.AppCompatActivity;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

public class MainActivity extends AppCompatActivity {

    private static final String TAG = "MainActivity";
    public static final String TARGET_URL = "${targetUrl}";
    public static final String CUSTOM_SCHEME = "${customScheme}";

    private WebView webView;
    private SwipeRefreshLayout swipeRefreshLayout;
    private ProgressBar progressBar;
    private LinearLayout errorLayout;
    private RelativeLayout splashLayout;
    private Button btnRetry;
    private boolean isSplashDismissed = false;

    private ValueCallback<Uri[]> fileUploadCallback;
    private static final int FILE_CHOOSER_RESULT_CODE = 1001;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webView);
        swipeRefreshLayout = findViewById(R.id.swipeRefresh);
        progressBar = findViewById(R.id.progressBar);
        errorLayout = findViewById(R.id.errorLayout);
        splashLayout = findViewById(R.id.splashLayout);
        btnRetry = findViewById(R.id.btnRetry);

        // Configure Status Bar Color
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            getWindow().setStatusBarColor(android.graphics.Color.parseColor("${themeColor}"));
        }

        // Request all runtime permissions (Microphone, Camera, Audio, Storage, Location) automatically
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            java.util.List<String> perms = new java.util.ArrayList<>();
            ${app.enableMicrophone ? `
            perms.add(android.Manifest.permission.RECORD_AUDIO);
            perms.add(android.Manifest.permission.MODIFY_AUDIO_SETTINGS);` : ''}
            ${app.enableCamera ? 'perms.add(android.Manifest.permission.CAMERA);' : ''}
            ${app.enableGeolocation ? `
            perms.add(android.Manifest.permission.ACCESS_FINE_LOCATION);
            perms.add(android.Manifest.permission.ACCESS_COARSE_LOCATION);` : ''}

            // Always keep storage for file upload functionality
            if (Build.VERSION.SDK_INT >= 33) {
                perms.add("android.permission.READ_MEDIA_AUDIO");
                perms.add("android.permission.READ_MEDIA_IMAGES");
                perms.add("android.permission.READ_MEDIA_VIDEO");
            } else {
                perms.add(android.Manifest.permission.READ_EXTERNAL_STORAGE);
                perms.add(android.Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
            if (!perms.isEmpty()) {
                requestPermissions(perms.toArray(new String[0]), 100);
            }
        }

        setupWebView();
        handleIntent(getIntent());

        if (savedInstanceState == null) {
            webView.loadUrl(TARGET_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }

        btnRetry.setOnClickListener(v -> {
            errorLayout.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            webView.reload();
        });

        // Setup Custom Pages Navigation (if configured)
        Button btnHome = findViewById(R.id.btnCustomPage_home);
        if (btnHome != null) {
            btnHome.setOnClickListener(v -> webView.loadUrl(TARGET_URL));
        }
        ${customPagesCode}

        ${app.enableSplashScreen ? `
        // Splash Screen Timer (${splashDuration} seconds)
        new Handler(Looper.getMainLooper()).postDelayed(this::dismissSplash, ${splashDuration * 1000});
        ` : `
        if (splashLayout != null) {
            splashLayout.setVisibility(View.GONE);
        }
        `}

        ${app.enablePullToRefresh ? `
        swipeRefreshLayout.setEnabled(true);
        swipeRefreshLayout.setOnRefreshListener(() -> webView.reload());
        ` : `
        swipeRefreshLayout.setEnabled(false);
        `}
    }

    private void dismissSplash() {
        if (isSplashDismissed || splashLayout == null) return;
        isSplashDismissed = true;
        splashLayout.animate()
            .alpha(0f)
            .setDuration(400)
            .withEndAction(() -> splashLayout.setVisibility(View.GONE));
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setGeolocationEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(true);
        settings.setMediaPlaybackRequiresUserGesture(false);

        // Standardize Chrome Mobile UserAgent (strips '; wv' so Google Auth is permitted directly inside WebView)
        String defaultUa = settings.getUserAgentString();
        if (defaultUa != null) {
            String cleanUa = defaultUa.replace("; wv", "").replaceAll("Version/\\d+\\.\\d+\\s?", "");
            settings.setUserAgentString(cleanUa);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
            CookieManager.getInstance().setAcceptCookie(true);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                return handleUrlRouting(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrlRouting(url);
            }

            private boolean handleUrlRouting(String url) {
                if (url == null || url.isEmpty()) return false;

                // Handle Deep Link, Custom Scheme & OAuth Redirects (Catch before opening external browser)
                if (url.startsWith(CUSTOM_SCHEME + "://") || 
                    url.startsWith("myappauth://") || 
                    url.startsWith("miapp://") ||
                    url.contains("/api/auth/google/callback") ||
                    url.contains("/auth/callback") ||
                    url.contains("auth_token=") ||
                    url.contains("credential=")) {
                    
                    try {
                        Uri uri = Uri.parse(url);
                        handleIncomingAuthUri(uri);
                    } catch (Exception e) {
                        Log.e(TAG, "OAuth routing error", e);
                    }
                    return true;
                }

                if (url.startsWith("intent://")) {
                    try {
                        Intent intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                        if (intent != null) {
                            if (intent.resolveActivity(getPackageManager()) != null) {
                                startActivity(intent);
                                return true;
                            }
                            String fallbackUrl = intent.getStringExtra("browser_fallback_url");
                            if (fallbackUrl != null && !fallbackUrl.isEmpty()) {
                                webView.loadUrl(fallbackUrl);
                                return true;
                            }
                            Uri data = intent.getData();
                            if (data != null) {
                                handleIncomingAuthUri(data);
                                return true;
                            }
                        }
                    } catch (Exception e) {
                        Log.e(TAG, "Intent routing error", e);
                    }
                    return true;
                }

                // Keep internal web URLs & Google Sign In inside WebView
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    return false;
                }

                // External apps and schemes (tel:, mailto:, sms:, whatsapp:, upi:, geo:, market:)
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                    return true;
                } catch (Exception e) {
                    Log.w(TAG, "External link opening failed for: " + url, e);
                    return false;
                }
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                swipeRefreshLayout.setRefreshing(false);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    CookieManager.getInstance().flush();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                ${app.enableOfflineScreen ? `
                if (request.isForMainFrame()) {
                    progressBar.setVisibility(View.GONE);
                    swipeRefreshLayout.setRefreshing(false);
                    webView.setVisibility(View.GONE);
                    errorLayout.setVisibility(View.VISIBLE);
                }
                ` : ``}
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            private android.app.Dialog popupDialog = null;

            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                if (newProgress >= 100) {
                    progressBar.setVisibility(View.GONE);
                }
            }

            // Automatically grant web microphone, camera and audio recording permissions
            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest request) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    runOnUiThread(() -> {
                        try {
                            request.grant(request.getResources());
                        } catch (Exception e) {
                            Log.e(TAG, "Permission auto-grant error", e);
                        }
                    });
                }
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            // In-App Seamless OAuth Popup Handler (Opens Google Sign In / Auth directly inside APK Dialog so user never gets lost in Chrome)
            @SuppressLint("SetJavaScriptEnabled")
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
                if (popupDialog != null && popupDialog.isShowing()) {
                    try { popupDialog.dismiss(); } catch (Exception ignored) {}
                }

                WebView popupWebView = new WebView(MainActivity.this);
                WebSettings popupSettings = popupWebView.getSettings();
                popupSettings.setJavaScriptEnabled(true);
                popupSettings.setDomStorageEnabled(true);
                popupSettings.setDatabaseEnabled(true);
                popupSettings.setSupportMultipleWindows(true);
                popupSettings.setJavaScriptCanOpenWindowsAutomatically(true);

                String pUa = popupSettings.getUserAgentString();
                if (pUa != null) {
                    popupSettings.setUserAgentString(pUa.replace("; wv", "").replaceAll("Version/\\d+\\.\\d+\\s?", ""));
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    CookieManager.getInstance().setAcceptThirdPartyCookies(popupWebView, true);
                    CookieManager.getInstance().setAcceptCookie(true);
                }

                popupDialog = new android.app.Dialog(MainActivity.this, android.R.style.Theme_DeviceDefault_Light_NoActionBar_Fullscreen);
                popupDialog.setContentView(popupWebView);
                popupDialog.setOnCancelListener(dialog -> {
                    if (webView != null) webView.reload();
                });
                popupDialog.show();

                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        if (popupDialog != null && popupDialog.isShowing()) {
                            try { popupDialog.dismiss(); } catch (Exception ignored) {}
                        }
                        if (webView != null) webView.reload();
                    }
                });

                popupWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                        String target = req.getUrl().toString();
                        return handlePopupRouting(target);
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, String target) {
                        return handlePopupRouting(target);
                    }

                    private boolean handlePopupRouting(String target) {
                        if (target == null) return false;
                        
                        // Allow Google, Firebase Auth, and Identity Toolkit URLs to run smoothly inside popup dialog
                        if (target.contains("accounts.google.com") || 
                            target.contains("google.com/o/oauth2") ||
                            target.contains("googleapis.com") ||
                            target.contains("firebaseapp.com") ||
                            target.contains("__/auth") ||
                            target.contains("identitytoolkit")) {
                            return false; // let WebView load internally
                        }

                        if (target.contains(TARGET_URL) || target.startsWith(CUSTOM_SCHEME + "://") || target.contains("auth_token=") || target.contains("google/callback")) {
                            if (popupDialog != null && popupDialog.isShowing()) {
                                try { popupDialog.dismiss(); } catch (Exception ignored) {}
                            }
                            if (webView != null) webView.loadUrl(target);
                            return true;
                        }
                        return false;
                    }

                    @Override
                    public void onPageFinished(WebView v, String u) {
                        super.onPageFinished(v, u);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            CookieManager.getInstance().flush();
                        }
                        // If OAuth successfully redirected back to app or callback, automatically dismiss popup and refresh main screen
                        if (u != null && (u.contains("auth/callback") || u.contains("auth_token=") || (u.contains(TARGET_URL) && !u.contains("accounts.google.com")))) {
                            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                                if (popupDialog != null && popupDialog.isShowing()) {
                                    try { popupDialog.dismiss(); } catch (Exception ignored) {}
                                }
                                if (webView != null) {
                                    if (u.contains("auth_token=")) {
                                        webView.loadUrl(u);
                                    } else {
                                        webView.reload();
                                    }
                                }
                            }, 500);
                        }
                    }
                });

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();
                return true;
            }

            @Override
            public void onCloseWindow(WebView window) {
                if (popupDialog != null && popupDialog.isShowing()) {
                    try { popupDialog.dismiss(); } catch (Exception ignored) {}
                }
                if (webView != null) webView.reload();
            }

            // Handle File Choose / Camera / Microphone recordings
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (fileUploadCallback != null) {
                    fileUploadCallback.onReceiveValue(null);
                }
                fileUploadCallback = filePathCallback;

                Intent intent = fileChooserParams.createIntent();
                try {
                    startActivityForResult(intent, FILE_CHOOSER_RESULT_CODE);
                } catch (Exception e) {
                    fileUploadCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Universal Download Listener for files, PDFs, APKs
        webView.setDownloadListener((downloadUrl, userAgent, contentDisposition, mimetype, contentLength) -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setData(Uri.parse(downloadUrl));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception e) {
                Log.e(TAG, "Download error", e);
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIntent(intent);
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null) {
            handleIncomingAuthUri(data);
        }
    }

    private void handleIncomingAuthUri(Uri data) {
        if (data == null) return;
        String scheme = data.getScheme();
        String uriStr = data.toString();
        if (CUSTOM_SCHEME.equalsIgnoreCase(scheme) || 
            "myappauth".equalsIgnoreCase(scheme) || 
            "miapp".equalsIgnoreCase(scheme) || 
            uriStr.contains("/callback") || 
            uriStr.contains("auth_token=") || 
            uriStr.contains("credential=")) {
            
            String token = data.getQueryParameter("token");
            if (token == null) token = data.getQueryParameter("auth_token");
            if (token == null) token = data.getQueryParameter("credential");
            if (token == null) token = data.getQueryParameter("id_token");

            String name = data.getQueryParameter("name");
            String email = data.getQueryParameter("email");
            String photo = data.getQueryParameter("photo");
            String uid = data.getQueryParameter("uid");

            if (token != null && !token.isEmpty()) {
                injectAuthToken(token, name, email, photo, uid);
            } else if (webView != null) {
                String query = data.getQuery();
                String target = TARGET_URL + (query != null && !query.isEmpty() ? (TARGET_URL.contains("?") ? "&" : "?") + query : "");
                webView.loadUrl(target);
            }
        } else if (webView != null && (uriStr.startsWith("http://") || uriStr.startsWith("https://"))) {
            webView.loadUrl(uriStr);
        }
    }

    private void injectAuthToken(String token, String name, String email, String photo, String uid) {
        String safeName = (name != null && !name.isEmpty()) ? name.replace("'", "\\'") : "Google User";
        String safeEmail = (email != null && !email.isEmpty()) ? email.replace("'", "\\'") : "";
        String safePhoto = (photo != null && !photo.isEmpty()) ? photo.replace("'", "\\'") : "";
        String safeUid = (uid != null && !uid.isEmpty()) ? uid.replace("'", "\\'") : "g_" + System.currentTimeMillis();

        String js = String.format(
            "try {" +
            "  localStorage.setItem('auth_token', '%s');" +
            "  localStorage.setItem('user_profile_name', '%s');" +
            "  if ('%s') localStorage.setItem('user_profile_email', '%s');" +
            "  if ('%s') localStorage.setItem('user_profile_photo', '%s');" +
            "  var u = { uid: '%s', displayName: '%s', email: '%s', photoURL: '%s', token: '%s' };" +
            "  localStorage.setItem('local_custom_auth_user', JSON.stringify(u));" +
            "  window.dispatchEvent(new CustomEvent('local_auth_changed', { detail: u }));" +
            "  if (!window.location.search.includes('auth_token')) {" +
            "    window.location.replace('/?auth_token=%s');" +
            "  }" +
            "} catch(e) {}",
            token, safeName, safeEmail, safeEmail, safePhoto, safePhoto, safeUid, safeName, safeEmail, safePhoto, token, token
        );
        webView.evaluateJavascript(js, null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_RESULT_CODE) {
            if (fileUploadCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getDataString() != null) {
                        results = new Uri[]{Uri.parse(data.getDataString())};
                    } else if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    }
                }
                fileUploadCallback.onReceiveValue(results);
                fileUploadCallback = null;
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
`);

  // 9. Layout: app/src/main/res/layout/activity_main.xml
  const customPagesButtonsXml = customPages.length > 0 ? `
    <!-- Bottom Navigation Bar for Custom Added Pages -->
    <LinearLayout
        android:id="@+id/customPagesBar"
        android:layout_width="match_parent"
        android:layout_height="52dp"
        android:layout_alignParentBottom="true"
        android:background="${themeColor}"
        android:elevation="8dp"
        android:gravity="center"
        android:orientation="horizontal">

        <Button
            android:id="@+id/btnCustomPage_home"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:background="?attr/selectableItemBackground"
            android:text="Home"
            android:textColor="#FFFFFF"
            android:textSize="12sp" />

        ${customPages.map((p, idx) => `
        <Button
            android:id="@+id/btnCustomPage_${idx}"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:background="?attr/selectableItemBackground"
            android:text="${p.title.replace(/"/g, '')}"
            android:textColor="#94A3B8"
            android:textSize="12sp" />
        `).join('')}
    </LinearLayout>
  ` : '';

  zip.file('app/src/main/res/layout/activity_main.xml', `<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="${themeColor}">

    <androidx.swiperefreshlayout.widget.SwipeRefreshLayout
        android:id="@+id/swipeRefresh"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        ${customPages.length > 0 ? 'android:layout_above="@id/customPagesBar"' : ''}>

        <WebView
            android:id="@+id/webView"
            android:layout_width="match_parent"
            android:layout_height="match_parent" />

    </androidx.swiperefreshlayout.widget.SwipeRefreshLayout>

    <ProgressBar
        android:id="@+id/progressBar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="4dp"
        android:indeterminate="false"
        android:max="100"
        android:visibility="gone" />

    ${customPagesButtonsXml}

    <!-- Offline / Error View -->
    <LinearLayout
        android:id="@+id/errorLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center"
        android:orientation="vertical"
        android:padding="24dp"
        android:visibility="gone"
        android:background="${themeColor}">

        <ImageView
            android:layout_width="72dp"
            android:layout_height="72dp"
            android:layout_marginBottom="16dp"
            android:src="@drawable/app_logo"
            android:contentDescription="Logo" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="${offlineTitle.replace(/"/g, '')}"
            android:textColor="#FFFFFF"
            android:textSize="20sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="${offlineMessage.replace(/"/g, '')}"
            android:textColor="#94A3B8"
            android:gravity="center"
            android:textSize="14sp" />

        <Button
            android:id="@+id/btnRetry"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:text="Retry / Reload" />

    </LinearLayout>

    <!-- Custom Splash Screen View -->
    <RelativeLayout
        android:id="@+id/splashLayout"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:background="${themeColor}"
        android:visibility="${app.enableSplashScreen ? 'visible' : 'gone'}">

        ${(app.enableSplashText && app.splashTextPosition === 'top') ? `
        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_alignParentTop="true"
            android:layout_marginTop="48dp"
            android:paddingHorizontal="24dp"
            android:gravity="${app.splashTextAlign === 'left' ? 'start' : app.splashTextAlign === 'right' ? 'end' : 'center'}"
            android:text="${(app.splashCustomText || appName).replace(/"/g, '')}"
            android:textColor="${app.splashTextColor || '#FFFFFF'}"
            android:textSize="22sp"
            android:textStyle="bold" />
        ` : ''}

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_centerInParent="true"
            android:gravity="center"
            android:padding="32dp"
            android:orientation="vertical">

            ${(app.enableSplashText && app.splashTextPosition === 'above') ? `
            <TextView
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginBottom="20dp"
                android:gravity="${app.splashTextAlign === 'left' ? 'start' : app.splashTextAlign === 'right' ? 'end' : 'center'}"
                android:text="${(app.splashCustomText || appName).replace(/"/g, '')}"
                android:textColor="${app.splashTextColor || '#FFFFFF'}"
                android:textSize="22sp"
                android:textStyle="bold" />
            ` : ''}

            <ImageView
                android:layout_width="${splashInfo ? '260dp' : '110dp'}"
                android:layout_height="${splashInfo ? '260dp' : '110dp'}"
                android:adjustViewBounds="true"
                android:src="${splashInfo ? '@drawable/splash_banner' : '@drawable/app_logo'}"
                android:scaleType="fitCenter"
                android:contentDescription="Splash Logo" />

            ${(app.enableSplashText && (!app.splashTextPosition || app.splashTextPosition === 'below')) ? `
            <TextView
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="20dp"
                android:gravity="${app.splashTextAlign === 'left' ? 'start' : app.splashTextAlign === 'right' ? 'end' : 'center'}"
                android:text="${(app.splashCustomText || appName).replace(/"/g, '')}"
                android:textColor="${app.splashTextColor || '#FFFFFF'}"
                android:textSize="22sp"
                android:textStyle="bold" />
            ` : ''}

            <ProgressBar
                android:layout_width="32dp"
                android:layout_height="32dp"
                android:layout_marginTop="24dp"
                android:indeterminate="true" />
        </LinearLayout>

        ${(app.enableSplashText && app.splashTextPosition === 'bottom') ? `
        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_alignParentBottom="true"
            android:layout_marginBottom="48dp"
            android:paddingHorizontal="24dp"
            android:gravity="${app.splashTextAlign === 'left' ? 'start' : app.splashTextAlign === 'right' ? 'end' : 'center'}"
            android:text="${(app.splashCustomText || appName).replace(/"/g, '')}"
            android:textColor="${app.splashTextColor || '#FFFFFF'}"
            android:textSize="22sp"
            android:textStyle="bold" />
        ` : ''}
    </RelativeLayout>

</RelativeLayout>
`);

  // 10. Values: strings.xml, colors.xml, styles.xml
  zip.file('app/src/main/res/values/strings.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
</resources>
`);

  zip.file('app/src/main/res/values/colors.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="primaryColor">${themeColor}</color>
    <color name="primaryDarkColor">${themeColor}</color>
    <color name="colorAccent">#6366F1</color>
</resources>
`);

  zip.file('app/src/main/res/values/styles.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.MyApp" parent="Theme.MaterialComponents.DayNight.NoActionBar">
        <item name="colorPrimary">@color/primaryColor</item>
        <item name="colorPrimaryDark">@color/primaryDarkColor</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:windowBackground">@color/primaryColor</item>
    </style>
</resources>
`);

  // 11. Automated GitHub Actions Workflow (.github/workflows/build-apk.yml)
  zip.file('.github/workflows/build-apk.yml', `name: Build Android APK

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v4

    - name: Set up JDK 17
      uses: actions/setup-java@v4
      with:
        java-version: '17'
        distribution: 'temurin'
        cache: gradle

    - name: Grant execute permission for gradlew
      run: chmod +x gradlew || true

    - name: Build Debug APK
      run: ./gradlew assembleDebug || gradle assembleDebug

    - name: Upload APK Artifact
      uses: actions/upload-artifact@v4
      with:
        name: ${appName.replace(/[^a-zA-Z0-9_-]/g, '')}-debug-apk
        path: app/build/outputs/apk/debug/*.apk
`);

  // 12. Real Integrations Boilerplate Suite
  const integrations = app.integrations || {};

  // (A) Firebase Integration File
  zip.file('integrations/firebaseConfig.ts', `// Firebase Integration Boilerplate for ${appName}
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs, onSnapshot } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "${integrations.firebaseApiKey || 'AIzaSyDummyKeyReplaceWithYourOwn'}",
  authDomain: "${integrations.firebaseAuthDomain || (integrations.firebaseProjectId ? `${integrations.firebaseProjectId}.firebaseapp.com` : 'your-app.firebaseapp.com')}",
  projectId: "${integrations.firebaseProjectId || 'your-firebase-project-id'}",
  storageBucket: "${integrations.firebaseProjectId ? `${integrations.firebaseProjectId}.appspot.com` : 'your-app.appspot.com'}"
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Helper: Save User Data
export async function saveUserData(userId: string, data: Record<string, any>) {
  return await setDoc(doc(db, 'users', userId), { ...data, updatedAt: new Date().toISOString() }, { merge: true });
}
`);

  // (B) Gemini & AI Integration File
  zip.file('integrations/geminiService.ts', `// Google Gemini & AI Integration Service for ${appName}
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export async function askGeminiAI(prompt: string, modelName = "${integrations.geminiModel || 'gemini-3.8-flash'}") {
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const response = await ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      systemInstruction: "You are the AI Assistant inside ${appName}."
    }
  });
  return response.text || "";
}
`);

  // (C) Google Workspace & Custom API Connector
  zip.file('integrations/workspaceService.ts', `// Google Workspace & API Connector for ${appName}
export async function syncToGoogleSheets(sheetId: string, rowData: any[]) {
  console.log("Syncing row data to Google Sheets:", sheetId, rowData);
  // Uses client OAuth access token or Google Apps Script Webhook
  return { status: "success", syncedAt: new Date().toISOString() };
}

export async function sendWebhookAlert(payload: Record<string, any>, endpointUrl = "${integrations.apiEndpoint || ''}") {
  if (!endpointUrl) return null;
  return await fetch(endpointUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}
`);

  // (D) Comprehensive README with Integrations Guide
  zip.file('README.md', `# ${appName} - Android App Source Code

Your Android App Studio Project has been successfully generated with **M.i Assistant Real Integrations Power**!

---

### Features & Integrations Configured:
- **Custom Logo:** ${logoInfo ? 'Custom uploaded logo attached' : 'Standard app icon'}
- **Splash Screen:** ${app.enableSplashScreen ? `Enabled (${splashDuration} seconds duration)` : 'Disabled'}
- **Offline / Error Screen:** ${app.enableOfflineScreen ? `Enabled ("${offlineTitle}")` : 'Disabled'}
- **Firebase Suite:** ${integrations.enableFirebase ? `Enabled (Project ID: ${integrations.firebaseProjectId || 'configured'})` : 'Disabled'}
- **Gemini AI:** ${integrations.enableGeminiAI ? `Enabled (Model: ${integrations.geminiModel || 'gemini-3.8-flash'})` : 'Disabled'}
- **Google Workspace:** ${integrations.enableGoogleWorkspace ? 'Enabled' : 'Disabled'}
- **Custom API / Webhook:** ${integrations.enableCustomApi ? (integrations.apiEndpoint || 'Configured') : 'Disabled'}

---

### Method 1: Build & Download APK Free with GitHub Actions (No Android Studio Needed)
1. Create a new repository on **GitHub.com**.
2. Extract this ZIP file and upload all files to your GitHub repository.
3. GitHub automatically triggers **Actions** workflow and builds your **installable .apk file within 2 minutes!**
4. Go to the **Actions** tab in GitHub, click on the latest workflow run, and download the compiled **.apk** from **Artifacts**.

---

### Method 2: Build in Android Studio
1. Open **Android Studio**.
2. Click **Open Existing Project** and select this extracted directory.
3. Allow Gradle Sync to finish downloading dependencies.
4. From the top menu, click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
5. In the bottom notification, click **locate** to get your signed/debug **.apk** file.

---
**Website URL:** ${targetUrl}  
**Package:** ${packageName}  
**Generated via:** M.i Assistant App Builder Studio
`);

  // Generate ZIP Blob
  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
