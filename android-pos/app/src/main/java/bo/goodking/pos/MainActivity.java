package bo.goodking.pos;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import org.json.JSONObject;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Button;
import android.widget.TextView;
import android.widget.ProgressBar;
import bo.goodking.print.PrintActivity;

public final class MainActivity extends Activity {
    private static final String HOME = "https://naturavidabo.github.io/GOOD-KIMG/";
    private static final int PICK_FILE = 42, PRINT_COPY = 43;
    private String activeJob="";
    private WebView web;
    private LinearLayout error;
    private ProgressBar progress;
    private ValueCallback<Uri[]> fileCallback;
    private boolean printOpening = false;

    private boolean trusted(Uri uri) {
        if(uri==null || !"https".equals(uri.getScheme()) || !"naturavidabo.github.io".equalsIgnoreCase(uri.getHost())
                || (uri.getPort()!=-1 && uri.getPort()!=443) || uri.getUserInfo()!=null) return false;
        String path=uri.getPath();
        return path!=null && path.startsWith("/GOOD-KIMG/") && !path.contains("..") && !path.contains("\\");
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        if(state!=null){activeJob=state.getString("activeJob","");printOpening=!activeJob.isEmpty();}
        FrameLayout layout=new FrameLayout(this);web=new WebView(this);
        web.setBackgroundColor(0xfffff8ed);
        layout.addView(web,new FrameLayout.LayoutParams(-1,-1));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        layout.addView(progress,new FrameLayout.LayoutParams(-1,5));
        error=new LinearLayout(this);error.setOrientation(LinearLayout.VERTICAL);
        error.setPadding(24,36,24,24);error.setBackgroundColor(0xfffff8ed);
        TextView info=new TextView(this);info.setText("No se pudo cargar Good King. Comprueba la conexión y vuelve a intentar. Tus datos locales no se borran.");info.setTextSize(18);error.addView(info);
        Button retry=new Button(this);retry.setText("Volver a intentar");retry.setOnClickListener(v->{error.setVisibility(View.GONE);web.loadUrl(HOME);});error.addView(retry);
        layout.addView(error,new FrameLayout.LayoutParams(-1,-1));error.setVisibility(View.GONE);
        setContentView(layout);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);s.setLoadWithOverviewMode(false);
        s.setUserAgentString(s.getUserAgentString()+" GoodKingAndroid/0.9.35");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                if(!request.isForMainFrame())return !trusted(request.getUrl());
                return navigate(request.getUrl().toString());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return navigate(url);}
            @Override public void onPageFinished(WebView view,String url){
                if(trusted(Uri.parse(url))) {
                    // Do not suggest installing another PWA or standalone printer in this APK.
                    view.evaluateJavascript("(function(){var s=document.createElement('style');s.textContent='#gkInstallPrinterBtn,#gkInstallPrinterHelp,#installAppBtn{display:none!important}';document.head.appendChild(s);})();",null);
                }
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError problem){
                if(request.isForMainFrame())error.setVisibility(View.VISIBLE);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int value){progress.setProgress(value);progress.setVisibility(value>=100?View.GONE:View.VISIBLE);}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(fileCallback!=null)fileCallback.onReceiveValue(null);
                fileCallback=cb;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);pick.addCategory(Intent.CATEGORY_OPENABLE);pick.setType("image/*");
                try{startActivityForResult(pick,PICK_FILE);}catch(Exception e){fileCallback.onReceiveValue(null);fileCallback=null;return false;}
                return true;
            }
        });
        // Native APK deliberately keeps the same HTTPS site and origin; no exposed JavaScript bridge.
        web.setDownloadListener((url,ua,disposition,mime,size)->{
            new AlertDialog.Builder(this).setTitle("Descarga").setMessage("Para descargas o copias de seguridad no compatibles con la aplicación Android de prueba, utiliza Good King en Chrome. No borres los datos de este dispositivo.").setPositiveButton("Entendido",null).show();
        });
        if(state==null||web.restoreState(state)==null)web.loadUrl(HOME);
    }
    private boolean navigate(String url){
        Uri uri;
        try{uri=Uri.parse(url);}catch(Exception e){return true;}
        if(trusted(uri)){
            if("/GOOD-KIMG/printer-setup.html".equals(uri.getPath())){openPrint(null,"");return true;}
            return false;
        }
        // Chrome intent links are handled locally rather than dispatched to other apps or Play Store.
        if(url.startsWith("intent://print/")){
            try{
                if(!trusted(Uri.parse(web.getUrl()==null?"":web.getUrl())))return true;
                Intent request=Intent.parseUri(url,Intent.URI_INTENT_SCHEME);
                String pkg=request.getPackage(), text=request.getStringExtra("ticket"), job=request.getStringExtra("jobId");
                if("bo.goodking.tickets.one".equals(pkg) && text!=null && !text.trim().isEmpty() && text.length()<=7000 && job!=null && job.matches("[A-Za-z0-9_-]{1,180}") && request.getStringExtra("kitchenTicket")==null)openPrint(text,job);
            }catch(Exception ignored){}
            return true;
        }
        // No arbitrary external intents, insecure content or untrusted pages in the embedded WebView.
        if("https".equals(uri.getScheme())){
            new AlertDialog.Builder(this).setMessage("Este enlace abre una página externa. ¿Continuar en el navegador?")
                .setNegativeButton("Cancelar",null).setPositiveButton("Abrir",(d,w)->{try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception ignored){}}).show();
        }
        return true;
    }
    private void openPrint(String ticket,String job){
        if(printOpening)return;
        printOpening=true;activeJob=job;
        Intent local=new Intent(this,PrintActivity.class);
        if(ticket==null)local.setAction(Intent.ACTION_MAIN);else{local.putExtra("ticket",ticket);local.putExtra("jobId",job);}
        startActivityForResult(local,PRINT_COPY);
    }
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onPause(){if(web!=null)web.onPause();CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PRINT_COPY){
            String job=activeJob;activeJob="";printOpening=false;
            boolean printed=result==RESULT_OK&&data!=null&&job.equals(data.getStringExtra("jobId"));
            if(!job.isEmpty()&&web!=null&&trusted(Uri.parse(web.getUrl()==null?"":web.getUrl()))) {
                web.evaluateJavascript("if(window.GKPrinting)window.GKPrinting.nativeResult("+JSONObject.quote(job)+","+printed+");",null);
            }
        }
        if(request==PICK_FILE&&fileCallback!=null){
            fileCallback.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);
            fileCallback=null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state){state.putString("activeJob",activeJob);if(web!=null)web.saveState(state);super.onSaveInstanceState(state);}
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else new AlertDialog.Builder(this).setMessage("¿Salir de Good King?").setNegativeButton("Continuar",null).setPositiveButton("Salir",(d,w)->finish()).show();}
    @Override protected void onDestroy(){if(fileCallback!=null)fileCallback.onReceiveValue(null);if(web!=null){web.stopLoading();web.destroy();}super.onDestroy();}
}

