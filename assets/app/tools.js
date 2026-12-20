/* ---------- extra tools: kicks, contractions, vitals, checklist ---------- */
function pad2(n){return (n<10?'0':'')+n;}
function clockTxt(ms){
  if(ms<0)ms=0;
  var s=Math.floor(ms/1000), h=Math.floor(s/3600), m=Math.floor((s%3600)/60), ss=s%60;
  return ar(h>0?(h+':'+pad2(m)+':'+pad2(ss)):(pad2(m)+':'+pad2(ss)));
}
function minsTxt(ms){var m=Math.round(ms/60000);return m<1?'أقل من دقيقة':num(m)+' دقيقة';}
function tsDate(ts){var d=new Date(ts);d.setHours(0,0,0,0);return d;}
function nowTs(){return Date.now();}

/* ================= kick counter ================= */
var KICK_TARGET=10, KICK_WINDOW=2*60*60*1000, KICK_FROM_WEEK=28;

function kickElapsed(){return S.kickActive?(nowTs()-S.kickActive.start):0;}
function kickStart(){S.kickActive={start:nowTs(),moves:[]};save();render();}
function kickAdd(){
  if(!S.kickActive)return;
  S.kickActive.moves.push(nowTs());save();paintKick();
}
function kickEnd(){
  if(!S.kickActive)return;
  var a=S.kickActive, end=nowTs();
  var rec={d:iso(tsDate(a.start)),start:a.start,end:end,n:a.moves.length};
  S.kicks.unshift(rec); if(S.kicks.length>60)S.kicks.length=60;
  S.kickActive=null; save(); render();
}
function kickDel(i){S.kicks.splice(i,1);save();render();}
function kickState(){
  if(!S.kickActive)return {active:false};
  var el=kickElapsed(), n=S.kickActive.moves.length;
  return {active:true,el:el,n:n,late:(el>=KICK_WINDOW&&n<KICK_TARGET),done:(n>=KICK_TARGET)};
}
function viewKicks(){
  var w=curWeekNo(), st=kickState(), out='<div class="sub-head"><h1>حركة الجنين</h1></div>';
  if(w<KICK_FROM_WEEK){
    out+='<div class="block"><h3>لسه بدري على العدّاد</h3><p>العدّاد ده بيبدأ من الأسبوع '+num(KICK_FROM_WEEK)+'. إنتي في الأسبوع '+num(w)+'.</p>'+
      '<div class="src">الحركة بتبدأ تتحس بين الأسبوع ١٦ و٢٤ — NHS</div></div>';
  } else if(st.active){
    var pct=Math.min(100,st.n/KICK_TARGET*100);
    out+='<div class="block kcard">'+
      '<div class="krow"><div><div class="klabel">الوقت</div><div class="timer" id="kickClock">'+clockTxt(st.el)+'</div></div>'+
      '<div class="knum"><b id="kickCount">'+num(st.n)+'</b><span>من '+num(KICK_TARGET)+' حركة</span></div></div>'+
      '<div class="bar" style="margin:14px 0 16px"><i id="kickBar" style="width:'+pct.toFixed(0)+'%"></i></div>'+
      '<button class="btn big" id="btnKick">سجّلي حركة</button>'+
      '<div style="height:10px"></div>'+
      '<button class="btn ghost" id="btnKickEnd">خلصت الجلسة</button>'+
      '<div id="kickBanner">'+kickBanner(st)+'</div>'+
    '</div>';
  } else {
    out+='<div class="block"><h3>إزاي تعمليها</h3><ul>'+
      '<li>استلقي على جنبك الشمال أو اقعدي وسندي رجليك.</li>'+
      '<li>ابدئي الجلسة، وكل حركة أو رفسة أو لفّة تحسيها دوسي «سجّلي حركة».</li>'+
      '<li>الهدف ١٠ حركات في ساعتين.</li>'+
      '<li>لو خلصت الساعتين وأقل من ١٠، كلمي دكتورك فورًا.</li></ul>'+
      '<button class="btn" id="btnKickStart" style="margin-top:14px">ابدئي جلسة</button></div>';
  }
  out+='<div class="block"><h3>الجلسات السابقة</h3>'+kickHistory()+'</div>';
  out+='<div class="block"><h3>خلي بالك من حاجة</h3><p>مفيش رقم واحد يناسب كل الستات، وكل طفل ليه نمطه. المهم تعرفي نمط طفلك إنتي، ولو حسّيتي إن الحركة قلت عن المعتاد كلمي دكتورك فورًا — حتى لو نص الليل.</p>'+
    '<div class="src">NHS — <a href="https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/" target="_blank" dir="ltr">your baby’s movements</a> · Cleveland Clinic — <a href="https://my.clevelandclinic.org/health/articles/23497-kick-counts" target="_blank" dir="ltr">kick counts</a></div></div>';
  out+='<div class="note">التطبيق بيسجل اللي إنتي بتعديه. مش جهاز مراقبة، ومش بيعمل تشخيص.</div>';
  return out;
}
function kickBanner(st){
  if(st.late) return '<div class="banner danger"><b>عدّى ساعتين وأقل من ١٠ حركات</b><span>كلمي دكتورك أو المستشفى دلوقتي، ومتستنيش لبكرة.</span>'+
    (S.doctor?'<a class="btn ghost" style="margin-top:10px;display:block;text-align:center;text-decoration:none;color:var(--danger);border-color:var(--danger-line)" href="tel:'+esc(S.doctor.replace(/[^\d+]/g,''))+'">اتصلي بالدكتور</a>':'')+'</div>';
  if(st.done) return '<div class="banner ok"><b>وصلتي ١٠ حركات</b><span>كمّلي لو حابة، أو خلصي الجلسة وسجّليها.</span></div>';
  return '';
}
function kickHistory(){
  if(!S.kicks.length) return '<div class="muted">لسه مفيش جلسات محفوظة.</div>';
  return S.kicks.map(function(k,i){
    var ok=k.n>=KICK_TARGET;
    return '<div class="lrow"><div class="tx"><b>'+fmtDate(parseISO(k.d))+'</b>'+
      '<span>'+num(k.n)+' حركة · '+minsTxt(k.end-k.start)+'</span></div>'+
      '<div class="tag '+(ok?'ok':'warn')+'">'+(ok?'وصلت للهدف':'أقل من الهدف')+'</div>'+
      '<button class="del" data-kickdel="'+i+'" aria-label="حذف">×</button></div>';
  }).join('');
}
function paintKick(){
  var st=kickState();
  var c=document.getElementById('kickClock'), n=document.getElementById('kickCount'),
      b=document.getElementById('kickBar'), ban=document.getElementById('kickBanner');
  if(c)c.textContent=clockTxt(st.el);
  if(n)n.textContent=num(st.n);
  if(b)b.style.width=Math.min(100,st.n/KICK_TARGET*100).toFixed(0)+'%';
  if(ban)ban.innerHTML=kickBanner(st);
}
function bindKicks(){
  var s=document.getElementById('btnKickStart'); if(s)s.onclick=kickStart;
  var a=document.getElementById('btnKick'); if(a)a.onclick=kickAdd;
  var e=document.getElementById('btnKickEnd'); if(e)e.onclick=kickEnd;
  if(S.kickActive){window.__tick=setInterval(paintKick,1000);}
}

