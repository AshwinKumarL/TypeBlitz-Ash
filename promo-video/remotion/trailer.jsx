import React from 'react';
import {AbsoluteFill,Audio,OffthreadVideo,Sequence,staticFile,useCurrentFrame,useVideoConfig,spring,interpolate} from 'remotion';

const cyan='#49ffe2', pink='#ff40ad', gold='#ffce52';
const shots=[
  ['solo-nightcity','NIGHT CITY','ROTATE',6,90],
  ['solo-alpine','ALPINE PASS','SOLO PRACTICE',3,36],
  ['solo-forest','REDWOOD FOREST','SOLO PRACTICE',3,36],
  ['quick-snowworld','SNOW WORLD','QUICK MATCH',3,36],
  ['quick-nightcity','NIGHT CITY','QUICK MATCH',3,36],
  ['solo-alpine','ALPINE PASS','SOLO PRACTICE',2,144],
  ['solo-forest','REDWOOD FOREST','SOLO PRACTICE',2,144],
  ['solo-nightcity','NIGHT CITY','SOLO PRACTICE',2,144],
  ['solo-snowworld','SNOW WORLD','SOLO PRACTICE',3,144],
  ['room-alpine','ALPINE PASS','ROOM MATCH',2,144],
  ['test-forest','TYPING TEST','SPEED + ACCURACY',2,144],
  ['endless-forest-meridian','THE MERIDIAN RUN','ENDLESS',3,144],
  ['endless-alpine-ember','EMBER CIRCUIT','ENDLESS',3,144],
  ['endless-nightcity-neon','NEON DRIFT PROTOCOL','ENDLESS',3,144],
  ['endless-snowworld-whiteout','WHITEOUT EXPRESS','ENDLESS',3,144],
  ['quick-nightcity','','',5,72],
  ['room-alpine','','',5,72],
  ['solo-snowworld','','',5,72],
  ['solo-forest','','',5,72],
  ['solo-alpine','','',5,72],
  ['endless-nightcity-neon','','',5,72],
  ['quick-snowworld','','',3,72],
  ['solo-alpine','','',4,72],
  ['room-alpine','','',4,72],
  ['solo-forest','','',4,72],
  ['quick-nightcity','','',4,72],
  ['endless-snowworld-whiteout','','',4,72],
  ['endless-forest-meridian','','',4,72],
  ['endless-nightcity-neon','','',4,72],
];
const accent = i=>[cyan,pink,gold,'#70aaff'][i%4];
const clamp = n=>Math.min(1,Math.max(0,n));
const box = {position:'absolute'};
const type = {fontFamily:'Arial Black, Arial, sans-serif',fontWeight:900,fontStyle:'italic',letterSpacing:-2};
const landscape = {position:'absolute',width:1920,height:1080,left:'50%',top:'50%',transform:'translate(-50%,-50%) rotate(90deg)',overflow:'hidden'};

function Badge({title,mode,color,frame}) {
  const {fps}=useVideoConfig();
  const bounce=spring({frame:Math.max(0,frame-3),fps,config:{damping:12,stiffness:180}});
  const fade=clamp((140-frame)/12);
  return <div style={{...box,left:75,top:65,opacity:fade,transform:`translateX(${-130*(1-bounce)}px) skew(-10deg)`,
    background:'linear-gradient(120deg,#071327f5,#152b45ed)',border:`3px solid ${color}`,
    borderLeft:`14px solid ${color}`,boxShadow:`0 0 26px ${color}88, 9px 9px 0 #050a18`,padding:'12px 32px 17px'}}>
    <div style={{...type,fontSize:25,letterSpacing:4,color}}>{mode}</div>
    <div style={{...type,fontSize:title.length>17?46:58,color:'white',textShadow:'3px 4px 0 #000'}}>{title}</div>
  </div>;
}

