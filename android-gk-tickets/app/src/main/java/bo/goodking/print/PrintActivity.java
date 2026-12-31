package bo.goodking.print;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.*;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import com.sunmi.peripheral.printer.*;

/** An intent carries one copy only. Paper confirmation is explicit, not inferred from a callback. */
public final class PrintActivity extends Activity {

    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile SunmiPrinterService service;
    private boolean destroyed,bound,busy,attempted,invalid,autoStart,connectionPending;
    private int token;
    private String ticket="",requestId="",kindName="";
    private TextView heading,kind,status;
    private Button primary,confirm,exit;
    private final InnerPrinterCallback connection=new InnerPrinterCallback(){
        @Override protected void onConnected(SunmiPrinterService p){ui.post(()->{
            if(destroyed)return;service=p;connectionPending=false;refresh();
            if(autoStart&&!attempted&&!invalid){autoStart=false;print();}
        });}
        @Override protected void onDisconnected(){ui.post(()->{if(destroyed)return;service=null;connectionPending=false;if(busy)submitted(token,false);else refresh();});}
    };
    private static String safe(String s){return s==null||s.length()>7000?"":s.replaceAll("[\\p{Cc}&&[^\\n]]"," ").trim();}
    private String extra(Intent intent,String key){
        String value=intent.getStringExtra(key);
        if(value==null&&intent.getData()!=null)try{value=intent.getData().getQueryParameter(key);}catch(Exception ignored){}
        return safe(value);
    }
    private String find(String prefix,String fallback){for(String line:ticket.split("\n"))if(line.trim().startsWith(prefix))return line.trim();return fallback;}
    private void readRequest(Intent intent){
        token++;busy=false;attempted=false;ticket=extra(intent,"ticket");requestId=extra(intent,"jobId");
        boolean launcher=Intent.ACTION_MAIN.equals(intent.getAction());
        if(launcher){ticket="";requestId="";}
        String[] lines=ticket.split("\n");kindName=lines.length>2?lines[2].trim():"";
        int orders=0,copies=0;
        for(String line:lines){String t=line.trim();if(t.startsWith("PEDIDO "))orders++;if(t.equals("CLIENTE")||t.equals("COCINA"))copies++;}
        invalid=orders!=1||copies!=1||!kindName.matches("CLIENTE|COCINA")||!requestId.matches("[A-Za-z0-9_-]{1,180}")||!extra(intent,"kitchenTicket").isEmpty();
        if("bo.goodking.tickets.flush".equals(getPackageName())&&!launcher) {
            String expectedOrder=extra(intent,"order"),expectedCopy=extra(intent,"copy");
            invalid=invalid||!expectedOrder.matches("[0-9]+")||!find("PEDIDO ","").equals("PEDIDO "+expectedOrder)||!kindName.equals(expectedCopy);
        }
        attempted=!invalid&&getPreferences(MODE_PRIVATE).getBoolean(requestId,false);
        autoStart=!launcher&&!attempted&&!invalid;
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if(busy||attempted){status.setText("Primero verifica el pedido actual. No se reemplazó la copia.");return;}
        setIntent(intent);readRequest(intent);refresh();if(service==null&&!invalid)connect();else if(autoStart){autoStart=false;print();}
    }
    private void refresh(){
        if(destroyed)return;
        if(Intent.ACTION_MAIN.equals(getIntent().getAction())){
            heading.setText("GK Impresión 0.3.6");kind.setText("Diagnóstico sin ventas");
            primary.setText(busy?"Avanzando papel…":connectionPending?"Conectando…":service==null?"Conectar impresora":"Sacar papel pendiente");
            primary.setEnabled(!busy&&!connectionPending);confirm.setVisibility(View.GONE);exit.setVisibility(busy?View.GONE:View.VISIBLE);
            exit.setText("Volver");status.setText(busy?"Esperando avance de papel.":service==null?"Conecta la impresora para revisar la salida.":"Este botón solo avanza papel pendiente; no registra ni envía ningún pedido.");
            return;
        }
        heading.setText(find("PEDIDO ","Impresión"));
        kind.setText(kindName+" · "+find("PARA ",""));
        primary.setText(busy?"Enviando…":connectionPending?"Conectando…":attempted?"No salió · reintentar":service==null?"Conectar impresora":"Imprimir "+kindName.toLowerCase());
        primary.setEnabled(!invalid&&!busy&&!connectionPending);
        confirm.setVisibility(attempted&&!busy&&!invalid?View.VISIBLE:View.GONE);
        exit.setVisibility(busy?View.GONE:View.VISIBLE);
        if(invalid)status.setText("Pedido no válido. Vuelve a Good King; no se imprimió nada.");
        else if(busy)status.setText("Enviando esta copia. Espera y comprueba el papel.");
        else if(attempted)status.setText("Verifica que salió "+find("PEDIDO ","este pedido")+" · "+kindName+". No se enviará otro ticket automáticamente.");
        else if(connectionPending)status.setText("Conectando con la impresora interna…");
        else if(service==null)status.setText("Impresora no conectada.");
        else status.setText("Listo para imprimir esta copia.");
    }
    private void finishResult(boolean printed){
        Intent result=new Intent();result.putExtra("jobId",requestId);result.putExtra("copy",kindName);
        setResult(printed?RESULT_OK:RESULT_CANCELED,result);
        finish();
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);readRequest(getIntent());
        if(saved!=null&&requestId.equals(saved.getString("requestId",""))&&(saved.getBoolean("attempted")||saved.getBoolean("busy"))){attempted=true;autoStart=false;}
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);box.setPadding(16,16,16,16);box.setBackgroundColor(Color.WHITE);box.setFitsSystemWindows(true);
        TextView brand=new TextView(this);brand.setText("GOOD KING");brand.setTextSize(19);brand.setTextColor(0xffb90d1a);brand.setTypeface(null,Typeface.BOLD);box.addView(brand);
        heading=new TextView(this);heading.setTextColor(Color.BLACK);heading.setTextSize(36);heading.setTypeface(null,Typeface.BOLD);heading.setGravity(Gravity.CENTER);box.addView(heading,new LinearLayout.LayoutParams(-1,-2));
        kind=new TextView(this);kind.setTextSize(21);kind.setTextColor(Color.BLACK);kind.setTypeface(null,Typeface.BOLD);kind.setGravity(Gravity.CENTER);box.addView(kind);
        status=new TextView(this);status.setTextSize(17);status.setTextColor(Color.DKGRAY);status.setGravity(Gravity.CENTER);status.setPadding(0,18,0,18);box.addView(status);
        confirm=new Button(this);confirm.setText("Sí, salió el ticket");confirm.setTextColor(Color.WHITE);confirm.setBackgroundColor(0xff08783d);confirm.setTextSize(19);confirm.setAllCaps(false);confirm.setMinHeight(56);confirm.setOnClickListener(v->finishResult(true));box.addView(confirm,new LinearLayout.LayoutParams(-1,-2));
        primary=new Button(this);primary.setTextColor(Color.WHITE);primary.setBackgroundColor(0xffc5101b);primary.setTextSize(17);primary.setAllCaps(false);primary.setMinHeight(52);
        primary.setOnClickListener(v->{if(Intent.ACTION_MAIN.equals(getIntent().getAction())){if(service==null)connect();else feedOnly();return;}if(attempted){new android.app.AlertDialog.Builder(this).setMessage("¿Comprobaste que no salió esta copia?").setNegativeButton("Cancelar",null).setPositiveButton("Reintentar",(d,w)->{attempted=false;if(service==null){autoStart=true;connect();}else print();}).show();}else if(service==null){autoStart=true;connect();}else print();});box.addView(primary,new LinearLayout.LayoutParams(-1,-2));
        exit=new Button(this);exit.setText("Volver sin confirmar");exit.setAllCaps(false);exit.setOnClickListener(v->finishResult(false));box.addView(exit,new LinearLayout.LayoutParams(-1,-2));
        setContentView(box);refresh();if(Intent.ACTION_MAIN.equals(getIntent().getAction())||(!invalid&&!attempted)||attempted)box.post(this::connect);
    }
    private void connect(){
        if(destroyed||busy||connectionPending)return;connectionPending=true;
        try{if(bound)InnerPrinterManager.getInstance().unBindService(this,connection);bound=InnerPrinterManager.getInstance().bindService(this,connection);}
        catch(Exception ignored){bound=false;}
        if(!bound){service=null;connectionPending=false;refresh();}else{refresh();ui.postDelayed(()->{if(!destroyed&&service==null){connectionPending=false;refresh();}},6000);}
    }
    private void feedOnly(){
        final SunmiPrinterService p=service;if(p==null||busy)return;
        busy=true;final int attempt=++token;refresh();
        ui.postDelayed(()->submitted(attempt,false),15000);
        new Thread(()->{try{
            // Explicit diagnostic: no new ticket is submitted, only end any pending line and feed paper.
            p.printText("\n",null);p.lineWrap(3,new InnerResultCallback(){
                @Override public void onRunResult(boolean ok)throws RemoteException{ui.post(()->submitted(attempt,ok));}
                @Override public void onReturnString(String s)throws RemoteException{}
                @Override public void onRaiseException(int code,String msg)throws RemoteException{ui.post(()->submitted(attempt,false));}
                @Override public void onPrintResult(int code,String msg)throws RemoteException{ui.post(()->submitted(attempt,code==0));}
            });
        }catch(Exception e){ui.post(()->submitted(attempt,false));}},"gk-paper-feed").start();
    }
    private void submitted(int attempt,boolean accepted){
        if(destroyed||attempt!=token||!busy)return;busy=false;attempted=true;refresh();
        if(Intent.ACTION_MAIN.equals(getIntent().getAction())){status.setText(accepted?"Avance solicitado. Retira cualquier ticket viejo que salga y vuelve a Good King.":"No se confirmó el avance; mira el papel antes de repetir.");return;}
        if(accepted) { finishResult(true); return; }
        if(!accepted)status.setText("El envío no fue confirmado. Comprueba el papel antes de reintentar.");
    }
    private void print(){
        final SunmiPrinterService p=service;if(invalid||busy||attempted||p==null)return;
        final String output=ticket;busy=true;autoStart=false;final int attempt=++token;
        // Persist the attempt before calling the printer; a recreated Activity cannot resend silently.
        if(!getPreferences(MODE_PRIVATE).edit().putBoolean(requestId,true).commit()){busy=false;refresh();status.setText("No se pudo registrar el intento. No se imprimió.");return;}
        refresh();ui.postDelayed(()->submitted(attempt,false),12000);
        new Thread(()->{
            try{
                // Acceptance of the image is NOT the end of a physical job. Only the final paper feed returns.
                InnerResultCallback intermediate=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{if(!ok)ui.post(()->submitted(attempt,false));}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{ui.post(()->submitted(attempt,false));}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{if(code!=0)ui.post(()->submitted(attempt,false));}
                };
                InnerResultCallback callback=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{ui.post(()->submitted(attempt,ok));}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{ui.post(()->submitted(attempt,false));}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{ui.post(()->submitted(attempt,code==0));}
                };
                Bitmap bitmap=render(output);
                // SUNMI official BitmapActivity/print helper: a bitmap without a subsequent line feed
                // is kept in cache. End this SAME ticket, then feed the paper, before returning.
                if(bitmap==null)p.printText(output+"\n",intermediate);
                else {p.printBitmap(bitmap,intermediate);p.printText("\nFIN "+find("PEDIDO ","PEDIDO")+" "+kindName+"\n",intermediate);}
                p.lineWrap(3,callback);
            }catch(Exception|OutOfMemoryError e){ui.post(()->submitted(attempt,false));}
        },"gk-one-copy").start();
    }
    private static Bitmap render(String ticket){
        String[] lines=ticket.split("\n");int h=24;
        for(String l:lines){String t=l.trim();h+=t.startsWith("PEDIDO ")?78:t.startsWith("PARA ")?44:t.equals("GOOD KING")?34:t.startsWith("TOTAL:")?39:29;}
        h+=56;if(h>1100)return null;
        Bitmap bitmap=Bitmap.createBitmap(384,h,Bitmap.Config.RGB_565);Canvas c=new Canvas(bitmap);c.drawColor(Color.WHITE);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);p.setColor(Color.BLACK);int y=12;
        for(String l:lines){
            String t=l.trim();boolean order=t.startsWith("PEDIDO "),service=t.startsWith("PARA "),brand=t.equals("GOOD KING"),total=t.startsWith("TOTAL:");
            boolean center=order||service||brand||total||t.equals("CLIENTE")||t.equals("COCINA")||t.matches("^\\d{1,2}/.*")||t.startsWith("Gracias");
            int step=order?78:service?44:brand?34:total?39:29;
            p.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));p.setTextSize(order?54:service?32:brand?25:total?29:21);
            float w=p.measureText(t);if(w>350)p.setTextSize(p.getTextSize()*350/w);
            if(order){p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(3);c.drawRect(8,y+2,376,y+step-3,p);p.setStyle(Paint.Style.FILL);}
            p.setTextAlign(center?Paint.Align.CENTER:Paint.Align.LEFT);
            c.drawText(t,center?192:12,y+step-8,p);y+=step;
        }return bitmap;
    }
    @Override public void onBackPressed(){if(!busy)finishResult(false);}
    @Override protected void onSaveInstanceState(Bundle b){b.putString("requestId",requestId);b.putBoolean("attempted",attempted);b.putBoolean("busy",busy);super.onSaveInstanceState(b);}
    @Override protected void onDestroy(){destroyed=true;ui.removeCallbacksAndMessages(null);if(bound)try{InnerPrinterManager.getInstance().unBindService(this,connection);}catch(Exception ignored){}super.onDestroy();}
}
