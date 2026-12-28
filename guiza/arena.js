/* Transición "viento de arena" entre portada y capítulos */
(function(){
  var ocupado=false, T=1400;
  window.arena=function(cambiar){
    if(ocupado) return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return cambiar();
    ocupado=true;
    var c=document.createElement('canvas'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight;
    c.setAttribute('aria-hidden','true');
    c.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;z-index:999';
    document.body.appendChild(c);
    var root=document.getElementById('root'),tonos=['#e8cf9e','#c9a46a','#a67c48','#f1ddb4'];
    var granos=[],total=W<700?700:1600;
    for(var i=0;i<total;i++) granos.push({d:Math.random()*.45,y:Math.random()*H,l:4+Math.random()*22,h:.6+Math.random()*1.8,f:Math.random()*6.3,c:tonos[i%4]});
    root.style.transition='opacity .45s ease-in, filter .45s ease-in, transform .45s ease-in';
    root.style.opacity='0';root.style.filter='blur(6px)';root.style.transform='translateX(40px)';
    var inicio=null,hecho=false;
    function cuadro(ts){
      if(inicio===null) inicio=ts;
      var p=(ts-inicio)/T;
      x.clearRect(0,0,W,H);
      var q0=Math.min(1,Math.max(0,p<.5?p/.34:(1-p)/.34)),velo=q0*q0*(3-2*q0);
      var deg=x.createLinearGradient(0,0,0,H);deg.addColorStop(0,'#171009');deg.addColorStop(1,'#4a351d');
      x.globalAlpha=velo;x.fillStyle=deg;x.fillRect(0,0,W,H);
      granos.forEach(function(g){
        var q=(p-g.d)/.55;
        if(q<0||q>1) return;
        x.globalAlpha=Math.sin(Math.PI*q)*.9;x.fillStyle=g.c;
        x.fillRect(-60+q*(W+120),g.y+Math.sin(g.f+q*5)*26-q*60,g.l,g.h);
      });
      if(!hecho&&p>=.45){
        hecho=true;document.documentElement.style.scrollBehavior='auto';cambiar();window.scrollTo(0,0);
        root.style.transition='none';root.style.transform='translateX(-30px)';
        void root.offsetWidth;
        root.style.transition='opacity .55s ease-out, filter .55s ease-out, transform .55s ease-out';
        root.style.opacity='1';root.style.filter='none';root.style.transform='none';
      }
      if(p<1) return requestAnimationFrame(cuadro);
      c.remove();root.removeAttribute('style');document.documentElement.style.scrollBehavior='';ocupado=false;
    }
    requestAnimationFrame(cuadro);
  };
})();
