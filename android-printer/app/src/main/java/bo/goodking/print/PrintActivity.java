package bo.goodking.print;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.sunmi.peripheral.printer.InnerPrinterCallback;
import com.sunmi.peripheral.printer.InnerPrinterManager;
import com.sunmi.peripheral.printer.InnerResultCallback;
import com.sunmi.peripheral.printer.SunmiPrinterService;

/**
 * Optional user-confirmed printing companion. Never accesses the browser's storage,
 * login, or database. Receives only the ticket that the cashier chose to print.
 */
public final class PrintActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile SunmiPrinterService service;
    private Button printButton;
    private TextView status;
    private String ticket;
    private boolean bound, submitted, destroyed;
    private boolean validTicket;
    private final InnerPrinterCallback connection = new InnerPrinterCallback() {
        @Override protected void onConnected(SunmiPrinterService printer) {
            boolean available = false;
            try { available = InnerPrinterManager.getInstance().hasPrinter(printer); }
            catch (Exception ignored) {}
            final boolean ready = available;
            ui.post(() -> {
                if (destroyed) return;
                service = ready ? printer : null;
                if (submitted) return;
                status.setText(ready ? "Impresora conectada" : "Impresora SUNMI no disponible");
                printButton.setEnabled(ready && validTicket);
            });
        }
        @Override protected void onDisconnected() {
            ui.post(() -> {
                if (destroyed) return;
                service = null; printButton.setEnabled(false);
                status.setText(submitted ? "Conexión perdida. Verifica el papel antes de reimprimir." : "Impresora desconectada");
            });
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        submitted = state != null && state.getBoolean("submitted");
        String raw = getIntent().getStringExtra("ticket");
        if (raw == null && android.content.Intent.ACTION_MAIN.equals(getIntent().getAction())) {
            raw = "GOOD KING\nPrueba de impresora 58 mm\n--------------------------------\n01234567890123456789012345678901\n";
        }
        validTicket = raw != null && !raw.trim().isEmpty() && raw.length() <= 7000;
        // Reject arbitrary ESC/POS input. Only plain text and line breaks.
        ticket = validTicket ? raw.replaceAll("[\\p{Cc}&&[^\\n]]", " ") : "";
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL); layout.setPadding(20,20,20,20);
        TextView heading = new TextView(this); heading.setText("Good King · Impresora"); heading.setTextSize(22); layout.addView(heading);
        status = new TextView(this); status.setText(validTicket ? "Conectando impresora..." : "Ticket no válido"); layout.addView(status);
        ScrollView scroll = new ScrollView(this); TextView preview = new TextView(this);
        preview.setText(ticket); preview.setTextIsSelectable(false); preview.setTextSize(16);
        scroll.addView(preview); layout.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        printButton = new Button(this); printButton.setText("Imprimir ticket"); printButton.setEnabled(false);
        printButton.setOnClickListener(this::print); layout.addView(printButton);
        Button back = new Button(this); back.setText("Volver a Good King"); back.setOnClickListener(v -> finish()); layout.addView(back);
        setContentView(layout);
        if (submitted) status.setText("Impresión ya solicitada. Comprueba el papel.");
        if (validTicket && !submitted) {
            try { bound = InnerPrinterManager.getInstance().bindService(this,connection);
                if (!bound) status.setText("Servicio SUNMI no disponible");
            } catch (Exception e) { status.setText("No se pudo conectar con SUNMI"); }
        }
    }

    private void print(View view) {
        final SunmiPrinterService printer = service;
        if (submitted || !validTicket || printer == null) return;
        submitted = true; printButton.setEnabled(false); status.setText("Enviando ticket...");
        // Never retry automatically: a timeout may mean the ticket already printed.
        ui.postDelayed(() -> {
            if (!destroyed && status.getText().toString().equals("Enviando ticket..."))
                status.setText("Resultado no confirmado. Revisa el papel antes de reimprimir.");
        },25000);
        new Thread(() -> {
            try {
                if (printer.updatePrinterState() != 1) {
                    report("Impresora no lista. Revisa papel y estado."); return;
                }
                printer.enterPrinterBuffer(true);
                printer.setFontSize(22,null);
                printer.printText(ticket+"\n\n",null);
                printer.exitPrinterBufferWithCallback(true,new InnerResultCallback() {
                    @Override public void onRunResult(boolean ok) throws RemoteException {
                        if (!ok) report("No se confirmó la impresión. Revisa el papel.");
                    }
                    @Override public void onReturnString(String result) throws RemoteException {}
                    @Override public void onRaiseException(int code,String msg) throws RemoteException {
                        report("Error de impresión ("+code+"). Revisa el papel.");
                    }
                    @Override public void onPrintResult(int code,String msg) throws RemoteException {
                        report(code==0?"Impresión completada según SUNMI":"No se confirmó la impresión ("+code+"). Revisa el papel.");
                    }
                });
            } catch (Exception e) { report("Resultado no confirmado. Revisa el papel antes de reimprimir."); }
        }).start();
    }

    private void report(String value) { ui.post(() -> { if (!destroyed) status.setText(value); }); }
    @Override protected void onSaveInstanceState(Bundle state) { state.putBoolean("submitted",submitted); super.onSaveInstanceState(state); }
    @Override public void onDestroy() {
        destroyed=true; ui.removeCallbacksAndMessages(null);
        if (bound) try { InnerPrinterManager.getInstance().unBindService(this,connection); } catch (Exception ignored) {}
        super.onDestroy();
    }
}
