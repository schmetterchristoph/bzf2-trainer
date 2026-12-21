package de.bzf2.lernapp;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Lädt eine neue Fassung und übergibt sie an die Installation von Android.
 * Android prüft selbst, dass Paketname und Signatur zur installierten App passen.
 */
public class Updater extends BroadcastReceiver {
  /** Adresse bis vor die Versionsnummer. Leer heißt: diese Ausgabe aktualisiert sich nicht selbst. */
  static String basis = "https://github.com/schmetterchristoph/bzf2-trainer/raw/main/apk/BZF2-Trainer-";
  static final String AKTION = "de.bzf2.lernapp.UPDATE";
  private static volatile boolean laeuft;

  interface Melder { void melde(String stand, int prozent); }
  static volatile Melder melder;

  static void melde(String stand, int prozent) { Melder m = melder; if (m != null) m.melde(stand, prozent); }

  static boolean starte(Context c, final String version) {
    if (basis.isEmpty() || version == null || !version.matches("[0-9]{1,4}\\.[0-9]{1,4}")) return false;
    if (laeuft) return true;
    laeuft = true;
    final Context app = c.getApplicationContext();
    new Thread(new Runnable() { @Override public void run() {
      try { lade(app, basis + version + ".apk"); }
      catch (Exception e) { Log.w("Updater", e); melde("ladefehler", 0); }
      finally { laeuft = false; }
    }}, "Update").start();
    return true;
  }

  static void lade(Context c, String adresse) throws IOException {
    melde("laden", 0);
    PackageInstaller pi = c.getPackageManager().getPackageInstaller();
    for (PackageInstaller.SessionInfo alt : pi.getMySessions()) {
      try { pi.abandonSession(alt.getSessionId()); } catch (RuntimeException e) { /* schon beendet */ }
    }
    HttpURLConnection h = (HttpURLConnection) new URL(adresse).openConnection();
    h.setConnectTimeout(15000);
    h.setReadTimeout(30000);
    int id = -1;
    PackageInstaller.Session s = null;
    boolean fertig = false;
    try {
      if (h.getResponseCode() != 200) throw new IOException("HTTP " + h.getResponseCode());
      long gesamt = h.getContentLength(), da = 0;
      PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
      p.setAppPackageName(c.getPackageName());
      ohneRueckfrage(p);
      id = pi.createSession(p);
      s = pi.openSession(id);
      InputStream ein = h.getInputStream();
      OutputStream aus = s.openWrite("app", 0, gesamt > 0 ? gesamt : -1);
      try {
        byte[] b = new byte[32768];
        int prozent = 0;
        for (int n; (n = ein.read(b)) > 0; ) {
          aus.write(b, 0, n);
          da += n;
          int neu = gesamt > 0 ? (int) (da * 100 / gesamt) : 0;
          if (neu != prozent) melde("laden", prozent = neu);
        }
        if (gesamt > 0 && da != gesamt) throw new IOException("unvollständig");
        s.fsync(aus);
      } finally { aus.close(); ein.close(); }
      melde("installieren", 100);
      // Das Ergebnis trägt Android in das Intent ein, darum muss es ab Android 12 ausdrücklich veränderbar sein
      int mutable = Build.VERSION.SDK_INT >= 31 ? 0x02000000 : 0;
      Intent i = new Intent(c, Updater.class).setAction(AKTION);
      s.commit(PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | mutable).getIntentSender());
      fertig = true;
    } finally {
      if (s != null) s.close();
      if (!fertig && id >= 0) pi.abandonSession(id);
      h.disconnect();
    }
  }

  /** Ab Android 12 darf eine App sich ohne Rückfrage aktualisieren, wenn sie sich zuvor selbst installiert hat. */
  private static void ohneRueckfrage(PackageInstaller.SessionParams p) {
    if (Build.VERSION.SDK_INT < 31) return;
    try { p.getClass().getMethod("setRequireUserAction", int.class).invoke(p, 2 /* USER_ACTION_NOT_REQUIRED */); }
    catch (ReflectiveOperationException e) { /* dann fragt Android eben nach */ }
  }

  @Override public void onReceive(Context c, Intent i) {
    if (!AKTION.equals(i.getAction())) return;
    int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
    if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
      Intent frage = i.getParcelableExtra(Intent.EXTRA_INTENT);
      if (frage == null) { melde("installfehler", 0); return; }
      try {
        c.startActivity(frage.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        melde("bestaetigen", 100);
      } catch (RuntimeException e) { melde("installfehler", 0); }
    } else if (status == PackageInstaller.STATUS_SUCCESS) melde("fertig", 100);
    else melde(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "abgebrochen" : "installfehler", 0);
  }
}
