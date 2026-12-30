package bo.goodking.print;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.content.Intent;
import android.graphics.*;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import com.sunmi.peripheral.printer.*;

public final class PrintActivity extends Activity {
    private static final String TEST="GOOD KING\nPEDIDO 9\nCLIENTE\nPARA LA MESA\n29/12/2026 02:08\n--------------------------------\n1 x Hamburguesa\nTOTAL: Bs 18.00\nGracias por su compra\n";
    private static final String TEST_KITCHEN="GOOD KING\nPEDIDO 9\nCOCINA\nPARA LA MESA\n29/12/2026 02:08\n--------------------------------\n1 x HAMBURGUESA\nINDICACIONES: SOLO PAPA\n";
    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile SunmiPrinterService service;
    private boolean destroyed,bound,busy,uncertain;
    private int stage,token;
    private String first="",second="",requestId="";
    private boolean invalidRequest;
    private TextView heading,kind,status;
    private Button primary,advance,exit;
    private final InnerPrinterCallback connection=new InnerPrinterCallback(){
        @Override protected void onConnected(SunmiPrinterService p){ui.post(()->{if(destroyed)return;service=p;refresh();});}
        @Override protected void onDisconnected(){ui.post(()->{if(destroyed)return;service=null;if(busy)complete(token,false);refresh();});}
    };
    private String extra(Intent intent,String key){
        String value=intent.getStringExtra(key);
        if(value==null&&intent.getData()!=null)try{value=intent.getData().getQueryParameter(key);}catch(Exception ignored){}
        return safe(value);
    }
    private static String safe(String s){return s==null||s.length()>7000?"":s.replaceAll("[\\p{Cc}&&[^\\n]]"," ").trim();}
    private String current(){return stage==0?first:second;}
    private String find(String prefix,String fallback){for(String line:current().split("\n"))if(line.trim().startsWith(prefix))return line.trim();return fallback;}
    private boolean kitchen(){return stage==1||current().contains("\nCOCINA\n")||current().matches("(?s).*\\n\\s*COCINA\\s*\\n.*");}
    private boolean done(){return stage>=2;}
    private static String orderOf(String ticket){for(String line:ticket.split("\n"))if(line.trim().startsWith("PEDIDO "))return line.trim();return "";}
    private static String copyOf(String ticket){String[] lines=ticket.split("\n");return lines.length>2?lines[2].trim():"";}
    private void readRequest(Intent intent){
        token++;busy=false;uncertain=false;stage=0;
        first=extra(intent,"ticket");second=extra(intent,"kitchenTicket");requestId=extra(intent,"jobId");
        if(Intent.ACTION_MAIN.equals(intent.getAction())){first=TEST;second=TEST_KITCHEN;requestId="launcher-test";}
        String order=orderOf(first),copy=copyOf(first);
        invalidRequest=order.isEmpty()||(!copy.equals("CLIENTE")&&!copy.equals("COCINA"))||(!second.isEmpty()&&(!copy.equals("CLIENTE")||!copyOf(second).equals("COCINA")||!order.equals(orderOf(second))));
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        // Never replace a transaction that may still be printing.
        if(busy){status.setText("Hay un ticket imprimiéndose. Espera a que termine y vuelve a abrir el pedido nuevo.");return;}
        setIntent(intent);readRequest(intent);refresh();if(service==null&&!invalidRequest)connect();
    }
    private String label(){return kitchen()?"cocina":"cliente";}
    private void refresh(){
        if(destroyed)return;
        heading.setText(done()?first.split("\n").length>1?first.split("\n")[1].trim():"Pedido":find("PEDIDO ","Impresión"));
        kind.setText(done()?"Impresión finalizada":find("PARA ",""));
        primary.setText(done()?"Seguir vendiendo":busy?"Enviando…":uncertain?"Reintentar "+label():service==null?"Conectar impresora":"Imprimir "+label());
        primary.setEnabled(!invalidRequest&&!busy&&(done()||!current().isEmpty()));
        advance.setVisibility(uncertain&&!done()?View.VISIBLE:View.GONE);
        advance.setText("Continuar si salió el ticket");
        exit.setVisibility(!busy&&!done()?View.VISIBLE:View.GONE);
        exit.setText("Omitir "+label());
        if(invalidRequest){status.setText("Pedido no válido o copias de distinto pedido. Regresa a Good King y abre de nuevo el pedido correcto.");exit.setText("Volver a Good King");}
        else if(done())status.setText("Comprueba el papel. El pedido ya está guardado.");
        else if(busy)status.setText("Enviando ticket. Espera antes de cortar.");
        else if(uncertain)status.setText("No se confirmó el envío. Revisa el papel antes de repetir.");
        else if(service==null)status.setText("Impresora no conectada.");
        else status.setText(stage==1?"Separa el ticket del cliente antes de imprimir cocina.":"Ticket de "+label());
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);readRequest(getIntent());
        // Restore progress only for the same exact request, never a previous sale.
        if(saved!=null&&requestId.equals(saved.getString("requestId",""))&&first.equals(saved.getString("first",""))&&second.equals(saved.getString("second",""))){stage=saved.getInt("stage");uncertain=saved.getBoolean("uncertain")||saved.getBoolean("busy");}
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);box.setPadding(16,16,16,16);box.setBackgroundColor(Color.WHITE);box.setFitsSystemWindows(true);
        TextView brand=new TextView(this);brand.setText("GOOD KING");brand.setTextSize(19);brand.setTextColor(0xffb90d1a);brand.setTypeface(null,Typeface.BOLD);box.addView(brand);
        heading=new TextView(this);heading.setTextColor(Color.BLACK);heading.setTextSize(34);heading.setTypeface(null,Typeface.BOLD);heading.setGravity(Gravity.CENTER);box.addView(heading,new LinearLayout.LayoutParams(-1,-2));
        kind=new TextView(this);kind.setTextSize(22);kind.setTextColor(Color.BLACK);kind.setTypeface(null,Typeface.BOLD);kind.setGravity(Gravity.CENTER);box.addView(kind);
        status=new TextView(this);status.setTextSize(16);status.setTextColor(Color.DKGRAY);status.setGravity(Gravity.CENTER);status.setPadding(0,18,0,18);box.addView(status);
        primary=new Button(this);primary.setTextColor(Color.WHITE);primary.setBackgroundColor(0xffc5101b);primary.setTextSize(19);primary.setAllCaps(false);primary.setMinHeight(56);primary.setOnClickListener(v->{if(done()){finish();return;}if(service==null){connect();return;}if(uncertain){new android.app.AlertDialog.Builder(this).setMessage("¿Comprobaste que no salió el ticket?").setNegativeButton("Cancelar",null).setPositiveButton("Reintentar",(d,w)->print()).show();}else print();});box.addView(primary,new LinearLayout.LayoutParams(-1,-2));
        advance=new Button(this);advance.setAllCaps(false);advance.setOnClickListener(v->next());box.addView(advance,new LinearLayout.LayoutParams(-1,-2));
        exit=new Button(this);exit.setAllCaps(false);exit.setOnClickListener(v->{if(!invalidRequest&&stage==0&&!second.isEmpty())next();else finish();});box.addView(exit,new LinearLayout.LayoutParams(-1,-2));
        setContentView(box);refresh();if(!done()&&!invalidRequest)box.post(this::connect);
    }
    private void connect(){
        if(destroyed||busy)return;
        try{if(bound)InnerPrinterManager.getInstance().unBindService(this,connection);bound=InnerPrinterManager.getInstance().bindService(this,connection);}
        catch(Exception ignored){bound=false;}
        if(!bound){service=null;refresh();}else{status.setText("Conectando…");ui.postDelayed(()->{if(!destroyed&&service==null)refresh();},8000);}
    }
    private void next(){busy=false;uncertain=false;token++;stage=stage==0&&!second.isEmpty()?1:2;refresh();}
    private void complete(int attempt,boolean accepted){if(destroyed||attempt!=token||!busy)return;busy=false;if(accepted)next();else{uncertain=true;refresh();}}
    private void print(){
        final SunmiPrinterService p=service;if(invalidRequest||busy||done()||p==null||current().isEmpty())return;
        final String output=current();busy=true;uncertain=false;final int attempt=++token;refresh();
        ui.postDelayed(()->complete(attempt,false),45000);
        new Thread(()->{
            try{
                // A run result only acknowledges a command; advance only after
                // the submitted receipt reports the physical transaction result.
                InnerResultCallback enqueue=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{if(!ok)ui.post(()->complete(attempt,false));}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{ui.post(()->complete(attempt,false));}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{}
                };
                InnerResultCallback result=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{if(!ok)ui.post(()->complete(attempt,false));}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{ui.post(()->complete(attempt,false));}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{ui.post(()->complete(attempt,code==0));}
                };
                Bitmap bitmap=render(output);
                // Fresh transaction per copy. Do not inherit any uncommitted
                // previous receipt. Explicitly feed and submit THIS receipt.
                p.enterPrinterBuffer(true);
                if(bitmap==null)p.printText(output+"\n",enqueue);else p.printBitmap(bitmap,enqueue);
                p.lineWrap(3,enqueue);
                p.exitPrinterBufferWithCallback(true,result);
            }catch(Exception|OutOfMemoryError e){ui.post(()->complete(attempt,false));}
        },"gk-print").start();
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
    @Override public void onBackPressed(){if(!busy)super.onBackPressed();}
    @Override protected void onSaveInstanceState(Bundle b){b.putString("requestId",requestId);b.putString("first",first);b.putString("second",second);b.putInt("stage",stage);b.putBoolean("busy",busy);b.putBoolean("uncertain",uncertain);super.onSaveInstanceState(b);}
    @Override protected void onDestroy(){destroyed=true;ui.removeCallbacksAndMessages(null);if(bound)try{InnerPrinterManager.getInstance().unBindService(this,connection);}catch(Exception ignored){}super.onDestroy();}
}
