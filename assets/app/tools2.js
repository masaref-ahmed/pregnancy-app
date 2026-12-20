/* ---------- share card, scan log, doctor pdf, recommended weight, reminder ---------- */
function themeVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function loadImg(src){return new Promise(function(res,rej){var i=new Image();i.onload=function(){res(i);};i.onerror=rej;i.src=src;});}
var IMGC={};
function imgFor(src){
  if(!IMGC[src]){IMGC[src]=loadImg(src);}
  return IMGC[src];
}
function rr(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
function drawCover(ctx,img,x,y,w,h){
  var s=Math.max(w/img.width,h/img.height);
  var dw=img.width*s, dh=img.height*s;
  ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
}
function nativeOk(){return typeof Native!=='undefined'&&Native&&Native.available&&Native.available();}

/* ================= week card ================= */
function viewCard(){
  return '<div class="sub-head"><h1>كارت الأسبوع</h1></div>'+
  '<div class="block" style="padding:12px"><canvas id="cardCv" style="width:100%;border-radius:16px;display:block;background:var(--card2)"></canvas></div>'+
  '<button class="btn" id="btnShareCard">شاركي الكارت</button>'+
  '<div class="note">الكارت بيتولد من الأسبوع اللي فتحتيه. من غير ما تفتحي أسبوع، بياخد أسبوعك الحالي.</div>';
}
function cardText(n,w){
  var f=(weekMap(n)||{}).fruit_ar||'';
  return 'الأسبوع '+num(n)+' من الحمل'+(f?' — بحجم '+f:'')+(w.length_mm!=null?' · '+lengthTxt(w):'');
}
function drawWeekCard(cv,n){
  var w=weekObj(n), si=stageImg(n), fm=weekMap(n)&&weekMap(n).fruit;
  var jobs=[];
  if(si) jobs.push(imgFor(si.src));
  if(fm) jobs.push(imgFor(fm));
  return Promise.all([document.fonts.ready, Promise.all(jobs)]).then(function(res){
    var ims=res[1];
    var sImg=si?ims[0]:null;
    var fImg=si?(ims[1]||null):(ims[0]||null);
    var W=1080,H=1350;
    cv.width=W;cv.height=H;
    var ctx=cv.getContext('2d');
    var bg=themeVar('--bg'),card=themeVar('--card'),text=themeVar('--text'),muted=themeVar('--muted'),
        accent=themeVar('--accent'),accent2=themeVar('--accent-2'),soft=themeVar('--accent-soft'),line=themeVar('--line');
    ctx.direction='rtl'; ctx.textAlign='right'; ctx.textBaseline='alphabetic';
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);

    ctx.fillStyle=muted; ctx.font='600 34px Cairo'; ctx.fillText('متابعة الحمل',W-80,110);
    ctx.fillStyle=text; ctx.font='800 92px Cairo'; ctx.fillText('الأسبوع '+num(n),W-80,222);
    ctx.fillStyle=accent2; ctx.font='700 36px Cairo'; ctx.fillText(triLabel(w.trimester)+' · اليوم '+num(dayInWeek())+' من ٧',W-80,282);

    var ix=80,iy=320,iw=W-160,ih=560;
    ctx.save(); rr(ctx,ix,iy,iw,ih,44); ctx.clip();
    ctx.fillStyle=soft; ctx.fillRect(ix,iy,iw,ih);
    if(sImg) drawCover(ctx,sImg,ix,iy,iw,ih);
    ctx.restore();

    var by=930;
    ctx.fillStyle=card; rr(ctx,80,by,W-160,270,40); ctx.fill();

    if(fImg){
      ctx.save(); ctx.beginPath(); ctx.arc(W-160,by+120,80,0,Math.PI*2); ctx.clip();
      drawCover(ctx,fImg,W-240,by+40,160,160); ctx.restore();
    }
    ctx.textAlign='right';
    ctx.fillStyle=muted; ctx.font='600 28px Cairo'; ctx.fillText('الحجم',W-320,by+56);
    ctx.fillStyle=text; ctx.font='800 42px Cairo';
    ctx.fillText((weekMap(n)&&weekMap(n).fruit_ar)?('بحجم '+weekMap(n).fruit_ar):'بداية الحمل',W-320,by+110);
    ctx.fillStyle=accent2; ctx.font='800 44px Cairo'; ctx.fillText(lengthTxt(w),W-320,by+166);
    ctx.fillStyle=text; ctx.font='700 30px Cairo'; ctx.fillText(weightTxt(w),W-320,by+214);
    if(n>=20){ ctx.fillStyle=muted; ctx.font='600 24px Cairo'; ctx.fillText('الطول من الراس للكعب',W-320,by+246); }
    else { ctx.fillStyle=muted; ctx.font='600 24px Cairo'; ctx.fillText('الطول من الراس للمقعد',W-320,by+246); }

    var ry=1240;
    ctx.fillStyle=line; rr(ctx,80,ry,W-160,16,8); ctx.fill();
    if(w.length_mm!=null){
      var pct=Math.min(1,w.length_mm/520);
      ctx.fillStyle=accent; rr(ctx,80,ry,Math.max(18,(W-160)*pct),16,8); ctx.fill();
    }
    ctx.fillStyle=muted; ctx.font='600 26px Cairo'; ctx.fillText('تقديري، ومش بديل عن الطبيب أو السونار',W-80,1310);
    return true;
  });
}
function bindCard(){
  var cv=document.getElementById('cardCv'); if(!cv)return;
  var n=(curWeek&&curWeek>=1&&curWeek<=40)?curWeek:curWeekNo();
  drawWeekCard(cv,n).then(function(){
    var b=document.getElementById('btnShareCard');
    if(b)b.onclick=function(){
      var w=weekObj(n);
      var b64=cv.toDataURL('image/png').split(',')[1];
      if(nativeOk()) Native.shareImage(b64,cardText(n,w));
      else alert('المشاركة بتشتغل في التطبيق بس.');
    };
  }).catch(function(e){
    var b=document.getElementById('btnShareCard');
    if(b)b.textContent='مش قادر أجهّز الكارت';
  });
}

