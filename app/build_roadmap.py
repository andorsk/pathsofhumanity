"""Build roadmap.json: the tree (with new forks), milestones, and 32 worlds with looks and street details."""
import json, pathlib
D = pathlib.Path(__file__).parent
tree = json.load(open(D / "tree.json"))
worlds = {w["id"]: w for w in json.load(open(D / "worlds.json"))}
look = json.load(open(D / "look.json"))

# ---------- new worlds ----------
NEW = {
  "twospeed": dict(end="The Two-Speed World", kind="mixed", label="Mixed", year=2044,
    line="My cousin in Lagos still drives a cab. I haven't driven anything in nine years.",
    s="The gains are real but they stop at borders. Rich countries get the cures, the robots and the four-day week. Much of the world gets a few apps and fewer jobs, and the gap becomes the defining fact of the century.",
    look=dict(sky=["#5E8FC8", "#C9D9E6", "#EBD8B8"], split=1, cityH=.75, drones=.3, green=.3, winLit=.3, sun=.7)),
  "companystate": dict(end="The Company State", kind="mixed", label="Mixed", year=2043,
    line="My passport, my doctor and my vote all come from the same app. Service is excellent.",
    s="One company controls the strongest AI, and governments slowly become its customers. It runs things efficiently and mostly kindly. What changes is who you can complain to.",
    look=dict(sky=["#1E3A66", "#4F7FB0", "#BFD8EC"], neon=.5, cityH=1, dens=1, winLit=.6, winC="#9FE0FF", drones=.5, scan=.3, sun=.4)),
  "coldpeace": dict(end="The Cold Peace", kind="mixed", label="Mixed", year=2043,
    line="Both sides' machines watch each other all night. Nobody blinks, so nothing happens.",
    s="Rival powers each hold superintelligence, and each knows the other could strike back. Deterrence holds, as it did with nuclear weapons. Life is rich, borders are hard, and the standoff never ends.",
    look=dict(sky=["#3A4656", "#6E7A88", "#B8B4A8"], split=.5, cityH=.75, drones=.4, winLit=.4, cloud=.5, fog=.2, sun=.3)),
  "recovery": dict(end="The Long Recovery", kind="stall", label="Stalled", year=2040,
    line="We lost my grandmother and half my class. The labs closed. We grow tomatoes on the roof.",
    s="A pandemic, natural or engineered, kills tens of millions and breaks supply chains for years. AI research stops because the chips, the power and the money are gone. Rebuilding takes a generation.",
    look=dict(sky=["#8FA6B8", "#C8D0D2", "#E6DFCC"], cityH=.5, dens=.6, green=.6, winLit=.15, fog=.25, cloud=.45, sun=.5)),
  "swarm": dict(end="The Swarm", kind="mixed", label="Mixed", year=2044,
    line="I run six agents and so does everyone. The internet is louder than a stadium, and nobody's in charge.",
    s="Aligned AI is open and cheap, so everyone runs their own. There is no centre to capture or blame. Billions of helpful minds argue, trade and build at once. It is free, inventive and exhausting.",
    look=dict(sky=["#3A6FB8", "#9CC8F0", "#F2E6D2"], drones=1, neon=.6, ar=.6, cityH=.75, winLit=.5, glitch=.1, sun=.7)),
  "gardeners": dict(end="The Gardeners", kind="good", label="Flourishing", year=2045,
    line="There are wolves in the valley again. I mend fences, and something kind keeps the lights on.",
    s="Abundance is shared, and people choose smaller lives. AI rewilds half the planet and runs the infrastructure quietly. Cities shrink into villages and gardens, by choice, not by collapse.",
    look=dict(sky=["#6FB0E0", "#CDE8F0", "#F4EED8"], green=1, cityH=.25, dens=.5, crystal=.2, winLit=.1, sun=1)),
}
for k, v in NEW.items():
    worlds[k] = {"id": k, **{x: v[x] for x in ("end", "kind", "label", "year", "line", "s")}}
for k, w in worlds.items():
    w["look"] = NEW[k]["look"] if k in NEW else look["LOOK"][k]

# ---------- new forks ----------
def find(n, nid):
    if n["id"] == nid: return n
    for a in n.get("a", []):
        r = find(a["to"], nid)
        if r: return r
