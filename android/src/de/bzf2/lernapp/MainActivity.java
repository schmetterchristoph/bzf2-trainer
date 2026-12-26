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

/** Zeigt die Lernapp aus den mitgelieferten oder nachgeladenen Dateien (siehe Inhalt). Der Lernstand liegt im localStorage der WebView. */
public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
  private WebView web;
  private String start;
  private TextToSpeech tts;
  private volatile boolean stimme;
  private boolean leeren; // nach einem Update führt „Zurück“ nicht mehr zur alten Fassung

  @Override protected void onCreate(Bundle zustand) {
    super.onCreate(zustand);
    tts = new TextToSpeech(this, this);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(true); // nachgeladene Seiten liegen im eigenen Ordner der App
    s.setBuiltInZoomControls(true); // Zoom mit zwei Fingern, vor allem für die Karte
    s.setDisplayZoomControls(false);
    web.addJavascriptInterface(new Sprecher(), "Sprecher");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        if (url.startsWith("file:///android_asset/") || url.startsWith(Inhalt.wurzel(MainActivity.this))) return false;
        try {
          if (url.startsWith("https://")) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException e) {
          Toast.makeText(MainActivity.this, "Kein Browser gefunden", Toast.LENGTH_SHORT).show();
        }
        return true;
      }
      @Override public void onPageFinished(WebView v, String url) { if (leeren) { leeren = false; v.clearHistory(); } }
    });
    setContentView(web);
    Updater.melder = new Updater.Melder() { @Override public void melde(final String stand, final int prozent) {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (!isDestroyed()) web.evaluateJavascript("window.updateStand&&updateStand('" + stand + "'," + prozent + ")", null);
      }});
    }};
    start = Inhalt.start(this);
    // Den alten Zustand nur übernehmen, wenn er zur selben Fassung gehört
    if (zustand == null || !start.equals(zustand.getString("start")) || web.restoreState(zustand) == null) web.loadUrl(start);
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
    @JavascriptInterface public int huelle() { return Inhalt.HUELLE; }
    @JavascriptInterface public boolean lade(String version) { return Inhalt.lade(MainActivity.this, version); }
    @JavascriptInterface public void bereit() { Inhalt.bereit(MainActivity.this); }
    /** Zweite Ablage für den Lernstand, falls der Speicher der WebView nach einem Update leer sein sollte. */
    @JavascriptInterface public void sichere(String stand) { getSharedPreferences("lernstand", MODE_PRIVATE).edit().putString("stand", stand).commit(); }
    @JavascriptInterface public String sicherung() { return getSharedPreferences("lernstand", MODE_PRIVATE).getString("stand", ""); }
    @JavascriptInterface public void neustart() {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (isDestroyed()) return;
        start = Inhalt.start(MainActivity.this);
        leeren = true;
        web.loadUrl(start);
      }});
    }
    @JavascriptInterface public void still() { if (stimme) tts.stop(); }
  }

  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); b.putString("start", start); }
  @Override protected void onPause() { if (stimme) tts.stop(); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { Updater.melder = null; if (tts != null) tts.shutdown(); web.destroy(); super.onDestroy(); }
}
