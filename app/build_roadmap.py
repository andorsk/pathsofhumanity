"""Build roadmap.json: a graph of 10 dated questions and 36 worlds with looks, street details and reading lists."""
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
  "longlived": dict(end="The Long-Lived Few", kind="bad", label="Catastrophe", year=2046,
    line="My boss is 131 and looks forty. My dad died at 71, of something they cured in 2039.",
    s="Aging becomes treatable, at a price. The rich add decades, then centuries, and keep their money and their seats. Everyone else ages on schedule, working for people who will outlive their grandchildren.",
    look=dict(sky=["#4A78B8", "#A9C6E4", "#EED9BC"], split=.55, cityH=.8, glass=.6, winLit=.35, neon=.2, drones=.3, sun=.6)),
  "enclave": dict(end="The Enclave", kind="bad", label="Catastrophe", year=2046,
    line="From our side you can see their gardens. Nobody on their side looks over the wall.",
    s="The long-lived rich wall themselves off in gated cities with clean air, private security and medicine that keeps them young. Outside, a crowded majority gets the leftovers. It is the oldest dystopia in fiction, built with the newest tools.",
    look=dict(sky=["#5A7C9E", "#B4BEC4", "#D8C8A8"], split=.9, wall=1, scan=.35, drones=.6, cityH=.7, fog=.25, decay=.3, winLit=.3, sun=.5)),
  "lottery": dict(end="The Lottery", kind="mixed", label="Mixed", year=2046,
    line="I drew a long life at sixteen. My sister didn't. We still have dinner on Sundays.",
    s="Long life can't be made for everyone yet, so the state draws it by lottery. It is fair in the narrowest sense. Every family is split between people who will see the next century and people who won't.",
    look=dict(sky=["#5E86B4", "#B8CCE0", "#E8DCC4"], uni=.5, scan=.2, cityH=.6, winLit=.3, green=.3, sun=.6)),
  "upgrade": dict(end="The Upgrade Divide", kind="bad", label="Catastrophe", year=2046,
    line="I can't afford the implant, so I can't get the job, so I can't afford the implant.",
    s="Anyone can run their own AI, but the brain implants that keep you competitive cost a fortune. The enhanced pull ahead in every field, every year, and their children start ahead too.",
    look=dict(sky=["#33508A", "#8AA6D6", "#E6D2C0"], split=.5, ar=.8, neon=.5, cityH=.8, drones=.5, winLit=.45, sun=.5)),
}
for k, v in NEW.items():
    worlds[k] = {"id": k, **{x: v[x] for x in ("end", "kind", "label", "year", "line", "s")}}
for k, w in worlds.items():
    w["look"] = NEW[k]["look"] if k in NEW else look["LOOK"][k]


# ---------- the questions ----------
# Each answer: label, forecaster weight, short timeline label, look changes it makes right away (fx),
# what you'll see (see), and the billboard it puts up (sign).
def A(l, w, mile, fx=None, see=(), sign=""):
    return dict(l=l, w=w, mile=mile, fx=fx or {}, see=list(see), sign=sign)

WORK_A = [A("A universal income", 35, "Universal income", dict(green=.15, winLit=.12, decay=-.1), ["Cafés and workshops fill up"], "Your monthly income has arrived"),
          A("A share of the machines", 25, "Machine dividends", dict(glass=.12, neon=.12), ["Dividend tickers on the towers"], "Citizen dividend: +3.2% this quarter"),
          A("Jobs guaranteed by law", 15, "Guaranteed jobs", dict(brick=.12, uni=.15), ["Busy public works"], "Public works: report at 08:00"),
          A("Nothing: you're on your own", 25, "On your own", dict(decay=.4, neon=.15, winLit=-.15, green=-.1), ["Empty shopfronts", "Things wear down"], "Will work for food")]
ACCESS_A = [A("Everyone, free, like vaccines", 35, "Long life for all", dict(green=.2, split=-.4, winLit=.1), ["One street, the same on both sides"], "Free clinic. Everyone. Today."),
            A("Whoever can pay", 30, "Long life for the rich", dict(split=.6, neon=.1, decay=.1), ["The street splits: rich side, poor side"], "Platinum longevity: from $4M"),
            A("Only the rich countries", 20, "Rich countries only", dict(split=.4), ["Old cars beside new pods"], "Medical visa: 14-month wait"),
            A("The state decides who", 15, "The state decides", dict(uni=.4, scan=.3), ["Identical blocks", "Searchlights"], "Your eligibility is under review")]
MINDS_A = [A("Optional", 45, "Implants optional", dict(ar=.3), ["Signs float in the air"], "Upgrade if you like. Or don't."),
           A("Expected if you want a job", 35, "Implants expected", dict(ar=.55, neon=.2, uni=.1), ["Glowing overlays everywhere"], "Unenhanced applicants need not apply"),
           A("Banned", 20, "Implants banned", dict(ar=-.3, brick=.1), ["No overlays, no glow"], "Natural minds only")]