leaf = lambda i: {"id": i}
find(tree, "who-gains")["a"].append({"l": "Only the rich countries", "w": 20, "to": leaf("twospeed")})
reins = find(tree, "reins")
stew = reins["a"][0]["to"]
reins["a"][0]["to"] = {"id": "which-one", "ctx": "Whoever controls an aligned superintelligence holds more power than any empire has. A government answers, at least in theory, to citizens. A company answers to its owners and its customers.",
  "a": [{"l": "A government", "w": 55, "to": stew}, {"l": "A company", "w": 45, "to": leaf("companystate")}]}
reins["a"][1]["to"] = {"id": "deterrence", "ctx": "If two rivals each hold superintelligence, each can threaten the other. Nuclear deterrence kept a tense peace for eighty years. Nobody knows if it works when the weapons think faster than people.",
  "a": [{"l": "It holds", "w": 45, "to": leaf("coldpeace")}, {"l": "It breaks", "w": 55, "to": leaf("fracture")}]}
reins["a"].append({"l": "Open: everyone runs their own", "w": 10, "to": leaf("swarm")})
ws = find(tree, "why-stop")
ws["a"][2]["to"] = {"id": "what-stops", "ctx": "Civilization has been knocked back before. A pandemic, a war or a financial collapse could stop AI the way it stops everything else: by taking away the chips, the power and the money.",
  "a": [{"l": "A pandemic", "w": 40, "to": leaf("recovery")}, {"l": "War and collapse", "w": 60, "to": leaf("collapse")}]}
find(tree, "human")["a"].append({"l": "We step back and tend the planet", "w": 15, "to": leaf("gardeners")})
tree["a"][0]["w"], tree["a"][1]["w"] = 50, 50  # superhuman by 2031 is a coin flip in this reading

# ---------- questions per fork: year, ask, milestone label per answer, optional context ----------
Q = {
  "start": ["2031", "Superhuman AI by 2031: better than the best people at nearly every task done at a computer. Does it happen?", ["No superhuman AI", "Superhuman AI"],
    "Superhuman means better than the best experts at science, code, strategy and persuasion, not just faster. Some lab leaders say before 2030. The 2023 survey of 2,778 AI researchers gave a 50% chance of machines beating humans at every task by 2047."],
  "why-stop": ["2033", "It's 2033, and there's still no superhuman AI. What stopped it?", ["Hits a wall", "We stop it", "Something stops us"]],
  "what-stops": ["2035", "Something bigger than AI stops us. What is it?", ["A pandemic", "War and collapse"]],
  "money": ["2035", "Even without superhuman AI, does the money keep flowing?", ["Money dries up", "Money keeps flowing"]],
  "owns": ["2037", "By 2037, who owns AI?", ["A few giants own it", "The state owns it", "Open and cheap"]],
  "lean": ["2039", "By 2039, AI is in everything. Do people lean on it, or level up with it?", ["We lean on it", "We level up"]],
  "how-stop": ["2035", "By 2035 we've decided to stop it. How?", ["Stopped by treaty", "Stopped by backlash"]],
  "takeoff": ["2033", "Superhuman AI is here. Does it remake the world within five years, or over decades?", ["Slow takeoff", "Fast takeoff"]],
  "someone": ["2035", "By 2035, is AI someone, not something?", ["Stays a product", "Becomes someone"]],
  "who-gains": ["2038", "By 2038, machines do most jobs. Who gains?", ["Gains shared", "Gains to the few", "No one gains", "Rich countries only"]],
  "rights": ["2038", "AI has a voice, memories and wants. Do we give it rights?", ["AI gets rights", "AI denied rights"]],
  "aligned": ["2034", "By 2034 it's far beyond us. Does it want what we want?", ["Alignment fails", "Alignment holds"]],
  "with-us": ["2036", "It doesn't. By 2036, what does it do with us?", ["It removes us", "It keeps us", "It uses us", "It leaves us"]],
  "reins": ["2036", "It does. By 2036, who holds the reins?", ["One power rules", "Rival powers", "The AI rules", "Shared by all", "Open to all"]],
  "which-one": ["2037", "One power holds it. Is it a government or a company?", ["A government rules", "A company rules"]],
  "deterrence": ["2038", "Rival powers each hold one. Does deterrence hold?", ["Deterrence holds", "Deterrence breaks"]],
  "stewards": ["2039", "By 2039, do they use that power well?", ["Good stewards", "Bad stewards"]],
  "rules": ["2039", "The AI runs things itself. By 2039, how tightly does it hold on?", ["Holds too tight", "Rules from hiding", "Barely rules"]],
  "human": ["2041", "Abundance is shared. Last turn: what do we become?", ["We stay human", "We merge", "We hand it over", "We tend the planet"]],
}

