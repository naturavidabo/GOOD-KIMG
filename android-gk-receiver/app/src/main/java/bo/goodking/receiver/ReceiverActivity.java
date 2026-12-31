package bo.goodking.receiver;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.graphics.*;
import android.webkit.*;
import android.view.WindowManager;
import com.sunmi.peripheral.printer.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Foreground-only listener. No exported print intent, credentials or service-role key. */
public final class ReceiverActivity extends Activity {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile SunmiPrinterService service;
    private volatile boolean foreground=false,destroyed=false;
    private boolean bound;
    private String activeJob="";
    private long attemptToken=0;
    private boolean ioFinished=false;
    private Boolean ioOutcome=null;
    private WebView web;
    private static final String ORIGIN="https://naturavidabo.github.io/GOOD-KIMG/gk-receiver-local/";
    private final InnerPrinterCallback connection=new InnerPrinterCallback(){
        @Override protected void onConnected(SunmiPrinterService p){service=p;}
        @Override protected void onDisconnected(){service=null;String job;long token; synchronized(ReceiverActivity.this){job=activeJob;token=attemptToken;} if(!job.isEmpty())complete(job,token,false);}
    };
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web=new WebView(this);setContentView(web);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest r){
                android.net.Uri u=r.getUrl();
                if("https".equals(u.getScheme())&&"iufpbpwkvrrvbolfnptw.supabase.co".equals(u.getHost())&&u.getPort()==-1)return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new Bridge(),"GKReceiverNative");
        try(InputStream in=getAssets().open("receiver.html");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
            web.loadDataWithBaseURL(ORIGIN,new String(out.toByteArray(),StandardCharsets.UTF_8),"text/html","UTF-8",null);
        }catch(IOException e){web.loadData("No se pudo abrir GK Receptor.","text/plain","UTF-8");}
        connect();
    }
    private void connect(){if(bound||destroyed)return;try{bound=InnerPrinterManager.getInstance().bindService(this,connection);}catch(Exception e){bound=false;}}
    @Override protected void onResume(){super.onResume();foreground=true;if(service==null)connect();}
    @Override protected void onPause(){foreground=false;super.onPause();}
    @Override protected void onDestroy(){destroyed=true;foreground=false;String job;long token;synchronized(this){job=activeJob;token=attemptToken;}if(!job.isEmpty())complete(job,token,false);ui.removeCallbacksAndMessages(null);if(bound)try{InnerPrinterManager.getInstance().unBindService(this,connection);}catch(Exception ignored){} if(web!=null){web.removeJavascriptInterface("GKReceiverNative");web.destroy();}super.onDestroy();}
    private boolean validId(String id){return id!=null&&id.matches("[a-fA-F0-9-]{36}");}
    private String state(String id){return validId(id)?getPreferences(MODE_PRIVATE).getString(id,"none"):"invalid";}
    public final class Bridge {
        @JavascriptInterface public boolean ready(){return foreground&&!destroyed&&service!=null;}
        @JavascriptInterface public String result(String id){return state(id);}
        @JavascriptInterface public boolean resetAfterReview(String id){return clearReviewed(id);}
        @JavascriptInterface public String submit(String id,String ticket,String order,String copy){
            if(!validId(id)||ticket==null||ticket.length()>7000||order==null||!order.matches("[0-9]+")||!("CLIENTE".equals(copy)||"COCINA".equals(copy)))return "invalid";
            String[] lines=ticket.trim().split("\n");if(lines.length<5||!lines[0].trim().equals("GOOD KING")||!lines[1].trim().equals("PEDIDO "+order)||!lines[2].trim().equals(copy))return "invalid";
            int orders=0,copies=0;for(String line:lines){String t=line.trim();if(t.startsWith("PEDIDO "))orders++;if(t.equals("CLIENTE")||t.equals("COCINA"))copies++;}if(orders!=1||copies!=1)return "invalid";
            return start(id,ticket.trim());
        }
    }
    private synchronized boolean clearReviewed(String id){
        if(!validId(id)||!foreground||!activeJob.isEmpty())return false;
        String prior=state(id);
        if(!prior.equals("uncertain")&&!prior.equals("attempted"))return false;
        return getPreferences(MODE_PRIVATE).edit().remove(id).commit();
    }
    private synchronized String start(String id,String ticket){
        String prior=state(id);if(!prior.equals("none"))return prior;
        SunmiPrinterService p=service;if(!foreground||destroyed||p==null||!activeJob.isEmpty())return "not-ready";
        // The durable marker precedes printer I/O; process death cannot cause a replay.
        if(!getPreferences(MODE_PRIVATE).edit().putString(id,"attempted").commit())return "invalid";
        activeJob=id;ioFinished=false;ioOutcome=null;final long token=++attemptToken;
        ui.postDelayed(()->complete(id,token,false),20000);
        new Thread(()->{
            try{
                InnerResultCallback intermediate=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{if(!ok)complete(id,token,false);}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{complete(id,token,false);}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{if(code!=0)complete(id,token,false);}
                };
                InnerResultCallback callback=new InnerResultCallback(){
                    @Override public void onRunResult(boolean ok)throws RemoteException{complete(id,token,ok);}
                    @Override public void onReturnString(String s)throws RemoteException{}
                    @Override public void onRaiseException(int code,String msg)throws RemoteException{complete(id,token,false);}
                    @Override public void onPrintResult(int code,String msg)throws RemoteException{complete(id,token,code==0);}
                };
                // Retain exactly the physically tested 0.3.7 trailing text + paper feed.
                int lastBreak=ticket.lastIndexOf('\n');
                String body=lastBreak>0?ticket.substring(0,lastBreak):ticket;
                String finalLine=lastBreak>0?ticket.substring(lastBreak+1):"";
                Bitmap bitmap=lastBreak>0&&!finalLine.trim().isEmpty()?render(body):null;
                if(bitmap==null)p.printText(ticket+"\n",intermediate);
                else {p.printBitmap(bitmap,intermediate);p.printText("\n"+finalLine+"\n",intermediate);}
                p.lineWrap(3,callback);
            }catch(Exception|OutOfMemoryError e){complete(id,token,false);}
            finally{writerFinished(id,token);}
        },"gk-remote-copy").start();
        return "attempted";
    }
    private synchronized void complete(String id,long token,boolean ok){
        if(!id.equals(activeJob)||token!=attemptToken)return;
        // A late callback from a previous attempt cannot release a newer job.
        if(ioOutcome==null||!ok)ioOutcome=ok;
        finalizeAttempt(id,token);
    }
    private synchronized void writerFinished(String id,long token){
        if(!id.equals(activeJob)||token!=attemptToken)return;
        ioFinished=true;finalizeAttempt(id,token);
    }
    private void finalizeAttempt(String id,long token){
        if(!ioFinished||ioOutcome==null||!id.equals(activeJob)||token!=attemptToken)return;
        // 'accepted' = service accepted trailing feed, not independent observation of paper.
        if(getPreferences(MODE_PRIVATE).edit().putString(id,ioOutcome?"accepted":"uncertain").commit())activeJob="";
        else {getPreferences(MODE_PRIVATE).edit().putString(id,"uncertain").commit();activeJob="";}
    }
    private static Bitmap render(String ticket){
        String[] lines=ticket.split("\n");int h=24;
        for(String l:lines){String t=l.trim();h+=t.startsWith("PEDIDO ")?78:t.startsWith("PARA ")?44:t.equals("GOOD KING")?34:t.startsWith("TOTAL:")?39:29;}
        h+=8;if(h>1100)return null;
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

}
