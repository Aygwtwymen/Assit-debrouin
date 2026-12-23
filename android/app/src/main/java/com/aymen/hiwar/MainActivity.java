package com.aymen.hiwar;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import okhttp3.*;
import io.noties.markwon.Markwon;
import org.json.*;

public final class MainActivity extends Activity {
  private static final String SB="https://uvugbolmnevjkmfcjiyo.supabase.co";
  private static final String SB_KEY="sb_publishable_ts7TWcza7HXvfvBPWxtvdA_XPUTGwZo";
  private static final String CHAT="https://aymenchatbot.vercel.app/api/chat";
  private static final MediaType JSON=MediaType.parse("application/json; charset=utf-8");
  private final OkHttpClient http=new OkHttpClient.Builder().callTimeout(100,TimeUnit.SECONDS).build();
  private Markwon markdown;
  private final int BG=Color.rgb(3,7,4), PANEL=Color.rgb(14,12,10), PANEL2=Color.rgb(29,16,12), MINT=Color.rgb(236,122,80), MUTED=Color.rgb(158,151,139), WHITE=Color.rgb(242,244,217);
  private SharedPreferences prefs;
  private String token="",refreshToken="",email="",mode="general",profileName="",userId="",conversationId="";
  private ArrayList<JSONObject> messages=new ArrayList<>();
  private LinearLayout root,feed,topbar,dock;
  private ScrollView scroll;
  private EditText emailField,passwordField,composer;
  private TextView authStatus,modeLabel,attachmentLabel;
  private Button authButton,sendButton;
  private boolean signup=false,busy=false,cloudLoading=false;
  private JSONObject pendingImage=null;
  private static final int PICK_IMAGE=7001;
  private final String[][] MODES={{"general","عام"},{"teacher","مدرّس"},{"writer","كاتب"},{"programmer","مبرمج"},{"translator","مترجم"},{"study","مساعد دراسة"},{"algerian","جزائري 🇩🇿"},{"ocr","قراءة الصور"}};

