window.STAGE_MAP={"sperm":"stages/stage-sperm.jpg","egg":"stages/stage-egg.jpg","blast":"stages/stage-blastocyst.jpg","implant":"stages/stage-implant.jpg","s06":"stages/stage-06.jpg","s09":"stages/stage-09.jpg","s11":"stages/stage-11.jpg","s13":"stages/stage-13.jpg","s17":"stages/stage-17.jpg","s20":"stages/stage-20.jpg","s24":"stages/stage-24.jpg","s30":"stages/stage-30.jpg","s34":"stages/stage-34.jpg"};
window.STAGE_NAME={"sperm":"نطفة","egg":"بويضة وقت التلقيح","blast":"بلاستوسيست","implant":"انغراس في بطانة الرحم","s06":"جنين ٦ أسابيع","s09":"جنين ٩ أسابيع","s11":"جنين ١١ أسبوع","s13":"جنين ١٣ أسبوع","s17":"جنين ١٧ أسبوع","s20":"جنين ٢٠ أسبوع","s24":"جنين ٢٤ أسبوع","s30":"جنين ٣٠ أسبوع","s34":"جنين ٣٤ أسبوع"};
window.stageOf=function(n){
  n=+n;
  if(!(n>=1&&n<=40))return null;
  if(n===1)return 'sperm';
  if(n===2)return 'egg';
  if(n===3)return 'blast';
  if(n===4)return 'implant';
  if(n<=8)return 's06';
  if(n<=10)return 's09';
  if(n<=12)return 's11';
  if(n<=16)return 's13';
  if(n<=19)return 's17';
  if(n<=23)return 's20';
  if(n<=29)return 's24';
  if(n<=33)return 's30';
  return 's34';
};
/* size of the picture inside the card, from the week's real CRL length */
window.STAGE_SCALE_MIN=0.42; window.STAGE_SCALE_MAX=1.0; window.STAGE_L_MIN=2; window.STAGE_L_MAX=512;
window.stageScale=function(n){
  var weeks=(window.PREG_DATA&&window.PREG_DATA.weeks)||[], e=null;
  for(var i=0;i<weeks.length;i++){if(weeks[i].week===+n){e=weeks[i];break;}}
  var L=(e&&e.length_mm)?e.length_mm:null;
  if(!L) return 0.72;
  var t=Math.log(L/window.STAGE_L_MIN)/Math.log(window.STAGE_L_MAX/window.STAGE_L_MIN);
  t=Math.max(0,Math.min(1,t));
  return window.STAGE_SCALE_MIN+(window.STAGE_SCALE_MAX-window.STAGE_SCALE_MIN)*t;
};