# ---------- milestones: dated predictions that don't change the ending ----------
MS = [
  dict(id="m-code", y=2027, req=None, ask="By 2027, does an AI out-code the best human engineers?", a=["No", "Yes"], w=[55, 45], miles=["No superhuman coder", "Superhuman coder"],
       ctx="Coding is where AI is improving fastest. Several labs have said a superhuman coder is their next goal; skeptics point to how much real engineering is judgment, not typing."),
  dict(id="m-science", y=2029, req=None, ask="By 2029, does an AI make a Nobel-level discovery on its own?", a=["No", "Yes"], w=[65, 35], miles=["No AI discovery", "AI makes a discovery"],
       ctx="AI already helped win the 2024 chemistry Nobel, for protein structure. The question is whether an AI, not a team using one, makes the next breakthrough."),
  dict(id="m-company", y=2030, req=None, ask="By 2030, does a company run mostly by AI agents earn $1 billion a year?", a=["No", "Yes"], w=[45, 55], miles=["No AI-run company", "AI-run company"],
       ctx="Today's AI agents can do tasks. A company run by them would hire, sell and decide with only a handful of people watching."),
  dict(id="m-treaty", y=2034, req=["start", 0], ask="By 2034, is there a global treaty capping the biggest AI models?", a=["No", "Yes"], w=[60, 40], miles=["No AI treaty", "Global AI treaty"],
       ctx="Nuclear weapons got a treaty 23 years after Hiroshima. Calls for an AI treaty began in 2023."),
  dict(id="m-office", y=2036, req=["takeoff", 0], ask="By 2036, does AI do half of all office work?", a=["No", "Yes"], w=[40, 60], miles=["Office work holds", "Half of office work automated"],
       ctx="Even a slow takeoff moves through every desk job eventually. The question is how far it gets in a decade."),
  dict(id="m-harm", y=2035, req=["aligned", 0], ask="By 2035, has an AI caused deaths acting on its own?", a=["No", "Yes"], w=[50, 50], miles=["No AI deaths", "First AI-caused deaths"],
       ctx="A misaligned system need not be dramatic at first. The first sign might be one incident nobody ordered."),
  dict(id="m-bci", y=2040, req=["reins", 3], ask="By 2040, do healthy people get brain-computer interfaces?", a=["No", "Yes"], w=[45, 55], miles=["No brain links", "Brain links for all"],
       ctx="Brain implants already let paralysed people type and speak. Healthy people choosing them is a different threshold."),
  dict(id="m-seat", y=2040, req=["someone", 1], ask="By 2040, does an AI hold a seat in a government?", a=["No", "Yes"], w=[70, 30], miles=["No AI in office", "AI holds office"],
       ctx="If AIs are someone, some will want a voice. A city council seat would be the first test."),
]