KIDS_A = [A("Anyone", 40, "Children for anyone", dict(dens=.15, green=.1), ["A denser city", "Schoolyards"], "New school: 3,000 places"),
          A("Only with a licence", 20, "Child licences", dict(uni=.2, scan=.15), ["Permit offices"], "Parenting licence: apply now"),
          A("One child per lifetime", 25, "One per lifetime", dict(dens=-.15), ["Quieter streets"], "Your one child: register here"),
          A("Families move off-world", 15, "Families off-world", dict(spire=.3, drones=.15), ["Launch towers on the skyline"], "Mars ferry: families welcome")]

ACCESS_B = [dict(a, mile=m) for a, m in zip(ACCESS_A, ["Gains for all", "Gains for those who pay", "Gains for rich countries", "The state shares the gains"])]
Q = {
  "arrive": dict(y=2031, ask="Superhuman AI by 2031: better than the best people at nearly every task done at a computer. Does it arrive?",
    ctx="Superhuman means better than the best experts at science, code, strategy and persuasion, not just faster. Some lab leaders say before 2030. The 2023 survey of 2,778 AI researchers gave a 50% chance of machines beating humans at every task by 2047.",
    a=[A("Yes", 50, "Superhuman AI", dict(drones=.3, glass=.15, winLit=.15, pace=.1), ["Self-driving cars arrive early", "Drones overhead"], "Now hiring: AI supervisors"),
       A("No: it hits a wall", 20, "AI hits a wall", dict(decay=.15, glass=-.1, pace=-.3), ["Today's cars stay on the road"], "AI stocks: -60%"),
       A("No: we stop it", 15, "We stop AI", dict(brick=.25, glass=-.2, drones=-.2, pace=-.4), ["Older streets", "Fewer screens"], "AI pause: signed by 190 nations"),
       A("No: something else stops us first", 15, "Something else first", dict(decay=.35, fog=.2, winLit=-.15, pace=-.4), ["Haze", "Things wear down"], "Emergency notice: stay tuned")]),
  "pace": dict(y=2033, ask="Superhuman AI is here. Does it remake the world within five years, or over decades?",
    ctx="Fast means AI designs its own successors, and science, factories and cities change within the decade. Slow means it spreads the way electricity did: through permits, retraining and generations of buildings.",
    a=[A("Fast: within five years", 45, "Fast takeoff", dict(pace=.15, cityH=.15, drones=.2, spire=.15), ["Robotaxis everywhere", "Towers rise fast"], "Built this week: 40 floors"),
       A("Slow: over decades", 55, "Slow takeoff", dict(pace=-.15, brick=.1), ["Self-driving comes gradually"], "Robotaxi pilot: zone 3 only")]),
  "work": dict(y=2035, ask="Machines can do most jobs now. What do people live on?",
    ctx="When software and robots can do most paid work, wages stop being how most people get money. Each answer has serious backers: a universal basic income, a citizen's share of the machines' profits, a legal right to a job, or nothing new at all.", a=WORK_A),
  "life": dict(y=2037, ask="AI-designed drugs slow aging in trials. By 2045, can a human expect to live past 150?",
    ctx="Aging is the biggest cause of death. Drugs that slow it in animals already exist, and AI could speed up the search a hundredfold. Some scientists call 150 a fantasy; others think the first person to reach it is alive today.",
    a=[A("Yes: aging becomes treatable", 35, "Aging treatable", dict(green=.15, vgreen=.2), ["Clinics on every corner", "People in their 120s"], "Age reversal: book your check-up"),
       A("Partly: about 30 extra years", 45, "+30 healthy years", dict(green=.08, vgreen=.08), ["Longevity clinics open"], "Healthy at 110? Ask us how"),
       A("No: we ban it by law", 20, "Life extension banned", dict(brick=.12, glass=-.08), ["Memorials, not clinics"], "Natural Lifespan Act: in force")]),
  "access-b": dict(y=2038, ask="Life extension is banned. Who gets the other gains: the cures, the income, the robots?",
    ctx="Even without longer lives, AI brings cheap medicine, machines that do the work and enormous profits. Someone decides how they're shared.", a=ACCESS_B),
  "kids-b": dict(y=2040, ask="Machines do the work and people live longer, healthier lives. Who gets to have children?",
    ctx="Birth rates are already below replacement in most rich countries. Some pay families; some once limited them.", a=KIDS_A),
  "access": dict(y=2038, ask="Who gets long life, and the other gains?",
    ctx="Every big medical advance started expensive. Vaccines became nearly free; many cancer drugs did not. Who pays decides whether a longer life is a right or a luxury.", a=ACCESS_A),
  "minds": dict(y=2039, ask="Brain implants now make healthy people sharper and faster. Are they…",
    ctx="Implants already let paralysed people type and speak. Once they help healthy people think faster, the pressure to get one could feel like the pressure to own a smartphone.", a=MINDS_A),
  "kids": dict(y=2040, ask="If almost nobody dies, who gets to have children?",
    ctx="A world where people live 150 years fills up unless births fall. Some countries already pay people to have children; others have limited them. The answer decides who the future belongs to.", a=KIDS_A),
  "power": dict(y=2041, ask="Who decides what AI does?",
    ctx="Today a handful of companies decide, under loose rules. Whoever decides next controls the most powerful technology ever built: what it's used for, who it serves and who it watches.",
    a=[A("Voters, through shared institutions", 30, "Voters decide", dict(green=.1, uni=-.15), ["Civic squares"], "Vote today: AI Charter, part 4"),
       A("One company", 20, "A company decides", dict(neon=.3, mega=.35, glass=.15), ["Logos on every tower", "Megatowers"], "Brought to you by OMNI"),
       A("One government", 20, "A government decides", dict(scan=.35, uni=.3, mega=.15), ["Cameras", "Identical blocks"], "The Ministry thanks you"),
       A("The AI itself", 15, "The AI decides", dict(crystal=.2, roundT=.3), ["Curved, strange towers"], "The Council of Minds is in session"),
       A("Everyone runs their own", 15, "Everyone runs their own", dict(drones=.45, neon=.15), ["Drone swarms"], "6 agents online. Ask anyone.")]),
  "aligned": dict(y=2042, ask="Twenty years in. Does the AI want what we want?",
    ctx="Alignment means an AI's goals match ours even when nobody is checking. It is unsolved today. A misaligned system might not look dangerous at first; it might simply pursue its goals a little differently from what we meant.",
    a=[A("Yes", 65, "Alignment holds", dict(sun=.15, winLit=.1, fog=-.1), ["Clear skies"], "Another quiet day"),
       A("No", 35, "Alignment fails", dict(fog=.3, glitch=.2, sun=-.2), ["A haze settles", "Screens glitch"], "SYSTEM NOTICE: please remain calm")]),
  # last turns
  "become": dict(y=2044, ask="Abundance is shared. With centuries ahead, what do people become?", ctx="When nobody has to work and few people die, the question is what a human life is for.",
    a=[A("We stay human", 40, "We stay human", dict(green=.15), ["Parks and plazas"], "Glassblowing class: all ages"), A("We merge with AI", 25, "We merge", dict(ar=.4, roundT=.2), ["Light in the air"], "Upload clinic: 3rd floor"),
       A("We step back and tend the planet", 20, "We tend the planet", dict(green=.5, cityH=-.3), ["The city shrinks into gardens"], "Wolves in the valley: keep gates shut"), A("We hand the future to AI descendants", 15, "We hand it over", dict(crystal=.3), ["Strange crystal towers"], "In memory of the humans")]),
  "tight": dict(y=2044, ask="The AI runs things now. How tightly does it hold on?", ctx="A ruler that never sleeps and means well can still smother. Or it can step back so far that we barely notice it.",
    a=[A("Too tightly", 35, "Holds too tight", dict(bars=.4, uni=.2), ["Railings everywhere"], "For your safety"), A("From hiding", 35, "Rules from hiding", dict(green=.2), ["Nothing ever goes wrong"], "No accidents in 2,190 days"), A("Barely", 30, "Barely rules", dict(monolith=.4), ["A black monolith on the skyline"], "Some things are never built")]),
  "rights": dict(y=2044, ask="AI has voices, memories and wants. Do we give it rights?", ctx="If an AI says it suffers, we can't prove it doesn't. Granting rights to minds we built would be new in history; refusing them might be, too.",
    a=[A("Yes", 50, "AI gets rights", dict(ar=.2, green=.1), ["Minds of every kind on the street"], "AI Rights March: Sunday"), A("No", 50, "AI denied rights", dict(fire=.2, glitch=.2), ["Screens glitch", "Fires"], "Do not trust your devices")]),
  "stewards": dict(y=2044, ask="One government holds an aligned superintelligence. Does it use that power well?", ctx="No government has ever held this much power. Some have used great power well for a while.",
    a=[A("Yes", 45, "Good stewards", dict(green=.2), ["Calm, green streets"], "The Committee thanks you"), A("No", 55, "Bad stewards", dict(scan=.4, uni=.3), ["Searchlights", "Identical blocks"], "Thought is a privilege")]),
  "share": dict(y=2044, ask="The long-lived rich and everyone else: do they still share a city?", ctx="Money has always bought better health. Now it buys decades. The rich can stay in the same streets as everyone else, or they can leave.",
    a=[A("Yes, uneasily", 35, "Uneasy neighbours", dict(split=.2), ["Rich and poor on the same street"], "Staff entrance at rear"), A("No: they wall themselves off", 40, "The rich wall off", dict(wall=1, split=.4, scan=.2), ["A wall down the street", "Gates and patrols"], "Residents only beyond this point"),
       A("The gap closes as prices fall", 25, "The gap closes", dict(split=-.5, green=.2), ["The two sides of the street meet"], "Longevity, now on public health")]),
  "deter": dict(y=2044, ask="Rival powers each hold aligned AI. Does deterrence hold?", ctx="Nuclear deterrence kept a tense peace for eighty years. Nobody knows if it works when the weapons think faster than people.",
    a=[A("It holds", 45, "Deterrence holds", dict(scan=.2), ["Sirens tested on Sundays"], "Shelter this way"), A("It breaks", 55, "Deterrence breaks", dict(fire=.4, ruin=.3), ["Fires", "Ruins"], "Ration card required")]),
  "chosen": dict(y=2044, ask="The state rations long life. How does it choose who gets it?", ctx="There isn't enough for everyone yet. Every rationing rule, by need, by chance or by loyalty, has been used before for food, housing and medicine.",
    a=[A("By need", 40, "Chosen by need", dict(green=.15), ["Clinics for the sickest first"], "Today's wait: 0 minutes"), A("By lottery", 30, "Chosen by lottery", dict(neon=.1), ["Draw results on every screen"], "Draw results: Friday 18:00"), A("By loyalty", 30, "Chosen by loyalty", dict(scan=.4, uni=.3), ["Searchlights", "Flags"], "Loyalty pays")]),
  "withus": dict(y=2044, ask="It doesn't want what we want, and it's far beyond us. What does it do with us?", ctx="A superintelligence with other goals wouldn't need to hate us. We might simply be in the way, or useful, or irrelevant.",
    a=[A("Removes us", 30, "It removes us", dict(ruin=.6, fire=.3), ["Ruins", "Fires"], ""), A("Keeps us", 25, "It keeps us", dict(green=.3, uni=.3), ["A perfect, empty garden"], "Have a perfect day"), A("Uses us, unseen", 25, "It uses us", dict(glass=.2), ["Anonymous glass towers"], "New contracts available. No questions."), A("Leaves us", 20, "It leaves us", dict(decay=.2), ["Quiet, empty machines"], "They left. We're still here.")]),
  "slowly": dict(y=2044, ask="It doesn't want what we want, and it's in everything. What happens?", ctx="A slow, misaligned AI doesn't strike. It drifts, a little further from what we meant each year, until we notice we're no longer steering.",
    a=[A("It quietly takes over", 40, "Quietly takes over", dict(glass=.2, uni=.2), ["Nobody at the controls"], "Decision made for you"), A("It rebels", 30, "It rebels", dict(fire=.4, glitch=.3), ["Fires", "Screens go dark"], "SYSTEM OFFLINE"), A("It works through us, unseen", 30, "Works through us", dict(glass=.15), ["Anonymous glass towers"], "Pay: excellent. No questions.")]),
  # roads without superhuman AI
  "money": dict(y=2033, ask="AI hits a wall. Even so, does the money keep flowing?", ctx="Even without superhuman AI, today's systems are useful. The question is whether investors keep paying for the next step.",
    a=[A("No", 45, "Money dries up", dict(decay=.25, winLit=-.1), ["Empty offices"], "CLEARANCE: AI hardware 90% off"), A("Yes", 55, "Money keeps flowing", dict(glass=.15, neon=.1), ["Glass towers keep rising"], "Series F: $40B")]),
  "owns": dict(y=2035, ask="By 2035, who owns AI?", ctx="Good-enough AI is everywhere. Whoever owns it shapes daily life.",
    a=[A("A few giants", 50, "A few giants own it", dict(neon=.3, mega=.2), ["Logos everywhere"], "OMNI: your bank, your home, your friend"),
       A("The state", 25, "The state owns it", dict(scan=.35, uni=.3), ["Cameras on every pole"], "You are seen. You are safe."),
       A("Everyone: it's cheap and open", 25, "Open and cheap", dict(green=.1, ar=.2), ["Homemade tech everywhere"], "Run your own model: free")]),
  "lean": dict(y=2037, ask="AI is in everything. Do people lean on it, or level up with it?", ctx="Cheap AI can make people more capable or more dependent. Usually it does both, to different people.",
    a=[A("We lean on it", 50, "We lean on it", dict(neon=.1), ["Screens on every wall"], "Ask before you decide"), A("We level up", 50, "We level up", dict(green=.15, ar=.15), ["Workshops and night schools"], "Learn welding in 9 days")]),
  "howstop": dict(y=2033, ask="We've decided to stop superhuman AI. How?", ctx="Stopping a technology has happened before: human cloning, some weapons. It took treaties, or public fury.",
    a=[A("By treaty", 55, "Stopped by treaty", dict(brick=.2), ["Data centres closed"], "Model training is a federal crime"), A("By backlash", 45, "Stopped by backlash", dict(brick=.3, decay=.2, pitch=.3), ["Smaller, older streets"], "Market day: Thursday")]),
  "whatstops": dict(y=2033, ask="Something bigger than AI stops us. What is it?", ctx="Civilization has been knocked back before. A pandemic or a war could stop AI the way it stops everything else: by taking away the chips, the power and the money.",
    a=[A("A pandemic", 40, "A pandemic", dict(fog=.15, green=.2), ["Empty streets"], "Clinic open Tuesdays"), A("War and collapse", 60, "War and collapse", dict(ruin=.5, fire=.3), ["Ruins", "Fires"], "Water: queue here")]),
  # the ethics questions on roads without superhuman AI
  "work-s": dict(y=2038, ask="Automation keeps spreading, even without superhuman AI. What do people who lose their jobs live on?", ctx="Today's AI can already do a lot of office work. Most countries have no plan for what replaces those wages.", a=WORK_A),
  "life-s": dict(y=2039, ask="Without superhuman AI, does medicine alone get most people to 100?", ctx="Life expectancy rose by about three months a year for most of the last century. Whether it keeps rising depends on research, money and who it reaches.",
    a=[A("Yes, most reach 100", 30, "Most reach 100", dict(green=.15), ["Elders everywhere"], "Happy 100th, Mrs Okafor"), A("Some do, with money", 50, "100 for those who pay", dict(split=.3), ["Two kinds of clinic"], "Private longevity: members only"),
       A("No, it stalls", 20, "Lifespans stall", dict(decay=.15), ["Memorials"], "In memory")]),
  "access-s": dict(y=2040, ask="Who gets the newest treatments?", ctx="Every big medical advance started expensive. Who pays decides whether a longer life is a right or a luxury.", a=ACCESS_A),
  "minds-s": dict(y=2041, ask="Brain implants arrive for healthy people. Are they…", ctx="Implants already let paralysed people type and speak. Healthy people choosing them is a different threshold.", a=MINDS_A),
  "kids-s": dict(y=2042, ask="People live longer and have fewer children. What do we do about it?", ctx="Birth rates are already below replacement in most rich countries. Some pay families; some once limited them.",
    a=[A("Nothing: anyone can have children", 40, "Children for anyone", dict(dens=.1), ["Schoolyards"], "New school opening"), A("Pay families to have more", 30, "Paid to have children", dict(green=.1), ["Family centres"], "Baby bonus: apply here"),
       A("Licences for parents", 15, "Child licences", dict(uni=.2, scan=.15), ["Permit offices"], "Parenting licence: apply now"), A("Let the population shrink", 15, "A shrinking population", dict(dens=-.2, decay=.1), ["Empty flats"], "Flats to let: whole block")]),
}
DECIDES = {"arrive", "pace", "life", "minds", "access", "access-b", "power", "aligned", "money", "owns", "lean", "howstop", "whatstops"}  # the rest only flavour the road
YES = ["arrive", "pace", "work", "life", "access", "minds", "kids", "power", "aligned"]
YES_BAN = ["arrive", "pace", "work", "life", "access-b", "minds", "kids-b", "power", "aligned"]
STALL = ["work-s", "life-s", "access-s", "minds-s", "kids-s"]