function SpeedLines({frame,color}) {
  return <svg viewBox="0 0 1920 1080" style={{...box,inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
    {Array.from({length:42},(_,i)=>{
      const angle=i*2.39996, phase=((frame*0.018+i*0.173)%1);
      const r=750+phase*390, x=960+Math.cos(angle)*r, y=540+Math.sin(angle)*r*.62;
      return <line key={i} x1={x} y1={y} x2={x+Math.cos(angle)*110} y2={y+Math.sin(angle)*68}
        stroke={i%4===0?color:'white'} strokeWidth={2+i%4} opacity={.08+phase*.38}/>;
    })}
  </svg>;
}

function Shot({shot,index}) {
  const frame=useCurrentFrame(), {fps}=useVideoConfig(), color=accent(index);
  const punch=spring({frame,fps,config:{damping:18,stiffness:190}});
  const pulse=Math.exp(-((frame%24)/5))*0.018;
  const zoom=1+0.15*punch+pulse;
  const shake=Math.exp(-frame/9);
  return <div style={landscape}>
    <AbsoluteFill style={{transform:`translate(${Math.sin(frame*2.7)*9*shake}px,${Math.cos(frame*2.1)*6*shake}px) scale(${zoom})`,
      filter:'contrast(1.10) saturate(1.23)'}}>
      <OffthreadVideo src={staticFile('clips/'+shot[0]+'.mp4')} startFrom={shot[3]*60}
        muted style={{width:'100%',height:'100%',objectFit:'cover'}}/>
    </AbsoluteFill>
    <AbsoluteFill style={{background:'radial-gradient(ellipse at center,transparent 48%,#02091e65 100%)'}}/>
    {index>0 && <SpeedLines frame={frame} color={color}/>}
    {shot[1] && <Badge title={shot[1]} mode={shot[2]} color={color} frame={frame}/>}
    {index>0 && <div style={{...box,right:36,bottom:40,...type,fontSize:24,letterSpacing:3,color,
      background:'#071327dd',borderBottom:`4px solid ${color}`,padding:'8px 18px'}}>
      COMBO ×{String(index).padStart(2,'0')}</div>}
    <AbsoluteFill style={{background:index%2?pink:cyan,opacity:frame<2?.32*(1-frame/2):0,mixBlendMode:'screen'}}/>
    <AbsoluteFill style={{background:'white',opacity:frame===0?.48:0}}/>
  </div>;
}

function Intro(){
  const frame=useCurrentFrame(),{fps}=useVideoConfig();
  const enter=spring({frame,fps,config:{damping:11,stiffness:130}});
  return <AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 38%,#173654,#080b1b 65%)',alignItems:'center',justifyContent:'center'}}>
    <div style={{...box,inset:0,backgroundImage:'linear-gradient(#42ffe214 1px,transparent 1px),linear-gradient(90deg,#42ffe214 1px,transparent 1px)',backgroundSize:'65px 65px'}}/>
    <div style={{transform:`rotate(${-90*clamp((frame-8)/50)}deg) scale(${.75+.25*enter})`,
      width:190,height:330,border:`12px solid ${cyan}`,borderRadius:38,boxShadow:`0 0 45px ${cyan},inset 0 0 25px #49ffe277`,
      display:'grid',placeItems:'center',marginBottom:100}}>
      <img src={staticFile('mark.svg')} style={{width:130}}/>
    </div>
    <div style={{...type,fontSize:100,lineHeight:.95,textAlign:'center',color:'white',
      transform:`scale(${(.8+.2*enter)*(1+.025*Math.sin(frame*.45))})`,textShadow:`0 0 22px ${cyan},6px 7px 0 #087c87`}}>
      ROTATE YOUR<br/><span style={{color:cyan}}>PHONE</span></div>
    <div style={{...type,fontSize:27,letterSpacing:7,color:gold,marginTop:45}}>ARCADE MODE</div>
    <AbsoluteFill style={{background:'white',opacity:clamp((frame-85)/4)}}/>
  </AbsoluteFill>;
}

function CTA(){
  const frame=useCurrentFrame(),{fps}=useVideoConfig();
  const enter=spring({frame,fps,config:{damping:10,stiffness:110}});
  return <AbsoluteFill style={{background:'radial-gradient(ellipse at center,#173b50,#08091c 68%)',alignItems:'center',justifyContent:'center'}}>
    <SpeedLines frame={frame} color={cyan}/>
    <img src={staticFile('mark.svg')} style={{width:250,filter:'drop-shadow(0 0 30px #49ffe2)'}}/>
    <div style={{...type,fontSize:100,color:'white',textShadow:`5px 5px 0 #0c877c,0 0 30px ${cyan}`}}>TYPEBLITZ</div>
    <div style={{...type,fontSize:30,color:gold,letterSpacing:5,margin:'35px 0'}}>TYPE FAST. DRIVE FASTER.</div>
    <div style={{...type,fontSize:48,color:'#071426',background:cyan,padding:'24px 42px',borderRadius:8,
      boxShadow:`0 0 35px ${cyan},0 9px 0 #087c87`,transform:`skew(-8deg) scale(${enter*(1+.025*Math.sin(frame*.26))})`}}>
      PLAY FREE IN BROWSER</div>
    <div style={{fontSize:37,color:'white',fontFamily:'Arial',marginTop:40}}>typeblitz-9c61.onrender.com</div>
    <AbsoluteFill style={{background:'white',opacity:frame<5?.7*(1-frame/5):0}}/>
    <AbsoluteFill style={{background:'white',opacity:frame<5?.75*(1-frame/5):0}}/>
  </AbsoluteFill>;
}

export function HypeTrailer(){
  let cursor=0;
  return <AbsoluteFill style={{background:'#080b1b',overflow:'hidden'}}>
    <Audio src={staticFile('music.mp3')} startFrom={678} volume={f=>Math.min(1,(2880-f)/60)}/>
    <Sequence from={84} durationInFrames={42}><Audio src={staticFile('impact.wav')} volume={0.65}/></Sequence>
    {shots.map((shot,index)=>{
      const from=cursor;cursor+=shot[4];
      return <Sequence key={index} from={from} durationInFrames={shot[4]}>
        {index===0?<Intro/>:<Shot shot={shot} index={index}/>}
      </Sequence>;
    })}
    <Sequence from={cursor} durationInFrames={2880-cursor}>
      <CTA/><Audio src={staticFile('impact.wav')} volume={0.8}/>
    </Sequence>
  </AbsoluteFill>;
}