/* ================= contractions ================= */
function contToggle(){
  if(S.contraActive){
    var st=S.contraActive.start, end=nowTs();
    S.contra.unshift({s:st,e:end});
    if(S.contra.length>200)S.contra.length=200;
    S.contraActive=null;
  } else {
    S.contraActive={start:nowTs()};
  }
  save();render();
}
function contDel(i){S.contra.splice(i,1);save();render();}
function contStats(){
  var now=nowTs();
  var list=S.contra.filter(function(c){return now-c.s<=2*60*60*1000;});
  var last=list.slice(0,12);
  var durs=last.map(function(c){return c.e-c.s;}), gaps=[];
  for(var i=0;i<last.length-1;i++){gaps.push(last[i].s-last[i+1].s);}
  var avgDur=durs.length?durs.reduce(function(a,b){return a+b;},0)/durs.length:0;
  var avgGap=gaps.length?gaps.reduce(function(a,b){return a+b;},0)/gaps.length:0;
  var lastHour=list.filter(function(c){return now-c.s<=60*60*1000;});
  var last10=list.filter(function(c){return now-c.s<=10*60*1000;});
  var longOne=durs.filter(function(d){return d>2*60*1000;}).length>0;
  var span=lastHour.length?(now-lastHour[lastHour.length-1].s):0;
  var fiveOneOne=(lastHour.length>=5&&avgGap>0&&avgGap<=5*60*1000&&avgDur>=60*1000&&span>=60*60*1000);
  return {durs:durs,gaps:gaps,avgDur:avgDur,avgGap:avgGap,lastHour:lastHour.length,last10:last10.length,
          longOne:longOne,fiveOneOne:fiveOneOne,tooMany:last10.length>=6};
}
function contBanner(){
  var s=contStats();
  if(s.longOne) return '<div class="banner danger"><b>في انقباض أطول من دقيقتين</b><span>كلمي المستشفى أو وحدة الولادة فورًا.</span></div>';
  if(s.tooMany) return '<div class="banner danger"><b>٦ انقباضات أو أكتر في ١٠ دقايق</b><span>دي علامة إنك محتاجة تكلمي المستشفى فورًا.</span></div>';
  if(s.fiveOneOne) return '<div class="banner danger"><b>ده وقت المستشفى</b><span>النمط اللي عندك: كل ٥ دقايق، كل واحد دقيقة، ومستمر من ساعة. كلمي المستشفى أو روحي.</span></div>';
  return '';
}
function viewContra(){
  var act=!!S.contraActive;
  var out='<div class="sub-head"><h1>الانقباضات</h1></div>';
  out+='<div class="block kcard">'+
    '<div class="krow"><div><div class="klabel">'+(act?'الانقباض شغال':'العدّاد لسه ما بدأش')+'</div>'+
      '<div class="timer" id="contClock">'+(act?clockTxt(nowTs()-S.contraActive.start):'٠٠:٠٠')+'</div></div>'+
      '<div class="knum small">'+(S.contra.length?('<b>'+num(S.contra.length)+'</b><span>انقباض متسجل</span>'):('<span>لسه مفيش انقباضات</span>'))+'</div></div>'+
    '<button class="btn big '+(act?'dangerbtn':'')+'" id="btnCont">'+(act?'خلص الانقباض':'بدأ الانقباض')+'</button>'+
    '<div id="contBanner">'+contBanner()+'</div></div>';
  out+='<div class="block"><h3>آخر ٦ انقباضات</h3>'+contTable()+'</div>';
  out+='<div class="block"><h3>إمتى تكلمي المستشفى؟</h3><p style="margin-bottom:8px">الانقباض إن البطن بتشد وتقسى شوية وبعدين ترتخي. لو حسّيتي بكده، دوسي «بدأ الانقباض» أول ما يبدأ، و«خلص الانقباض» أول ما يهدى.</p><ul>'+
    '<li>انقباضات منتظمة كل ٥ دقايق أو أقل.</li>'+
    '<li>كل انقباض بياخد دقيقة أو أكتر.</li>'+
    '<li>والنمط ده مستمر ساعة.</li></ul>'+
    '<p style="margin-top:8px">اللي بيسموه قاعدة ٥-١-١: ٥ دقايق بينهم، دقيقة لكل واحد، لمدة ساعة.</p>'+
    '<div class="src">NHS — <a href="https://www.nhs.uk/pregnancy/labour-and-birth/signs-of-labour/" target="_blank" dir="ltr">signs that labour has begun</a> · Cleveland Clinic — <a href="https://health.clevelandclinic.org/what-to-know-about-labor-and-delivery" target="_blank" dir="ltr">the 5-1-1 rule</a></div></div>';
  out+='<div class="note">الأرقام دي بتساعدك توصفي اللي بيحصل، بس مش تشخيص. القرار في الآخر للدكتور أو القابلة، ولو قلقتك أي حاجة كلميهم على طول.</div>';
  return out;
}
function contTable(){
  var list=S.contra.slice(0,6);
  if(!list.length) return '<div class="muted">لسه مفيش انقباضات متسجلة. دوسي «بدأ الانقباض» لما تبدأ.</div>';
  var rows=list.map(function(c,i){
    var gap=(i<list.length-1)?(c.s-list[i+1].s):null;
    return '<tr><td>'+num(i+1)+'</td><td>'+clockTxt(c.e-c.s)+'</td><td>'+(gap?clockTxt(gap):'—')+'</td>'+
      '<td><button class="del" data-contdel="'+i+'" aria-label="حذف">×</button></td></tr>';
  }).join('');
  return '<table class="ctab"><thead><tr><th>#</th><th>المدة</th><th>الفاصل</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>';
}
function paintCont(){
  var c=document.getElementById('contClock'), b=document.getElementById('contBanner');
  if(c&&S.contraActive)c.textContent=clockTxt(nowTs()-S.contraActive.start);
  if(b)b.innerHTML=contBanner();
}
function bindContra(){
  var btn=document.getElementById('btnCont'); if(btn)btn.onclick=contToggle;
  if(S.contraActive)window.__tick=setInterval(paintCont,1000);
}