/* ================= scan / visit log ================= */
function scans(){return S.scans||(S.scans=[]);}
function viewScans(){
  var out='<div class="sub-head"><h1>سجل السونار والتحاليل</h1></div>';
  out+='<div class="block"><h3>زيارة جديدة</h3>'+
    '<div class="field"><label>التاريخ</label><input id="s-date" type="date" value="'+iso(today())+'"></div>'+
    '<div class="field"><label>النتيجة أو الملاحظة</label><input id="s-note" type="text" placeholder="مثال: سونار ٤ شهور، كل حاجة تمام"></div>'+
    '<div class="field"><label>صورة السونار (اختياري)</label>'+
      '<div style="display:flex;gap:8px">'+
        '<label class="pickbtn">من الجاليري<input id="s-file" type="file" accept="image/*" style="display:none"></label>'+
        '<label class="pickbtn">من الكاميرا<input id="s-cam" type="file" accept="image/*" capture="environment" style="display:none"></label>'+
      '</div>'+
      '<div id="s-prev" class="prev"></div></div>'+
    '<div id="s-err" class="err" style="display:none"></div>'+
    '<button class="btn" id="btnAddScan">حفظ الزيارة</button></div>';
  out+='<div class="block"><h3>الزيارات</h3>'+scanList()+'</div>';
  out+='<div class="note">الصور بتتخزن على تليفونك بس، ومش بتطلع لأي مكان غير لما تبعتيها بنفسك.</div>';
  return out;
}
var pendingScanImg=null;
var scanImgCache={};
function scanSrc(v){
  if(!v) return '';
  if(v.img) return v.img;
  if(v.imgPath) return scanImgCache[v.imgPath]||'';
  return '';
}
function loadScanImages(){
  if(typeof Native==='undefined'||!Native||!Native.readScanImage) return;
  var changed=false;
  scans().forEach(function(v){
    if(v.imgPath&&!scanImgCache[v.imgPath]){
      try{var d=Native.readScanImage(v.imgPath); if(d){scanImgCache[v.imgPath]=d;changed=true;}}catch(e){}
    }
  });
  if(changed) render();
}