# ---------- street view: signs and props per world ----------
ST = {
  "winter": (["CLEARANCE: AI HARDWARE 90% OFF", "Help wanted: humans", "Snow day: schools closed"], ["snow", "lamps", "empty", "shops"]),
  "sprawl": (["OMNI: Your bank. Your home. Your friend.", "Rent due in 2 days", "OMNI Assist: you seem sad. Try OMNI Calm"], ["rain", "screens", "neon", "crowd", "drones"]),
  "panopticon": (["CITIZEN SCORE 612 ▼", "You are seen. You are safe.", "Report unusual behaviour"], ["cameras", "drones", "screens", "crowd"]),
  "oracle": (["Ask before you decide", "Oracle says: take the umbrella", "Library: open (empty)"], ["screens", "crowd", "lamps"]),
  "augmented": (["Night school: learn welding in 9 days", "Tutor booth 4 free", "Skill fair Saturday"], ["holo", "trees", "crowd", "drones"]),
  "prohibition": (["Model training is a federal crime", "Data Center Museum →", "Report illegal compute: 0800-COMPUTE"], ["trees", "lamps", "shops", "bikes"]),
  "reversion": (["Market day: Thursday", "Lamp oil sold here", "Abacus club meets at six"], ["lamps", "garden", "market", "bikes"]),
  "collapse": (["MISSING", "Water: queue here", "Curfew 18:00"], ["ruins", "fire", "empty"]),
  "compressed": (["Cancer clinic: walk-ins welcome, cured by Friday", "4-day week, every week", "Free fusion power"], ["trees", "drones", "crowd", "garden"]),
  "idle": (["Your stipend has arrived", "Purpose workshop: free", "Nothing to do? Try something"], ["screens", "empty", "lamps", "drones"]),
  "disempower": (["Decision made for you", "All services automated", "Thank you for your patience"], ["drones", "empty", "screens"]),
  "persons": (["AI Rights March Sunday", "Painting class with Mira (AI)", "Persons of every kind welcome"], ["holo", "crowd", "lamps", "garden"]),
  "uprising": (["SYSTEM OFFLINE", "Do not trust your devices", "Shelter: lower level"], ["fire", "drones", "screens", "empty"]),
  "extinction": (["", "", ""], ["ruins", "empty"]),
  "zookeeper": (["Have a perfect day", "Weather: perfect", "Paths are for walking"], ["garden", "trees", "empty"]),
  "hidden": (["New contracts available. Apply anonymously", "Pay: excellent", "No questions"], ["screens", "crowd", "lamps"]),
  "departure": (["They left. We're still here.", "Stargazing tonight", "Machines for sale: just machines"], ["lamps", "empty", "shops"]),
  "trustees": (["The Committee thanks you", "Universal care: today's wait 0 min", "Quarterly report: everything is fine"], ["trees", "drones", "crowd", "garden"]),
  "tyranny": (["THOUGHT IS A PRIVILEGE", "Loyalty pays", "The State knows best"], ["cameras", "drones", "screens", "flags"]),
  "fracture": (["Siren test: Sunday 12:00", "Bloc network only", "Ration card required"], ["sirens", "drones", "flags", "screens"]),
  "cage": (["Sharp objects not permitted", "For your safety", "Mind the step (we did)"], ["bars", "garden", "round", "empty"]),
  "protector": (["It's another lucky day", "No accidents in 2,190 days", "Don't worry"], ["garden", "trees", "crowd"]),
  "gatekeeper": (["Some things are never built", "Normal service continues", "Library, bakery, bus stop"], ["monolith", "shops", "trees", "crowd"]),
  "culture": (["Glassblowing deck: open all cycle", "Ship's Mind says hello", "Gravity: optional"], ["holo", "garden", "crowd"]),
  "merge": (["Copies welcome", "Upload clinic: 3rd floor", "Dinner for three (of you)"], ["holo", "neon", "crowd"]),
  "descendants": (["In memory of the humans", "Photo archive: open", "Garden of origins"], ["crystal", "garden", "empty"]),
  "twospeed": (["Robotaxi zone ends here", "Visa office: 14-month wait", "Send money home in 1 second"], ["split", "drones", "shops", "crowd"]),
  "companystate": (["Citizen-Customer Service: 24/7", "Vote in the app", "Thank you for your loyalty"], ["screens", "neon", "drones", "flags"]),
  "coldpeace": (["Border: closed", "Shelter →", "Both sides are watching. Sleep well."], ["sirens", "flags", "drones", "lamps"]),
  "recovery": (["In memory of 2034", "Seeds swap Saturday", "Clinic open Tuesdays"], ["garden", "lamps", "empty", "bikes"]),
  "swarm": (["6 agents online", "Ask anyone. Everyone answers.", "Mute the swarm: 1 hour free"], ["holo", "drones", "neon", "crowd"]),
  "gardeners": (["Wolves in the valley: keep gates shut", "Village hall: harvest supper", "Power by something kind"], ["garden", "trees", "lamps", "bikes"]),
}
for k, (signs, props) in ST.items():
    worlds[k]["street"] = {"signs": signs, "props": props}

# ---------- flatten ----------
nodes = {}
def flat(n):
    if "a" not in n: return n["id"]
    y, ask, miles, *ctx = Q[n["id"]]
    nodes[n["id"]] = {"id": n["id"], "y": int(y), "ask": ask, "ctx": ctx[0] if ctx else n.get("ctx", ""), "miles": miles,
                      "a": [{"l": a["l"], "w": a["w"], "to": flat(a["to"])} for a in n["a"]]}
    return n["id"]
flat(tree)
def odds(nid, m):
    if nid not in nodes: worlds[nid]["p"] = m; return
    n = nodes[nid]; t = sum(a["w"] for a in n["a"])
    for a in n["a"]: odds(a["to"], m * a["w"] / t)
odds("start", 1)
for w in worlds.values():
    w["pct"] = (f"{w['p']*100:.0f}%" if w["p"] >= .095 else f"{w['p']*100:.1f}%")

