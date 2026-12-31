"""Build the vertical Blender reel, including timed captions, narration and effects."""
import argparse
import json
import math
import os
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent


def run(*args):
    subprocess.run([str(a) for a in args],check=True)


def ass_time(t):
    cs=round(t*100);return f'{cs//360000}:{cs//6000%60:02}:{cs//100%60:02}.{cs%100:02}'


def ass_text(s):
    return s.replace('\\','／').replace('{','（').replace('}','）').replace('\n',r'\N')


def subtitles(timed,out):
    header='''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PR,Noto Sans JP,43,&H00FFFFFF,&H00FFFFFF,&H00201C18,&H9A201C18,-1,0,0,0,100,100,0,0,3,7,0,8,64,64,141,1
Style: Title,Noto Sans JP,86,&H00FFFFFF,&H00FFFFFF,&H001822B5,&H001822B5,-1,0,0,0,100,100,0,0,3,9,0,8,65,65,245,1
Style: Volts,Noto Sans JP,158,&H00FFFFFF,&H00FFFFFF,&H001822B5,&H001822B5,-1,0,0,0,100,100,0,0,3,8,0,8,65,65,245,1
Style: Subtitle,Noto Sans JP,66,&H00FFFFFF,&H00FFFFFF,&H00120F0C,&H00000000,-1,0,0,0,100,100,0,0,1,5,2,2,85,85,450,1
Style: Note,Noto Sans JP,34,&H00FFFFFF,&H00FFFFFF,&H00211B16,&H99211B16,-1,0,0,0,100,100,0,0,3,4,0,2,75,75,285,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
    events=[]
    def event(t,e,style,txt):
        if e>t:events.append(f'Dialogue: 0,{ass_time(t)},{ass_time(e)},{style},,0,0,0,,{ass_text(txt)}')
    for s in timed['scenes']:
        t=s['start'];e=t+s['len'];ident=s['id'];head=s.get('head',[])
        event(t,e,'PR','広告・PR｜ゴイク電池株式会社')
        if ident=='cite':
            event(t,e,'Title','BATTERY ARTZ')
            event(t,e,'Note','音声：Style-Bert-VITS2 / jvnv-M2-jp\nJVNV（CC BY-SA 4.0）\n診断機の映像はイメージです')
        elif head:
            event(t,e,'Volts' if head[-1].endswith('V') else 'Title',head[-1])
        if ident in ('hook','v400','v800','v1600','v3200','v6400','predict'):
            event(t,e,'Note','架空のCG実験')
        elif ident=='outro':event(t,e,'Note','goiku.com')
        elif ident=='end':event(t,e,'Note','SOH（健康度）｜診断機の映像はイメージ')
        if ident=='cite':continue
        caps=s.get('caps',[])
        for i,c in enumerate(caps):
            begin=t if i==0 else c['t'];finish=caps[i+1]['t'] if i+1<len(caps) else e
            event(begin,finish,'Subtitle',c['text'])
    out.write_text(header.replace('Noto Sans JP','Reel Noto JP')+'\n'.join(events)+'\n',encoding='utf-8')


def subtitle_font(out):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    directory=out/'subtitle-fonts';directory.mkdir(exist_ok=True)
    font=instantiateVariableFont(TTFont(HERE/'NotoSansJP.ttf'),{'wght':900},inplace=True)
    for name,value in [(1,'Reel Noto JP'),(2,'Bold'),(4,'Reel Noto JP Bold'),(6,'ReelNotoJP-Bold'),(16,'Reel Noto JP'),(17,'Bold')]:
        font['name'].setName(value,name,3,1,0x409);font['name'].setName(value,name,1,0,0)
    font.save(directory/'ReelNotoJP-Bold.ttf')


def engine_effects(timed,path):
    sr=48000;n=round(timed['total']*sr);audio=np.zeros(n,dtype=np.float64);rng=np.random.default_rng(375)
    powers={'hook':0,'v400':1,'v800':2,'v1600':3,'v3200':4,'v6400':5,'predict':6}
    for s in timed['scenes']:
        power=powers.get(s['id']);a=round(s['start']*sr);b=min(n,round((s['start']+s['len'])*sr));length=b-a
        if power is None or length<1:continue
        t=np.arange(length)/sr;u=t/max(.001,s['len']);frequency=65+power*40
        phase=2*np.pi*(frequency*t+(.6+power)*20*t*t)
        wind=np.convolve(rng.normal(0,1,length),np.ones(18)/18,'same')
        env=np.minimum(1,u*12)*np.minimum(1,(1-u)*10)
        sound=(.08*np.sin(phase)+.035*np.sin(phase*2.02)+(.09+power*.012)*wind)*env
        if power>=5:sound+=.14*np.sin(2*np.pi*48*t)*env
        audio[a:b]+=sound
    with wave.open(str(path),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(sr);f.writeframes((np.clip(audio,-1,1)*32767).astype('<i2').tobytes())


def mix(timed,out):
    args=[];filters=[]
    for i,s in enumerate(timed['scenes']):
        args+=['-i',out/f'vo{i}.wav'];filters.append(f'[{i}:a]aresample=48000,adelay={round(s["start"]*1000)}:all=1[a{i}]')
    filters.append(''.join(f'[a{i}]' for i in range(len(timed['scenes'])))+f'amix=inputs={len(timed["scenes"])}:normalize=0,apad=whole_dur={timed["total"]}[vo]')
    run('ffmpeg','-y','-v','error',*args,'-filter_complex',';'.join(filters),'-map','[vo]','-ac','1','-ar','48000',out/'vo.wav')
    run(sys.executable,HERE/'sfx.py',out/'timed.json',out/'sfx.wav')
    engine_effects(timed,out/'engine.wav')
    run('ffmpeg','-y','-v','error','-i',out/'vo.wav','-i',out/'sfx.wav','-i',out/'engine.wav','-filter_complex','[1:a]volume=0.48[s];[2:a]volume=0.7[e];[0:a]volume=1.7[v];[v][s][e]amix=inputs=3:normalize=0,loudnorm=I=-15:TP=-1.5[o]','-map','[o]','-ar','48000',out/'mix.wav')


def main():
    p=argparse.ArgumentParser();p.add_argument('slug');p.add_argument('--fps',type=int,default=24);p.add_argument('--width',type=int,default=1080);p.add_argument('--height',type=int,default=1920);opt=p.parse_args()
    directory=ROOT/'videos'/opt.slug;out=directory/'out';timed=json.loads((out/'timed.json').read_text(encoding='utf-8'))
    subtitles(timed,out/'overlay.ass');subtitle_font(out);mix(timed,out)
    count=round(timed['total']*opt.fps);missing=[i for i in range(1,count+1) if not (out/'blender-frames'/f'{i:05d}.jpg').is_file()]
    if missing:raise SystemExit(f'Blender frames missing: {len(missing)} (first {missing[:5]})')
    # Relative filter paths avoid Windows drive-letter escaping and preserve Japanese font names.
    saved=Path.cwd();os.chdir(out)
    try:
        run('ffmpeg','-y','-v','error','-framerate',opt.fps,'-start_number','1','-i','blender-frames/%05d.jpg','-i','mix.wav','-vf',f'scale={opt.width}:{opt.height}:flags=lanczos,ass=overlay.ass:fontsdir=subtitle-fonts','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',f'{opt.slug}.mp4')
    finally:os.chdir(saved)
    run('ffmpeg','-v','error','-xerror','-i',out/f'{opt.slug}.mp4','-f','null','-')
    run(sys.executable,ROOT/'pipeline'/'thumb.py',directory/'script.json',out/f'{opt.slug}.mp4',out/f'{opt.slug}.jpg')
    run(sys.executable,ROOT/'pipeline'/'caption.py',directory/'script.json',out/f'{opt.slug}.caption.txt')
    (out/'check.md').write_text(f'✓ Blender: {count} frames, all present; final MP4 decoded successfully.\n',encoding='utf-8')


if __name__=='__main__':main()
