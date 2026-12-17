import {getRecipe} from './scent.js';

const $=s=>document.querySelector(s);
const tones=['var(--amber)','var(--cold)','var(--heat)','var(--purple)'];
const names=['joy','sad','anger','fear'];
const clamp=x=>Math.min(1,Math.max(0,x));
const pct=weights=>{
  const raw=weights.map(x=>x*100),out=raw.map(Math.floor);
  const order=raw.map((_,i)=>i).sort((a,b)=>(raw[b]-out[b])-(raw[a]-out[a]));
  for(let n=100-out.reduce((a,b)=>a+b),j=0;j<n;j++)out[order[j]]++;
  return out
};

export function colorist(initial,update){
  const choice=[...document.querySelectorAll('[data-k]')];
  const chart=$('#chart'),radar=$('#radar'),mix=$('#mix');
  let selected=[initial],strength=[.7,.7,.7,.7],blend=false,strings,count,language,axes=[],drag;
  function render(){
    const n=selected.length, sum=selected.reduce((a,i)=>a+strength[i],0);
    const w=names.map((_,i)=>selected.includes(i)?strength[i]/sum:0),part=pct(w);
    update(w);
    const [a,b]=selected;
    const root=document.documentElement.style;
    root.setProperty('--a',tones[a]);root.setProperty('--b',tones[b??a]);
    let start=0;
    const stops=selected.map(i=>{
      const old=start;start+=w[i]*100;
      return tones[i]+' '+old+'% '+start+'%'
    });
    root.setProperty('--wheel','conic-gradient(from 30deg,'+stops.join(',')+')');
    $('#selection').textContent=n===1?strings.moods[a]:strings.multi;
    mix.setAttribute('aria-label',strings.palette+' · '+selected.map(i=>strings.moods[i]+' '+part[i]+'%').join(', '));
    choice.forEach((button,i)=>{
      button.setAttribute('aria-pressed',selected.includes(i));
      button.lastElementChild.textContent=strings.moods[i]
    });
    $('#blend').setAttribute('aria-pressed',blend);
    $('#blendarea').hidden=n<2;$('#pair').hidden=n!==2;chart.hidden=n<3;
    if(n===2){
      $('#ratio').innerHTML=selected.map(i=>'<span>'+strings.moods[i]+' '+part[i]+'%</span>').join('');
      $('#fraction').value=part[b]
    }else if(n>=3){
      const points=axes.map(({dx,dy,i},j)=>{
        const r=15+strength[i]*54, x=150+dx*r,y=100+dy*r;
        const handle=chart.querySelector('[data-handle="'+i+'"]');
        handle.style.left=x/3+'%';handle.style.top=y/2+'%';
        handle.setAttribute('aria-valuenow',Math.round(100*strength[i]));
        handle.setAttribute('aria-valuetext',strings.moods[i]+' '+part[i]+'%');
        radar.querySelector('#axis'+j).textContent=strings.moods[i]+' '+part[i]+'%';
        return x+','+y
      });
      radar.querySelector('#area').setAttribute('points',points.join(' '))
    }
    const recipe=getRecipe(count,Object.fromEntries(names.map((s,i)=>[s,w[i]])));
    $('#recipe').textContent=recipe.sort((x,y)=>y.value-x.value).slice(0,2).map(x=>
      (language==='zh'?x.name:x.en.toLowerCase().replace(/^./,c=>c.toUpperCase()))+' '+x.value+'%').join('  ·  ')
  }
  function setup(){
    drag=null;chart.querySelectorAll('button').forEach(el=>el.remove());radar.replaceChildren();
    if(selected.length>=3){
      axes=selected.map((i,j)=>{
        const theta=j*2*Math.PI/selected.length-Math.PI/2;
        return {i,dx:Math.cos(theta),dy:Math.sin(theta)}
      });
      const polygon=r=>axes.map(v=>(150+v.dx*r)+','+(100+v.dy*r)).join(' ');
      radar.innerHTML='<circle cx="150" cy="100" r="69" stroke-dasharray="1 5"/>'+
        [23,46,69].map(r=>'<polygon points="'+polygon(r)+'"/>').join('')+
        axes.map(({dx,dy},j)=>'<path d="M150 100l'+69*dx+' '+69*dy+'"/><text id="axis'+j+'" x="'+(150+dx*108)+'" y="'+(104+dy*87)+'"></text>').join('')+
        '<polygon id="area"/><path class="center" d="M150 95l3 5-3 5-3-5z"/>';
      axes.forEach(({i})=>{
        const b=document.createElement('button');b.dataset.handle=i;b.style.setProperty('--tone',tones[i]);
        b.setAttribute('role','slider');b.setAttribute('aria-valuemin',0);b.setAttribute('aria-valuemax',100);
        b.setAttribute('aria-label',strings.moods[i]+strings.intensity);
        b.onkeydown=e=>{
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
          e.preventDefault();e.stopPropagation();
          adjust(i,e.key==='Home'?0:e.key==='End'?1:strength[i]+(['ArrowLeft','ArrowDown'].includes(e.key)?-.05:.05))
        };
        chart.append(b)
      })
    }
    render()
  }
  function adjust(i,v){
    strength[i]=clamp(v);
    if(selected.every(j=>strength[j]<.01))strength[i]=.01;
    render()
  }
  function move(e){
    if(!drag||e.pointerId!==drag.id)return;
    const rect=chart.getBoundingClientRect(),x=(e.clientX-rect.left)*300/rect.width-150,y=(e.clientY-rect.top)*200/rect.height-100;
    adjust(drag.i,(x*drag.dx+y*drag.dy-15)/54)
  }
  chart.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    const rect=chart.getBoundingClientRect(),x=(e.clientX-rect.left)*300/rect.width-150,y=(e.clientY-rect.top)*200/rect.height-100;
    const axis=axes.find(a=>a.i===Number(e.target.dataset.handle))||axes.slice().sort((a,b)=>(b.dx-a.dx)*x+(b.dy-a.dy)*y)[0];
    drag={...axis,id:e.pointerId};chart.setPointerCapture(e.pointerId);move(e)
  };
  chart.onpointermove=move;chart.onpointercancel=chart.onlostpointercapture=chart.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null};
  choice.forEach((b,i)=>b.onclick=()=>{
    if(!blend){selected=[i];strength[i]=.7}
    else if(!selected.includes(i)){selected.push(i);strength[i]=.7}
    else if(selected.length>1)selected=selected.filter(j=>j!==i);
    if(selected.every(j=>!strength[j]))strength[selected[0]]=.7;
    setup()
  });
  $('#blend').onclick=()=>{
    blend=!blend;
    if(blend){
      const a=selected[0],b=a===0?1:a===1?2:1;
      selected=[a,b];strength[a]=strength[b]=.7
    }else{
      const i=selected.reduce((a,b)=>strength[b]>strength[a]?b:a);
      selected=[i];strength[i]=.7
    }
    setup()
  };
  $('#fraction').oninput=e=>{
    const v=+e.target.value/100;strength[selected[0]]=1-v;strength[selected[1]]=v;render()
  };
  return (t,lang,bottles)=>{
    strings=t;language=lang;count=bottles;
    $('#fraction').setAttribute('aria-label',t.ratio);
    chart.setAttribute('aria-label',t.chart);
    setup()
  }
}
