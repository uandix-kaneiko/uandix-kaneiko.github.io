# 블로그 캐릭터 "걷는 사람" SVG 만들기: python3 tools/walker.py brand
import math, sys

def cr(pts,n=14):
    P=[pts[0]]+pts+[pts[-1]]; out=[]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1],P[i],P[i+1],P[i+2]
        for k in range(n):
            t=k/n; t2=t*t; t3=t2*t
            out.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in range(2)))
    out.append(pts[-1]); return out
INK="#38251A"  # 진한 먹색 (A 스타일); PAPER="#F7ECE1"
ACC={"spring":"#8FA486","summer":"#3D6A8A","autumn":"#C8714E","winter":"#8C857D"}
def tap(pts,w,a=.5,b=.2,col=INK,op=1):
    c=cr(pts,16); L=len(c); l=[];r=[]
    for i,(x,y) in enumerate(c):
        p=c[max(i-1,0)]; q=c[min(i+1,L-1)]; dx,dy=q[0]-p[0],q[1]-p[1]; d=math.hypot(dx,dy) or 1
        nx,ny=-dy/d,dx/d; t=i/(L-1)
        f = a+(1-a)*math.sin(min(t/0.3,1)*math.pi/2) if t<0.3 else (1 if t<0.6 else b+(1-b)*math.cos(((t-0.6)/0.4)*math.pi/2))
        ww=w*f/2; l.append((x+nx*ww,y+ny*ww)); r.append((x-nx*ww,y-ny*ww))
    P=l+r[::-1]
    return f'<path d="M{" L".join(f"{x:.1f} {y:.1f}" for x,y in P)} Z" fill="{col}" opacity="{op}"/>'
def blob(pts,col=INK,op=1):
    c=cr(pts+[pts[0]],10)
    return f'<path d="M{" L".join(f"{x:.1f} {y:.1f}" for x,y in c)} Z" fill="{col}" opacity="{op}"/>'
import re as _re
def crisp(svgtext):
    # 반투명 먹(0.7 이상)을 꽉 찬 먹으로: 작게 봐도 흐려지지 않게
    return _re.sub(r'opacity="(0?\.\d+)"',lambda m:'opacity="1"' if float(m.group(1))>=.7 else m.group(0),svgtext)
def mix(h,p,t):
    h=h.lstrip("#");p=p.lstrip("#");c=[round(int(h[i:i+2],16)*t+int(p[i:i+2],16)*(1-t)) for i in (0,2,4)];return "#%02X%02X%02X"%tuple(c)
def svg(season,uid="w"):
    a=ACC[season]; S=[]; pack=mix(a,"F3E8DA",.42); mat=mix(a,"4E3520",.75)
    S.append(f'''<defs><filter id="{uid}" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="3" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="0.7" result="d"/>
<feGaussianBlur in="d" stdDeviation="0"/></filter></defs><g filter="url(#{uid})">''')
    # 땅 (붓 한 획)
    S.append('<g class="ground">')
    S.append(tap([(6,228),(60,219),(110,209),(156,198)],3.2,.2,.05,"#A08A74",.9))
    S.append(tap([(30,226),(70,218)],1.6,.2,.1,"#A08A74",.6))
    S.append('</g>')
    S.append('<g class="legA">')
    # 뒷다리
    S.append(tap([(79,132),(69,160),(60,186),(50,213)],9,.95,.7))
    S.append(blob([(42,217),(51,211),(57,213),(52,219)]))
    # 앞다리 (무릎 굽힘)
    S.append(tap([(89,132),(104,158),(108,180),(112,202)],9,.95,.7))
    S.append(blob([(106,204),(117,200),(121,205),(108,207)]))
    S.append('</g><g class="legB" style="opacity:0">')
    S.append(tap([(89,132),(85,160),(80,186),(74,213)],9,.95,.7))
    S.append(blob([(66,217),(75,211),(81,213),(76,219)]))
    S.append(tap([(79,132),(90,158),(96,182),(100,208)],9,.95,.7))
    S.append(blob([(94,210),(105,206),(109,211),(96,213)]))
    S.append('</g>')
    # 스틱
    S.append('<g class="pole">')
    S.append(tap([(118,102),(126,150),(135,200)],2.6,.9,.5))
    S.append(tap([(132,197),(138,198)],2,.8,.8))
    S.append('</g>')
    S.append('<g transform="rotate(7 84 134)">')
    # 외투 (먹 번짐 덩어리)
    hem = 146 if season in ("winter","autumn") else 136
    S.append(blob([(76,60),(98,62),(100,92),(97,hem-2),(84,hem+1),(71,hem-2),(71,94)],INK,.8))
    
    # 뒤로 흔드는 왼팔
    S.append(tap([(76,66),(70,82),(68,98)],7.5,.9,.6,INK,.9))
    S.append(blob([(64,97),(71,96),(71,103),(65,103)]))
    # 앞으로 뻗은 오른팔
    S.append(tap([(97,66),(108,82),(112,98)],7.5,.9,.6,INK,.9))
    S.append(blob([(108,96),(115,95),(116,102),(109,103)]))
    # 배낭 (밝은 종이색 + 먹선)
    S.append(blob([(76,57),(94,57),(97,70),(96,104),(91,111),(78,111),(73,104),(73,70)],pack,1))
    S.append(tap([(78,57),(73,70),(73,103),(78,111),(91,111),(96,104),(97,70),(93,57)],3.4,.4,.4))
    S.append(tap([(74,80),(85,82),(96,80)],2.2,.3,.3))
    S.append(tap([(78,95),(92,95)],1.8,.3,.3,INK,.7))
    S.append(blob([(77,51),(94,51),(96,57),(76,57)],mat,.95))          # 배낭 위 매트
    # 목·머리
    S.append(blob([(86,48),(94,48),(95,56),(86,56)]))
    S.append(blob([(83,42),(86,34),(93,32),(99,36),(100,44),(96,51),(88,52)]))
    # 계절 소품
    if season=="winter":
        S.append(blob([(82,39),(85,30),(92,26),(99,29),(101,38),(92,36)],a))
        S.append(tap([(81,39),(91,36),(102,39)],3.2,.8,.8))
        S.append(f'<circle cx="92" cy="25" r="4.2" fill="{a}"/>')
        S.append(tap([(84,54),(92,56),(100,54)],7,.9,.9,a))
        S.append('<g class="tail">'+tap([(86,55),(76,60),(64,58),(54,63)],5.5,.9,.2,a)+'</g>')      # 바람에 날리는 목도리
    elif season=="autumn":
        S.append(tap([(84,54),(92,56),(100,54)],6,.9,.9,a))
        S.append('<g class="tail">'+tap([(86,55),(77,60),(66,59),(58,64)],4.6,.9,.2,a)+'</g>')
    elif season=="summer":
        S.append(blob([(83,38),(86,30),(93,28),(99,31),(100,38)],a))
        S.append(tap([(82,38),(94,36),(110,40)],3,.6,.9))
    elif season=="spring":
        S.append(tap([(84,54),(92,56),(100,54)],4.6,.9,.9,a))
        S.append('<g class="tail">'+tap([(86,55),(80,58),(72,57)],3.4,.9,.2,a)+'</g>')
    S.append('</g></g>')
    return crisp(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 234" role="img" aria-label="능선을 향해 걷는 사람">'+"".join(S)+'</svg>')
if __name__=="__main__":
    out=sys.argv[1] if len(sys.argv)>1 else "brand"
    for k in ACC: open(f"{out}/walker-{k}.svg","w").write(svg(k,"w"+k[:2]))
