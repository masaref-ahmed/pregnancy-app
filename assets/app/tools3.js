/* ---------- medications + water reminder ---------- */
var medTimes=[], medEdit=null;

function medCode(m,t){
  var s=m.id+'|'+t, h=0;
  for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))%90000;}
  return 1000+h;
}
function meds(){return S.meds||(S.meds=[]);}
function medLog(){return S.medLog||(S.medLog={});}
function logKey(m,t,day){return m.id+'|'+day+'|'+t;}
function notifBlocked(){
  if(!nativeOk()||!Native.notifGranted)return false;
  try{return !Native.notifGranted();}catch(e){return false;}
}
function syncMeds(){
  if(!nativeOk())return;
  var flat=[], list=meds().filter(function(m){return m.active!==false;});
  list.forEach(function(m){
    (m.times||[]).forEach(function(t){flat.push({code:medCode(m,t),name:m.name,dose:m.dose||'',time:t});});
  });
  try{Native.setMeds(JSON.stringify(flat));}catch(e){}
}
function pullMedLog(){
  if(!nativeOk()||!Native.medLog)return;
  try{
    var raw=Native.medLog()||'';
    if(!raw)return;
    var log=medLog(), changed=false;
    raw.split('\n').forEach(function(line){
      if(!line)return;
      var p=line.split('|');
      if(p.length<3)return;
      var code=+p[0], day=p[1], state=p[2];
      meds().forEach(function(m){
        (m.times||[]).forEach(function(t){
          if(medCode(m,t)===code){log[logKey(m,t,day)]=state;changed=true;}
        });
      });
    });
    if(changed){save();}
    Native.clearMedLog();
  }catch(e){}
}
function setDose(mid,t,state){
  var m=meds().filter(function(x){return x.id===mid;})[0];
  if(!m)return;
  medLog()[logKey(m,t,iso(today()))]=state;
  save();render();
}
function viewMeds(){
  pullMedLog();
  var day=iso(today());
  var out='<div class="sub-head"><h1>أدويني وتذكيراتي</h1></div>';

  var todays=[];
  meds().filter(function(m){return m.active!==false;}).forEach(function(m){
    (m.times||[]).slice().sort().forEach(function(t){
      todays.push({m:m,t:t,state:medLog()[logKey(m,t,day)]||''});
    });
  });
  todays.sort(function(a,b){return a.t<b.t?-1:1;});
  out+='<div class="block"><h3>النهاردة</h3>';
  if(!todays.length){
    out+='<div class="muted">مفيش أدوية مضافة. ضيفي دوا من تحت.</div>';
  } else {
    out+=todays.map(function(x){
      return '<div class="dose"><div class="tx"><b>'+esc(x.m.name)+'</b><span>'+x.t+(x.m.dose?' · '+esc(x.m.dose):'')+'</span></div>'+
        (x.state==='taken'?'<span class="tag ok">خدته</span>':
         x.state==='missed'?'<span class="tag warn">فوتّه</span>':
         '<button class="minibtn" data-dose="taken" data-mid="'+x.m.id+'" data-time="'+x.t+'">خدته</button>'+
         '<button class="minibtn ghost" data-dose="missed" data-mid="'+x.m.id+'" data-time="'+x.t+'">فوتّه</button>')+
      '</div>';
    }).join('');
  }
  out+='</div>';

  out+='<div class="block"><h3>أدويني</h3>';
  if(!meds().length){
    out+='<div class="muted">لسه مفيش أدوية.</div>';
  } else {
    out+=meds().map(function(m){
      return '<div class="lrow"><div class="tx"><b>'+esc(m.name)+(m.active===false?' <span class="tag warn">موقوف</span>':'')+'</b>'+
        '<span>'+(m.dose?esc(m.dose)+' · ':'')+(m.times||[]).join(' · ')+'</span></div>'+
        '<button class="minibtn" data-mededit="'+m.id+'">تعديل</button>'+
        (m.active===false?'<button class="minibtn" data-medon="'+m.id+'">شغّليه</button>':'<button class="minibtn ghost" data-medoff="'+m.id+'">وقفي</button>')+
        '<button class="del" data-meddel="'+m.id+'" aria-label="حذف">×</button></div>';
    }).join('');
  }
  out+='</div>';

  var ed=medEdit?meds().filter(function(m){return m.id===medEdit;})[0]:null;
  var primary=ed?((ed.times||[])[0]||'09:00'):'09:00';
  out+='<div class="block"><h3>'+(ed?'تعديل دواء':'إضافة دواء')+'</h3>'+
    '<div class="field"><label>اسم الدواء</label><input id="m-name" type="text" placeholder="مثال: حمض الفوليك" value="'+(ed?esc(ed.name):'')+'"></div>'+
    '<div class="field"><label>الجرعة (اختياري)</label><input id="m-dose" type="text" placeholder="مثال: قرص واحد" value="'+(ed?esc(ed.dose||''):'')+'"></div>'+
    '<div class="field"><label>وقت الجرعة</label>'+
      '<input id="m-time" type="time" value="'+primary+'" style="width:100%;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:13px;font-family:inherit;font-size:15px;color:var(--text)">'+
      '<div class="hint">سايبينه ٩ الصبح جاهز لو بتضيفي الفيتامين بسرعة. غيّريه زي ما تحبي.</div></div>'+
    '<div class="field"><label>مواعيد كمان في نفس اليوم (اختياري)</label>'+
      (medTimes.length?'<div class="chips" id="m-chips">'+medTimes.map(function(t,i){
        return '<button class="chipx" data-timeidx="'+i+'">'+t+' ×</button>';
      }).join('')+'</div>':'<div class="hint">مفيش مواعيد إضافية.</div>')+
      '<div style="display:flex;gap:8px;margin-top:8px">'+
        '<input id="m-extra" type="time" value="21:00" style="flex:1;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:13px;font-family:inherit;font-size:15px;color:var(--text)">'+
        '<button class="addbtn" id="btnAddTime">أضيفي وقت</button>'+
      '</div></div>'+
    '<div id="m-err" class="err" style="display:none"></div>'+
    '<button class="btn" id="btnSaveMed">'+(ed?'حفظ التعديل':'حفظ الدواء')+'</button>'+
    (ed?'<div style="height:10px"></div><button class="btn ghost" id="btnCancelMed">إلغاء</button>':'')+
    '</div>';

  out+='<div class="block"><h3>تذكير المية</h3>'+
    '<div class="field"><label>كام كوباية في اليوم</label><input id="w-cups" type="number" inputmode="numeric" min="1" max="20" value="'+(S.waterCups||8)+'"></div>'+
    '<div class="field" style="display:flex;gap:10px">'+
      '<div style="flex:1"><label>كل</label><input id="w-every" type="number" inputmode="numeric" min="1" max="600" value="'+(S.waterEvery||2)+'"></div>'+
      '<div style="flex:1"><label>الوحدة</label><select id="w-unit" style="width:100%;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:13px;font-family:inherit;font-size:15px;color:var(--text)">'+
        '<option value="h"'+(S.waterUnit!=='m'?' selected':'')+'>ساعات</option>'+
        '<option value="m"'+(S.waterUnit==='m'?' selected':'')+'>دقايق</option></select></div></div>'+
    '<div class="field" style="display:flex;gap:10px">'+
      '<div style="flex:1"><label>من الساعة</label><input id="w-from" type="number" inputmode="numeric" min="0" max="23" value="'+(S.waterFrom!=null?S.waterFrom:8)+'"></div>'+
      '<div style="flex:1"><label>لحد الساعة</label><input id="w-to" type="number" inputmode="numeric" min="0" max="23" value="'+(S.waterTo!=null?S.waterTo:22)+'"></div></div>'+
    '<div class="row" style="display:flex;align-items:center;gap:10px;margin-bottom:10px">'+
      '<button class="btn ghost" id="btnCup" style="flex:1">+ كوباية</button>'+
      '<div style="flex:1;text-align:center"><b style="font-size:20px">'+num(cupsToday())+'</b><div class="hint">من '+num(S.waterCups||8)+' النهاردة</div></div>'+
    '</div>'+
    '<div id="w-err" style="display:none;color:#B42318;font-size:13px;font-weight:700;margin:0 0 8px"></div>'+
    '<div style="display:flex;gap:8px">'+
      '<button class="btn" id="btnWaterOn" style="flex:1">'+(S.waterOn?'شغّال · احفظي التعديل':'شغّلي التذكير')+'</button>'+
      (S.waterOn?'<button class="btn ghost" id="btnWaterOff" style="flex:0 0 38%">وقّفيه</button>':'')+'</div>'+
    '<button class="btn ghost" id="btnTestNotif" style="margin-top:10px">ابعتلي إشعار تجريبي</button>'+
    (nativeOk()?'<div class="hint" style="margin-top:10px">الإشعار بيوصل حتى لو التطبيق مقفول، وبيقف لوحده برّه الوقت اللي حددتيه.</div>':
      '<div class="hint" style="margin-top:10px">الإشعارات بتشتغل في تطبيق الأندرويد بس.</div>')+
    (notifBlocked()?'<div class="banner danger" style="margin-top:12px"><b>الإشعارات مقفولة للتطبيق ده</b>'+
      '<span>من غير إذن الإشعارات مش هينفع أنبهك. دوسي تحت واسمحي بالإشعارات.</span>'+
      '<button class="btn ghost" id="btnAskNotif" style="margin-top:10px">اسمحي بالإشعارات</button></div>':'')+
    '</div>';
  out+='<div class="note">التطبيق بينبهك في المواعيد اللي إنتي كتبتيها بس. مش بيحسب جرعات ولا بيدي نصايح دوا. أي سؤال عن الدوا أو الجرعة، اسألي دكتورك أو الصيدلي.</div>';
  return out;
}
function cupsToday(){
  var d=new Date().toISOString().slice(0,10);
  if(!S.waterLog||S.waterLog.d!==d) return 0;
  return S.waterLog.n||0;
}
function bindMeds(){
  var add=document.getElementById('btnAddTime');
  if(add)add.onclick=function(){
    var v=document.getElementById('m-extra').value||'21:00';
    var primary=document.getElementById('m-time').value||'09:00';
    if(v===primary){var err=document.getElementById('m-err');if(err){err.textContent='الوقت ده هو وقت الجرعة الأساسي.';err.style.display='block';}return;}
    if(medTimes.indexOf(v)<0)medTimes.push(v);
    medTimes.sort();
    render();
  };
  var saveBtn=document.getElementById('btnSaveMed');
  if(saveBtn)saveBtn.onclick=function(){
    var err=document.getElementById('m-err');
    var name=document.getElementById('m-name').value.trim();
    if(!name){err.textContent='اكتبي اسم الدواء الأول، زي «حمض الفوليك».';err.style.display='block';return;}
    var primary=document.getElementById('m-time').value||'09:00';
    var times=[primary];
    medTimes.forEach(function(t){if(times.indexOf(t)<0)times.push(t);});
    times.sort();
    if(medEdit){
      var m=meds().filter(function(x){return x.id===medEdit;})[0];
      m.name=name; m.dose=document.getElementById('m-dose').value.trim(); m.times=times;
      medEdit=null;
    } else {
      meds().push({id:'m'+nowTs(),name:name,dose:document.getElementById('m-dose').value.trim(),times:times,active:true});
    }
    medTimes=[];
    save(); syncMeds(); render();
  };
  var cancel=document.getElementById('btnCancelMed');
  if(cancel)cancel.onclick=function(){medEdit=null;medTimes=[];render();};

  var cup=document.getElementById('btnCup');
  if(cup)cup.onclick=function(){
    var d=new Date().toISOString().slice(0,10);
    if(!S.waterLog||S.waterLog.d!==d){S.waterLog={d:d,n:0};}
    S.waterLog.n=(S.waterLog.n||0)+1; save(); render();
  };
  var won=document.getElementById('btnWaterOn');
  if(won)won.onclick=function(){
    var cups=+document.getElementById('w-cups').value||8;
    var every=+document.getElementById('w-every').value||2;
    var unit=document.getElementById('w-unit').value||'h';
    var from=Math.max(0,Math.min(23,+document.getElementById('w-from').value||0));
    var to=Math.max(0,Math.min(23,+document.getElementById('w-to').value||0));
    var minutes=unit==='m'?every:every*60;
    if(minutes<15){var we=document.getElementById('w-err');if(we){we.textContent='أقل مدة للتذكير ١٥ دقيقة.';we.style.display='block';}return;}
    if(every<1){every=1;}
    S.waterCups=cups; S.waterEvery=every; S.waterUnit=unit; S.waterFrom=from; S.waterTo=to; S.waterOn=true; save();
    if(nativeOk())Native.setWater(unit==='m'?every:every*60, from, to, true);
    render();
  };
  var woff=document.getElementById('btnWaterOff');
  if(woff)woff.onclick=function(){
    S.waterOn=false; save();
    if(nativeOk())Native.setWater(1,S.waterFrom!=null?S.waterFrom:8,S.waterTo!=null?S.waterTo:22,false);
    render();
  };
  var an=document.getElementById('btnAskNotif');
  if(an)an.onclick=function(){if(nativeOk()&&Native.askNotif)Native.askNotif();};
  var t=document.getElementById('btnTestNotif');
  if(t)t.onclick=function(){
    if(nativeOk()){Native.testNotification();}
    else alert('الإشعارات بتشتغل في تطبيق الأندرويد بس.');
  };
}