  @Override public void onCreate(Bundle b){
    super.onCreate(b); getWindow().setStatusBarColor(BG);getWindow().setNavigationBarColor(BG);
    getWindow().getDecorView().setSystemUiVisibility(0);
    markdown=Markwon.create(this);
    prefs=getSharedPreferences("hiwar_native",MODE_PRIVATE);
    token=prefs.getString("token","");refreshToken=prefs.getString("refresh","");email=prefs.getString("email","");
    mode=prefs.getString("mode","general");profileName=prefs.getString("profile","");userId=prefs.getString("user_id","");conversationId=prefs.getString("conversation_id","");
    loadMessages();
    if(token.isEmpty()){showAuth();}else{showChat();}
  }
  private int dp(float v){return (int)(v*getResources().getDisplayMetrics().density+.5f);}
  private GradientDrawable bg(int color,int radius,int stroke){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));if(stroke!=0)d.setStroke(dp(1),stroke);return d;}
  private LinearLayout col(){LinearLayout l=new LinearLayout(this);l.setOrientation(1);return l;}
  private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(0);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
  private LinearLayout.LayoutParams lp(int w,int h){return new LinearLayout.LayoutParams(w<0?w:dp(w),h<0?h:dp(h));}
  private TextView label(String s,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);t.setGravity(Gravity.CENTER_VERTICAL);t.setIncludeFontPadding(true);return t;}
  private TextView center(String s,int size,int color,boolean bold){TextView t=label(s,size,color,bold);t.setGravity(Gravity.CENTER);return t;}
  private Button btn(String s,boolean primary){Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setTextSize(14);b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);b.setTextColor(primary?Color.rgb(35,12,5):WHITE);b.setBackground(bg(primary?MINT:PANEL2,17,primary?0:Color.rgb(54,63,61)));return b;}
  private EditText edit(String hint,int type){EditText e=new EditText(this);e.setHint(hint);e.setSingleLine(true);e.setInputType(type);e.setTextSize(15);e.setTextColor(WHITE);e.setHintTextColor(MUTED);e.setPadding(dp(16),dp(12),dp(16),dp(12));e.setBackground(bg(PANEL2,15,Color.rgb(92,48,34)));return e;}
  private void base(){root=col();root.setBackgroundColor(BG);root.setPadding(dp(16),dp(8),dp(16),dp(10));setContentView(root);}
  private void space(LinearLayout l,int h){l.addView(new View(this),lp(1,h));}
  private void hideKeyboard(){try{((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(root.getWindowToken(),0);}catch(Exception ignored){}}

  private void showAuth(){
    base();root.setGravity(Gravity.CENTER_HORIZONTAL);space(root,38);
    TextView brand=center("H I W A R",25,WHITE,true);root.addView(brand,lp(-1,62));
    root.addView(center("مساحة للحوار والتفكير والإبداع",14,MINT,false),lp(-1,35));space(root,38);
    LinearLayout card=col();card.setPadding(dp(20),dp(22),dp(20),dp(20));card.setBackground(bg(PANEL,25,Color.rgb(87,43,30)));
    card.addView(label(signup?"إنشاء حساب":"مرحباً بعودتك",25,WHITE,true),lp(-1,48));
    card.addView(label("سجّل الدخول لمتابعة محادثاتك مع حوار",13,MUTED,false),lp(-1,34));
    emailField=edit("البريد الإلكتروني",33);emailField.setText(email);LinearLayout.LayoutParams ep=lp(-1,54);ep.topMargin=dp(18);card.addView(emailField,ep);
    passwordField=edit("كلمة المرور",129);LinearLayout.LayoutParams pp=lp(-1,54);pp.topMargin=dp(12);card.addView(passwordField,pp);
    authButton=btn(signup?"إنشاء الحساب":"تسجيل الدخول",true);LinearLayout.LayoutParams ap=lp(-1,52);ap.topMargin=dp(18);card.addView(authButton,ap);authButton.setOnClickListener(v->authenticate());
    TextView switcher=center(signup?"لديك حساب؟ تسجيل الدخول":"مستخدم جديد؟ أنشئ حساباً",14,MINT,true);card.addView(switcher,lp(-1,54));switcher.setOnClickListener(v->{signup=!signup;showAuth();});
    authStatus=center("",12,Color.rgb(255,132,105),false);card.addView(authStatus,lp(-1,55));root.addView(card,lp(-1,-2));
    space(root,24);root.addView(center("حوار · HIWAR",11,MUTED,false),lp(-1,30));
  }
  private void authenticate(){
    String mail=emailField.getText().toString().trim(),pass=passwordField.getText().toString();
    if(!android.util.Patterns.EMAIL_ADDRESS.matcher(mail).matches()||pass.length()<8){authStatus.setText("تحقق من البريد الإلكتروني. كلمة المرور يجب أن تكون 8 أحرف على الأقل.");return;}
    authButton.setEnabled(false);authStatus.setText("جارٍ الاتصال الآمن...");
    String path=signup?"/auth/v1/signup":"/auth/v1/token?grant_type=password";
    JSONObject body=new JSONObject();try{body.put("email",mail);body.put("password",pass);}catch(Exception ignored){}
    Request req=new Request.Builder().url(SB+path).addHeader("apikey",SB_KEY).post(RequestBody.create(body.toString(),JSON)).build();
    http.newCall(req).enqueue(new Callback(){
      public void onFailure(Call c,IOException e){runOnUiThread(()->authFail("تعذر الاتصال. تحقق من الإنترنت ثم حاول مجدداً."));}
      public void onResponse(Call c,Response r)throws IOException{String raw=r.body()==null?"{}":r.body().string();runOnUiThread(()->{try{
        JSONObject data=new JSONObject(raw);if(!r.isSuccessful()){String msg=data.optString("msg",data.optString("message",data.optString("error_description","تعذر تسجيل الدخول.")));authFail(msg);return;}
        String at=data.optString("access_token","");if(at.isEmpty()){authFail("تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده، ثم سجّل الدخول.");return;}
        token=at;refreshToken=data.optString("refresh_token","");email=mail;
        JSONObject authUser=data.optJSONObject("user");userId=authUser!=null?authUser.optString("id",""):"";
        prefs.edit().putString("token",token).putString("refresh",refreshToken).putString("email",email).putString("user_id",userId).apply();showChat();
      }catch(Exception e){authFail("تعذر قراءة استجابة تسجيل الدخول.");}});}
    });
  }
  private void authFail(String s){if(authStatus!=null)authStatus.setText(s);if(authButton!=null)authButton.setEnabled(true);}
  private void refreshSession(){
    if(refreshToken.isEmpty())return;
    JSONObject body=new JSONObject();try{body.put("refresh_token",refreshToken);}catch(Exception ignored){}
    Request req=new Request.Builder().url(SB+"/auth/v1/token?grant_type=refresh_token").addHeader("apikey",SB_KEY).post(RequestBody.create(body.toString(),JSON)).build();
    http.newCall(req).enqueue(new Callback(){public void onFailure(Call c,IOException e){}public void onResponse(Call c,Response r)throws IOException{String raw=r.body()==null?"{}":r.body().string();if(!r.isSuccessful())return;try{JSONObject d=new JSONObject(raw);String a=d.optString("access_token","");if(!a.isEmpty()){token=a;refreshToken=d.optString("refresh_token",refreshToken);JSONObject u=d.optJSONObject("user");if(u!=null)userId=u.optString("id",userId);prefs.edit().putString("token",token).putString("refresh",refreshToken).putString("user_id",userId).apply();}}catch(Exception ignored){}}});
  }

  private void loadMessages(){try{JSONArray a=new JSONArray(prefs.getString("messages","[]"));for(int i=0;i<a.length();i++)messages.add(a.getJSONObject(i));}catch(Exception ignored){messages.clear();}}
  private void saveMessages(){JSONArray a=new JSONArray();for(JSONObject m:messages)a.put(m);prefs.edit().putString("messages",a.toString()).putString("conversation_id",conversationId).apply();}
  private String newId(){return UUID.randomUUID().toString();}
  private Request.Builder supabase(String url){return new Request.Builder().url(SB+url).addHeader("apikey",SB_KEY).addHeader("Authorization","Bearer "+token).addHeader("Content-Type","application/json");}
  private void syncCloudHistory(){
    if(token.isEmpty()||userId.isEmpty()||messages.isEmpty())return;
    if(conversationId.isEmpty())conversationId=newId();
    final String savedConversationId=conversationId;
    new Thread(()->{
      try{
        JSONObject chat=new JSONObject();chat.put("id",savedConversationId);chat.put("user_id",userId);
        String first=messages.get(0).optString("content","محادثة جديدة").replace("\\n"," ").trim();
        chat.put("title",first.substring(0,Math.min(70,first.length())));chat.put("updated_at",new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US).format(new Date()));
        Request cr=supabase("/rest/v1/conversations?on_conflict=id").addHeader("Prefer","resolution=merge-duplicates,return=minimal").post(RequestBody.create(chat.toString(),JSON)).build();
        try(Response response=http.newCall(cr).execute()){if(!response.isSuccessful())throw new IOException("Conversation sync failed: "+response.code());}
        for(JSONObject m:messages){
          String id=m.optString("cloud_id","");if(id.isEmpty()){id=newId();m.put("cloud_id",id);}
          JSONObject item=new JSONObject();item.put("id",id);item.put("conversation_id",savedConversationId);item.put("user_id",userId);item.put("role",m.optString("role","user"));item.put("content",m.optString("content",""));
          Request mr=supabase("/rest/v1/messages?on_conflict=id").addHeader("Prefer","resolution=merge-duplicates,return=minimal").post(RequestBody.create(item.toString(),JSON)).build();
          try(Response response=http.newCall(mr).execute()){if(!response.isSuccessful())throw new IOException("Message sync failed: "+response.code());}
        }
        JSONObject profile=new JSONObject();profile.put("user_id",userId);profile.put("display_name",email.contains("@")?email.substring(0,email.indexOf("@")):"");profile.put("assistant_name","حوار");
        Request pr=supabase("/rest/v1/profiles?on_conflict=user_id").addHeader("Prefer","resolution=merge-duplicates,return=minimal").post(RequestBody.create(profile.toString(),JSON)).build();
        try(Response response=http.newCall(pr).execute()){if(!response.isSuccessful())throw new IOException("Profile sync failed: "+response.code());}
        runOnUiThread(this::saveMessages);
      }catch(Exception e){android.util.Log.w("HiwarSync","Cloud sync failed",e);}
    }).start();
  }
  private void loadCloudHistory(){
    if(cloudLoading||token.isEmpty()||userId.isEmpty()||!messages.isEmpty())return;
    cloudLoading=true;
    Request req=supabase("/rest/v1/conversations?select=id&user_id=eq."+Uri.encode(userId)+"&order=updated_at.desc&limit=1").get().build();
    http.newCall(req).enqueue(new Callback(){
      public void onFailure(Call call,IOException e){cloudLoading=false;android.util.Log.w("HiwarSync","Could not load cloud chats",e);}
      public void onResponse(Call call,Response response)throws IOException{
        String raw=response.body()==null?"[]":response.body().string();if(!response.isSuccessful()){cloudLoading=false;android.util.Log.w("HiwarSync","Cloud chat fetch: "+response.code());return;}
        try{
          JSONArray chats=new JSONArray(raw);if(chats.length()==0){cloudLoading=false;return;}
          String cid=chats.getJSONObject(0).optString("id","");if(cid.isEmpty()){cloudLoading=false;return;}
          Request mr=supabase("/rest/v1/messages?select=id,role,content&conversation_id=eq."+Uri.encode(cid)+"&user_id=eq."+Uri.encode(userId)+"&order=created_at.asc&limit=300").get().build();
          try(Response messagesResponse=http.newCall(mr).execute()){
            String messageRaw=messagesResponse.body()==null?"[]":messagesResponse.body().string();
            if(!messagesResponse.isSuccessful())throw new IOException("Cloud messages: "+messagesResponse.code());
            JSONArray rows=new JSONArray(messageRaw);ArrayList<JSONObject> loaded=new ArrayList<>();
            for(int i=0;i<rows.length();i++){JSONObject row=rows.getJSONObject(i);JSONObject m=new JSONObject();m.put("role",row.optString("role","assistant"));m.put("content",row.optString("content",""));m.put("cloud_id",row.optString("id",""));loaded.add(m);}
            runOnUiThread(()->{
              if(messages.isEmpty()&&!loaded.isEmpty()){messages.clear();messages.addAll(loaded);conversationId=cid;saveMessages();feed.removeAllViews();for(JSONObject m:messages)addBubble(m.optString("content"),"user".equals(m.optString("role")));scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));}
              cloudLoading=false;
            });
          }
        }catch(Exception e){cloudLoading=false;android.util.Log.w("HiwarSync","Cloud history parse failed",e);}
      }
    });
  }
  private void showConversations(){
    if(token.isEmpty()||userId.isEmpty()){Toast.makeText(this,"سجّل الدخول أولاً.",Toast.LENGTH_SHORT).show();return;}
    Toast.makeText(this,"جارٍ تحميل المحادثات...",Toast.LENGTH_SHORT).show();
    Request req=supabase("/rest/v1/conversations?select=id,title&user_id=eq."+Uri.encode(userId)+"&order=updated_at.desc&limit=100").get().build();
    http.newCall(req).enqueue(new Callback(){
      public void onFailure(Call c,IOException e){runOnUiThread(()->Toast.makeText(MainActivity.this,"تعذر تحميل المحادثات. تحقق من الاتصال.",Toast.LENGTH_LONG).show());}
      public void onResponse(Call c,Response r)throws IOException{
        String raw=r.body()==null?"[]":r.body().string();
        if(!r.isSuccessful()){runOnUiThread(()->Toast.makeText(MainActivity.this,"تعذر تحميل المحادثات ("+r.code()+").",Toast.LENGTH_LONG).show());return;}
        try{JSONArray rows=new JSONArray(raw);ArrayList<String> ids=new ArrayList<>(),titles=new ArrayList<>();
          for(int i=0;i<rows.length();i++){JSONObject x=rows.getJSONObject(i);ids.add(x.optString("id",""));String t=x.optString("title","محادثة");titles.add(t.isEmpty()?"محادثة":t);}
          runOnUiThread(()->{if(ids.isEmpty()){new AlertDialog.Builder(MainActivity.this).setMessage("لا توجد محادثات محفوظة بعد.").setPositiveButton("حسناً",null).show();return;}
            new AlertDialog.Builder(MainActivity.this).setTitle("محادثاتك").setItems(titles.toArray(new String[0]),(d,w)->openCloudConversation(ids.get(w))).setNegativeButton("إغلاق",null).show();});
        }catch(Exception e){runOnUiThread(()->Toast.makeText(MainActivity.this,"تعذر قراءة قائمة المحادثات.",Toast.LENGTH_LONG).show());}
      }
    });
  }
  private void openCloudConversation(String id){
    if(id==null||id.isEmpty())return;
    Request req=supabase("/rest/v1/messages?select=id,role,content&conversation_id=eq."+Uri.encode(id)+"&user_id=eq."+Uri.encode(userId)+"&order=created_at.asc&limit=300").get().build();
    http.newCall(req).enqueue(new Callback(){
      public void onFailure(Call c,IOException e){runOnUiThread(()->Toast.makeText(MainActivity.this,"تعذر فتح المحادثة.",Toast.LENGTH_LONG).show());}
      public void onResponse(Call c,Response r)throws IOException{
        String raw=r.body()==null?"[]":r.body().string();
        if(!r.isSuccessful()){runOnUiThread(()->Toast.makeText(MainActivity.this,"فشل تحميل الرسائل ("+r.code()+").",Toast.LENGTH_LONG).show());return;}
        try{JSONArray rows=new JSONArray(raw);ArrayList<JSONObject> loaded=new ArrayList<>();
          for(int i=0;i<rows.length();i++){JSONObject x=rows.getJSONObject(i),m=new JSONObject();m.put("role",x.optString("role","assistant"));m.put("content",x.optString("content",""));m.put("cloud_id",x.optString("id",""));loaded.add(m);}
          runOnUiThread(()->{messages.clear();messages.addAll(loaded);conversationId=id;saveMessages();showChat();});
        }catch(Exception e){runOnUiThread(()->Toast.makeText(MainActivity.this,"تعذر قراءة رسائل المحادثة.",Toast.LENGTH_LONG).show());}
      }
    });
  }

  private void showChat(){
    refreshSession();base();
    topbar=row();topbar.setPadding(dp(4),0,dp(4),0);
    TextView menu=center("☰",23,WHITE,false);topbar.addView(menu,lp(45,52));menu.setOnClickListener(v->showMenu(menu));
    TextView brand=label("H I W A R",19,WHITE,true);brand.setGravity(Gravity.CENTER);topbar.addView(brand,new LinearLayout.LayoutParams(0,dp(52),1));
    modeLabel=center(modeName(),12,MINT,true);modeLabel.setPadding(dp(12),0,dp(12),0);modeLabel.setBackground(bg(PANEL2,20,Color.rgb(112,57,39)));topbar.addView(modeLabel,lp(-2,38));modeLabel.setOnClickListener(v->chooseMode());
    root.addView(topbar,lp(-1,56));View divider=new View(this);divider.setBackgroundColor(Color.rgb(61,35,27));root.addView(divider,lp(-1,1));
    feed=col();feed.setPadding(dp(2),dp(14),dp(2),dp(16));scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setClipToPadding(false);scroll.addView(feed);
    root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    if(messages.isEmpty())welcome();else for(JSONObject m:messages)addBubble(m.optString("content"),"user".equals(m.optString("role")),m.optJSONObject("image"));
    dock=col();dock.setPadding(dp(10),dp(9),dp(10),dp(9));dock.setBackground(bg(PANEL,24,Color.rgb(77,40,29)));
    attachmentLabel=label("",11,MINT,false);attachmentLabel.setVisibility(View.GONE);dock.addView(attachmentLabel,lp(-1,24));
    composer=new EditText(this);composer.setHint("اكتب رسالتك إلى حوار...");composer.setTextColor(WHITE);composer.setHintTextColor(MUTED);composer.setTextSize(15);composer.setGravity(Gravity.RIGHT|Gravity.TOP);composer.setMinLines(1);composer.setMaxLines(5);composer.setPadding(dp(8),dp(8),dp(8),dp(8));composer.setBackgroundColor(Color.TRANSPARENT);dock.addView(composer,lp(-1,-2));
    LinearLayout actions=row();TextView attach=center("＋",26,MINT,true);actions.addView(attach,lp(48,46));attach.setOnClickListener(v->pickImage());
    sendButton=btn("إرسال  ↑",true);LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(0,dp(46),1);sp.leftMargin=dp(5);actions.addView(sendButton,sp);sendButton.setOnClickListener(v->sendMessage());dock.addView(actions,lp(-1,48));
    root.addView(dock,lp(-1,-2));root.addView(center("قد يخطئ حوار. تحقّق من المعلومات المهمة.",10,MUTED,false),lp(-1,26));
    scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
    if(messages.isEmpty())loadCloudHistory();
  }
  private void welcome(){space(feed,35);feed.addView(center("مرحباً بك في حوار",27,WHITE,true),lp(-1,68));feed.addView(center("مساحة للتفكير والتعلّم والإبداع",14,MUTED,false),lp(-1,38));space(feed,30);
    String[] suggestions={"ساعدني في تنظيم أفكاري","اشرح لي موضوعاً بطريقة بسيطة","أريد البحث عن فكرة جديدة"};for(String s:suggestions){TextView chip=center(s,13,WHITE,false);chip.setPadding(dp(14),dp(8),dp(14),dp(8));chip.setBackground(bg(PANEL2,16,Color.rgb(43,52,49)));LinearLayout.LayoutParams p=lp(-1,48);p.setMargins(dp(8),dp(5),dp(8),dp(5));feed.addView(chip,p);chip.setOnClickListener(v->{composer.setText(s);composer.setSelection(s.length());});}}
  private String modeName(){for(String[] m:MODES)if(m[0].equals(mode))return m[1];return "عام";}
  private void chooseMode(){String[] names=new String[MODES.length];for(int i=0;i<MODES.length;i++)names[i]=MODES[i][1];new AlertDialog.Builder(this).setTitle("اختر وضع حوار").setItems(names,(d,w)->{mode=MODES[w][0];prefs.edit().putString("mode",mode).apply();modeLabel.setText(modeName());}).show();}
  private void showMenu(View anchor){PopupMenu p=new PopupMenu(this,anchor);p.getMenu().add("محادثاتي");p.getMenu().add("محادثة جديدة");p.getMenu().add("مسح المحادثة الحالية");p.getMenu().add("تغيير الوضع");p.getMenu().add("تسجيل الخروج");p.setOnMenuItemClickListener(item->{String s=item.getTitle().toString();if(s.equals("محادثاتي"))showConversations();else if(s.equals("محادثة جديدة")){messages.clear();conversationId="";saveMessages();showChat();}else if(s.equals("مسح المحادثة الحالية")){messages.clear();conversationId="";saveMessages();showChat();}else if(s.equals("تغيير الوضع"))chooseMode();else if(s.equals("تسجيل الخروج")){prefs.edit().clear().apply();token="";refreshToken="";email="";userId="";conversationId="";messages.clear();showAuth();}return true;});p.show();}
  private void pickImage(){Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("image/*");i.addCategory(Intent.CATEGORY_OPENABLE);i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);startActivityForResult(i,PICK_IMAGE);}
  @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==PICK_IMAGE&&result==RESULT_OK&&data!=null&&data.getData()!=null){try{Uri uri=data.getData();getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);byte[] bytes;try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))>0){out.write(b,0,n);if(out.size()>4*1024*1024)throw new IOException("الصورة كبيرة جداً");}bytes=out.toByteArray();}String mime=getContentResolver().getType(uri);if(mime==null)mime="image/jpeg";pendingImage=new JSONObject();pendingImage.put("mimeType",mime);pendingImage.put("data",Base64.encodeToString(bytes,Base64.NO_WRAP));attachmentLabel.setText("تم إرفاق صورة ✓");attachmentLabel.setVisibility(View.VISIBLE);}catch(Exception e){Toast.makeText(this,"تعذر إرفاق الصورة أو أن حجمها كبير.",Toast.LENGTH_LONG).show();}}}
  private void sendMessage(){
    if(busy)return;String value=composer.getText().toString().trim();if(value.isEmpty()&&pendingImage==null)return;
    busy=true;composer.setEnabled(false);sendButton.setEnabled(false);hideKeyboard();
    JSONObject user=new JSONObject();try{user.put("role","user");user.put("content",value);if(pendingImage!=null)user.put("image",pendingImage);}catch(Exception ignored){}
    messages.add(user);saveMessages();addBubble(value.isEmpty()?"[صورة مرفقة]":value,true,pendingImage);composer.setText("");pendingImage=null;attachmentLabel.setVisibility(View.GONE);
    TextView loading=label("حوار يكتب...",12,MINT,false);feed.addView(loading,lp(-1,40));scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
    JSONArray history=new JSONArray();for(JSONObject m:messages)history.put(m);JSONObject body=new JSONObject();
    try{body.put("messages",history);body.put("accessToken",token);body.put("mode",mode);JSONObject profile=new JSONObject();profile.put("displayName",email.contains("@")?email.substring(0,email.indexOf("@")):"");profile.put("assistantName","حوار");body.put("userProfile",profile);}catch(Exception ignored){}
    Request req=new Request.Builder().url(CHAT).post(RequestBody.create(body.toString(),JSON)).build();
    http.newCall(req).enqueue(new Callback(){
      public void onFailure(Call c,IOException e){runOnUiThread(()->finish(loading,"تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجدداً."));}
      public void onResponse(Call c,Response r)throws IOException{String raw=r.body()==null?"{}":r.body().string();runOnUiThread(()->{try{JSONObject data=new JSONObject(raw);String answer;if(data.optJSONArray("choices")!=null&&data.getJSONArray("choices").length()>0){JSONObject choice=data.getJSONArray("choices").getJSONObject(0);JSONObject msg=choice.optJSONObject("message");answer=msg==null?"تعذر قراءة رد حوار.":msg.optString("content","تعذر قراءة رد حوار.");}else if(data.optJSONObject("error")!=null){JSONObject err=data.getJSONObject("error");answer=err.optString("message",err.optString("detail","تعذر إكمال الطلب."));}else if(data.optString("error").length()>0){answer=data.optString("error");}else{answer=data.optString("message","تعذر الحصول على رد من الخادم.");}if(!r.isSuccessful())answer="تعذّر الطلب ("+r.code()+"): "+answer;else{JSONObject a=new JSONObject();a.put("role","assistant");a.put("content",answer);messages.add(a);saveMessages();}if(r.isSuccessful())syncCloudHistory();finish(loading,answer);}catch(Exception e){finish(loading,"تعذر قراءة استجابة الخادم. حاول مجدداً.");}});}
    });
  }
  private void finish(TextView loading,String answer){if(loading.getParent()==feed)feed.removeView(loading);addBubble(answer,false);busy=false;if(composer!=null)composer.setEnabled(true);if(sendButton!=null)sendButton.setEnabled(true);scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));}
  private void addBubble(String value,boolean user){addBubble(value,user,null);}\n  private void addBubble(String value,boolean user,JSONObject image){TextView b=label("",15,user?Color.rgb(35,12,5):WHITE,false);b.setGravity(Gravity.RIGHT);b.setPadding(dp(15),dp(13),dp(15),dp(13));b.setBackground(bg(user?MINT:PANEL2,19,user?0:Color.rgb(86,47,34)));b.setTextIsSelectable(true);try{markdown.setMarkdown(b,value==null?"":value);}catch(Exception ignored){b.setText(value==null?"":value);}b.setOnLongClickListener(v->{android.content.ClipboardManager cm=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);cm.setPrimaryClip(ClipData.newPlainText("رسالة حوار",value==null?"":value));Toast.makeText(this,"تم نسخ الرسالة",Toast.LENGTH_SHORT).show();return true;});LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(user?(int)(getResources().getDisplayMetrics().widthPixels*.79f):-1,-2);p.gravity=user?Gravity.RIGHT:Gravity.LEFT;p.setMargins(dp(2),dp(7),dp(2),dp(7));feed.addView(b,p);if(user&&image!=null){try{String encoded=image.optString("data","");if(!encoded.isEmpty()){byte[] raw=Base64.decode(encoded,Base64.DEFAULT);BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(raw,0,raw.length,options);int sample=1;while(options.outWidth/sample>900||options.outHeight/sample>900)sample*=2;options.inJustDecodeBounds=false;options.inSampleSize=sample;Bitmap bitmap=BitmapFactory.decodeByteArray(raw,0,raw.length,options);if(bitmap!=null){ImageView preview=new ImageView(this);preview.setImageBitmap(bitmap);preview.setScaleType(ImageView.ScaleType.FIT_CENTER);preview.setAdjustViewBounds(true);preview.setMaxHeight(dp(240));preview.setBackground(bg(PANEL2,16,Color.rgb(86,47,34)));LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams((int)(getResources().getDisplayMetrics().widthPixels*.79f),dp(240));ip.gravity=Gravity.RIGHT;ip.setMargins(dp(2),0,dp(2),dp(8));feed.addView(preview,ip);}}}catch(Exception e){android.util.Log.w("HiwarImage","Could not render saved image",e);}}}
}