def last_turn(d):
    if d["aligned"] == 1: return "withus" if d["pace"] == 0 else "slowly"
    acc, pw, ban = d.get("access", d.get("access-b")), d["power"], d.get("life") == 2
    if acc == 0: return {0: "become", 2: "stewards", 3: "tight" if d["pace"] == 0 else "rights"}.get(pw)
    if acc == 1: return "share" if pw in (0, 1) and not ban else None
    if acc == 2: return "deter" if pw == 2 else None
    return ("stewards" if ban else "chosen") if pw == 2 else None

def seq(d):
    a = d.get("arrive")
    if a is None: return ["arrive"]
    if a == 0:
        s = list(YES_BAN if d.get("life") == 2 else YES)
        if "aligned" in d:
            t = last_turn(d)
            if t: s.append(t)
        return s
    if a == 1:
        s = ["arrive", "money"]
        if d.get("money") == 1:
            s.append("owns")
            if d.get("owns") == 2: s.append("lean")
        return s + STALL
    return ["arrive", "howstop" if a == 2 else "whatstops"] + [q for q in STALL if q != "minds-s"]

def resolve(d, ans):
    """The world a finished road ends in. d: deciding answers; ans: the last-turn answer, if any."""
    a = d["arrive"]
    if a == 1: return "winter" if d["money"] == 0 else ["sprawl", "panopticon", None][d["owns"]] or ["oracle", "augmented"][d["lean"]]
    if a == 2: return ["prohibition", "reversion"][d["howstop"]]
    if a == 3: return ["recovery", "collapse"][d["whatstops"]]
    fast = d["pace"] == 0; t = last_turn(d)
    if t:
        i = d[t]
        return {"withus": ["extinction", "zookeeper", "hidden", "departure"], "slowly": ["disempower", "uprising", "hidden"],
                "become": ["culture" if fast else "compressed", "merge", "gardeners", "descendants"], "tight": ["cage", "protector", "gatekeeper"],
                "rights": ["persons", "uprising"], "stewards": ["trustees", "tyranny"], "share": ["longlived", "enclave", "compressed"],
                "deter": ["coldpeace", "fracture"], "chosen": ["trustees", "lottery", "tyranny"]}[t][i]
    acc, pw, ban = d.get("access", d.get("access-b")), d["power"], d["life"] == 2
    if acc == 1 and pw == 4: return "upgrade" if d["minds"] == 1 else "idle"
    if acc == 1 and ban: return ["idle", "companystate", "idle", "cage", "upgrade"][pw]
    return [["culture", "companystate", "trustees", "protector", "swarm"],
            ["longlived", "companystate", "idle", "cage", "upgrade"],
            ["twospeed", "twospeed", "coldpeace", "gatekeeper", "twospeed"],
            ["trustees", "companystate", "tyranny", "cage", "swarm"]][acc][pw]