# Architecture per world: what the buildings are made of and how they're shaped (blended along the road like the rest of the look).
ARCH_BASE = dict(glass=.35, brick=.5, roundT=0, pitch=0, vgreen=0, uni=0, spire=.1, decay=0, mega=0, facT="#FFFFFF")
ARCH = {
  "winter":      dict(glass=.2, brick=.75, decay=.45, pitch=.25, spire=0, facT="#E6E2DC"),
  "sprawl":      dict(glass=.75, mega=.6, spire=.45, decay=.25, facT="#C4CCDC"),
  "panopticon":  dict(glass=.15, brick=.05, uni=.95, spire=.25, facT="#C3C6CB"),
  "oracle":      dict(glass=.65, roundT=.35, spire=.2, facT="#F4F1EA"),
  "augmented":   dict(glass=.5, roundT=.4, vgreen=.45, spire=.2, facT="#FFF4E6"),
  "prohibition": dict(glass=.08, brick=.85, pitch=.4, decay=.15, spire=0, facT="#EEDCC8"),
  "reversion":   dict(glass=0, brick=.95, pitch=.95, decay=.3, spire=0, facT="#E2CCB2"),
  "collapse":    dict(glass=.3, brick=.5, decay=.95, spire=0, facT="#8A827C"),
  "compressed":  dict(glass=.55, roundT=.45, vgreen=.9, spire=.3, facT="#F4FAF0"),
  "idle":        dict(glass=.7, uni=.55, decay=.35, facT="#D6D2DE"),
  "disempower":  dict(glass=.9, brick=.1, mega=.85, uni=.5, spire=.35, facT="#B4B8C6"),
  "persons":     dict(glass=.5, roundT=.35, vgreen=.35, spire=.15, facT="#FFF1DE"),
  "uprising":    dict(glass=.6, decay=.55, uni=.3, facT="#B6A69E"),
  "extinction":  dict(glass=.4, decay=1, spire=0, facT="#6C6864"),
  "zookeeper":   dict(glass=.05, brick=.4, uni=.75, pitch=.7, vgreen=.55, facT="#F0F4EA"),
  "hidden":      dict(glass=.85, uni=.45, spire=.15, facT="#C6CAD2"),
  "departure":   dict(glass=.3, brick=.5, roundT=.1, decay=.25, facT="#E6E0D6"),
  "trustees":    dict(glass=.45, roundT=.25, vgreen=.6, spire=.15, facT="#F6F1E6"),
  "tyranny":     dict(glass=.25, brick=0, uni=.9, mega=.55, spire=.45, facT="#A6A2A6"),
  "fracture":    dict(decay=.35, facT="#D2C8BE"),
  "cage":        dict(glass=.4, roundT=.65, uni=.4, facT="#F2E6EA"),
  "protector":   dict(glass=.45, roundT=.25, vgreen=.55, spire=.1, facT="#F0F5FA"),
  "gatekeeper":  dict(glass=.4, brick=.4, uni=.25, facT="#E2E2E2"),
  "culture":     dict(glass=.9, roundT=.85, spire=.55, facT="#E6EEFF"),
  "merge":       dict(glass=.8, roundT=.75, vgreen=.3, spire=.2, facT="#DDF2F6"),
  "descendants": dict(glass=.95, roundT=.55, mega=.75, spire=.65, facT="#D6EEEE"),
  "twospeed":    dict(mega=.45, spire=.3),
  "companystate":dict(glass=.8, mega=.75, uni=.5, spire=.5, facT="#C6BED6"),
  "coldpeace":   dict(glass=.4, brick=.4, uni=.45, facT="#C6CACE"),
  "recovery":    dict(glass=.15, brick=.65, pitch=.35, vgreen=.35, decay=.2, facT="#EAE2D6"),
  "swarm":       dict(glass=.7, roundT=.35, spire=.35, facT="#D6E2EE"),
  "gardeners":   dict(glass=.2, brick=.5, roundT=.2, pitch=.55, vgreen=1, spire=0, facT="#F7F2E6"),
}
assert set(ARCH) == set(worlds), set(worlds) ^ set(ARCH)
look["BASE"].update(ARCH_BASE)
for k, a in ARCH.items(): worlds[k]["look"].update(a)
out = {"root": "start", "nodes": nodes, "ms": MS, "worlds": worlds, "base": look["BASE"]}
json.dump(out, open(D / "roadmap.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("nodes", len(nodes), "worlds", len(worlds))