/* native camera/gallery result (MainActivity.onActivityResult) */
window.__picked=function(dataUrl){
  if(!dataUrl){return;}
  pendingScanImg=dataUrl;
  var p=document.getElementById('s-prev');
  if(p)p.innerHTML='<img src="'+pendingScanImg+'" alt="">';
};
function scanList(){
  var arr=scans();
  if(!arr.length) return '<div class="muted">لسه مفيش زيارات متسجلة.</div>';
  return arr.map(function(v,i){
    return '<div class="lrow"><div class="tx"><b>'+esc(v.note||'زيارة')+'</b><span>'+fmtDate(parseISO(v.d))+'</span></div>'+
      (scanSrc(v)?'<button class="thumb" data-scanimg="'+i+'"><img src="'+scanSrc(v)+'" alt=""></button>':'')+
      '<button class="del" data-scandel="'+i+'" aria-label="حذف">×</button></div>';
  }).join('');
}
function bindScans(){
  pendingScanImg=null;
  loadScanImages();
  function hook(id){
    var el=document.getElementById(id); if(!el)return;
    el.onchange=function(){
      var f=el.files&&el.files[0]; if(!f)return;
      var r=new FileReader();
      r.onload=function(){
        var im=new Image();
        im.onload=function(){
          var mx=900, w=im.width,h=im.height;
          if(w>mx||h>mx){var k=Math.min(mx/w,mx/h);w=Math.round(w*k);h=Math.round(h*k);}
          var cv=document.createElement('canvas');cv.width=w;cv.height=h;
          cv.getContext('2d').drawImage(im,0,0,w,h);
          pendingScanImg=cv.toDataURL('image/jpeg',0.82);
          var p=document.getElementById('s-prev');
          if(p)p.innerHTML='<img src="'+pendingScanImg+'" alt="">';
        };
        im.src=r.result;
      };
      r.readAsDataURL(f);
    };
  }
  hook('s-file'); hook('s-cam');
  var b=document.getElementById('btnAddScan');
  if(b)b.onclick=function(){
    var err=document.getElementById('s-err');
    var d=document.getElementById('s-date').value;
    var note=document.getElementById('s-note').value.trim();
    if(!d){err.textContent='اختاري التاريخ.';err.style.display='block';return;}
    if(!note&&!pendingScanImg){err.textContent='اكتبي ملاحظة أو ضيفي صورة.';err.style.display='block';return;}
    var rec={id:'s'+nowTs(),d:d,note:note,img:'',imgPath:''};
    if(pendingScanImg){
      var saved='';
      try{ if(typeof Native!=='undefined'&&Native&&Native.saveScanImage) saved=Native.saveScanImage(pendingScanImg,'scan-'+rec.id); }catch(e){}
      if(saved){ rec.imgPath=saved; scanImgCache[saved]=pendingScanImg; }
      else { rec.img=pendingScanImg; }
    }
    scans().unshift(rec);
    if(scans().length>40)scans().length=40;
    save();render();
  };
}
function scanDel(i){
  var v=scans()[i];
  if(v&&v.imgPath){ try{ if(typeof Native!=='undefined'&&Native&&Native.deleteScanImage) Native.deleteScanImage(v.imgPath); }catch(e){} delete scanImgCache[v.imgPath]; }
  scans().splice(i,1);save();render();
}
function showImg(src){
  var o=document.createElement('div');
  o.className='overlay';
  o.innerHTML='<img src="'+src+'" alt="">';
  o.onclick=function(){o.remove();};
  document.body.appendChild(o);
}