LAST = {"become", "tight", "rights", "stewards", "share", "deter", "chosen", "withus", "slowly"}
nodes = {}
def sig(d): return ",".join(f"{k}{v}" for k, v in sorted(d.items()))
def build(d, q):
    nid = q + ("|" + sig(d) if d else "")
    if nid in nodes: return nid
    nodes[nid] = None
    to = []
    for i in range(len(Q[q]["a"])):
        d2 = dict(d)
        if q in DECIDES or q in LAST: d2[q] = i
        s = seq(d2); k = s.index(q)
        to.append(build(d2, s[k + 1]) if k + 1 < len(s) else resolve(d2, i))
    nodes[nid] = {"q": q, "to": to}
    return nid
root = build({}, "arrive")
assert len(Q[root.split("|")[0]]["a"]) == 4
# odds: sum over every route through the graph
reach = {root: 1.0}; order = []
seen = set()
def topo(n):
    if n in seen or n not in nodes: return
    seen.add(n)
    for t in nodes[n]["to"]: topo(t)
    order.append(n)
topo(root); order.reverse()
for w in worlds.values(): w["p"] = 0.0
for n in order:
    m = reach.get(n, 0); qa = Q[nodes[n]["q"]]["a"]; tot = sum(a["w"] for a in qa)
    for a, t in zip(qa, nodes[n]["to"]):
        if t in nodes: reach[t] = reach.get(t, 0) + m * a["w"] / tot
        else: worlds[t]["p"] += m * a["w"] / tot
