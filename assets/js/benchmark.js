/* Insights tab: sets this StepStone snapshot against official statistics from the
   Federal Employment Agency (Bundesagentur für Arbeit, BA). It answers how
   representative the postings are, how long vacancies take to fill, where demand
   sits, what German level is asked and who hires.
   Reads data/germany/ba-benchmark.json (built by scripts/build-ba-benchmark.py).
   If that file is missing the tab says so; nothing else in the dashboard depends on it.

   Colour rules for this tab (one meaning per colour):
     teal   = StepStone postings      burnt orange = BA figures
     red    = hard to fill            grey         = not hard to fill / not stated
     plum ramp (CEFR_COL, chart-kit.js) = German level, light A1 to dark C2;
     a hatched bar = level implied by the wording, not stated outright        */
(function(){
  var KEY = { healthcare:'Healthcare', hospitality:'Hospitality', construction:'Construction', logistics:'Logistics & Transport' };
  var SS='#0F5B5A', BA_C='#9A4D00';               /* the source pair */
  var KPI='#1A7B7A';                               /* neutral accent: KPI cards are not source-coded */
  var HARD='#B23A2E', NOT_HARD='#A9B6B4', NOT_STATED='#9AA5A3';
  var BA=null;
  var f1 = function(x){ return (+x).toFixed(1); };
  var esc = function(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); };
  var canSetup = function(){ return typeof GATI_ACCESS==='undefined' ? false : GATI_ACCESS.can('diagnostics.setup'); };
  function load(){
    if (BA) return Promise.resolve(BA);
    return fetch('data/germany/ba-benchmark.json').then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(j){ BA=j; return j; });
  }
  function host(){ return document.getElementById('tab-insights'); }
  function badge(gap){ var c = gap<15?['Close match','#1E6B3F']:gap<30?['Partly matches','#7A5200']:['Weak match','#A32A2A'];
    return '<span class="ux-badge" style="background:'+c[1]+'">'+c[0]+'</span>'; }
  function leg(items){ return '<div class="ux-leg">'+items.map(function(i){ return '<span><i style="background:'+i[0]+'"></i>'+i[1]+'</span>'; }).join('')+'</div>'; }
  var SRC_LEG = leg([[SS,'StepStone postings'],[BA_C,'BA registered vacancies']]);
  function card(id,title,take,src,extra,legend){
    return '<div class="card card-t" style="margin-top:14px"><div class="card-head">'+title+(extra||'')+'</div>'+
      '<div class="ux-take">'+take+'</div>'+(legend||'')+'<div class="card-body"><div id="'+id+'" style="min-height:300px"></div></div>'+
      '<div class="ux-src">'+src+'</div></div>';
  }
  function card2(a,b,title,take,src,extra,legend,subA,subB){
    return '<div class="card card-t" style="margin-top:14px"><div class="card-head">'+title+(extra||'')+'</div>'+
      '<div class="ux-take">'+take+'</div>'+(legend||'')+'<div class="ux-split"><div><div class="ux-sub">'+subA+'</div><div id="'+a+'"></div></div>'+
      '<div><div class="ux-sub">'+subB+'</div><div id="'+b+'"></div></div></div><div class="ux-src">'+src+'</div></div>';
  }
  function kpiCard(val,lbl,sub){
    return '<div class="kpi-card"><div class="kpi-accent" style="background:'+KPI+'"></div><div class="kpi-body"><div class="kpi-val">'+val+'</div><div class="kpi-lbl">'+lbl+'</div><div class="kpi-sub">'+sub+'</div></div></div>';
  }
  /* "B2 (implied)" -> { lvl:'B2', implied:true }; anything else without a CEFR code -> not stated */
  function level(lbl){
    var m = /^(A1|A2|B1|B2|C1|C2)( \(implied\))?$/.exec(String(lbl));
    return m ? { lvl:m[1], implied:!!m[2] } : { lvl:null, implied:false };
  }
  function levelColor(lbl){ var l=level(lbl); return l.lvl ? CEFR_COL[l.lvl] : NOT_STATED; }
  var HATCH = { shape:'/', fgcolor:'rgba(255,255,255,.7)', size:6, solidity:0.35 };
  var M='Source: BA registered vacancies, 15 Jun 2026 (same month as the StepStone scrape). ';
  var L='Source: BA Jobb&ouml;rse postings, 20 Nov 2026 (not time-matched). ';
  function empty(msg){ host().innerHTML='<div class="ux-empty">'+msg+'</div>'; }
  var INTRO = '<div class="insight-box"><b>How does this snapshot compare with official figures?</b> '+
    'These insights set the StepStone postings against Federal Employment Agency (BA) statistics: how representative the postings are, '+
    'how long vacancies take to fill, where demand sits, what German level is asked for and who hires. The header filters do not apply here.</div>';

  function paint(){
    var el=host(), name=KEY[APP.sector.id], s=BA.sectors && BA.sectors[name];
    if(!s){ empty('Official comparison figures for this sector are not available yet.'); return; }
    var dis=(s.occ3||[]).reduce(function(a,d){ return a+Math.abs(d.ss_sh-d.ba_sh); },0)/2;
    var st=(s.states||[]).filter(function(d){ return d.idx!=null && String(d.state).indexOf('Unknown')<0; });
    var sdis=st.reduce(function(a,d){ return a+Math.abs(d.ss_sh-d.ba_sh); },0)/2;
    var mm=s.ba_may? (s.ba_jun/s.ba_may-1)*100 : null;

    /* German level legend: one swatch per level present, a hatch sample, and "not stated" */
    var lv=(s.lang||[]).filter(function(d){ return d.lvl!=='Not stated' && ((d.ss_sh||0)+(d.ba_sh||0))>0; });
    var lvSeen={}, anyImplied=false, anyUnstated=false;
    lv.forEach(function(d){ var l=level(d.lvl); if(l.lvl) lvSeen[l.lvl]=1; else anyUnstated=true; if(l.implied) anyImplied=true; });
    var lvLeg='<div class="ux-leg">'+['A1','A2','B1','B2','C1','C2'].filter(function(k){ return lvSeen[k]; })
        .map(function(k){ return '<span><i style="background:'+CEFR_COL[k]+'"></i>'+k+'</span>'; }).join('')+
      (anyImplied?'<span><i class="ux-hatch"></i>Level implied, not stated</span>':'')+
      (anyUnstated?'<span><i style="background:'+NOT_STATED+'"></i>German required, level not stated</span>':'')+'</div>';

    el.innerHTML= INTRO +
      '<div class="kpi-row">'+
        kpiCard(Math.round(s.vol.ba/s.vol.ss)+' : 1','BA vacancies for every 1 StepStone posting',s.vol.ba.toLocaleString()+' BA vs '+s.vol.ss.toLocaleString()+' StepStone')+
        (mm==null?'':kpiCard((mm>=0?'+':'')+f1(mm)+'%','BA vacancies, May to June',s.ba_may.toLocaleString()+' to '+s.ba_jun.toLocaleString()))+
        kpiCard((s.unemp/s.ba_jun).toFixed(1),'Unemployed per BA vacancy','Higher means more local candidates')+
        kpiCard(Math.round(dis)+'%','Occupation mix gap vs BA','Share of postings that would need to move')+
      '</div>'+
      card('ba-c3','How long does it take to fill?','Days a BA vacancy stays open, largest occupations.',M+'Hard to fill = 60% or more of vacancies open over 3 months, or BA shortage score 2.0 or higher.','',leg([[HARD,'Hard to fill'],[NOT_HARD,'Not hard to fill']]))+
      card('ba-c1','How representative is StepStone?','Each sector as a share of the four-sector total, in each source.',M,'',SRC_LEG)+
      card2('ba-c2a','ba-c2b','What is hired? Top 5 roles','Largest occupation groups in each source, as a share of the sector.',M,badge(dis),SRC_LEG,'StepStone: top 5 roles','BA: top 5 roles')+
      card2('ba-c4a','ba-c4b','Where? All states, ranked','Share of postings (StepStone) and of registered vacancies (BA) in each state.',M,badge(sdis),SRC_LEG,'StepStone: share of postings','BA: share of vacancies')+
      card('ba-c5','Requirements: German level','Share of postings by German level named.',L,'',lvLeg)+
      card('ba-c6','Who hires? Employer types','Largest employer types in each source.',L,'',leg([[SS,'StepStone postings'],[BA_C,'BA live postings']]))+
      '<div class="card card-b" style="margin-top:14px"><div class="card-head">Visa and relocation signals in posting text</div><div class="tbl-wrap" id="ba-visa"></div><div class="ux-src">'+L+'BA figures come from a text sample. The Requirements tab carries the full, filterable visa analysis.</div></div>';

    var wrap=function(t,n){ var o=[],l=''; String(t).split(' ').forEach(function(w){ if((l+' '+w).trim().length>n){ o.push(l); l=w; } else l=(l+' '+w).trim(); }); o.push(l); return o.join('<br>'); };

    /* time to fill */
    var o4=(s.occ4||[]).filter(function(d){ return d.days!=null; }).slice(0,10).reverse();
    drawChart('ba-c3',[{type:'bar',orientation:'h',y:o4.map(function(d){return wrap(d.title,34);}),x:o4.map(function(d){return d.days;}),
      customdata:o4.map(function(d){return [d.title,Math.round(d.gt3),d.upv!=null?d.upv:'n/a',d.hard?'Hard to fill':'Not hard to fill'];}),
      marker:{color:o4.map(function(d){return d.hard?HARD:NOT_HARD;})},text:o4.map(function(d){return Math.round(d.days)+' days';}),textposition:'outside',cliponaxis:false,
      hovertemplate:'%{customdata[0]}<br>%{x:.0f} days to fill<br>%{customdata[1]}% of vacancies open over 3 months<br>%{customdata[2]} unemployed per vacancy<br>%{customdata[3]}<extra></extra>'}],
      {showlegend:false,xaxis:{title:'days to fill',range:[0,Math.max.apply(null,o4.map(function(d){return d.days;}).concat([1]))*1.25]},margin:{t:10,l:250,r:20,b:50},height:460});

    /* representativeness */
    var names=Object.keys(BA.sectors), tS=0,tB=0; names.forEach(function(k){ tS+=BA.sectors[k].vol.ss; tB+=BA.sectors[k].vol.ba; });
    var lab=names.map(function(k){ return k===name?'<b>'+k+'</b><br>(this sector)':k; });
    var sh=function(k,t){ return names.map(function(n){ return BA.sectors[n].vol[k]/t*100; }); };
    drawChart('ba-c1',[
      {type:'bar',name:'StepStone postings',x:lab,y:sh('ss',tS),marker:{color:SS},text:sh('ss',tS).map(function(v){return f1(v)+'%';}),textposition:'outside',hovertemplate:'%{x}<br>%{y:.1f}% of StepStone postings (four sectors)<extra></extra>'},
      {type:'bar',name:'BA registered vacancies',x:lab,y:sh('ba',tB),marker:{color:BA_C},text:sh('ba',tB).map(function(v){return f1(v)+'%';}),textposition:'outside',hovertemplate:'%{x}<br>%{y:.1f}% of BA registered vacancies (four sectors)<extra></extra>'}],
      {barmode:'group',showlegend:false,yaxis:{title:'% of four-sector total',rangemode:'tozero'},margin:{t:30,l:50,r:10,b:90}});

    /* what is hired */
    var top5=function(k){ return (s.occ3||[]).filter(function(d){ return isFinite(d[k]); }).slice().sort(function(a,b){ return a[k]-b[k]; }).slice(-5); };
    var occBars=function(id,k,col,who){ var r=top5(k), mx=Math.max.apply(null,r.map(function(d){return d[k];}).concat([1]));
      drawChart(id,[{type:'bar',orientation:'h',y:r.map(function(d){return wrap(d.name,26);}),x:r.map(function(d){return d[k];}),customdata:r.map(function(d){return [d.name];}),
        marker:{color:col},text:r.map(function(d){return f1(d[k])+'%';}),textposition:'outside',cliponaxis:false,hovertemplate:'%{customdata[0]}<br>%{x:.1f}% of '+who+'<extra></extra>'}],
        {showlegend:false,xaxis:{title:'% of '+who,range:[0,mx*1.3]},margin:{t:10,l:190,r:20,b:50},height:360}); };
    occBars('ba-c2a','ss_sh',SS,'StepStone postings'); occBars('ba-c2b','ba_sh',BA_C,'BA registered vacancies');

    /* where */
    var sts=(s.states||[]).filter(function(d){ return String(d.state).indexOf('Unknown')<0; });
    var stBars=function(id,k,col,who){ var r=sts.filter(function(d){ return isFinite(d[k]); }).slice().sort(function(a,b){ return a[k]-b[k]; }), mx=Math.max.apply(null,r.map(function(d){return d[k];}).concat([1]));
      drawChart(id,[{type:'bar',orientation:'h',y:r.map(function(d){return d.state;}),x:r.map(function(d){return d[k];}),marker:{color:col},
        text:r.map(function(d){return f1(d[k])+'%';}),textposition:'outside',cliponaxis:false,hovertemplate:'%{y}<br>%{x:.1f}% of '+who+'<extra></extra>'}],
        {showlegend:false,xaxis:{title:'% of '+who,range:[0,mx*1.2]},margin:{t:10,l:150,r:20,b:50},height:Math.max(340,r.length*24+70)}); };
    stBars('ba-c4a','ss_sh',SS,'StepStone postings'); stBars('ba-c4b','ba_sh',BA_C,'BA registered vacancies');

    /* German level: colour = level (one ordered ramp), hatch = implied */
    var stackMax=Math.max(lv.reduce(function(a,d){ return a+(d.ss_sh||0); },0), lv.reduce(function(a,d){ return a+(d.ba_sh||0); },0), 1);
    drawChart('ba-c5',lv.map(function(d){ var l=level(d.lvl);
      return {type:'bar',orientation:'h',name:d.lvl,y:['StepStone','BA live'],x:[d.ss_sh||0,d.ba_sh||0],
        marker:{color:levelColor(d.lvl),line:{color:'#FFFFFF',width:1},pattern:l.implied?HATCH:{shape:''}},
        text:[d.ss_sh>=3?f1(d.ss_sh):'',d.ba_sh>=3?f1(d.ba_sh):''],textposition:'inside',insidetextanchor:'middle',
        hovertemplate:'%{y}<br>German '+esc(d.lvl)+': %{x:.1f}% of postings<extra></extra>'}; }),
      {barmode:'stack',showlegend:false,xaxis:{title:'% of postings (rest: no German level stated)',range:[0,Math.min(100,Math.ceil(stackMax*1.1/5)*5)]},margin:{t:10,l:90,r:10,b:60},height:260});

    /* who hires */
    var em=(s.emp||[]).filter(function(d){ return !/^(other|not specified)/i.test(d.type); }).sort(function(a,b){ return Math.max(a.ss_sh,a.live_sh)-Math.max(b.ss_sh,b.live_sh); }).slice(-8);
    drawChart('ba-c6',[{type:'bar',orientation:'h',name:'StepStone postings',y:em.map(function(d){return d.type;}),x:em.map(function(d){return d.ss_sh||0;}),marker:{color:SS},hovertemplate:'%{y}<br>%{x:.1f}% of StepStone postings<extra></extra>'},
      {type:'bar',orientation:'h',name:'BA live postings',y:em.map(function(d){return d.type;}),x:em.map(function(d){return d.live_sh||0;}),marker:{color:BA_C},hovertemplate:'%{y}<br>%{x:.1f}% of BA live postings<extra></extra>'}],
      {barmode:'group',showlegend:false,xaxis:{title:'% of postings'},margin:{t:10,l:200,r:10,b:60},height:420});

    var t='<table class="data-tbl"><thead><tr><th>Signal</th><th>StepStone, share of postings</th><th>BA, share of postings</th></tr></thead><tbody>';
    (s.visa||[]).forEach(function(r){ var a=r['StepStone share %'], b=r['BA sample share %'];
      t+='<tr><td>'+esc(r['Signal in the posting text'])+'</td><td>'+(a!=null?a+'%':'')+'</td><td>'+(b!=null?b+'%':'')+'</td></tr>'; });
    document.getElementById('ba-visa').innerHTML=t+'</tbody></table>';
  }

  window.renderInsights=function(){
    var el=host(); if(!el) return;
    if (el.getAttribute('data-painted')===APP.sector.id) return;   /* figures do not depend on the header filters */
    el.innerHTML='<div class="ux-empty"><div class="ux-progress"><i></i></div><div class="ux-progress-lbl">Loading official comparison figures…</div></div>';
    load().then(function(){ paint(); el.setAttribute('data-painted', APP.sector.id); }).catch(function(e){
      console.warn('BA benchmark not loaded', e);
      empty(canSetup()
        ? '<b>BA benchmark data not found.</b><br>Build the data file once with '+
          '<code>python scripts/build-ba-benchmark.py &lt;comparison-workbook.xlsx&gt;</code> and commit <code>data/germany/ba-benchmark.json</code>. Nothing else in the dashboard needs it.'
        : 'Official comparison figures are not available right now. Please try again later.');
    });
  };
})();
