package com.aymen.hiwar;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.content.SharedPreferences;
import android.view.Gravity;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.IOException;
import java.util.ArrayList;
import java.util.concurrent.TimeUnit;
import okhttp3.*;

public final class MainActivity extends Activity {
    private static final String SUPABASE = "https://uvugbolmnevjkmfcjiyo.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_ts7TWcza7HXvfvBPWxtvdA_XPUTGwZo";
    private static final String CHAT_URL = "https://aymenchatbot.vercel.app/api/chat";
    private static final MediaType JSON = MediaType.parse("application/json; charset=utf-8");
    private final OkHttpClient http = new OkHttpClient.Builder().callTimeout(90, TimeUnit.SECONDS).build();
    private final ArrayList<JSONObject> messages = new ArrayList<>();
    private SharedPreferences prefs;
    private String accessToken = "", email = "";
    private LinearLayout root, feed;
    private EditText emailInput, passwordInput, composer;
    private TextView status;
    private Button authButton;
    private boolean signup = false, busy = false;
    private final int bg = Color.rgb(8,10,12), panel = Color.rgb(19,23,26), mint = Color.rgb(173,226,205);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(bg); getWindow().setNavigationBarColor(bg);
        prefs = getSharedPreferences("hiwar_native", MODE_PRIVATE);
        accessToken = prefs.getString("token", ""); email = prefs.getString("email", "");
        if (accessToken.isEmpty()) showAuth(); else showChat();
    }
    private GradientDrawable shape(int color,int radius,int stroke) {
        GradientDrawable d=new GradientDrawable(); d.setColor(color); d.setCornerRadius(dp(radius));
        if(stroke!=0)d.setStroke(dp(1),stroke); return d;
    }
    private int dp(int v){return (int)(v*getResources().getDisplayMetrics().density+.5f);}
    private TextView text(String value,int size,int color,boolean bold){
        TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);
        if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);t.setGravity(Gravity.CENTER_VERTICAL);return t;
    }
    private Button button(String value){
        Button b=new Button(this);b.setText(value);b.setTextColor(Color.rgb(7,17,13));b.setTextSize(14);
        b.setAllCaps(false);b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);b.setBackground(shape(mint,18,0));return b;
    }
    private EditText field(String hint,int inputType){
        EditText e=new EditText(this);e.setSingleLine(true);e.setTextSize(15);e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.rgb(130,140,139));e.setHint(hint);e.setInputType(inputType);
        e.setPadding(dp(16),dp(13),dp(16),dp(13));e.setBackground(shape(panel,15,Color.rgb(48,57,57)));return e;
    }
    private LinearLayout column(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private LinearLayout.LayoutParams lp(int w,int h){return new LinearLayout.LayoutParams(w<0?w:dp(w),h<0?h:dp(h));}
    private void base(){root=column();root.setBackgroundColor(bg);root.setPadding(dp(20),dp(18),dp(20),dp(16));setContentView(root);}
    private void addSpace(LinearLayout l,int h){l.addView(new android.view.View(this),lp(1,h));}

    private void showAuth(){
        base();root.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView brand=text("HIWAR",27,Color.WHITE,true);brand.setLetterSpacing(.24f);brand.setGravity(Gravity.CENTER);root.addView(brand,lp(-1,58));
        TextView tagline=text("مساحة للحوار والتفكير والإبداع",14,mint,false);tagline.setGravity(Gravity.CENTER);root.addView(tagline,lp(-1,36));
        addSpace(root,48);
        TextView title=text(signup?"إنشاء حسابك":"مرحباً بعودتك",25,Color.WHITE,true);title.setGravity(Gravity.CENTER);root.addView(title,lp(-1,48));
        TextView desc=text("سجّل الدخول لمتابعة محادثاتك مع حوار",13,Color.LTGRAY,false);desc.setGravity(Gravity.CENTER);root.addView(desc,lp(-1,35));
        emailInput=field("البريد الإلكتروني",33);emailInput.setText(email);root.addView(emailInput,lp(-1,54));
        addSpace(root,12);passwordInput=field("كلمة المرور (8 أحرف على الأقل)",129);root.addView(passwordInput,lp(-1,54));
        addSpace(root,18);authButton=button(signup?"إنشاء الحساب":"تسجيل الدخول");root.addView(authButton,lp(-1,52));
        authButton.setOnClickListener(v->authenticate());
        TextView switcher=text(signup?"لديك حساب؟ تسجيل الدخول":"ليس لديك حساب؟ إنشاء حساب",14,mint,true);switcher.setGravity(Gravity.CENTER);root.addView(switcher,lp(-1,56));
        switcher.setOnClickListener(v->{signup=!signup;showAuth();});
        status=text("",13,Color.rgb(239,155,155),false);status.setGravity(Gravity.CENTER);root.addView(status,lp(-1,65));
        TextView foot=text("تطبيق حوار الأصلي · اتصال آمن",11,Color.GRAY,false);foot.setGravity(Gravity.CENTER);root.addView(foot,lp(-1,40));
    }
    private void authenticate(){
        String mail=emailInput.getText().toString().trim(),pass=passwordInput.getText().toString();
        if(mail.isEmpty()||pass.length()<8){status.setText("أدخل بريداً إلكترونياً وكلمة مرور من 8 أحرف على الأقل.");return;}
        authButton.setEnabled(false);status.setText("جارٍ الاتصال...");
        String endpoint=signup?"/auth/v1/signup":"/auth/v1/token?grant_type=password";
        JSONObject body=new JSONObject();try{body.put("email",mail);body.put("password",pass);}catch(Exception ignored){}
        Request req=new Request.Builder().url(SUPABASE+endpoint).addHeader("apikey",SUPABASE_KEY).post(RequestBody.create(body.toString(),JSON)).build();
        http.newCall(req).enqueue(new Callback(){
            @Override public void onFailure(Call c,IOException e){runOnUiThread(()->authError("تعذر الاتصال. تحقق من الإنترنت وحاول مجدداً."));}
            @Override public void onResponse(Call c,Response r)throws IOException{
                String raw=r.body()==null?"{}":r.body().string();
                runOnUiThread(()->{try{
                    JSONObject data=new JSONObject(raw);
                    if(!r.isSuccessful()){String msg=data.optString("msg",data.optString("message",data.optString("error_description","تعذر تسجيل الدخول.")));authError(msg);return;}
                    String token=data.optString("access_token","");
                    if(token.isEmpty()){authError("تم إنشاء الحساب. تحقق من بريدك لتأكيده، ثم سجّل الدخول.");return;}
                    accessToken=token;email=mail;prefs.edit().putString("token",token).putString("email",mail).apply();showChat();
                }catch(Exception ex){authError("تعذر قراءة استجابة الخادم.");}});
            }
        });
    }
    private void authError(String message){if(status!=null)status.setText(message);if(authButton!=null)authButton.setEnabled(true);}

    private void showChat(){
        base();LinearLayout header=new LinearLayout(this);header.setGravity(Gravity.CENTER_VERTICAL);header.setPadding(dp(4),0,dp(4),0);
        TextView brand=text("HIWAR",20,Color.WHITE,true);brand.setLetterSpacing(.2f);header.addView(brand,new LinearLayout.LayoutParams(0,dp(54),1));
        TextView account=text(email,11,mint,false);account.setGravity(Gravity.CENTER);header.addView(account,lp(-2,54));
        TextView logout=text("خروج",12,Color.LTGRAY,true);logout.setGravity(Gravity.CENTER);logout.setPadding(dp(12),0,0,0);header.addView(logout,lp(-2,54));
        logout.setOnClickListener(v->{prefs.edit().clear().apply();accessToken="";messages.clear();showAuth();});
        root.addView(header,lp(-1,58));android.view.View line=new android.view.View(this);line.setBackgroundColor(Color.rgb(40,48,48));root.addView(line,lp(-1,1));
        feed=column();feed.setPadding(0,dp(16),0,dp(16));ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.addView(feed);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        if(messages.isEmpty()){TextView welcome=text("أهلاً بك في حوار",25,Color.WHITE,true);welcome.setGravity(Gravity.CENTER);feed.addView(welcome,lp(-1,90));
            TextView sub=text("ما الذي يشغل تفكيرك اليوم؟",15,Color.LTGRAY,false);sub.setGravity(Gravity.CENTER);feed.addView(sub,lp(-1,38));}
        else for(JSONObject m:messages)addBubble(m.optString("content"),"user".equals(m.optString("role")));
        LinearLayout dock=column();dock.setPadding(dp(8),dp(10),dp(8),dp(6));dock.setBackground(shape(panel,22,Color.rgb(43,53,51)));
        composer=new EditText(this);composer.setTextColor(Color.WHITE);composer.setHintTextColor(Color.GRAY);composer.setHint("اكتب رسالتك إلى حوار...");
        composer.setTextSize(15);composer.setMinLines(1);composer.setMaxLines(5);composer.setGravity(Gravity.TOP|Gravity.RIGHT);
        composer.setPadding(dp(10),dp(8),dp(10),dp(8));composer.setBackgroundColor(Color.TRANSPARENT);dock.addView(composer,lp(-1,-2));
        Button send=button("إرسال  ↑");LinearLayout.LayoutParams bp=lp(-1,48);bp.topMargin=dp(7);dock.addView(send,bp);
        send.setOnClickListener(v->sendMessage());root.addView(dock,lp(-1,-2));
        TextView note=text("قد يخطئ حوار. تحقق من المعلومات المهمة.",10,Color.GRAY,false);note.setGravity(Gravity.CENTER);root.addView(note,lp(-1,28));
    }
    private void addBubble(String value,boolean user){
        TextView bubble=text(value,15,user?Color.rgb(8,20,15):Color.WHITE,false);bubble.setGravity(Gravity.RIGHT|Gravity.CENTER_VERTICAL);
        bubble.setPadding(dp(15),dp(12),dp(15),dp(12));bubble.setBackground(shape(user?mint:panel,18,user?0:Color.rgb(39,48,47)));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(user?(int)(getResources().getDisplayMetrics().widthPixels*.78):-1,-2);
        p.gravity=user?Gravity.RIGHT:Gravity.LEFT;p.topMargin=dp(7);p.bottomMargin=dp(7);feed.addView(bubble,p);
    }
    private void sendMessage(){
        if(busy)return;String value=composer.getText().toString().trim();if(value.isEmpty())return;
        busy=true;composer.setEnabled(false);JSONObject user=new JSONObject();try{user.put("role","user");user.put("content",value);}catch(Exception ignored){}
        messages.add(user);addBubble(value,true);composer.setText("");TextView loading=text("حوار يكتب...",13,mint,false);feed.addView(loading,lp(-1,42));
        JSONArray history=new JSONArray();for(JSONObject m:messages)history.put(m);JSONObject body=new JSONObject();
        try{body.put("messages",history);body.put("accessToken",accessToken);}catch(Exception ignored){}
        Request req=new Request.Builder().url(CHAT_URL).post(RequestBody.create(body.toString(),JSON)).build();
        http.newCall(req).enqueue(new Callback(){
            @Override public void onFailure(Call c,IOException e){runOnUiThread(()->finishReply(loading,"تعذر الاتصال بحوار. حاول مجدداً."));}
            @Override public void onResponse(Call c,Response r)throws IOException{String raw=r.body()==null?"{}":r.body().string();runOnUiThread(()->{try{
                JSONObject data=new JSONObject(raw);String answer;
                if(data.optJSONArray("choices")!=null)answer=data.getJSONArray("choices").getJSONObject(0).getJSONObject("message").optString("content");
                else if(data.optJSONObject("error")!=null)answer=data.getJSONObject("error").optString("message");
                else answer="تعذر الحصول على رد.";
                if(r.isSuccessful()){JSONObject a=new JSONObject();a.put("role","assistant");a.put("content",answer);messages.add(a);}
                finishReply(loading,answer);
            }catch(Exception ex){finishReply(loading,"تعذر قراءة الرد من الخادم.");}});}
        });
    }
    private void finishReply(TextView loading,String answer){feed.removeView(loading);addBubble(answer,false);busy=false;if(composer!=null)composer.setEnabled(true);}
}
