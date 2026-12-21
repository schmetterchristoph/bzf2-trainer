package de.bzf2.lernapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.util.Locale;

/** Zeigt die Lernapp aus den mitgelieferten Dateien. Der Lernstand liegt im localStorage der WebView. */
public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
  private static final String START = "file:///android_asset/index.html";
  private WebView web;
  private TextToSpeech tts;
  private volatile boolean stimme;

  @Override protected void onCreate(Bundle zustand) {
    super.onCreate(zustand);
    tts = new TextToSpeech(this, this);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setBuiltInZoomControls(true); // Zoom mit zwei Fingern, vor allem für die Karte
    s.setDisplayZoomControls(false);
    web.addJavascriptInterface(new Sprecher(), "Sprecher");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        if (url.startsWith("file:///android_asset/")) return false;
        try {
          if (url.startsWith("https://")) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException e) {
          Toast.makeText(MainActivity.this, "Kein Browser gefunden", Toast.LENGTH_SHORT).show();
        }
        return true;
      }
    });
    setContentView(web);
    Updater.melder = new Updater.Melder() { @Override public void melde(final String stand, final int prozent) {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (!isDestroyed()) web.evaluateJavascript("window.updateStand&&updateStand('" + stand + "'," + prozent + ")", null);
      }});
    }};
    if (zustand == null || web.restoreState(zustand) == null) web.loadUrl(START);
  }

  @Override public void onInit(int status) {
    if (status != TextToSpeech.SUCCESS || tts == null) return;
    stimme = tts.setLanguage(Locale.GERMANY) >= TextToSpeech.LANG_AVAILABLE;
  }

  /** Nur von den mitgelieferten Seiten erreichbar, fremde Seiten öffnen im Browser. */
  public final class Sprecher {
    @JavascriptInterface public boolean sprich(String text) {
      if (!stimme) {
        runOnUiThread(new Runnable() { @Override public void run() {
          Toast.makeText(MainActivity.this, "Keine deutsche Sprachausgabe auf diesem Gerät", Toast.LENGTH_LONG).show();
        }});
        return false;
      }
      return tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "funk") == TextToSpeech.SUCCESS;
    }
    @JavascriptInterface public boolean aktualisiere(String version) { return Updater.starte(MainActivity.this, version); }
    @JavascriptInterface public void still() { if (stimme) tts.stop(); }
  }

  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override protected void onPause() { if (stimme) tts.stop(); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { Updater.melder = null; if (tts != null) tts.shutdown(); web.destroy(); super.onDestroy(); }
}
