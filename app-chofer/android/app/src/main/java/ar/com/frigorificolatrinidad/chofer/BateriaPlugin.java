package ar.com.frigorificolatrinidad.chofer;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pide, una sola vez, que el ahorro de batería no corte la ubicación en medio del reparto. */
@CapacitorPlugin(name = "Bateria")
public class BateriaPlugin extends Plugin {

    @PluginMethod
    public void pedir(PluginCall call) {
        Context ctx = getContext();
        PowerManager energia = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        SharedPreferences guardado = ctx.getSharedPreferences("bateria", Context.MODE_PRIVATE);
        if (!energia.isIgnoringBatteryOptimizations(ctx.getPackageName()) && !guardado.getBoolean("pedido", false)) {
            try {
                getActivity().startActivity(
                    new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx.getPackageName()))
                );
                guardado.edit().putBoolean("pedido", true).apply();
            } catch (Exception e) {
                call.reject("No se pudo pedir", e);
                return;
            }
        }
        call.resolve();
    }
}
