package ar.com.frigorificolatrinidad.chofer;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BateriaPlugin.class); // antes de super, que arma la página
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
