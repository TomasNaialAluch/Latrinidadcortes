package ar.com.frigorificolatrinidad.apps;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Lo que una página no puede hacer adentro de una app: guardar una foto, mandar un archivo e imprimir. */
@CapacitorPlugin(name = "Celular")
public class CelularPlugin extends Plugin {

    private WebView hoja; // la que se está imprimiendo: si se suelta antes, sale en blanco

    @PluginMethod
    public void avisar(PluginCall call) {
        cartel(call.getString("texto", ""));
        call.resolve();
    }

    /** La deja en las fotos del celular, en la carpeta "La Trinidad". Hasta Android 9 haría falta un permiso: ahí se comparte. */
    @PluginMethod
    public void guardarImagen(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            compartir(call);
            return;
        }
        ContentResolver fotos = getContext().getContentResolver();
        Uri lugar = null;
        try {
            byte[] datos = Base64.decode(call.getString("datos", ""), Base64.DEFAULT);
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, limpio(call.getString("nombre")));
            v.put(MediaStore.Images.Media.MIME_TYPE, call.getString("mime", "image/png"));
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/La Trinidad");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            lugar = fotos.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (lugar == null) throw new IOException("sin lugar");
            try (OutputStream salida = fotos.openOutputStream(lugar)) {
                if (salida == null) throw new IOException("sin salida");
                salida.write(datos);
            }
            v.clear();
            v.put(MediaStore.Images.Media.IS_PENDING, 0);
            fotos.update(lugar, v, null, null);
            cartel("Quedó guardado en tus fotos");
            call.resolve(new JSObject().put("lugar", lugar.toString()));
        } catch (Exception e) {
            if (lugar != null) fotos.delete(lugar, null, null);
            call.reject("No se pudo guardar", e);
        }
    }

    /** Abre "Compartir" con el archivo adjunto. Con `mail`, `asunto` y `cuerpo` el correo ya sale escrito. */
    @PluginMethod
    public void compartir(PluginCall call) {
        try {
            File carpeta = new File(getContext().getCacheDir(), "compartir");
            File[] viejos = carpeta.listFiles();
            if (viejos != null) for (File f : viejos) f.delete(); // no quedan comprobantes dando vueltas
            if (!carpeta.isDirectory() && !carpeta.mkdirs()) throw new IOException("sin carpeta");
            File archivo = new File(carpeta, limpio(call.getString("nombre")));
            try (FileOutputStream salida = new FileOutputStream(archivo)) {
                salida.write(Base64.decode(call.getString("datos", ""), Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", archivo);
            Intent mandar = new Intent(Intent.ACTION_SEND)
                .setType(call.getString("mime", "application/octet-stream"))
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            mandar.setClipData(android.content.ClipData.newRawUri("", uri));
            String mail = call.getString("mail", "");
            if (mail != null && !mail.isEmpty()) mandar.putExtra(Intent.EXTRA_EMAIL, new String[] { mail });
            if (call.getString("asunto") != null) mandar.putExtra(Intent.EXTRA_SUBJECT, call.getString("asunto"));
            if (call.getString("cuerpo") != null) mandar.putExtra(Intent.EXTRA_TEXT, call.getString("cuerpo"));
            getActivity().startActivity(Intent.createChooser(mandar, "Mandar el comprobante"));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo mandar", e);
        }
    }

    /** Arma la hoja aparte, sin permiso para correr código ni para salir a internet, y abre la impresión de Android. */
    @PluginMethod
    public void imprimir(PluginCall call) {
        String html = call.getString("html", "");
        String nombre = call.getString("nombre", "Comprobante");
        getActivity().runOnUiThread(() -> {
            try {
                WebView v = new WebView(getActivity());
                v.getSettings().setJavaScriptEnabled(false);
                v.getSettings().setBlockNetworkLoads(true);
                v.getSettings().setAllowFileAccess(false);
                v.getSettings().setAllowContentAccess(false);
                v.setWebViewClient(
                    new WebViewClient() {
                        private boolean lista = false;

                        @Override
                        public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                            return true;
                        }

                        @Override
                        public void onPageFinished(WebView w, String url) {
                            if (lista) return;
                            lista = true;
                            // Un momento para que tome las letras; si no, sale con otra.
                            w.postDelayed(() -> mandarAImprimir(w, nombre, call), 400);
                        }
                    }
                );
                hoja = v;
                v.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            } catch (Exception e) {
                call.reject("No se pudo imprimir", e);
            }
        });
    }

    private void mandarAImprimir(WebView v, String nombre, PluginCall call) {
        try {
            PrintManager impresion = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            impresion.print(nombre, v.createPrintDocumentAdapter(nombre), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo imprimir", e);
        }
    }

    private void cartel(String texto) {
        getActivity().runOnUiThread(() -> Toast.makeText(getContext(), texto, Toast.LENGTH_LONG).show());
    }

    private static String limpio(String nombre) {
        String n = nombre == null ? "" : nombre.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-").trim();
        return n.isEmpty() || n.startsWith(".") ? "comprobante" + n : n;
    }
}
