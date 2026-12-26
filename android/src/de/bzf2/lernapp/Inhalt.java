package de.bzf2.lernapp;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Lädt neue Inhalte (Seiten, Fragen, Aussehen) nach, ohne dass Android etwas installieren muss.
 * Das Paket muss mit demselben Schlüssel unterschrieben sein wie die App selbst.
 * Startet ein neuer Stand mehrmals nicht richtig, nimmt die App wieder den mitgelieferten.
 */
final class Inhalt {
  /** Erhöhen, wenn die Seiten etwas Neues aus dem Java-Teil brauchen. Gegenstück: HUELLE in build.sh. */
  static final int HUELLE = 2;
  static final String MITGELIEFERT = "file:///android_asset/index.html";
  static String basis = "https://github.com/schmetterchristoph/bzf2-trainer/raw/main/inhalt/";
  private static final int MAX = 64 << 20, VERSUCHE = 3;
  private static volatile boolean laeuft;

  private Inhalt() {}

  private static SharedPreferences merker(Context c) { return c.getSharedPreferences("inhalt", Context.MODE_PRIVATE); }
  private static File ordner(Context c) { return new File(c.getNoBackupFilesDir(), "inhalt"); }
  static String wurzel(Context c) { return Uri.fromFile(ordner(c)) + "/"; }
  static boolean gueltig(String v) { return v != null && v.matches("[0-9]{1,4}\\.[0-9]{1,4}"); }

  static boolean neuer(String a, String b) {
    String[] x = a.split("\\."), y = b.split("\\.");
    int d = Integer.parseInt(x[0]) - Integer.parseInt(y[0]);
    return d != 0 ? d > 0 : Integer.parseInt(x[1]) > Integer.parseInt(y[1]);
  }

