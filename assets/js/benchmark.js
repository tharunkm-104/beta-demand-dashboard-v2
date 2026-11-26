/* BA Check tab: compares the StepStone view with BA data.
   Reads data/germany/ba-benchmark.json (built by scripts/build-ba-benchmark.py).
   If that file is missing the tab shows how to create it; nothing else in the dashboard depends on it. */
(function(){
  var KEY = { healthcare:'Healthcare', hospitality:'Hospitality', construction:'Construction', logistics:'Logistics & Transport' };
  var TEAL='#0F5B5A', ORG='#9A4D00', GREY='#5F6F6D';
  var BA=null;
  var f1 = function(x){ return (+x).toFixed(1); };
  var esc = function(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); };
  function load(){
    if (BA) return Promise.resolve(BA);
    return fetch('data/germany/ba-benchmark.json').then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(j){ BA=j; return j; });
  }
  function badge(gap){ var c = gap<15?['Close match','#1E6B3F']:gap<30?['Partly matches','#7A5200']:['Weak match','#A32A2A'];
    return '<span class="ux-badge" style="background:'+c[1]+'">'+c[0]+'</span>'; }
  function card(id,title,take,src,extra){
    return '<div class="card card-t" style="margin-top:14px"><div class="card-head">'+title+(extra||'')+'</div>'+
      '<div class="ux-take">'+take+'</div><div class="card-body"><div id="'+id+'" style="min-height:300px"></div></div>'+
      '<div class="ux-src">'+src+'</div></div>';
  }
  function kpiCard(val,lbl,sub,col){
    return '<div class="kpi-card"><div class="kpi-accent" style="background:'+col+'"></div><div class="kpi-body"><div class="kpi-val">'+val+'</div><div class="kpi-lbl">'+lbl+'</div><div class="kpi-sub">'+sub+'</div></div></div>';
  }
  var M='Source: BA registered vacancies, 15 Jun 2026 (same month as the StepStone scrape). ';
  var L='Source: BA Jobb&ouml;rse postings, 20 Nov 2026 (not time-matched). ';
  function empty(msg){ document.getElementById('tab-ba').innerHTML='<div class="ux-empty">'+msg+'</div>'; }

  function paint(){
    var el=document.getElementById('tab-ba'), name=KEY[APP.sector.id], s=BA.sectors && BA.sectors[name];
    if(!s){ empty('No BA benchmark for this sector yet.'); return; }
    var occ=(s.occ3||[]).map(function(d){ return {n:d.name,g:d.ss_sh-d.ba_sh}; });
    var dis=(s.occ3||[]).reduce(function(a,d){ return a+Math.abs(d.ss_sh-d.ba_sh); },0)/2;
    var st=(s.states||[]).filter(function(d){ return d.idx!=null && String(d.state).indexOf('Unknown')<0; });
    var sdis=st.reduce(function(a,d){ return a+Math.abs(d.ss_sh-d.ba_sh); },0)/2;
    var mm=s.ba_may? (s.ba_jun/s.ba_may-1)*100 : null;
    el.innerHTML=
      '<div class="kpi-row">'+
        kpiCard('1 : '+Math.round(s.vol.ba/s.vol.ss),'BA vacancies per StepStone posting',s.vol.ba.toLocaleString()+' BA vs '+s.vol.ss.toLocaleString()+' StepStone',TEAL)+
        (mm==null?'':kpiCard((mm>=0?'+':'')+f1(mm)+'%','BA vacancies, May to June',s.ba_may.toLocaleString()+' to '+s.ba_jun.toLocaleString(),ORG))+
        kpiCard((s.unemp/s.ba_jun).toFixed(1),'Unemployed per BA vacancy','Higher means more local candidates',TEAL)+
        kpiCard(Math.round(dis)+'%','Occupation mix gap vs BA','Share of postings that would need to move',ORG)+
      '</div>'+
      card('ba-c1','Where does StepStone match BA?','Each sector as a share of the four-sector total.',M)+
      card('ba-c2','What is hired? Occupation gaps',name+': StepStone share minus BA share, in points. Teal = StepStone over-represents, orange = under-represents.',M,badge(dis))+
      card('ba-c3','How long does it take to fill?','Days a BA vacancy stays open, largest occupations. Dark bars are hard to fill.',M+'Hard to fill = 60% or more open over 3 months, or shortage score 2.0 and above.')+
      card('ba-c4','Where? State representation','1.0 = same share as BA. Above 1 = StepStone over-represents the state.',M,badge(sdis))+
      card('ba-c5','Requirements: German level','Share of postings by German level named.',L)+
      card('ba-c6','Who hires? Employer types','Largest employer types in each source.',L)+
      '<div class="card card-b" style="margin-top:14px"><div class="card-head">Visa and relocation signals in posting text</div><div class="tbl-wrap" id="ba-visa"></div><div class="ux-src">'+L+'BA figures come from a text sample.</div></div>';
    var names=Object.keys(BA.sectors), tS=0,tB=0; names.forEach(function(k){ tS+=BA.sectors[k].vol.ss; tB+=BA.sectors[k].vol.ba; });
    var lab=names.map(function(k){ return k===name?k+' (this sector)':k; });
    drawChart('ba-c1',[
      {type:'bar',name:'StepStone',x:lab,y:names.map(function(k){return BA.sectors[k].vol.ss/tS*100;}),marker:{color:TEAL},text:names.map(function(k){return f1(BA.sectors[k].vol.ss/tS*100)+'%';}),textposition:'outside'},
      {type:'bar',name:'BA registered',x:lab,y:names.map(function(k){return BA.sectors[k].vol.ba/tB*100;}),marker:{color:ORG},text:names.map(function(k){return f1(BA.sectors[k].vol.ba/tB*100)+'%';}),textposition:'outside'}],
      {barmode:'group',yaxis:{title:'% of four sectors',rangemode:'tozero'},legend:{orientation:'h',y:1.12},margin:{t:30,l:50,r:10,b:90}});
    occ.sort(function(a,b){ return Math.abs(b.g)-Math.abs(a.g); }); occ=occ.slice(0,8).sort(function(a,b){ return a.g-b.g; });
    drawChart('ba-c2',[{type:'bar',orientation:'h',y:occ.map(function(d){return d.n.length>38?d.n.slice(0,36)+'...':d.n;}),x:occ.map(function(d){return d.g;}),
      marker:{color:occ.map(function(d){return d.g>=0?TEAL:ORG;})},text:occ.map(function(d){return (d.g>0?'+':'')+f1(d.g);}),textposition:'outside',hovertemplate:'%{y}: %{x:.1f} pts<extra></extra>'}],
      {xaxis:{title:'points',zeroline:true},margin:{t:10,l:230,r:40,b:50}});
    var o4=(s.occ4||[]).filter(function(d){ return d.days!=null; }).slice(0,10).reverse();
    drawChart('ba-c3',[{type:'bar',orientation:'h',y:o4.map(function(d){return d.title+(d.upv!=null?' ('+d.upv+' unemployed per vacancy)':'');}),x:o4.map(function(d){return d.days;}),
      marker:{color:o4.map(function(d){return d.hard?TEAL:GREY;})},text:o4.map(function(d){return Math.round(d.days)+' days, '+Math.round(d.gt3)+'% over 3 mo'+(d.hard?' · hard to fill':'');}),textposition:'outside',cliponaxis:false}],
      {xaxis:{title:'days to fill',range:[0,Math.max.apply(null,o4.map(function(d){return d.days;}).concat([1]))*1.7]},margin:{t:10,l:330,r:20,b:50}});
    st.sort(function(a,b){ return a.idx-b.idx; });
    drawChart('ba-c4',[{type:'bar',orientation:'h',y:st.map(function(d){return d.state;}),x:st.map(function(d){return d.idx;}),marker:{color:st.map(function(d){return d.idx>=1?TEAL:ORG;})},text:st.map(function(d){return d.idx.toFixed(2);}),textposition:'outside',cliponaxis:false}],
      {xaxis:{title:'StepStone share / BA share'},shapes:[{type:'line',x0:1,x1:1,y0:-.5,y1:st.length-.5,line:{color:'#333',dash:'dot',width:1.5}}],margin:{t:10,l:170,r:30,b:50},height:Math.max(320,st.length*24+60)});
    var lv=(s.lang||[]).filter(function(d){ return d.lvl!=='Not stated'; }), pal=['#C9DCDA','#9CC3BF','#5E9A96','#0F5B5A','#9A4D00','#6B3300','#5F6F6D','#999'];
    drawChart('ba-c5',lv.map(function(d,i){ return {type:'bar',orientation:'h',name:d.lvl,y:['StepStone','BA live'],x:[d.ss_sh,d.ba_sh],marker:{color:pal[i%pal.length]},text:[d.ss_sh>=3?f1(d.ss_sh):'',d.ba_sh>=3?f1(d.ba_sh):''],textposition:'inside'}; }),
      {barmode:'stack',xaxis:{title:'% of postings (rest: no German level stated)',range:[0,60]},legend:{orientation:'h',y:-.35},margin:{t:10,l:90,r:10,b:90},height:300});
    var em=(s.emp||[]).filter(function(d){ return !/^(other|not specified)/i.test(d.type); }).sort(function(a,b){ return Math.max(a.ss_sh,a.live_sh)-Math.max(b.ss_sh,b.live_sh); }).slice(-8);
    drawChart('ba-c6',[{type:'bar',orientation:'h',name:'StepStone',y:em.map(function(d){return d.type;}),x:em.map(function(d){return d.ss_sh;}),marker:{color:TEAL}},
      {type:'bar',orientation:'h',name:'BA live',y:em.map(function(d){return d.type;}),x:em.map(function(d){return d.live_sh;}),marker:{color:ORG}}],
      {barmode:'group',xaxis:{title:'% of postings'},legend:{orientation:'h',y:-.2},margin:{t:10,l:200,r:10,b:80},height:420});
    var t='<table class="data-tbl"><thead><tr><th>Signal</th><th>StepStone, share of postings</th><th>BA, share of postings</th></tr></thead><tbody>';
    (s.visa||[]).forEach(function(r){ var a=r['StepStone share %'], b=r['BA sample share %'];
      t+='<tr><td>'+esc(r['Signal in the posting text'])+'</td><td>'+(a!=null?a+'%':'')+'</td><td>'+(b!=null?b+'%':'')+'</td></tr>'; });
    document.getElementById('ba-visa').innerHTML=t+'</tbody></table>';
  }
  window.renderBAValidation=function(){
    var el=document.getElementById('tab-ba'); if(!el) return;
    el.innerHTML='<div class="ux-empty"><div class="ux-progress"><i></i></div><div class="ux-progress-lbl">Loading BA benchmark…</div></div>';
    load().then(paint).catch(function(e){
      console.warn('BA benchmark not loaded', e);
      empty('<b>BA benchmark data not found.</b><br>This tab compares StepStone with official BA figures. Build the data file once with '+
        '<code>python scripts/build-ba-benchmark.py &lt;comparison-workbook.xlsx&gt;</code> and place <code>data/germany/ba-benchmark.json</code> in the repo. Nothing else in the dashboard needs it.');
    });
  };
})();