/* ================= doctor PDF ================= */
function viewPdf(){
  return '<div class="sub-head"><h1>ملف للدكتور</h1></div>'+
  '<div class="block"><h3>الملف فيه إيه</h3><ul>'+
    '<li>بيانات الحمل: الاسم، آخر دورة، السونار، الأسبوع الحالي، والموعد المتوقع.</li>'+
    '<li>كل قياسات الوزن والضغط اللي سجلتيها.</li>'+
    '<li>زيارات السونار والتحاليل وملاحظاتها.</li>'+
    '<li>أعراض الأسبوع الحالي من نفس مصدر التطبيق.</li></ul>'+
  '<div class="muted" style="margin-top:10px">ورقتين، وبيتولد على تليفونك.</div>'+
  '<button class="btn" id="btnPdf" style="margin-top:14px">اعملي الملف وشاركيه</button>'+
  '<div id="pdfMsg" class="muted" style="margin-top:10px;text-align:center"></div></div>'+
  '<div class="note">الملف ده ملخص اللي إنتي سجلتيه في التطبيق. مش تشخيص، ومش بديل عن كشف الطبيب.</div>';
}
function bindPdf(){
  var b=document.getElementById('btnPdf'); if(!b)return;
  b.onclick=function(){
    var msg=document.getElementById('pdfMsg');
    msg.textContent='بيتولد…';
    setTimeout(function(){
      try{
        var pages=pdfPages();
        var bin=buildPdf(pages);
        var b64=btoa(bin);
        if(nativeOk()){
          Native.shareFile(b64,'application/pdf','pregnancy-summary.pdf','ملف الحمل');
          msg.textContent='جاهز.';
        } else {
          var a=document.createElement('a');
          a.href='data:application/pdf;base64,'+b64; a.download='pregnancy-summary.pdf'; a.click();
          msg.textContent='اتنزل على الجهاز.';
        }
      }catch(e){ msg.textContent='حصلت مشكلة: '+e.message; }
    },50);
  };
}
function pdfBase(){
  var cv=document.createElement('canvas'); cv.width=1240; cv.height=1754;
  var ctx=cv.getContext('2d');
  ctx.direction='rtl'; ctx.textAlign='right';
  ctx.fillStyle='#FFFFFF'; ctx.fillRect(0,0,1240,1754);
  return {cv:cv,ctx:ctx};
}
function pdfHead(ctx,title,sub){
  ctx.fillStyle='#3B2A24'; ctx.font='800 54px Cairo'; ctx.fillText(title,1160,120);
  ctx.fillStyle='#A08A7E'; ctx.font='600 30px Cairo'; ctx.fillText(sub,1160,168);
  ctx.strokeStyle='#EADDD4'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(80,196); ctx.lineTo(1160,196); ctx.stroke();
}
function pdfRows(ctx,rows,y){
  ctx.font='600 30px Cairo';
  rows.forEach(function(r){
    ctx.fillStyle='#A08A7E'; ctx.textAlign='right'; ctx.fillText(r[0],1160,y);
    ctx.fillStyle='#3B2A24'; ctx.textAlign='left'; ctx.fillText(r[1],80,y);
    y+=54;
  });
  ctx.textAlign='right';
  return y;
}

