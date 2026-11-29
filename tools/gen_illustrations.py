# Usage: python3 tools/gen_illustrations.py img/illustrations
"""Generates the course illustrations as SVG files.

All artwork is original, drawn in code for this project.
"""
import math, os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

BG = "#F4EFE7"
INK = "#1F2A44"
MUTED = "#6B7185"
CORAL = "#E07A5F"
TEAL = "#2A9D8F"
MUSTARD = "#E9B44C"
NAVY = "#33425F"
PLUM = "#7A4E7E"
SKIN = ["#F1C9A5", "#D9A07A", "#A86F4C", "#7A4B32"]
HAIR = ["#3B2A20", "#1E1B18", "#8A5A2B", "#4A3426"]
FONT = "font-family=\"Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif\""


def svg(w, h, body, title):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{title}">
<title>{title}</title>
<rect width="{w}" height="{h}" rx="18" fill="{BG}"/>
{body}
</svg>
'''


def write(name, content):
    with open(os.path.join(OUT, name), "w") as f:
        f.write(content)


def label(x, y, text, size=15, color=INK, weight=600, anchor="middle"):
    return f'<text x="{x}" y="{y}" {FONT} font-size="{size}" font-weight="{weight}" fill="{color}" text-anchor="{anchor}">{text}</text>'


# ---------------------------------------------------------------- faces
def face(cx, cy, genuine, skin, hair):
    r = 78
    p = []
    # hair back + ears
    p.append(f'<circle cx="{cx-r+4}" cy="{cy+6}" r="13" fill="{skin}"/>')
    p.append(f'<circle cx="{cx+r-4}" cy="{cy+6}" r="13" fill="{skin}"/>')
    p.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{r-8}" ry="{r}" fill="{skin}"/>')
    p.append(f'<path d="M{cx-r+6},{cy-10} C{cx-r+2},{cy-r-14} {cx+r-2},{cy-r-14} {cx+r-6},{cy-10} C{cx+r-20},{cy-48} {cx-20},{cy-60} {cx-r+6},{cy-10}Z" fill="{hair}"/>')
    ey = cy - 4
    if genuine:
        # eyebrows slightly lowered, eyes narrowed into arcs, crow's feet, raised cheeks
        p.append(f'<path d="M{cx-44},{ey-22} q16,-6 30,0" stroke="{hair}" stroke-width="5" fill="none" stroke-linecap="round"/>')
        p.append(f'<path d="M{cx+14},{ey-22} q16,-6 30,0" stroke="{hair}" stroke-width="5" fill="none" stroke-linecap="round"/>')
        for sx in (-1, 1):
            ex = cx + sx * 29
            p.append(f'<path d="M{ex-13},{ey+2} q13,-12 26,0" stroke="{INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>')
            # lower lid pushed up
            p.append(f'<path d="M{ex-11},{ey+9} q11,5 22,0" stroke="#B97E5E" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/>')
            # crow's feet
            ox = ex + sx * 17
            for dy, ang in ((-6, -25), (0, 0), (6, 25)):
                x2 = ox + sx * 9 * math.cos(math.radians(ang))
                y2 = ey + dy + 9 * math.sin(math.radians(ang)) * 0.6
                p.append(f'<path d="M{ox},{ey+dy*0.6} L{x2:.1f},{y2+dy*0.4:.1f}" stroke="#B97E5E" stroke-width="2.2" stroke-linecap="round"/>')
            # raised cheeks
            p.append(f'<ellipse cx="{cx+sx*40}" cy="{ey+26}" rx="15" ry="9" fill="{CORAL}" opacity=".35"/>')
        # broad smile with teeth
        p.append(f'<path d="M{cx-32},{cy+28} Q{cx},{cy+66} {cx+32},{cy+28} Z" fill="#7A2E2E"/>')
        p.append(f'<path d="M{cx-28},{cy+30} Q{cx},{cy+42} {cx+28},{cy+30} L{cx+24},{cy+36} Q{cx},{cy+46} {cx-24},{cy+36}Z" fill="#FFFFFF"/>')
    else:
        p.append(f'<path d="M{cx-44},{ey-24} q16,-8 30,-2" stroke="{hair}" stroke-width="5" fill="none" stroke-linecap="round"/>')
        p.append(f'<path d="M{cx+14},{ey-26} q16,-6 30,2" stroke="{hair}" stroke-width="5" fill="none" stroke-linecap="round"/>')
        for sx in (-1, 1):
            ex = cx + sx * 29
            p.append(f'<ellipse cx="{ex}" cy="{ey}" rx="11" ry="8" fill="#FFFFFF"/>')
            p.append(f'<circle cx="{ex}" cy="{ey}" r="5.5" fill="{INK}"/>')
            p.append(f'<circle cx="{ex+2}" cy="{ey-2}" r="1.6" fill="#FFFFFF"/>')
        # mouth corners pulled up, lips closed, no cheek raise
        p.append(f'<path d="M{cx-30},{cy+32} Q{cx},{cy+48} {cx+30},{cy+32}" stroke="#8C3B3B" stroke-width="5" fill="none" stroke-linecap="round"/>')
    # nose
    p.append(f'<path d="M{cx},{cy+2} q-6,14 0,16" stroke="#B97E5E" stroke-width="3" fill="none" stroke-linecap="round"/>')
    return "\n".join(p)


body = face(108, 138, False, SKIN[0], HAIR[2]) + face(292, 138, True, SKIN[1], HAIR[1])
body += label(108, 262, "A", 20) + label(292, 262, "B", 20)
write("smile-compare.svg", svg(400, 290, body, "Two smiling faces. Face A smiles with the mouth only. Face B also narrows the eyes, raises the cheeks and shows crow's feet."))


# ---------------------------------------------------------------- seated person touching neck
def seated_neck():
    s, h = SKIN[2], HAIR[1]
    p = []
    # window + plant for context
    p.append(f'<rect x="28" y="30" width="96" height="84" rx="6" fill="#DCE8E6"/>')
    p.append(f'<path d="M76,30 V114 M28,72 H124" stroke="#FFFFFF" stroke-width="5"/>')
    # table with coffee and phone
    p.append(f'<rect x="268" y="200" width="112" height="10" rx="4" fill="#B98A62"/>')
    p.append(f'<rect x="318" y="210" width="8" height="70" fill="#B98A62"/>')
    p.append(f'<rect x="290" y="178" width="22" height="22" rx="4" fill="#FFFFFF" stroke="{INK}" stroke-width="2"/>')
    p.append(f'<path d="M312,184 q10,0 10,6 q0,6 -10,6" fill="none" stroke="{INK}" stroke-width="2"/>')
    p.append(f'<rect x="334" y="193" width="30" height="7" rx="2" fill="{INK}"/>')
    # chair
    p.append(f'<rect x="120" y="118" width="150" height="104" rx="18" fill="{MUSTARD}" opacity=".55"/>')
    p.append(f'<rect x="112" y="206" width="166" height="22" rx="10" fill="{MUSTARD}" opacity=".8"/>')
    p.append(f'<rect x="126" y="226" width="8" height="54" fill="{INK}" opacity=".6"/><rect x="256" y="226" width="8" height="54" fill="{INK}" opacity=".6"/>')
    # legs
    p.append(f'<path d="M172,214 L162,270" stroke="{NAVY}" stroke-width="22" stroke-linecap="round"/>')
    p.append(f'<path d="M218,214 L228,270" stroke="{NAVY}" stroke-width="22" stroke-linecap="round"/>')
    p.append(f'<ellipse cx="156" cy="276" rx="17" ry="7" fill="{INK}"/><ellipse cx="234" cy="276" rx="17" ry="7" fill="{INK}"/>')
    # torso
    p.append(f'<path d="M150,214 L156,150 Q195,134 234,150 L240,214 Z" fill="{TEAL}"/>')
    # neck
    p.append(f'<rect x="185" y="122" width="20" height="24" rx="6" fill="{s}"/>')
    # left arm resting on lap
    p.append(f'<path d="M160,158 L148,198 L196,206" stroke="{TEAL}" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'<circle cx="200" cy="206" r="9" fill="{s}"/>')
    # head
    p.append(f'<ellipse cx="195" cy="96" rx="30" ry="34" fill="{s}"/>')
    p.append(f'<path d="M165,92 C162,52 228,52 225,92 C214,72 186,70 165,92Z" fill="{h}"/>')
    p.append(f'<circle cx="184" cy="98" r="3" fill="{INK}"/><circle cx="206" cy="98" r="3" fill="{INK}"/>')
    p.append(f'<path d="M186,116 q9,-3 18,0" stroke="#5A2E22" stroke-width="2.5" fill="none" stroke-linecap="round"/>')
    p.append(f'<path d="M180,88 l9,2 M201,90 l9,-2" stroke="{h}" stroke-width="3" stroke-linecap="round"/>')
    # right arm raised, hand on side of neck
    p.append(f'<path d="M230,158 L262,196 L214,136" stroke="{TEAL}" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'<ellipse cx="208" cy="132" rx="11" ry="13" fill="{s}"/>')
    p.append(f'<path d="M200,124 l-6,-4 M202,130 l-8,-2" stroke="{s}" stroke-width="5" stroke-linecap="round"/>')
    return "\n".join(p)


write("neck-touch.svg", svg(400, 300, seated_neck(), "A seated man at a cafe table rubs the side of his neck with one hand while the other rests on his lap."))


# ---------------------------------------------------------------- standing conversation, feet toward the door
def standing(cx, skin, hair, shirt, head_dir, feet_dir, arms="down"):
    """Front-ish standing figure. head_dir/feet_dir: -1 left, 1 right."""
    p = []
    top = 70
    # legs
    p.append(f'<path d="M{cx-12},{top+128} L{cx-14},{top+192}" stroke="{NAVY}" stroke-width="18" stroke-linecap="round"/>')
    p.append(f'<path d="M{cx+12},{top+128} L{cx+14},{top+192}" stroke="{NAVY}" stroke-width="18" stroke-linecap="round"/>')
    # shoes pointing feet_dir
    for lx in (cx - 14, cx + 14):
        f = feet_dir
        heel = lx - f * 8
        toe = lx + f * 26
        p.append(f'<path d="M{heel},{top+188} L{lx+f*6},{top+188} Q{toe},{top+190} {toe},{top+200} L{heel},{top+200} Z" fill="{INK}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>')
    # torso
    p.append(f'<path d="M{cx-30},{top+132} L{cx-28},{top+56} Q{cx},{top+44} {cx+28},{top+56} L{cx+30},{top+132} Z" fill="{shirt}"/>')
    # arms
    if arms == "down":
        p.append(f'<path d="M{cx-27},{top+62} L{cx-38},{top+122}" stroke="{shirt}" stroke-width="15" stroke-linecap="round"/>')
        p.append(f'<path d="M{cx+27},{top+62} L{cx+38},{top+122}" stroke="{shirt}" stroke-width="15" stroke-linecap="round"/>')
        p.append(f'<circle cx="{cx-39}" cy="{top+128}" r="7.5" fill="{skin}"/><circle cx="{cx+39}" cy="{top+128}" r="7.5" fill="{skin}"/>')
    elif arms == "gesture":
        p.append(f'<path d="M{cx-27},{top+62} L{cx-38},{top+122}" stroke="{shirt}" stroke-width="15" stroke-linecap="round"/>')
        p.append(f'<circle cx="{cx-39}" cy="{top+128}" r="7.5" fill="{skin}"/>')
        d = head_dir
        p.append(f'<path d="M{cx+d*27},{top+62} L{cx+d*40},{top+104} L{cx+d*56},{top+86}" stroke="{shirt}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
        p.append(f'<circle cx="{cx+d*60}" cy="{top+82}" r="8" fill="{skin}"/>')
    # neck + head turned head_dir
    p.append(f'<rect x="{cx-8}" y="{top+30}" width="16" height="20" rx="5" fill="{skin}"/>')
    hx = cx + head_dir * 4
    p.append(f'<ellipse cx="{hx}" cy="{top+14}" rx="23" ry="27" fill="{skin}"/>')
    p.append(f'<path d="M{hx-23},{top+10} C{hx-24},{top-24} {hx+24},{top-24} {hx+23},{top+10} C{hx+12},{top-6} {hx-12},{top-6} {hx-23},{top+10}Z" fill="{hair}"/>')
    ex = hx + head_dir * 8
    p.append(f'<circle cx="{ex-7}" cy="{top+14}" r="2.6" fill="{INK}"/><circle cx="{ex+7}" cy="{top+14}" r="2.6" fill="{INK}"/>')
    p.append(f'<path d="M{ex-6},{top+28} q6,4 12,0" stroke="#5A2E22" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    p.append(f'<path d="M{ex},{top+16} l{head_dir*4},7 l{-head_dir*4},1" stroke="#00000033" stroke-width="2" fill="none"/>')
    return "\n".join(p)


def feet_door():
    p = []
    # floor
    p.append(f'<rect x="0" y="262" width="400" height="38" fill="#E6DED1"/>')
    # door on the left
    p.append(f'<rect x="18" y="66" width="70" height="198" rx="4" fill="#B98A62"/>')
    p.append(f'<rect x="28" y="78" width="50" height="76" rx="3" fill="#A57A55"/><rect x="28" y="166" width="50" height="86" rx="3" fill="#A57A55"/>')
    p.append(f'<circle cx="76" cy="166" r="4.5" fill="{MUSTARD}"/>')
    p.append(label(53, 58, "EXIT", 12, CORAL, 700))
    # person B (middle): head toward A (right), feet toward door (left)
    p.append(standing(188, SKIN[0], HAIR[0], CORAL, 1, -1))
    # person A (right): talking, gesturing toward B
    p.append(standing(318, SKIN[3], HAIR[1], TEAL, -1, -1, arms="gesture"))
    # speech bubble from A
    p.append(f'<path d="M268,30 h100 a12,12 0 0 1 12,12 v22 a12,12 0 0 1 -12,12 h-62 l-14,12 l2,-12 h-26 a12,12 0 0 1 -12,-12 v-22 a12,12 0 0 1 12,-12z" fill="#FFFFFF"/>')
    p.append(f'<circle cx="300" cy="53" r="4" fill="{MUTED}"/><circle cx="318" cy="53" r="4" fill="{MUTED}"/><circle cx="336" cy="53" r="4" fill="{MUTED}"/>')
    return "\n".join(p)


write("feet-door.svg", svg(400, 300, feet_door(), "Two men talk near an exit door. The man in the middle faces the speaker with his head, but both of his feet point toward the door."))


# ---------------------------------------------------------------- top-down group (F-formation)
def topdown_person(x, y, face_ang, shirt, skin, hair):
    a = math.radians(face_ang)
    p = []
    deg = face_ang + 90
    p.append(f'<ellipse cx="{x}" cy="{y}" rx="24" ry="12" fill="{shirt}" transform="rotate({deg:.1f} {x:.1f} {y:.1f})"/>')
    nx, ny = x + 9 * math.cos(a), y + 9 * math.sin(a)
    p.append(f'<circle cx="{nx:.1f}" cy="{ny:.1f}" r="5" fill="{skin}"/>')
    p.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11.5" fill="{hair}"/>')
    return "\n".join(p)


def group():
    p = []
    p.append(f'<rect x="0" y="0" width="400" height="300" rx="18" fill="#E9E3D6"/>')
    # floor tiles
    for i in range(0, 400, 50):
        p.append(f'<path d="M{i},0 V300" stroke="#DFD7C7" stroke-width="1.5"/>')
    for j in range(0, 300, 50):
        p.append(f'<path d="M0,{j} H400" stroke="#DFD7C7" stroke-width="1.5"/>')
    cx, cy, r = 175, 128, 62
    shirts = [TEAL, CORAL, NAVY, MUSTARD, PLUM]
    angs = [150, 210, 270, 330, 30]
    for i, t in enumerate(angs):
        x = cx + r * math.cos(math.radians(t))
        y = cy + r * math.sin(math.radians(t))
        face = math.degrees(math.atan2(cy - y, cx - x))
        p.append(topdown_person(x, y, face, shirts[i], SKIN[i % 4], HAIR[i % 4]))
    # closed pair, top right, facing each other closely
    p.append(topdown_person(318, 236, 0, PLUM, SKIN[1], HAIR[0]))
    p.append(topdown_person(352, 236, 180, TEAL, SKIN[3], HAIR[1]))
    # table with drinks at left bottom
    p.append(f'<circle cx="62" cy="236" r="30" fill="#B98A62"/><circle cx="54" cy="230" r="6" fill="#FFFFFF"/><circle cx="72" cy="242" r="6" fill="#FFFFFF"/>')
    # you
    p.append(topdown_person(175, 268, -90, "#9AA3B5", SKIN[0], HAIR[2]))
    p.append(label(210, 290, "you", 13, MUTED, 600, "start"))
    return "\n".join(p)


write("group-join.svg", svg(400, 300, group(), "Top-down view of a party. Five people stand in a horseshoe with an open gap facing you. Two people stand close together, facing each other. A table sits in the corner."))


# ---------------------------------------------------------------- crossed arms in the cold
def crossed_cold():
    s, h = SKIN[1], HAIR[3]
    p = []
    p.append(f'<rect x="0" y="0" width="400" height="300" rx="18" fill="#DDE8F0"/>')
    # snowflakes
    import random
    random.seed(4)
    for _ in range(26):
        x, y = random.randint(14, 386), random.randint(14, 250)
        if 140 < x < 260 and y > 40:
            continue
        p.append(f'<circle cx="{x}" cy="{y}" r="{random.choice([2,2.5,3,3.5])}" fill="#FFFFFF"/>')
    p.append(f'<rect x="0" y="258" width="400" height="42" fill="#F6F8FA"/>')
    # bus stop sign
    p.append(f'<rect x="320" y="100" width="6" height="160" fill="{MUTED}"/><rect x="296" y="74" width="54" height="34" rx="6" fill="{TEAL}"/>')
    p.append(label(323, 97, "BUS", 13, "#FFFFFF", 700))
    # thermometer
    p.append(f'<rect x="52" y="70" width="18" height="110" rx="9" fill="#FFFFFF" stroke="{INK}" stroke-width="2"/>')
    p.append(f'<circle cx="61" cy="186" r="15" fill="{TEAL}" stroke="{INK}" stroke-width="2"/><rect x="56" y="150" width="10" height="34" fill="{TEAL}"/>')
    p.append(label(61, 222, "-3°C", 13, INK, 700))
    cx, top = 200, 62
    p.append(f'<path d="M{cx-12},{top+132} L{cx-14},{top+192}" stroke="{NAVY}" stroke-width="18" stroke-linecap="round"/>')
    p.append(f'<path d="M{cx+12},{top+132} L{cx+14},{top+192}" stroke="{NAVY}" stroke-width="18" stroke-linecap="round"/>')
    p.append(f'<ellipse cx="{cx-16}" cy="{top+196}" rx="14" ry="6" fill="{INK}"/><ellipse cx="{cx+16}" cy="{top+196}" rx="14" ry="6" fill="{INK}"/>')
    p.append(f'<path d="M{cx-32},{top+138} L{cx-30},{top+56} Q{cx},{top+44} {cx+30},{top+56} L{cx+32},{top+138} Z" fill="{CORAL}"/>')
    # crossed arms
    p.append(f'<path d="M{cx-28},{top+62} L{cx-34},{top+100} L{cx+26},{top+80}" stroke="#A9483A" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'<path d="M{cx+28},{top+62} L{cx+34},{top+100} L{cx-26},{top+80}" stroke="#BF5743" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'<circle cx="{cx+30}" cy="{top+78}" r="7" fill="{s}"/><circle cx="{cx-30}" cy="{top+78}" r="7" fill="{s}"/>')
    # scarf
    p.append(f'<rect x="{cx-20}" y="{top+40}" width="40" height="14" rx="6" fill="{MUSTARD}"/><rect x="{cx+6}" y="{top+48}" width="12" height="34" rx="5" fill="{MUSTARD}"/>')
    p.append(f'<ellipse cx="{cx}" cy="{top+12}" rx="23" ry="27" fill="{s}"/>')
    # beanie
    p.append(f'<path d="M{cx-24},{top+6} C{cx-24},{top-30} {cx+24},{top-30} {cx+24},{top+6} Z" fill="{TEAL}"/><rect x="{cx-26}" y="{top}" width="52" height="9" rx="4" fill="#23877B"/><circle cx="{cx}" cy="{top-24}" r="6" fill="{MUSTARD}"/>')
    p.append(f'<circle cx="{cx-8}" cy="{top+16}" r="2.6" fill="{INK}"/><circle cx="{cx+8}" cy="{top+16}" r="2.6" fill="{INK}"/>')
    p.append(f'<path d="M{cx-6},{top+30} h12" stroke="#5A2E22" stroke-width="2.2" stroke-linecap="round"/>')
    # cold breath
    p.append(f'<path d="M{cx+28},{top+28} q10,-6 20,0 q10,6 20,0" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round"/>')
    return "\n".join(p)


write("crossed-arms-cold.svg", svg(400, 300, crossed_cold(), "A man in a beanie and scarf waits at a snowy bus stop at minus three degrees with his arms crossed."))


# ---------------------------------------------------------------- baseline chart
def baseline_chart():
    p = []
    x0, y0, w, hgt = 50, 40, 320, 190
    p.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{hgt}" rx="10" fill="#FFFFFF"/>')
    p.append(f'<rect x="{x0}" y="{y0+92}" width="{w}" height="40" fill="{TEAL}" opacity=".14"/>')
    p.append(label(x0 + 12, y0 + 150, "his normal range", 12, TEAL, 700, "start"))
    pts = [0, 6, -4, 3, -6, 5, -2, 4, -3, 2, 40, 46, 38, 4, -3, 5, -1]
    coords = []
    for i, v in enumerate(pts):
        x = x0 + 16 + i * (w - 32) / (len(pts) - 1)
        y = y0 + 112 - v * 1.5 + 10
        coords.append((x, y))
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in coords)
    p.append(f'<path d="{d}" stroke="{INK}" stroke-width="3.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')
    sx, sy = coords[11]
    p.append(f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="7" fill="{CORAL}"/>')
    p.append(f'<path d="M{sx-10:.1f},{sy-4:.1f} L{sx-34:.1f},{sy-14:.1f}" stroke="{CORAL}" stroke-width="2"/>')
    p.append(label(sx - 38, sy - 20, "a change", 13, CORAL, 700, "end"))
    p.append(label(sx - 38, sy - 5, "worth a question", 12, MUTED, 500, "end"))
    p.append(label(x0 + w / 2, y0 + hgt + 30, "time in the conversation  →", 13, MUTED, 500))
    p.append(f'<text {FONT} font-size="13" fill="{MUTED}" transform="translate(32 {y0+hgt/2+40}) rotate(-90)">fidgeting</text>')
    return "\n".join(p)


write("baseline-chart.svg", svg(400, 280, baseline_chart(), "A line chart of one man's fidgeting over a conversation. It stays inside his normal range, then briefly spikes. The spike is labelled: a change worth a question."))


# ---------------------------------------------------------------- coin flip bar chart
def coin_chart():
    p = []
    base_y, top_y = 220, 40
    def yv(v):
        return base_y - (v / 100) * (base_y - top_y)
    bars = [("Coin flip", 50, "#B8BCC8"), ("Average person", 54, CORAL), ("Spotting lies", 47, NAVY), ("Spotting truths", 61, TEAL)]
    bw, gap, x = 62, 26, 50
    p.append(f'<path d="M36,{base_y} H380" stroke="{MUTED}" stroke-width="1.5"/>')
    p.append(f'<path d="M36,{yv(50):.1f} H380" stroke="{MUTED}" stroke-width="1.5" stroke-dasharray="5 5"/>')
    for name, v, c in bars:
        y = yv(v)
        p.append(f'<rect x="{x}" y="{y:.1f}" width="{bw}" height="{base_y-y:.1f}" rx="6" fill="{c}"/>')
        p.append(label(x + bw / 2, y - 8, f"{v}%", 16, INK, 700))
        words = name.split(" ")
        p.append(label(x + bw / 2, base_y + 20, words[0], 12, INK, 600))
        if len(words) > 1:
            p.append(label(x + bw / 2, base_y + 35, words[1], 12, INK, 600))
        x += bw + gap
    return "\n".join(p)


write("lie-accuracy.svg", svg(400, 270, coin_chart(), "Bar chart. A coin flip is right 50 percent of the time. The average person judging lies and truths is right 54 percent. People catch only 47 percent of lies but 61 percent of truths."))


# ---------------------------------------------------------------- Gross process model
def gross():
    p = []
    steps = [("1", "Pick the", "situation"), ("2", "Change the", "situation"), ("3", "Shift your", "attention"), ("4", "Rethink", "what it means"), ("5", "Adjust your", "response")]
    x = 20
    w = 64
    for i, (n, a, b) in enumerate(steps):
        c = [TEAL, TEAL, MUSTARD, CORAL, NAVY][i]
        p.append(f'<rect x="{x}" y="70" width="{w}" height="110" rx="12" fill="#FFFFFF"/>')
        p.append(f'<circle cx="{x+w/2}" cy="96" r="15" fill="{c}"/>')
        p.append(label(x + w / 2, 101, n, 15, "#FFFFFF", 700))
        p.append(label(x + w / 2, 136, a, 10.5, INK, 600))
        p.append(label(x + w / 2, 151, b, 10.5, INK, 600))
        if i < 4:
            p.append(f'<path d="M{x+w+2},125 l8,0" stroke="{MUTED}" stroke-width="2.5" marker-end="url(#ar)"/>')
        x += w + 12
    p.insert(0, f'<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="{MUTED}"/></marker></defs>')
    p.append(label(200, 42, "Five places to steer an emotion", 16, INK, 700))
    p.append(f'<path d="M24,206 H376" stroke="{MUTED}" stroke-width="2" marker-end="url(#ar)"/>')
    p.append(label(24, 228, "earlier = easier", 12, TEAL, 700, "start"))
    p.append(label(376, 228, "later = harder", 12, CORAL, 700, "end"))
    return "\n".join(p)


write("emotion-steps.svg", svg(400, 250, gross(), "Five steps in order: pick the situation, change the situation, shift your attention, rethink what it means, adjust your response. Earlier steps are easier than later ones."))


# ---------------------------------------------------------------- trust triangle
def trust():
    p = []
    A = (200, 72); B = (92, 222); C = (308, 222)
    p.append(f'<path d="M{A[0]},{A[1]} L{B[0]},{B[1]} L{C[0]},{C[1]} Z" fill="{TEAL}" opacity=".12" stroke="{TEAL}" stroke-width="3" stroke-linejoin="round"/>')
    p.append(label(200, 180, "TRUST", 22, TEAL, 800))
    for (x, y), t, sub, c in ((A, "Ability", "can you do it?", NAVY), (B, "Benevolence", "do you care about me?", CORAL), (C, "Integrity", "do you keep your word?", MUSTARD)):
        p.append(f'<circle cx="{x}" cy="{y}" r="15" fill="{c}"/>')
        dy = -46 if y < 100 else 36
        p.append(label(x, y + dy, t, 15, INK, 700))
        p.append(label(x, y + dy + 16, sub, 11.5, MUTED, 500))
    return "\n".join(p)


write("trust-triangle.svg", svg(400, 290, trust(), "A triangle labelled trust. Its corners are ability (can you do it?), benevolence (do you care about me?), and integrity (do you keep your word?)."))


# ---------------------------------------------------------------- behavioral change stairway
def stairway():
    p = []
    steps = ["Active listening", "Empathy", "Rapport", "Influence", "Change"]
    cols = [TEAL, "#3FAE9F", MUSTARD, CORAL, NAVY]
    x, y = 20, 232
    sw, sh = 72, 36
    for i, s in enumerate(steps):
        h = sh * (i + 1)
        p.append(f'<rect x="{x}" y="{y-h}" width="{sw}" height="{h}" rx="6" fill="{cols[i]}"/>')
        parts = s.split(" ")
        for k, wd in enumerate(parts):
            p.append(label(x + sw / 2, y - h - 10 - (len(parts) - 1 - k) * 14, wd, 11.5, INK, 700))
        p.append(label(x + sw / 2, y - 12, str(i + 1), 14, "#FFFFFF", 800))
        x += sw + 3
    p.append(label(20, 30, "Each step stands on the one below", 13, MUTED, 600, "start"))
    return "\n".join(p)


write("rapport-stairway.svg", svg(400, 250, stairway(), "A staircase of five steps: active listening, empathy, rapport, influence, change. Each step rests on the one below."))


# ---------------------------------------------------------------- manipulation cycle
def cycle():
    p = []
    cx, cy, r = 200, 150, 88
    items = [("Charm", "love bombing", -90, CORAL), ("Pressure", "guilt, urgency", 30, NAVY), ("Doubt", "denial, blame", 150, PLUM)]
    p.insert(0, f'<defs><marker id="ac" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="{MUTED}"/></marker></defs>')
    for i, (t, sub, ang, c) in enumerate(items):
        a1 = math.radians(ang + 28)
        a2 = math.radians(ang + 120 - 28)
        x1, y1 = cx + r * math.cos(a1), cy + r * math.sin(a1)
        x2, y2 = cx + r * math.cos(a2), cy + r * math.sin(a2)
        p.append(f'<path d="M{x1:.1f},{y1:.1f} A{r},{r} 0 0 1 {x2:.1f},{y2:.1f}" stroke="{MUTED}" stroke-width="2.5" fill="none" marker-end="url(#ac)"/>')
    for t, sub, ang, c in items:
        a = math.radians(ang)
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        p.append(f'<rect x="{x-58:.1f}" y="{y-24:.1f}" width="116" height="48" rx="12" fill="{c}"/>')
        p.append(label(x, y - 2, t, 15, "#FFFFFF", 700))
        p.append(label(x, y + 14, sub, 11, "#FFFFFF", 500))
    p.append(label(cx, cy + 4, "repeat", 13, MUTED, 600))
    return "\n".join(p)


write("manipulation-cycle.svg", svg(400, 290, cycle(), "A loop of three stages that repeats: charm (love bombing), pressure (guilt, urgency), and doubt (denial, blame)."))


# ---------------------------------------------------------------- mirroring meeting
def meeting():
    p = []
    p.append(f'<rect x="60" y="196" width="280" height="14" rx="6" fill="#B98A62"/><rect x="190" y="210" width="20" height="70" fill="#A57A55"/>')
    p.append(f'<rect x="170" y="176" width="40" height="22" rx="3" fill="#FFFFFF" stroke="{INK}" stroke-width="2"/>')
    for cx, skin, hair, shirt, d in ((110, SKIN[0], HAIR[2], NAVY, 1), (290, SKIN[2], HAIR[1], TEAL, -1)):
        top = 70
        p.append(f'<path d="M{cx-28},{top+128} L{cx-26},{top+56} Q{cx},{top+44} {cx+26},{top+56} L{cx+28},{top+128} Z" fill="{shirt}"/>')
        # forearms on table leaning in, chin on hand for the far arm
        p.append(f'<path d="M{cx+d*24},{top+62} L{cx+d*34},{top+116} L{cx+d*70},{top+120}" stroke="{shirt}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
        p.append(f'<circle cx="{cx+d*76}" cy="{top+120}" r="7" fill="{skin}"/>')
        p.append(f'<path d="M{cx-d*24},{top+62} L{cx-d*20},{top+112} L{cx+d*2},{top+40}" stroke="{shirt}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
        p.append(f'<rect x="{cx-8}" y="{top+28}" width="16" height="18" rx="5" fill="{skin}"/>')
        hx = cx + d * 6
        p.append(f'<ellipse cx="{hx}" cy="{top+12}" rx="22" ry="26" fill="{skin}"/>')
        p.append(f'<path d="M{hx-22},{top+8} C{hx-23},{top-24} {hx+23},{top-24} {hx+22},{top+8} C{hx+12},{top-6} {hx-12},{top-6} {hx-22},{top+8}Z" fill="{hair}"/>')
        p.append(f'<circle cx="{cx+d*4}" cy="{top+38}" r="7" fill="{skin}"/>')
        ex = hx + d * 7
        p.append(f'<circle cx="{ex-6}" cy="{top+12}" r="2.5" fill="{INK}"/><circle cx="{ex+6}" cy="{top+12}" r="2.5" fill="{INK}"/>')
        p.append(f'<path d="M{ex-6},{top+24} q6,5 12,0" stroke="#5A2E22" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    p.append(f'<path d="M150,46 C180,24 220,24 250,46" stroke="{CORAL}" stroke-width="2.5" fill="none" stroke-dasharray="4 5"/>')
    p.append(label(200, 30, "matching postures", 12, CORAL, 700))
    return "\n".join(p)


write("mirroring.svg", svg(400, 290, meeting(), "Two men at a meeting table lean in with the same posture, each resting a chin on one hand, mirror images of each other."))

print("ok")
