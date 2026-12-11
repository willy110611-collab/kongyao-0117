/* 加到主畫面提示（只在 GitHub 參加者版）
   iPhone Safari：三步教學；LINE / FB / IG 內建瀏覽器：請改用 Safari／瀏覽器＋複製網址；
   Android Chrome：一鍵「加到主畫面」按鈕。選完窯後才跳、只跳一次、主畫面打開與電腦都不顯示。 */
(function(){
  var KEY='kongyao-a2hs-done', URL_='https://willy110611-collab.github.io/kongyao-0117/';
  var ua=navigator.userAgent||'';
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
  var standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var android=/Android/i.test(ua);
  var line=/\bLine\//i.test(ua), inapp=line||/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger/i.test(ua);
  var iosOther=ios&&/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  var sv=(ua.match(/Version\/(\d+)/)||[])[1]|0, newSafari=sv>=26;

  if('serviceWorker' in navigator&&location.protocol==='https:'){
    window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});
  }
  if(standalone||ls(KEY)||!(ios||android))return;

  var bip=null;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();bip=e});
  window.addEventListener('appinstalled',function(){ls(KEY,'1');close()});

  var css='.a2-dim{position:fixed;inset:0;background:rgba(40,25,15,.38);z-index:2147483100;animation:a2f .25s}'+
  '.a2-tip{position:fixed;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom,0px));max-width:420px;margin:0 auto;background:#fffaf0;border:3px solid #6e4a2c;border-radius:24px;padding:16px 16px 14px;z-index:2147483101;box-shadow:0 10px 26px rgba(0,0,0,.28);color:#3b2414;font-size:16.5px;line-height:1.45;animation:a2u .3s}'+
  '.a2-tip.top{bottom:auto;top:calc(70px + env(safe-area-inset-top,0px))}'+
  '.a2-tip img.m{position:absolute;left:8px;top:-34px;width:84px;pointer-events:none}'+
  '.a2-tip h3{margin:0 0 2px 88px;font-size:20px;line-height:1.3}.a2-tip .sub{margin:0 0 10px 88px;font-size:14px;color:#7a5f48}'+
  '.a2-tip ol{list-style:none;margin:0;padding:0}.a2-tip li{display:flex;align-items:center;gap:9px;padding:7px 0;border-top:1px dashed #e2cfb6}'+
  '.a2-tip b.n{flex:none;width:27px;height:27px;border-radius:50%;background:#e2572b;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14.5px}'+
  '.a2-ico{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;border-radius:7px;background:#eef3ff;color:#0a7aff;vertical-align:middle;margin:0 2px;font-weight:700}.a2-ico svg{width:17px;height:17px}'+
  '.a2-copy{margin-top:8px;background:#fff;border:2px dashed #c9ab88;border-radius:12px;padding:8px 11px;font-size:14px;color:#6b5240;word-break:break-all;user-select:all;-webkit-user-select:all}'+
  '.a2-btns{display:flex;gap:10px;margin-top:12px}.a2-btns button,.a2-btns a{flex:1;text-align:center;padding:11px 0;border-radius:14px;font:inherit;font-size:16px;font-weight:700;border:0;text-decoration:none;cursor:pointer}'+
  '.a2-ok{background:#e2572b;color:#fff}.a2-no{background:#f0e3d0;color:#7a5f48}'+
  '.a2-arrow{position:fixed;bottom:calc(14px + env(safe-area-inset-bottom,0px));width:56px;height:76px;z-index:2147483102;pointer-events:none;animation:a2b 1.1s ease-in-out infinite}'+
  '@keyframes a2f{from{opacity:0}}@keyframes a2u{from{transform:translateY(24px);opacity:0}}@keyframes a2b{50%{transform:translateY(8px)}}';
  var SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var PLUS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var nodes=[];
  function close(){nodes.forEach(function(n){n.parentNode&&n.parentNode.removeChild(n)});nodes=[]}
  function done(){ls(KEY,'1');close()}
  function show(html,top,arrowLeft){
    var st=document.createElement('style');st.textContent=css;
    var dim=document.createElement('div');dim.className='a2-dim';
    var tip=document.createElement('div');tip.className='a2-tip'+(top?' top':'');tip.setAttribute('role','dialog');
    tip.innerHTML='<img class="m" src="img/W60_mascot_1.webp" alt="">'+html;
    document.head.appendChild(st);document.body.appendChild(dim);document.body.appendChild(tip);nodes=[st,dim,tip];
    if(arrowLeft){var a=document.createElementNS('http://www.w3.org/2000/svg','svg');a.setAttribute('class','a2-arrow');a.setAttribute('viewBox','0 0 60 80');
      a.innerHTML='<path d="M30 4v58M16 48l14 16 14-16" fill="none" stroke="#e2572b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
      a.style.left=arrowLeft;document.body.appendChild(a);nodes.push(a)}
    dim.onclick=done;
    tip.querySelectorAll('[data-a]').forEach(function(b){b.onclick=function(){var k=b.getAttribute('data-a');
      if(k==='copy'){copy();return}
      if(k==='install'&&bip){bip.prompt();bip.userChoice.then(done,done);return}
      done()}});
  }
  function copy(){
    var ok=function(){var b=nodes[2]&&nodes[2].querySelector('[data-a=copy]');if(b)b.textContent='已複製 ✓'};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(URL_).then(ok,fallback);else fallback();
    function fallback(){var t=document.createElement('textarea');t.value=URL_;t.setAttribute('readonly','');t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();t.setSelectionRange(0,999);try{document.execCommand('copy');ok()}catch(e){}t.remove()}
  }
  var BTN_NO='<button class="a2-no" data-a="no">之後再說</button>';
  function iosTip(){
    var s1=newSafari?'點右下角 <span class="a2-ico">⋯</span>，再點「分享」<span class="a2-ico">'+SHARE+'</span>'
                    :'點下面的分享鈕 <span class="a2-ico">'+SHARE+'</span>';
    show('<h3>把焢窯日放到主畫面</h3><p class="sub">當天在田裡一點就開，不用再找連結</p><ol>'+
      '<li><b class="n">1</b><span>'+s1+'</span></li>'+
      '<li><b class="n">2</b><span>往下滑，選「加入主畫面」<span class="a2-ico">'+PLUS+'</span></span></li>'+
      '<li><b class="n">3</b><span>右上角按「新增」就完成</span></li></ol>'+
      '<div class="a2-btns">'+BTN_NO+'<button class="a2-ok" data-a="ok">知道了</button></div>',false,newSafari?'calc(100% - 64px)':'calc(50% - 28px)');
  }
  function inappTip(){
    var b=ios?'Safari':'瀏覽器';
    var ext=line?'<a class="a2-ok" data-a="ok" href="'+URL_+'?openExternalBrowser=1" target="_blank" rel="noopener">用 '+b+' 打開</a>':'';
    show('<h3>請用 '+b+' 打開</h3><p class="sub">在這個 App 裡沒辦法放到主畫面</p><ol>'+
      (line?'<li><b class="n">1</b><span>按下面「開 '+b+'」，或複製網址自己貼</span></li>'
           :'<li><b class="n">1</b><span>按下面「複製網址」</span></li><li><b class="n">2</b><span>打開 '+b+'，貼上網址</span></li>')+
      '<li><b class="n">'+(line?2:3)+'</b><span>照提示加到主畫面</span></li></ol>'+
      '<div class="a2-copy">'+URL_.replace('https://','')+'</div>'+
      '<div class="a2-btns">'+BTN_NO+'<button class="'+(line?'a2-no':'a2-ok')+'" data-a="copy">複製網址</button>'+ext+'</div>',true);
  }
  function androidTip(){
    show('<h3>把焢窯日放到主畫面</h3><p class="sub">當天在田裡一點就開，不用再找連結</p>'+
      '<div class="a2-btns">'+BTN_NO+'<button class="a2-ok" data-a="install">加到主畫面</button></div>',false);
  }
  function unlocked(){var l=document.getElementById('lock');return !l||l.hidden||l.classList.contains('gone')||getComputedStyle(l).display==='none'}
  var tries=0,timer=setInterval(function(){
    if(++tries>2400){clearInterval(timer);return}
    if(nodes.length||!ls('kongyao-mykiln')||!unlocked())return;
    if(document.querySelector('.ask-bg'))return;
    if(inapp){clearInterval(timer);setTimeout(inappTip,1200);return}
    if(ios&&!iosOther){clearInterval(timer);setTimeout(iosTip,1500);return}
    if(android&&bip){clearInterval(timer);setTimeout(androidTip,1200);return}
  },1000);
})();