/* ---- paginated doctor PDF: every row stays on the paper ---- */
function pdfPages(){
  var p=pdfBase(), ctx=p.ctx, pages=[];
  var w=curWeekNo(), e=edd();
  var Y_LIMIT=1560, FOOT=1690;
  var body=[];
  body.push({t:'h', v:'الوزن والضغط'});
  var wt=S.weights.slice(-40).map(function(x){return [fmtDate(parseISO(x.d)), num(x.kg,1)+' كجم'];});
  var bp=S.bps.slice(-40).map(function(x){return [fmtDate(parseISO(x.d)), num(x.s)+'/'+num(x.di)];});
  if(!wt.length&&!bp.length) body.push({t:'m', v:'مفيش قياسات متسجلة.'});
  if(wt.length){ body.push({t:'s', v:'الوزن'}); wt.forEach(function(r){body.push({t:'r', v:r});}); }
  if(bp.length){ body.push({t:'s', v:'الضغط'}); bp.forEach(function(r){body.push({t:'r', v:r});}); }
  var sc=(typeof scans==='function'?scans():[]).slice(0,20);
  if(sc.length){ body.push({t:'s', v:'السونار والتحاليل'}); sc.forEach(function(v){ body.push({t:'r', v:[fmtDate(parseISO(v.d)), String(v.note||'زيارة')]}); }); }

  var y=pdfHead(ctx,'ملف الحمل','متابعة الحمل · '+fmtDate(today()));
  y=pdfRows(ctx,[
    ['الاسم', S.name||'—'],
    ['الأسبوع الحالي', 'الأسبوع '+num(w)+' · اليوم '+num(dayInWeek())+' من ٧'],
    ['الموعد المتوقع', e?fmtDate(e):'—'],
    ['آخر دورة', S.lmp?fmtDate(parseISO(S.lmp)):'—'],
    ['السونار', S.scanDate?(fmtDate(parseISO(S.scanDate))+' · '+num(S.scanW||0)+' أسبوع '+num(S.scanD||0)+' يوم'):'—'],
    ['الدكتور', S.doctor||'—'],
    ['المستشفى', S.hospital||'—']
  ],270);
  y+=20;

  function flush(finished){
    pages.push({cv:p.cv});
    if(!finished){ p=pdfBase(); ctx=p.ctx; y=pdfHead(ctx,'ملف الحمل (تكملة)','متابعة الحمل · '+fmtDate(today())); }
  }
  for(var i=0;i<body.length;i++){
    var it=body[i], need=it.t==='r'?54:(it.t==='h'?110:46);
    if(y+need>Y_LIMIT){ flush(false); }
    if(it.t==='h'){ ctx.fillStyle='#3B2A24'; ctx.font='800 40px Cairo'; ctx.textAlign='right'; ctx.fillText(it.v,1160,y+50); y+=100; }
    else if(it.t==='s'){ ctx.fillStyle='#A08A7E'; ctx.font='700 28px Cairo'; ctx.textAlign='right'; ctx.fillText(it.v,1160,y); y+=46; }
    else if(it.t==='m'){ ctx.fillStyle='#A08A7E'; ctx.font='600 30px Cairo'; ctx.textAlign='right'; ctx.fillText(it.v,1160,y); y+=60; }
    else { y=pdfRows(ctx,[it.v],y); }
  }
  flush(false);
  var d=weekObj(w);
  if(d&&d.symptoms_ar&&d.symptoms_ar.length){
    ctx.fillStyle='#3B2A24'; ctx.font='800 36px Cairo'; ctx.textAlign='right';
    ctx.fillText('أعراض الأسبوع '+num(w),1160,y+40); y+=80;
    d.symptoms_ar.slice(0,8).forEach(function(s){
      if(y>Y_LIMIT){ flush(false); }
      ctx.fillStyle='#3B2A24'; ctx.font='600 28px Cairo'; ctx.textAlign='right';
      wrapText(ctx, String(s), 1160, y, 1060, 40); y+=80;
    });
  }
  var total=pages.length;
  for(var k=0;k<pages.length;k++){
    var c=pages[k].cv.getContext('2d');
    c.fillStyle='#A08A7E'; c.font='600 24px Cairo'; c.textAlign='right';
    c.fillText('صفحة '+num(k+1)+' من '+num(total)+' · اللي سجلته بنفسها في التطبيق',1160,FOOT);
  }
  return pages;
}
function wrapText(ctx,text,x,y,maxW,lh){
  var words=String(text).split(' '), line='';
  for(var i=0;i<words.length;i++){
    var test=line?line+' '+words[i]:words[i];
    if(ctx.measureText(test).width>maxW&&line){ ctx.fillText(line,x,y); y+=lh; line=words[i]; }
    else line=test;
  }
  if(line) ctx.fillText(line,x,y);
  return y;
}
function pdfPage1(){
  var p=pdfBase(), ctx=p.ctx;
  var w=curWeekNo(), e=edd();
  pdfHead(ctx,'ملف الحمل','متابعة الحمل · '+fmtDate(today()));
  var rows=[
    ['الاسم', S.name||'—'],
    ['الأسبوع الحالي', 'الأسبوع '+num(w)+' · اليوم '+num(dayInWeek())+' من ٧'],
    ['الموعد المتوقع', e?fmtDate(e):'—'],
    ['آخر دورة', S.lmp?fmtDate(parseISO(S.lmp)):'—'],
    ['السونار', S.scanDate?(fmtDate(parseISO(S.scanDate))+' · '+num(S.scanW||0)+' أسبوع '+num(S.scanD||0)+' يوم'):'—'],
    ['الدكتور', S.doctor||'—'],
    ['المستشفى', S.hospital||'—']
  ];
  var y=pdfRows(ctx,rows,270);
  y+=20;
  ctx.fillStyle='#3B2A24'; ctx.font='800 40px Cairo'; ctx.fillText('الوزن والضغط',1160,y+50);
  y+=100;
  var wt=S.weights.slice(-14).map(function(x){return [fmtDate(parseISO(x.d)), num(x.kg,1)+' كجم'];});
  var bp=S.bps.slice(-14).map(function(x){return [fmtDate(parseISO(x.d)), num(x.s)+'/'+num(x.di)];});
  if(!wt.length&&!bp.length){
    ctx.fillStyle='#A08A7E'; ctx.font='600 30px Cairo'; ctx.fillText('مفيش قياسات متسجلة.',1160,y); y+=60;
  }
  if(wt.length){ ctx.fillStyle='#A08A7E'; ctx.font='700 28px Cairo'; ctx.fillText('الوزن',1160,y); y+=46; y=pdfRows(ctx,wt,y); }
  if(bp.length){ ctx.fillStyle='#A08A7E'; ctx.font='700 28px Cairo'; ctx.fillText('الضغط',1160,y); y+=46; y=pdfRows(ctx,bp,y); }
  ctx.fillStyle='#A08A7E'; ctx.font='600 24px Cairo';
  ctx.fillText('صفحة ١ من ٢ · اللي سجلته بنفسها في التطبيق',1160,1700);
  return {cv:p.cv};
}
function pdfPage2(){
  var p=pdfBase(), ctx=p.ctx;
  pdfHead(ctx,'الزيارات والأعراض','صفحة ٢ من ٢');
  var y=280;
  ctx.fillStyle='#3B2A24'; ctx.font='800 40px Cairo'; ctx.fillText('زيارات السونار والتحاليل',1160,y); y+=70;
  var arr=scans();
  if(!arr.length){
    ctx.fillStyle='#A08A7E'; ctx.font='600 30px Cairo'; ctx.fillText('مفيش زيارات متسجلة.',1160,y); y+=60;
  } else {
    arr.slice(0,12).forEach(function(v){
      ctx.fillStyle='#3B2A24'; ctx.font='700 30px Cairo'; ctx.fillText(esc(v.note||'زيارة'),1160,y);
      ctx.fillStyle='#A08A7E'; ctx.font='600 26px Cairo'; ctx.fillText(fmtDate(parseISO(v.d)),1160,y+38);
      y+=96;
    });
  }
  y+=20;
  ctx.fillStyle='#3B2A24'; ctx.font='800 40px Cairo'; ctx.fillText('أعراض الأسبوع '+num(curWeekNo()),1160,y); y+=64;
  var d=weekObj(curWeekNo());
  ctx.font='600 28px Cairo'; ctx.fillStyle='#3B2A24';
  (d.symptoms_ar||[]).slice(0,8).forEach(function(s){
    wrapText(ctx,'• '+s,1160,y,1080,42); y+=42*Math.ceil(ctx.measureText('• '+s).width/1080)+18;
  });
  ctx.fillStyle='#A08A7E'; ctx.font='600 24px Cairo';
  ctx.fillText('الأعراض دي من نفس مصدر بيانات التطبيق، مش تشخيص.',1160,1700);
  return {cv:p.cv};
}
function wrapText(ctx,text,x,y,maxW,lh){
  var words=String(text).split(' '), line='', yy=y;
  for(var i=0;i<words.length;i++){
    var t=line?line+' '+words[i]:words[i];
    if(ctx.measureText(t).width>maxW&&line){ctx.fillText(line,x,yy);line=words[i];yy+=lh;}
    else line=t;
  }
  if(line)ctx.fillText(line,x,yy);
  return yy;
}
function jpegBin(cv,q){
  var d=cv.toDataURL('image/jpeg',q||0.86);
  var bin=atob(d.split(',')[1]);
  return bin;
}
function buildPdf(pages){
  var out='%PDF-1.4\n';
  var offsets=[];
  function obj(n,body){offsets[n]=out.length;out+=n+' 0 obj\n'+body+'\nendobj\n';}
  var kids=[];
  var n=3;
  var pageObjs=[];
  pages.forEach(function(p){
    var jpg=jpegBin(p.cv);
    var pageNo=n, contNo=n+1, imgNo=n+2;
    pageObjs.push({page:pageNo,cont:contNo,img:imgNo,jpg:jpg,w:p.cv.width,h:p.cv.height});
    kids.push(pageNo+' 0 R');
    n+=3;
  });
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+pages.length+' >>');
  pageObjs.forEach(function(p){
    obj(p.page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 '+p.img+' 0 R >> >> /Contents '+p.cont+' 0 R >>');
    var stream='q 595 0 0 842 0 0 cm /Im0 Do Q';
    obj(p.cont,'<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
    obj(p.img,'<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpg.length+' >>\nstream\n'+p.jpg+'\nendstream');
  });
  var maxObj=n-1;
  var xref=out.length;
  out+='xref\n0 '+(maxObj+1)+'\n0000000000 65535 f \n';
  for(var i=1;i<=maxObj;i++){
    var off=offsets[i]||0;
    out+=('0000000000'+off).slice(-10)+' 00000 n \n';
  }
  out+='trailer\n<< /Size '+(maxObj+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return out;
}

/* ================= recommended weight (IOM 2009) ================= */
var IOM=[
  {max:18.5,name:'نقص وزن',min:12.5,maxg:18,rlo:0.44,rhi:0.58},
  {max:25,name:'وزن طبيعي',min:11.5,maxg:16,rlo:0.35,rhi:0.50},
  {max:30,name:'زيادة وزن',min:7,maxg:11.5,rlo:0.23,rhi:0.33},
  {max:99,name:'سمنة',min:5,maxg:9,rlo:0.17,rhi:0.27}
];
function bmiInfo(){
  var h=parseFloat(S.heightCm||0), w0=parseFloat(S.preWeight||0);
  if(!h||!w0) return null;
  var bmi=w0/Math.pow(h/100,2);
  var cat=IOM.filter(function(c){return bmi<c.max;})[0]||IOM[3];
  return {bmi:bmi,cat:cat};
}
function gainRange(week){
  var info=bmiInfo(); if(!info)return null;
  var c=info.cat;
  if(week<=13) return {lo:0.5,hi:2.0,total:[c.min,c.maxg],cat:c,bmi:info.bmi};
  var k=week-13;
  return {lo:+(0.5+c.rlo*k).toFixed(1),hi:+(2.0+c.rhi*k).toFixed(1),total:[c.min,c.maxg],cat:c,bmi:info.bmi};
}
function gainCard(){
  var info=bmiInfo();
  if(!info) return '<div class="block"><h3>الزيادة الصحية في الوزن</h3>'+
    '<div class="muted">عشان نحسب الزيادة الصحية، محتاجين وزنك وطولك قبل الحمل. حطيهم في الإعدادات وهنحسبها على طول.</div>'+
    '<button class="btn ghost" style="margin-top:12px" data-go="settings">افتحي الإعدادات</button></div>';
  var lw=S.weights.length?S.weights[S.weights.length-1]:null;
  var wAt=lw?weekAtDate(lw.d):null;
  var g=gainRange(wAt||curWeekNo());
  var gain=lw?(lw.kg-parseFloat(S.preWeight)):null;
  var status='', cls='';
  if(gain!==null){
    if(gain<g.lo){status='أقل من المدى';cls='warn';}
    else if(gain>g.hi){status='أعلى من المدى';cls='warn';}
    else {status='داخل المدى';cls='ok';}
  }
  var out='<div class="block"><h3 style="display:flex;justify-content:space-between"><span>الزيادة الصحية في الوزن</span>'+
    (status?'<span class="tag '+cls+'">'+status+'</span>':'')+'</h3>'+
    '<div class="stats" style="margin-bottom:8px">'+
      '<div class="stat"><b>'+num(info.bmi,1)+'</b><span>مؤشر كتلة الجسم</span><small>'+esc(g.cat.name)+' قبل الحمل</small></div>'+
      '<div class="stat"><b>'+(gain!==null?num(gain,1)+' كجم':'—')+'</b><span>الزيادة الحالية</span><small>'+(lw?'آخر وزن '+num(lw.kg,1)+(wAt?' · أسبوع '+num(wAt):''):'لسه مفيش وزن')+'</small></div></div>'+
    '<p>مؤشر كتلة الجسم (BMI) نسبة وزنك لطولك، وبيقول إنتي في أنهي فئة وزن. على أساسه الزيادة المناسبة ليكي في الأسبوع '+num(curWeekNo())+' بين <b>'+num(g.lo,1)+' و'+num(g.hi,1)+' كجم</b>، وإجمالي الحمل كله بين <b>'+num(g.total[0],1)+' و'+num(g.total[1],1)+' كجم</b>.</p>'+
    '<div class="src">IOM 2009 (عبر ACOG Committee Opinion 548) — <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6434527/" target="_blank" dir="ltr">table 1</a>. المدى تقديري، ودكتورك ممكن يعدّله حسب حالتك.</div></div>';
  return out;
}

