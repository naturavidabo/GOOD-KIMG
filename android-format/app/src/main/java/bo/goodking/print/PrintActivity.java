package bo.goodking.print;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.os.Build;
import android.content.ClipboardManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.sunmi.peripheral.printer.InnerPrinterCallback;
import com.sunmi.peripheral.printer.InnerPrinterManager;
import com.sunmi.peripheral.printer.InnerResultCallback;
import com.sunmi.peripheral.printer.SunmiPrinterService;

/** Separate compatibility candidate. No network, no access to web sales.
 * Only an explicit operator action can submit text. Never retries a print automatically.
 */
public final class PrintActivity extends Activity {
    private static final String SERVICE_PACKAGE="woyou.aidlservice.jiuiv5";
    private static final String TEST="GOOD KING\nPEDIDO 9\nCLIENTE\nPARA LA MESA\n--------------------------------\n1 x Hamburguesa\nTOTAL: Bs 18.00\nGracias por su compra\n";
    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile SunmiPrinterService service;
    private volatile boolean destroyed;
    private boolean bound, submitted, checking, validTicket;
    private int stateCode=Integer.MIN_VALUE;
    private int generation;
    private String ticket="";
    private Button printButton,retryButton,pasteButton,testButton;
    private TextView status,preview,diagnostic;
    private final InnerPrinterCallback connection=new InnerPrinterCallback(){
        @Override protected void onConnected(SunmiPrinterService printer){
            ui.post(()->{if(destroyed)return;service=printer;inspectService();});
        }
        @Override protected void onDisconnected(){
            ui.post(()->{if(destroyed)return;generation++;service=null;checking=false;
                status.setText(submitted?"Conexión perdida. Revisa el papel; no repitas automáticamente.":"Servicio SUNMI desconectado.");
                updateButtons();});
        }
    };
    private String safeTicket(String text){
        if(text==null||text.trim().isEmpty()||text.length()>7000)return "";
        return text.replaceAll("[\\p{Cc}&&[^\\n]]"," ");
    }
    private void setTicket(String text){
        ticket=safeTicket(text);validTicket=!ticket.isEmpty();submitted=false;
        preview.setText(validTicket?ticket:"No hay ticket válido.");
        updateButtons();
    }
    private String serviceInfo(){
        try{PackageInfo info=getPackageManager().getPackageInfo(SERVICE_PACKAGE,0);return "Servicio SUNMI: "+info.versionName;}
        catch(Exception e){return "Servicio SUNMI: paquete no visible o no disponible";}
    }
    private String stateText(int code){
        switch(code){
            case 1:return "Lista";
            case 2:return "Preparando";
            case 3:return "Comunicación anormal";
            case 4:return "Sin papel";
            case 5:return "Temperatura alta";
            case 6:return "Tapa abierta";
            case 7:return "Problema de corte";
            case 8:return "Cortador recuperado";
            case 9:return "No se detecta la marca negra";
            case 505:return "No se detectó la impresora";
            case 507:return "Falló la actualización del firmware de la impresora";
            default:return "Estado "+code+" (consulta el servicio SUNMI)";
        }
    }
    private void updateButtons(){
        if(printButton==null)return;
        // On older service revisions the optional status method can be unavailable.
        // A null/unknown status is clearly displayed; allow direct text only on explicit tap.
        printButton.setEnabled(validTicket&&!submitted&&!checking&&service!=null&&(stateCode==1||stateCode==Integer.MIN_VALUE));
        pasteButton.setEnabled(!submitted&&!checking);
        testButton.setEnabled(!submitted&&!checking);
        retryButton.setEnabled(!submitted&&!checking);
        retryButton.setVisibility(service==null||stateCode!=1?View.VISIBLE:View.GONE);
    }
    private void inspectService(){
        final SunmiPrinterService printer=service;
        if(printer==null||submitted)return;
        final int token=++generation;checking=true;stateCode=Integer.MIN_VALUE;status.setText("Consultando servicio SUNMI…");updateButtons();
        ui.postDelayed(()->{if(!destroyed&&token==generation&&checking){generation++;checking=false;service=null;status.setText("SUNMI no respondió a la consulta. Pulsa Reconectar.");updateButtons();}},8000);
        new Thread(()->{
            int code=Integer.MIN_VALUE;
            try{code=printer.updatePrinterState();}catch(Exception ignored){}
            final int result=code;
            ui.post(()->{if(destroyed||token!=generation)return;checking=false;stateCode=result;
                if(result==Integer.MIN_VALUE)status.setText("Servicio conectado. Estado no disponible en este firmware. Puedes probar texto directo.");
                else status.setText("SUNMI: "+stateText(result)+" · código "+result);
                updateButtons();});
        },"gk-sunmi-status").start();
    }
    private void connect(){
        if(destroyed||submitted||checking)return;
        generation++;service=null;checking=true;stateCode=Integer.MIN_VALUE;status.setText("Conectando con SUNMI…");updateButtons();
        final int token=generation;
        try{
            if(bound){InnerPrinterManager.getInstance().unBindService(this,connection);bound=false;}
            bound=InnerPrinterManager.getInstance().bindService(this,connection);
            if(!bound){checking=false;status.setText("No se pudo enlazar con el servicio SUNMI. Comprueba que esté habilitado.");updateButtons();return;}
        }catch(Exception e){checking=false;status.setText("No se pudo conectar: "+e.getClass().getSimpleName());updateButtons();return;}
        ui.postDelayed(()->{if(!destroyed&&token==generation&&service==null){checking=false;status.setText("Servicio SUNMI no respondió. Pulsa Reconectar.");updateButtons();}},8000);
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        Intent incoming=getIntent();
        String raw=incoming.getStringExtra("ticket");
        if(raw==null&&incoming.getData()!=null)try{raw=incoming.getData().getQueryParameter("ticket");}catch(Exception ignored){}
        if(raw==null&&Intent.ACTION_MAIN.equals(incoming.getAction()))raw=TEST;
        if(state!=null){raw=state.getString("ticket",raw);submitted=state.getBoolean("submitted");}
        ticket=safeTicket(raw);validTicket=!ticket.isEmpty();
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setPadding(16,16,16,16);layout.setBackgroundColor(Color.WHITE);layout.setFitsSystemWindows(true);
        TextView heading=new TextView(this);heading.setText("Good King · Impresión 58 mm");heading.setTextColor(Color.BLACK);heading.setTextSize(20);layout.addView(heading);
        diagnostic=new TextView(this);diagnostic.setText(Build.MODEL+" · Android "+Build.VERSION.RELEASE+"\n"+serviceInfo());diagnostic.setVisibility(View.GONE);layout.addView(diagnostic);
        status=new TextView(this);status.setText("Preparando diagnóstico…");status.setTextColor(Color.BLACK);layout.addView(status);
        ScrollView scroll=new ScrollView(this);preview=new TextView(this);preview.setText(validTicket?ticket:"No hay ticket válido. Pulsa Pegar ticket o Prueba.");preview.setTextColor(Color.BLACK);preview.setTextSize(15);scroll.addView(preview);layout.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        printButton=new Button(this);printButton.setText("Imprimir ticket");printButton.setOnClickListener(this::print);layout.addView(printButton);
        retryButton=new Button(this);retryButton.setText("Reconectar");retryButton.setOnClickListener(v->connect());layout.addView(retryButton);
        pasteButton=new Button(this);pasteButton.setText("Pegar ticket");pasteButton.setOnClickListener(v->{
            try{ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);ClipData clip=cm==null?null:cm.getPrimaryClip();
                if(clip==null||clip.getItemCount()==0){status.setText("No hay ticket copiado.");return;}
                CharSequence text=clip.getItemAt(0).getText();if(text==null||safeTicket(text.toString()).isEmpty()){status.setText("El texto copiado no es un ticket válido.");return;}
                setTicket(text.toString());status.setText("Ticket recibido. Comprueba el contenido y pulsa Imprimir.");
            }catch(Exception e){status.setText("No se pudo leer el texto copiado.");}
        });layout.addView(pasteButton);pasteButton.setVisibility(View.GONE);
        testButton=new Button(this);testButton.setText("Cargar prueba");testButton.setOnClickListener(v->{setTicket(TEST);status.setText("Ticket de prueba preparado. Pulsa Imprimir.");});layout.addView(testButton);testButton.setVisibility(View.GONE);
        Button more=new Button(this);more.setText("Opciones");more.setOnClickListener(v->{boolean show=diagnostic.getVisibility()!=View.VISIBLE;int visibility=show?View.VISIBLE:View.GONE;diagnostic.setVisibility(visibility);pasteButton.setVisibility(visibility);testButton.setVisibility(visibility);});layout.addView(more);
        Button back=new Button(this);back.setText("Volver a Good King");back.setOnClickListener(v->finish());layout.addView(back);setContentView(layout);updateButtons();
        if(submitted)status.setText("Impresión ya solicitada. Comprueba el papel antes de volver a abrir este ticket.");
        else layout.post(this::connect);
    }
    private static final int WIDTH=384;
    private Bitmap formatTicket(String text){
        String[] raw=text.split("\\n",-1);
        if(raw.length>33)return null;
        Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        int height=22;
        for(String line:raw){String t=line.trim();height+=t.startsWith("PEDIDO ")?55:t.equals("GOOD KING")?40:t.startsWith("TOTAL:")?38:25;}
        height+=50;if(height>1100)return null;
        Bitmap bitmap=Bitmap.createBitmap(WIDTH,height,Bitmap.Config.RGB_565);Canvas canvas=new Canvas(bitmap);canvas.drawColor(Color.WHITE);
        paint.setColor(Color.BLACK);float y=18;
        for(String line:raw){
            String t=line.trim();boolean order=t.startsWith("PEDIDO "),brand=t.equals("GOOD KING"),total=t.startsWith("TOTAL:");
            boolean center=order||brand||total||t.equals("COCINA")||t.equals("CLIENTE")||t.equals("PARA LA MESA")||t.equals("PARA LLEVAR")||t.equals("Gracias por su compra");
            int lineHeight=order?55:brand?40:total?38:25;
            paint.setTypeface(Typeface.create(order||brand||total?"sans-serif":"monospace",order||brand||total?Typeface.BOLD:Typeface.NORMAL));
            paint.setTextSize(order?44:brand?31:total?29:18);
            String visible=center?t:line;float width=paint.measureText(visible);
            if(width>360)paint.setTextSize(paint.getTextSize()*360/width);
            paint.setTextAlign(center?Paint.Align.CENTER:Paint.Align.LEFT);
            canvas.drawText(visible,center?WIDTH/2f:12,y+lineHeight-7,paint);y+=lineHeight;
        }
        return bitmap;
    }
    private void print(View ignored){
        final SunmiPrinterService printer=service;
        if(submitted||!validTicket||printer==null||checking)return;
        if(stateCode!=1&&stateCode!=Integer.MIN_VALUE){status.setText("Impresora no lista: "+stateText(stateCode));return;}
        submitted=true;updateButtons();status.setText("Enviando ticket al servicio SUNMI…");
        ui.postDelayed(()->{if(!destroyed&&status.getText().toString().startsWith("Enviando"))status.setText("Sin confirmación del servicio. Revisa el papel antes de reimprimir.");},25000);
        final String output=ticket+"\n\n";
        new Thread(()->{
            try{
                // Text API only: avoids buffer transaction and font calls not supported on older firmware.
                InnerResultCallback callback=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{report(ok?"SUNMI aceptó el ticket. Comprueba el papel para confirmar.":"SUNMI rechazó el envío. Revisa el papel.");}
                    @Override public void onReturnString(String result)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{report("Error SUNMI "+code+": "+(msg==null?"":msg)+". Comprueba el papel.");}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{report("Resultado SUNMI "+code+". Comprueba el papel antes de repetir.");}
                };
                Bitmap formatted=formatTicket(output);
                if(formatted==null)printer.printText(output,callback);else printer.printBitmap(formatted,callback);
            }catch(Exception e){report("No se confirmó el envío: "+e.getClass().getSimpleName()+". Revisa el papel.");}
        },"gk-sunmi-direct").start();
    }
    private void report(String value){ui.post(()->{if(!destroyed)status.setText(value);});}
    @Override public void onSaveInstanceState(Bundle state){state.putBoolean("submitted",submitted);state.putString("ticket",ticket);super.onSaveInstanceState(state);}
    @Override public void onDestroy(){destroyed=true;generation++;ui.removeCallbacksAndMessages(null);if(bound)try{InnerPrinterManager.getInstance().unBindService(this,connection);}catch(Exception ignored){}super.onDestroy();}
}