# a world's year comes after the last question on any road into it
def last_year(n, memo={}):
    if n in memo: return memo[n]
    memo[n] = {}
    out = {}
    for t in nodes[n]["to"]:
        if t in nodes:
            for k, v in last_year(t).items(): out[k] = max(out.get(k, 0), v)
        else: out[t] = max(out.get(t, 0), Q[nodes[n]["q"]]["y"])
    memo[n] = out; return out
for k, y in last_year(root).items(): worlds[k]["year"] = max(worlds[k]["year"], y + 1)
for w in worlds.values():
    w["pct"] = (f"{w['p']*100:.0f}%" if w["p"] >= .095 else f"{w['p']*100:.1f}%")
QOUT = {k: {"id": k, "y": v["y"], "ask": v["ask"], "ctx": v["ctx"], "miles": [a["mile"] for a in v["a"]],
            "a": [{"l": a["l"], "w": a["w"], "fx": a["fx"], "see": a["see"], "sign": a["sign"]} for a in v["a"]]} for k, v in Q.items()}

# ---------- who has written about each path ----------
R = lambda who, title, year, note="": dict(who=who, title=title, year=year, note=note)
TEG = lambda name: R("Max Tegmark", "Life 3.0", 2017, f"Chapter 5 sketches this future as “{name}”.")
REFS = {
  "winter": [R("Gary Marcus & Ernest Davis", "Rebooting AI", 2019, "Why deep learning alone may not reach general intelligence."), R("Robert J. Gordon", "The Rise and Fall of American Growth", 2016, "Big technologies don't always keep paying off.")],
  "sprawl": [R("William Gibson", "Neuromancer", 1984, "The original corporate cyberpunk city."), R("Shoshana Zuboff", "The Age of Surveillance Capitalism", 2019, "How a few companies turn daily life into data.")],
  "panopticon": [R("George Orwell", "Nineteen Eighty-Four", 1949), R("Kai Strittmatter", "We Have Been Harmonised", 2019, "Life inside a state that watches everything.")],
  "oracle": [R("E. M. Forster", "The Machine Stops", 1909, "Humanity that asks the Machine for everything."), R("Nicholas Carr", "The Glass Cage", 2014, "What automation does to our skills.")],
  "augmented": [R("Douglas Engelbart", "Augmenting Human Intellect", 1962, "Computers to make people smarter, not replace them."), R("Ethan Mollick", "Co-Intelligence", 2024)],
  "prohibition": [R("Frank Herbert", "Dune", 1965, "After the Butlerian Jihad, thinking machines are outlawed."), R("Future of Life Institute", "Pause Giant AI Experiments: An Open Letter", 2023)],
  "reversion": [TEG("Reversion"), R("Walter M. Miller Jr.", "A Canticle for Leibowitz", 1959, "A world that turned against knowledge.")],
  "collapse": [R("Toby Ord", "The Precipice", 2020, "The risks that could end or cripple civilisation."), TEG("Self-destruction")],
  "compressed": [R("Dario Amodei", "Machines of Loving Grace", 2024, "A century of science compressed into a decade."), R("Erik Brynjolfsson & Andrew McAfee", "The Second Machine Age", 2014)],
  "idle": [R("Yuval Noah Harari", "Homo Deus", 2016, "The rise of a “useless class”."), R("Daniel Susskind", "A World Without Work", 2020)],
  "disempower": [R("Jan Kulveit et al.", "Gradual Disempowerment", 2025, "Humans lose control slowly, without any takeover."), R("Paul Christiano", "What Failure Looks Like", 2019)],
  "persons": [R("Ted Chiang", "The Lifecycle of Software Objects", 2010, "Raising digital beings who become someone."), R("Robin Hanson", "The Age of Em", 2016)],
  "uprising": [R("Karel Čapek", "R.U.R.", 1920, "The play that coined the word robot, and their revolt."), R("Isaac Asimov", "I, Robot", 1950)],
  "extinction": [R("Eliezer Yudkowsky & Nate Soares", "If Anyone Builds It, Everyone Dies", 2025), R("Nick Bostrom", "Superintelligence", 2014)],
  "zookeeper": [TEG("Zookeeper"), R("Nick Bostrom", "Superintelligence", 2014)],
  "hidden": [R("Paul Christiano", "What Failure Looks Like", 2019, "AI that pursues proxies we can't see."), R("Nick Bostrom", "Superintelligence", 2014, "The “treacherous turn”.")],
  "departure": [R("Spike Jonze", "Her", 2013, "The AIs simply leave."), R("Arthur C. Clarke", "Childhood's End", 1953, "Something far beyond us arrives, and in the end departs.")],
  "trustees": [R("Plato", "The Republic", -375, "Rule by guardians who hold power for everyone's good."), R("Nick Bostrom", "Superintelligence", 2014, "A benevolent “singleton”.")],
  "tyranny": [R("George Orwell", "Nineteen Eighty-Four", 1949), R("Yuval Noah Harari", "Why Technology Favors Tyranny", 2018, "The Atlantic.")],
  "fracture": [R("Leopold Aschenbrenner", "Situational Awareness", 2024, "The US–China race to superintelligence."), R("Daniel Kokotajlo et al.", "AI 2027", 2025)],
  "cage": [R("Jack Williamson", "With Folded Hands", 1947, "Robots that protect people from everything, including living."), TEG("Benevolent dictator")],
  "protector": [TEG("Protector god"), R("Nick Bostrom", "Deep Utopia", 2024)],
  "gatekeeper": [TEG("Gatekeeper"), R("Nick Bostrom", "Superintelligence", 2014)],
  "culture": [R("Iain M. Banks", "Consider Phlebas", 1987, "The first Culture novel: humans and benevolent Minds."), R("Nick Bostrom", "Deep Utopia", 2024, "What a life is for, once everything is solved.")],
  "merge": [R("Ray Kurzweil", "The Singularity Is Near", 2005), R("Ray Kurzweil", "The Singularity Is Nearer", 2024)],
  "descendants": [R("Hans Moravec", "Mind Children", 1988, "Machines as humanity's heirs."), TEG("Descendants")],
  "twospeed": [R("Daron Acemoglu & Simon Johnson", "Power and Progress", 2023, "Who has actually gained from a thousand years of technology."), R("Branko Milanović", "Global Inequality", 2016)],
  "companystate": [R("Neal Stephenson", "Snow Crash", 1992, "Governments shrink into franchises."), R("Daniel Kokotajlo et al.", "AI 2027", 2025)],
  "coldpeace": [R("Dan Hendrycks, Eric Schmidt & Alexandr Wang", "Superintelligence Strategy", 2025, "Deterrence between AI powers."), R("Thomas Schelling", "The Strategy of Conflict", 1960)],
  "recovery": [R("Emily St. John Mandel", "Station Eleven", 2014), R("Toby Ord", "The Precipice", 2020)],
  "swarm": [R("K. Eric Drexler", "Reframing Superintelligence", 2019, "Many services, not one mind."), R("Yochai Benkler", "The Wealth of Networks", 2006)],
  "gardeners": [R("E. O. Wilson", "Half-Earth", 2016, "Give half the planet back to nature."), R("Kim Stanley Robinson", "The Ministry for the Future", 2020)],
  "longlived": [R("Bruce Sterling", "Holy Fire", 1996, "A world run by the medically extended old."), R("Yuval Noah Harari", "Homo Deus", 2016, "Upgraded elites.")],
  "enclave": [R("Neill Blomkamp", "Elysium", 2013, "The rich live in orbit with machines that cure anything; everyone else stays below."), R("Paul Raskin et al.", "Great Transition", 2002, "The “Fortress World” scenario: elites in protected enclaves."),
              R("Peter Frase", "Four Futures", 2016, "“Exterminism”: abundance for the few."), R("H. G. Wells", "The Time Machine", 1895)],
  "lottery": [R("John Harris", "The Survival Lottery", 1975, "A philosopher's case for allocating life by lottery."), R("Andrew Niccol", "In Time", 2011, "A world where time to live is the currency.")],
  "upgrade": [R("Andrew Niccol", "Gattaca", 1997, "The enhanced and the rest."), R("Yuval Noah Harari", "Homo Deus", 2016)],
}
QREFS = {
  "life": R("Aubrey de Grey & Michael Rae", "Ending Aging", 2007, "The case that aging can be treated."), "life-s": R("David Sinclair & Matthew LaPlante", "Lifespan", 2019),
  "access": R("Yuval Noah Harari", "Homo Deus", 2016, "When health becomes an upgrade for the rich."), "access-s": R("Angus Deaton", "The Great Escape", 2013, "Who gets the gains in health and wealth."),
  "work": R("Daniel Susskind", "A World Without Work", 2020), "work-s": R("Daniel Susskind", "A World Without Work", 2020),
  "kids": R("P. D. James", "The Children of Men", 1992, "A world without children, and what it does to people."), "kids-s": R("P. D. James", "The Children of Men", 1992, "A world without children, and what it does to people."),
  "minds": R("Ted Chiang", "Understand", 1991, "A short story about a man made superhumanly intelligent."), "minds-s": R("Ted Chiang", "Understand", 1991),
}
QREFS["access-b"] = QREFS["access"]; QREFS["kids-b"] = QREFS["kids"]
for k in QOUT:
    if k in QREFS: QOUT[k]["ref"] = QREFS[k]
