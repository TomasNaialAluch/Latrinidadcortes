package ar.com.frigorificolatrinidad.apps;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CelularPlugin.class); // antes de super, que arma la página
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