/* ================= weight + blood pressure ================= */
function addVital(){
  var err=document.getElementById('vErr');
  var d=document.getElementById('v-date').value;
  var kg=document.getElementById('v-kg').value.trim();
  var sy=document.getElementById('v-sys').value.trim();
  var di=document.getElementById('v-dia').value.trim();
  function bad(msg){if(err){err.textContent=msg;err.style.display='block';}}
  if(err){err.textContent='';err.style.display='none';}
  if(!d) return bad('اختاري تاريخ القراءة من التقويم.');
  if(!kg && !sy && !di) return bad('اكتبي الوزن أو الضغط الأول، وبعدها دوسي حفظ.');
  if(kg){
    var w=parseFloat(kg);
    if(!isFinite(w)||w<30||w>200) return bad('الوزن بالكيلو لازم يبقى بين ٣٠ و٢٠٠. اكتبيه بالأرقام بس، زي ٦٨.٥.');
  }
  if(sy||di){
    if(!sy||!di) return bad('الضغط بيتكتب رقمين: العالي (فوق) والواطي (تحت). لو عندك رقم واحد بس، اكتبيه في خانة العالي.');
    var s=parseInt(sy,10), dd=parseInt(di,10);
    if(!isFinite(s)||s<70||s>220) return bad('الرقم العالي لازم يبقى بين ٧٠ و٢٢٠. راجعي الرقم اللي كتبتيه.');
    if(!isFinite(dd)||dd<40||dd>140) return bad('الرقم الواطي لازم يبقى بين ٤٠ و١٤٠. راجعي الرقم اللي كتبتيه.');
    if(s<=dd) return bad('الرقم العالي لازم يبقى أكبر من الواطي. غالبًا اتكتبوا بالعكس.');
  }
  if(kg) S.weights.push({d:d,kg:parseFloat(kg)});
  if(sy&&di) S.bps.push({d:d,s:parseInt(sy,10),di:parseInt(di,10)});
  sortVitals(); save(); render();
}
function sortVitals(){
  S.weights.sort(function(a,b){return a.d<b.d?-1:1;});
  S.bps.sort(function(a,b){return a.d<b.d?-1:1;});
}
function delWeight(i){S.weights.splice(i,1);save();render();}
function delBP(i){S.bps.splice(i,1);save();render();}
function spark(points,color){
  if(points.length<2) return '';
  var W=300,H=90,pad=8;
  var ys=points.map(function(p){return p.y;});
  var mn=Math.min.apply(null,ys), mx=Math.max.apply(null,ys);
  if(mx===mn){mx+=1;mn-=1;}
  var span=mx-mn, padY=span*0.15; mn-=padY; mx+=padY;
  var xs=points.map(function(p){return p.x;});
  var x0=Math.min.apply(null,xs), x1=Math.max.apply(null,xs);
  if(x1===x0)x1=x0+1;
  var d=points.map(function(p){
    var x=pad+(p.x-x0)/(x1-x0)*(W-2*pad);
    var y=H-pad-(p.y-mn)/(mx-mn)*(H-2*pad);
    return x.toFixed(1)+','+y.toFixed(1);
  }).join(' ');
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none">'+
    '<polyline points="'+d+'" fill="none" stroke="'+color+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function viewVitals(){
  var lw=S.weights.length?S.weights[S.weights.length-1]:null;
  var lb=S.bps.length?S.bps[S.bps.length-1]:null;
  var out='<div class="sub-head"><h1>الوزن والضغط</h1></div>';
  if(lb&&(+lb.s>=140||+lb.di>=90)){
    out+='<div class="banner danger"><b>الضغط اللي سجلتيه عالي: '+num(lb.s)+'/'+num(lb.di)+'</b>'+
      '<span>قراءة ١٤٠/٩٠ أو أعلى محتاجة إن الدكتور يشوفها بسرعة، لأنها ممكن تكون من علامات تسمم الحمل. لو معاها صداع شديد أو زغللة أو ألم تحت الضلوع أو تورم مفاجئ، روحي للطوارئ فورًا.</span></div>';
  }
  out+=gainCard();
  out+='<div class="stats">'+
    '<div class="stat"><b>'+(lw?num(lw.kg,1)+' كجم':'—')+'</b><span>آخر وزن</span><small>'+(lw?fmtDate(parseISO(lw.d)):'لسه مفيش')+'</small></div>'+
    '<div class="stat"><b>'+(lb?num(lb.s)+'/'+num(lb.di):'—')+'</b><span>آخر ضغط</span><small>'+(lb?fmtDate(parseISO(lb.d)):'لسه مفيش')+'</small></div></div>';
  out+='<div class="block"><h3>إضافة قراءة</h3>'+
    '<div class="field"><label>التاريخ</label><input id="v-date" type="date" value="'+iso(today())+'"></div>'+
    '<div class="field"><label>الوزن (كجم)</label><input id="v-kg" type="number" inputmode="decimal" step="0.1" min="30" max="200" placeholder="مثال ٦٨.٥"></div>'+
    '<div class="field" style="display:flex;gap:10px">'+
      '<div style="flex:1"><label>الضغط العالي</label><input id="v-sys" type="number" inputmode="numeric" min="70" max="220" placeholder="120"></div>'+
      '<div style="flex:1"><label>الضغط الواطي</label><input id="v-dia" type="number" inputmode="numeric" min="40" max="140" placeholder="80"></div></div>'+
    '<div id="vErr" class="err" style="display:none"></div>'+
    '<button class="btn" id="btnAddVital">حفظ القراءة</button></div>';
  out+='<div class="block"><h3>الوزن على مدى الحمل</h3>'+
    (S.weights.length?spark(S.weights.map(function(p){return {x:parseISO(p.d).getTime(),y:p.kg};}),'var(--accent)'):
      '<div class="muted">محتاجة قراءتين على الأقل عشان يظهر الرسم.</div>')+
    vitalList(S.weights,'w')+'</div>';
  out+='<div class="block"><h3>الضغط على مدى الحمل</h3>'+
    (S.bps.length?spark(S.bps.map(function(p){return {x:parseISO(p.d).getTime(),y:p.s};}),'var(--danger)')+
      spark(S.bps.map(function(p){return {x:parseISO(p.d).getTime(),y:p.di};}),'var(--accent)'):
      '<div class="muted">محتاجة قراءتين على الأقل عشان يظهر الرسم.</div>')+
    vitalList(S.bps,'b')+'</div>';
  out+='<div class="note">الأرقام دي إنتي اللي بتكتبيها. التطبيق مش جهاز قياس، ومش بيقيّم الضغط ولا بيشخّص. أي قراءة تقلقك، ورّيها لدكتورك.</div>';
  return out;
}
function vitalList(arr,kind){
  if(!arr.length) return '';
  var idxs=arr.map(function(_,i){return i;}).reverse();
  return '<div style="margin-top:12px">'+idxs.map(function(i){var p=arr[i];
    var val=kind==='w'?(num(p.kg,1)+' كجم'):(num(p.s)+'/'+num(p.di));
    return '<div class="lrow"><div class="tx"><b>'+val+'</b><span>'+fmtDate(parseISO(p.d))+'</span></div>'+
      '<button class="del" data-'+(kind==='w'?'delw':'delb')+'="'+i+'" aria-label="حذف">×</button></div>';
  }).join('')+'</div>';
}
function bindVitals(){
  var b=document.getElementById('btnAddVital'); if(b)b.onclick=addVital;
}

/* ================= baby prep checklist ================= */
var CL=[
 ['baby','للمولود',[
   ['bodysuit','بادي قطنية (٥–٦)'],
   ['pants','سروال قطنية'],
   ['socks','شرابات وقفازات'],
   ['hat','كاب قطن'],
   ['blanket','بطانية وغطا خفيف'],
   ['sheets','ملايات للسرير'],
   ['towels','فوط صغيرة'],
   ['diapers','بامبرز مقاس صغير'],
   ['wipes','مناديل مبللة'],
   ['bottle','ببرونة'],
   ['carrier','شنطة أو كاريير'],
   ['baby_bag','شنطة تغيير']]],
 ['mom','للأم',[
   ['clothes','هدوم مريحة وواسعة'],
   ['pads','فوط صحية كبيرة'],
   ['bra','حمالات رضاعة'],
   ['slippers','شبشب'],
   ['pajama','بيجامات'],
   ['toiletries','أدوات نظافة شخصية'],
   ['charger','شاحن الموبايل'],
   ['id','البطاقة والهوية'],
   ['insurance','أوراق التأمين'],
   ['meds','أي دوا دكتورك كتبه لك']]],
 ['hospital','للمستشفى',[
   ['hosp_bag','شنطة الولادة جاهزة'],
   ['docs','ملف المتابعة والتحاليل'],
   ['money','فلوس أو كارت'],
   ['snacks','ماية وسناكس خفيفة'],
   ['phone','الموبايل والشاحن'],
   ['going','هدوم الخروج'],
   ['carseat','كرسي السيارة للمولود']]]
];
function clGroup(g){return CL.filter(function(x){return x[0]===g;})[0];}
function clCustom(g){return (S.checklistCustom||[]).filter(function(x){return x.g===g;});}
function clTotal(g){return clGroup(g)[2].length+clCustom(g).length;}
function clDone(g){
  var n=0;
  clGroup(g)[2].forEach(function(it){if(S.checklist[it[0]])n++;});
  clCustom(g).forEach(function(it){if(S.checklist[it.id])n++;});
  return n;
}
function clToggle(id){S.checklist[id]=!S.checklist[id];save();render();}
function clAdd(g){
  var inp=document.getElementById('ci-'+g); if(!inp)return;
  var v=inp.value.trim(); if(!v)return;
  S.checklistCustom=S.checklistCustom||[];
  S.checklistCustom.push({id:'c'+nowTs(),g:g,label:v});
  save();render();
}
function clDel(id){
  S.checklistCustom=(S.checklistCustom||[]).filter(function(x){return x.id!==id;});
  delete S.checklist[id]; save(); render();
}
function viewChecklist(){
  var total=0,done=0;
  CL.forEach(function(g){total+=clTotal(g[0]);done+=clDone(g[0]);});
  var pct=total?Math.round(done/total*100):0;
  var out='<div class="sub-head"><h1>تجهيزات المولود</h1></div>';
  out+='<div class="block kcard"><div class="krow"><div><div class="klabel">خلصتي</div>'+
    '<div class="timer" style="font-size:26px">'+num(done)+' من '+num(total)+'</div></div>'+
    '<div class="knum"><b>'+num(pct)+'٪</b><span>جاهز</span></div></div>'+
    '<div class="bar" style="margin:14px 0 0"><i style="width:'+pct+'%"></i></div></div>';
  CL.forEach(function(g){
    var items=g[2].map(function(it){
      return '<button class="citem'+(S.checklist[it[0]]?' on':'')+'" data-cl="'+it[0]+'"><i class="box"></i><span>'+esc(it[1])+'</span></button>';
    }).join('');
    var custom=clCustom(g[0]).map(function(it){
      return '<div class="crow"><button class="citem'+(S.checklist[it.id]?' on':'')+'" data-cl="'+it.id+'"><i class="box"></i><span>'+esc(it.label)+'</span></button>'+
        '<button class="del" data-cldel="'+it.id+'" aria-label="حذف">×</button></div>';
    }).join('');
    out+='<div class="block"><h3 style="display:flex;justify-content:space-between"><span>'+esc(g[1])+'</span><span class="mini">'+num(clDone(g[0]))+' من '+num(clTotal(g[0]))+'</span></h3>'+
      items+custom+
      '<div class="addrow"><input id="ci-'+g[0]+'" type="text" placeholder="أضيفي حاجة"><button class="addbtn" data-cladd="'+g[0]+'">أضيفي</button></div></div>';
  });
  out+='<div class="note">القايمة دي مساعدة للتنظيم، وكل بيت له احتياجاته. زوّدي اللي ناقصك واحذفي اللي مش محتاجاه.</div>';
  return out;
}
function bindChecklist(){
  CL.forEach(function(g){
    var inp=document.getElementById('ci-'+g[0]);
    if(inp)inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();clAdd(g[0]);}});
  });
}