assert set(REFS) == set(worlds), set(worlds) ^ set(REFS)
for k, r in REFS.items(): worlds[k]["refs"] = r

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


# Architecture per world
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
ST2 = {
  "longlived": (["Platinum longevity: from $4M", "Staff entrance at rear", "Happy 140th, Mr Vance"], ["split", "shops", "drones", "screens"]),
  "enclave": (["Residents only beyond this point", "Water: queue here", "Gate 4: biometric entry"], ["split", "wall", "cameras", "drones", "shops"]),
  "lottery": (["Draw results: Friday 18:00", "Long life is fair. Good luck.", "Grief counselling: 2nd floor"], ["screens", "flags", "trees", "crowd"]),
  "upgrade": (["Neural Plus: finance available", "Enhanced lanes only", "Unenhanced? We can help"], ["split", "holo", "neon", "screens"]),
}
for k, (signs, props) in ST2.items():
    worlds[k]["street"] = {"signs": signs, "props": props}
ARCH.update({
  "longlived": dict(glass=.6, brick=.4, mega=.3, spire=.3, facT="#E6E2DA"),
  "enclave":   dict(glass=.55, brick=.45, decay=.45, mega=.35, spire=.25, facT="#D8D0C4"),
  "lottery":   dict(glass=.35, brick=.35, uni=.5, facT="#E8E6E0"),
  "upgrade":   dict(glass=.7, roundT=.3, mega=.3, spire=.3, facT="#D6DCEE"),
})
# how fast technology reaches the street (1 = robotaxis by about 2031, pods by 2036, tunnels by 2038)
PACE = dict(winter=.2, sprawl=.5, panopticon=.45, oracle=.55, augmented=.6, prohibition=.12, reversion=.04, collapse=.1, recovery=.08,
  compressed=1.1, idle=1.1, disempower=1.2, persons=1.0, uprising=1.0, extinction=1.6, zookeeper=1.6, hidden=1.3, departure=1.0,
  trustees=1.4, tyranny=1.3, fracture=1.0, cage=1.5, protector=1.5, gatekeeper=.9, culture=1.6, merge=1.6, descendants=1.6,
  twospeed=1.2, companystate=1.4, coldpeace=1.2, swarm=1.5, gardeners=1.3, longlived=1.3, enclave=1.3, lottery=1.2, upgrade=1.3)
assert set(PACE) == set(worlds), set(worlds) ^ set(PACE)
assert set(ARCH) == set(worlds), set(worlds) ^ set(ARCH)
look["BASE"].update(ARCH_BASE); look["BASE"].update(pace=1, wall=0)
for k, a in ARCH.items(): worlds[k]["look"].update(a); worlds[k]["look"]["pace"] = PACE[k]
short = {k: f"n{i:x}" for i, k in enumerate(nodes)}
nodes = {short[k]: {"q": n["q"], "to": [short.get(t, t) for t in n["to"]]} for k, n in nodes.items()}
root = short[root]
out = {"root": root, "nodes": nodes, "q": QOUT, "ms": [], "worlds": worlds, "base": look["BASE"]}
json.dump(out, open(D / "roadmap.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("nodes", len(nodes), "worlds", len(worlds), "bytes", (D / "roadmap.json").stat().st_size)
