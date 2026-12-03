# 머문 흔적 카드 "앉아서 쓰는 사람" 수묵 SVG: python3 tools/sitter.py brand
import sys
sys.path.insert(0, __file__.rsplit("/",1)[0])
from walker import tap, blob, mix, crisp, INK, ACC

def svg(season, uid="s"):
    a=ACC[season]; pack=mix(a,"F3E8DA",.42); mat=mix(a,"4E3520",.75); S=[]
    S.append(f'''<defs><filter id="{uid}" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="5" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="0.7" result="d"/>
<feGaussianBlur in="d" stdDeviation="0"/></filter></defs><g filter="url(#{uid})">''')
    # 바위 (옅은 먹 번짐) + 땅 한 획
    S.append(blob([(58,150),(66,128),(84,118),(108,117),(126,124),(138,140),(140,152),(96,155)],"#A08A74",.45))
    S.append(tap([(70,128),(90,121),(112,121)],2.2,.2,.1,"#8A735E",.6))
    S.append(tap([(10,156),(70,153),(140,154),(192,150)],3,.2,.05,"#A08A74",.85))
    # 지팡이 (배낭에 기대어)
    S.append(tap([(16,154),(30,112),(40,78)],2.6,.9,.5))
    # 내려놓은 배낭
    S.append(blob([(24,118),(44,116),(48,126),(47,148),(26,150),(21,130)],pack,1))
    S.append(tap([(27,117),(22,130),(25,150),(46,149),(48,127),(43,116)],3.2,.4,.4))
    S.append(tap([(23,132),(35,134),(47,131)],2,.3,.3))
    S.append(blob([(26,111),(43,110),(45,117),(25,118)],mat,.95))
    # 뒷다리
    S.append(tap([(92,120),(114,112)],9,.9,.8,INK,.7))
    S.append(tap([(114,112),(117,130),(118,148)],8.5,.9,.7,INK,.7))
    S.append(blob([(112,148),(122,146),(126,151),(113,152)],INK,.7))
    # 앞다리 (무릎 세움)
    S.append(tap([(92,118),(112,110),(128,104)],10,.95,.85))
    S.append(tap([(128,104),(131,126),(133,147)],9,.95,.7))
    S.append(blob([(127,148),(138,145),(143,150),(128,152)]))
    # 외투 (몸, 앞으로 기울임)
    S.append(blob([(80,76),(100,72),(108,94),(104,118),(88,124),(78,112),(77,92)],INK,.8))
    # 뒤쪽 팔 (수첩 받침)
    S.append(tap([(98,78),(106,92),(114,100)],7,.9,.6,INK,.75))
    # 수첩 (무릎 위)
    S.append(blob([(110,91),(135,83),(140,98),(115,106)],INK,.9))
    S.append(blob([(113,92),(134,86),(137,97),(116,103)],"#F4E6D2",1))
    S.append(tap([(118,96),(132,92)],1.3,.5,.5,INK,.45))
    S.append(tap([(119,99),(130,96)],1.3,.5,.5,INK,.35))
    # 쓰는 팔 + 펜
    S.append(tap([(102,76),(112,88),(123,93)],7.5,.9,.6,INK,.9))
    S.append(blob([(120,90),(127,89),(128,95),(121,96)]))
    S.append(tap([(124,92),(129,82)],2,.8,.6))
    # 목·머리 (수첩을 내려다봄)
    S.append(blob([(96,64),(105,63),(106,72),(97,73)]))
    S.append(blob([(95,57),(98,48),(106,45),(113,49),(115,57),(110,64),(100,65)]))
    # 계절 소품
    if season=="winter":
        S.append(blob([(94,52),(97,43),(105,39),(112,42),(115,51),(105,49)],a))
        S.append(f'<circle cx="105" cy="38" r="4.2" fill="{a}"/>')
        S.append(tap([(95,70),(103,73),(110,70)],7,.9,.9,a))
        S.append(tap([(96,72),(90,84),(88,96)],5,.9,.3,a))
    elif season=="autumn":
        S.append(tap([(95,70),(103,73),(110,70)],6,.9,.9,a))
        S.append(tap([(96,72),(90,84),(89,94)],4.6,.9,.3,a))
    elif season=="summer":
        S.append(blob([(95,51),(98,43),(105,41),(112,44),(114,51)],a))
        S.append(tap([(92,51),(105,49),(120,53)],3,.6,.9))
    elif season=="spring":
        S.append(tap([(95,70),(103,73),(110,70)],4.6,.9,.9,a))
        S.append(tap([(96,72),(92,80)],3.4,.9,.3,a))
    S.append('</g>')
    return crisp(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 170" role="img" aria-label="바위에 앉아 한 줄 적는 사람">'+"".join(S)+'</svg>')

if __name__=="__main__":
    out=sys.argv[1] if len(sys.argv)>1 else "brand"
    for k in ACC: open(f"{out}/sitter-{k}.svg","w").write(svg(k,"s"+k[:2]))