  private static String appVersion(Context c) {
    try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; }
    catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
  }

  /** Adresse der Startseite. Zählt den Versuch, bis die Seite sich mit bereit() meldet. */
  static String start(Context c) {
    SharedPreferences m = merker(c);
    String v = m.getString("aktiv", null);
    File seite = v == null ? null : new File(new File(ordner(c), v), "index.html");
    int versuch = m.getInt("versuch", 0);
    boolean gut = gueltig(v) && neuer(v, appVersion(c)) && seite.isFile() && versuch < VERSUCHE;
    File[] alle = ordner(c).listFiles();
    if (alle != null && !laeuft) for (File f : alle) if (!gut || !f.getName().equals(v)) loesche(f);
    if (!gut) { m.edit().clear().commit(); return MITGELIEFERT; }
    m.edit().putInt("versuch", versuch + 1).commit();
    return Uri.fromFile(seite).toString();
  }

  static void bereit(Context c) { merker(c).edit().putInt("versuch", 0).commit(); }

  static boolean lade(Context c, final String version) {
    if (!gueltig(version)) return false;
    if (laeuft) return true;
    laeuft = true;
    final Context app = c.getApplicationContext();
    new Thread(new Runnable() { @Override public void run() {
      String ende = "bereit";
      try { hole(app, version); }
      catch (GeneralSecurityException e) { Log.w("Inhalt", e); ende = "pruefehler"; }
      catch (IOException | RuntimeException e) { Log.w("Inhalt", e); ende = "ladefehler"; }
      finally { laeuft = false; }
      Updater.melde(ende, 100);
    }}, "Inhalt").start();
    return true;
  }

  static void hole(Context c, String version) throws IOException, GeneralSecurityException {
    Updater.melde("laden", 0);
    byte[] unterschrift = lies(basis + version + ".sig", false);
    byte[] paket = lies(basis + version + ".zip", true);
    Signature s = Signature.getInstance("SHA256withRSA");
    s.initVerify(schluessel(c));
    s.update(paket);
    if (!s.verify(unterschrift)) throw new GeneralSecurityException("Unterschrift passt nicht");
    File neu = new File(ordner(c), version + ".neu"), ziel = new File(ordner(c), version);
    loesche(neu);
    entpacke(paket, neu);
    if (!version.equals(new String(alles(new java.io.FileInputStream(new File(neu, "version.txt"))), "UTF-8").trim()))
      throw new GeneralSecurityException("Paket gehört zu einer anderen Version");
    eigenes(c, neu);
    loesche(ziel);
    if (!neu.renameTo(ziel)) throw new IOException("Umbenennen fehlgeschlagen");
    merker(c).edit().putString("aktiv", version).putInt("versuch", 0).commit();
  }

  /** Die Verbindung zu Android kommt immer aus der App. Die private Ausgabe behält außerdem ihre Karte. */
  private static void eigenes(Context c, File neu) throws IOException {
    schreibe(c.getAssets().open("bridge.js"), new File(neu, "bridge.js"));
    InputStream karte;
    try { karte = c.getAssets().open("platzkarte.png"); } catch (IOException e) { return; }
    schreibe(karte, new File(neu, "platzkarte.png"));
    schreibe(new ByteArrayInputStream(new byte[0]), new File(neu, "oeffentlich.js"));
  }

  private static PublicKey schluessel(Context c) throws GeneralSecurityException {
    try {
      byte[] z = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES).signatures[0].toByteArray();
      return CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(z)).getPublicKey();
    } catch (PackageManager.NameNotFoundException e) { throw new GeneralSecurityException(e); }
  }

  static void entpacke(byte[] paket, File ziel) throws IOException {
    String erlaubt = ziel.getCanonicalPath() + File.separator;
    ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(paket));
    for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
      File f = new File(ziel, e.getName());
      if (!f.getCanonicalPath().startsWith(erlaubt)) throw new IOException("Unzulässiger Pfad im Paket");
      if (e.isDirectory()) continue;
      File p = f.getParentFile();
      if (!p.isDirectory() && !p.mkdirs()) throw new IOException("Ordner fehlt: " + p);
      OutputStream aus = new FileOutputStream(f);
      try { kopiere(z, aus, 0); } finally { aus.close(); }
    }
    if (!new File(ziel, "index.html").isFile()) throw new IOException("Paket ist unvollständig");
  }

  private static byte[] lies(String adresse, boolean anzeigen) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(adresse).openConnection();
    h.setConnectTimeout(15000);
    h.setReadTimeout(30000);
    try {
      if (h.getResponseCode() != 200) throw new IOException("HTTP " + h.getResponseCode());
      int gesamt = h.getContentLength();
      ByteArrayOutputStream aus = new ByteArrayOutputStream();
      InputStream ein = h.getInputStream();
      try { kopiere(ein, aus, anzeigen ? gesamt : 0); } finally { ein.close(); }
      if (gesamt > 0 && aus.size() != gesamt) throw new IOException("unvollständig");
      return aus.toByteArray();
    } finally { h.disconnect(); }
  }

  private static void kopiere(InputStream ein, OutputStream aus, int gesamt) throws IOException {
    byte[] b = new byte[32768];
    long da = 0;
    int prozent = 0;
    for (int n; (n = ein.read(b)) > 0; ) {
      if ((da += n) > MAX) throw new IOException("zu groß");
      aus.write(b, 0, n);
      int neu = gesamt > 0 ? (int) (da * 100 / gesamt) : 0;
      if (neu != prozent) Updater.melde("laden", prozent = neu);
    }
  }

  private static byte[] alles(InputStream ein) throws IOException {
    ByteArrayOutputStream aus = new ByteArrayOutputStream();
    try { kopiere(ein, aus, 0); } finally { ein.close(); }
    return aus.toByteArray();
  }

  private static void schreibe(InputStream ein, File f) throws IOException {
    OutputStream aus = new FileOutputStream(f);
    try { kopiere(ein, aus, 0); } finally { aus.close(); ein.close(); }
  }

  private static void loesche(File f) {
    File[] alle = f.listFiles();
    if (alle != null) for (File k : alle) loesche(k);
    f.delete();
  }
}
